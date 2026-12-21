const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags, ComponentType } = require('discord.js');
const { formatDuration } = require('../helpers/musicHelpers');
const { hexToDecimal } = require('../helpers/colorHelper');
const { formatTrackAddedMessage, formatPlaylistAddedMessage } = require('../helpers/nowPlayingFormatter');
const { SpotifyResolver } = require('../helpers/spotifyResolver');
const config = require('../config');
const emojis = require('../emojis.json');

// Initialize Spotify resolver (will be set when client is available)
let spotifyResolver = null;

module.exports = {
    data: new SlashCommandBuilder()
        .setName('play')
        .setDescription('Play a song or add it to the queue')
        .addStringOption(option =>
            option.setName('search')
                .setDescription('Song title or URL (YouTube, Spotify)')
                .setRequired(true)
                .setAutocomplete(true)
        ),

    async autocomplete(interaction) {
        try {
            const { client } = interaction;
            const focusedValue = interaction.options.getFocused();

            // Return empty if no input
            if (!focusedValue || focusedValue.trim().length === 0) {
                return interaction.respond([]);
            }

            const query = focusedValue.trim();
            if (/^https?:\/\//i.test(query) || query.length < 3) return interaction.respond([]);
            let timeout;
            try {
                const result = await Promise.race([
                    client.poru.resolve({query, source: config.MUSIC.DEFAULT_PLATFORM, requester: interaction.user}),
                    new Promise(resolve => { timeout = setTimeout(resolve, 1900); })
                ]);
                const choices = (result?.tracks || []).filter(t => t.info?.uri?.startsWith('https://') && t.info.uri.length <= 100)
                    .slice(0, Math.min(25, config.MUSIC.AUTOCOMPLETE_LIMIT)).map(({info}) => ({
                        name: Array.from(info.title + ' · ' + info.author).slice(0, 90).join(''),
                        value: info.uri
                    }));
                return await interaction.respond(choices);
            } finally { clearTimeout(timeout); }
        } catch {
            if (!interaction.responded) await interaction.respond([]).catch(() => {});
        }
    },

    async execute(interaction) {
        const { client, member, guild, options, channel } = interaction;

        // Initialize Spotify resolver if not already done
        if (!spotifyResolver) {
            spotifyResolver = new SpotifyResolver(client);
        }

        const active = client.poru.players.get(guild.id);
        if (active?.voiceChannel && member.voice.channelId && active.voiceChannel !== member.voice.channelId) {
            return interaction.reply({ content: "Join my current voice channel to add music.", flags: MessageFlags.Ephemeral });
        }
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel to play music!`)
                );
            return interaction.reply({
                components: [container],
                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        await interaction.deferReply();
        const query = options.getString('search');

        if (/^https?:\/\/open\.spotify\.com\//i.test(query) && (!config.SPOTIFY.CLIENT_ID || !config.SPOTIFY.CLIENT_SECRET)) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} Spotify is not configured by the bot owner.`)
                );
            return interaction.editReply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        }

        let res;
        try {
            // Aggressive Spotify detection and direct resolution
            const isSpotifyUrl = spotifyResolver.isSpotifyUrl(query);

            if (isSpotifyUrl) {
                const spotifyType = spotifyResolver.getSpotifyType(query);
                const spotifyId = spotifyResolver.extractSpotifyId(query);

                // Resolving Spotify track

                // Use aggressive Spotify resolver with caching
                res = await spotifyResolver.resolve(query, interaction.user);

                // Spotify track resolved

                // Add Spotify metadata to tracks
                if (res && res.tracks) {
                    res.tracks.forEach(track => {
                        if (track.info) {
                            track.info.sourceName = 'spotify';
                            track.info.isSpotify = true;
                        }
                    });
                }
            } else {
                // Normal resolution for non-Spotify queries
                res = await client.poru.resolve({ query, requester: interaction.user });
            }
        } catch (e) {
            console.error('Poru resolve error:', e);
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Search Failed**\n\n` +
                        `Unable to search for the track. Please try again.\n\n` +
                        `-# Error: ${e?.message || 'Unknown error'}`
                    )
                );
            return interaction.editReply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        }

        const isSpotifyPlaylist = /^https?:\/\/open\.spotify\.com\/playlist\/[a-zA-Z0-9]+/i.test(query.trim());
        if (isSpotifyPlaylist) {
            if (!res || res.loadType !== 'PLAYLIST_LOADED' || !Array.isArray(res.tracks) || res.tracks.length === 0) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **Spotify Playlist Error**\n\n` +
                            `Unable to load playlist. This could be due to:\n` +
                            `• Invalid playlist URL\n` +
                            `• Private playlist\n` +
                            `• Spotify API issues\n\n` +
                            `-# Make sure the playlist is public and try again.`
                        )
                    );
                return interaction.editReply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2
                });
            }

            console.log(`[Spotify] Loading playlist: ${res.playlistInfo?.name || 'Unknown'} (${res.tracks.length} tracks)`);

            // Create player with proper voice connection
            const { createPlayerWithConnection, ensurePlayerReady } = require('../helpers/voiceConnectionFix');
            const player = await createPlayerWithConnection(client, {
                guildId: guild.id,
                voiceChannel: member.voice.channel.id,
                textChannel: channel.id,
                deaf: true
            });

            // Ensure player is ready before continuing
            const isReady = await ensurePlayerReady(player);
            if (!isReady) {
                return interaction.editReply('I could not connect. Check my Connect and Speak permissions, then try again.');
            }

            const MAX_QUEUE_SIZE = 50;
            let addedCount = 0;
            let skippedCount = 0;
            let invalidCount = 0;

            for (const track of res.tracks) {
                // Check queue size
                if (player.queue.length >= MAX_QUEUE_SIZE) {
                    skippedCount++;
                    continue;
                }

                // Validate track has required info
                if (!track || !track.info || !track.info.title || !track.info.uri) {
                    console.warn('[Spotify] Skipping invalid track:', track?.info?.title || 'Unknown');
                    invalidCount++;
                    continue;
                }

                // Add requester info
                track.info.requester = interaction.user;

                // Add to queue
                player.queue.add(track);
                addedCount++;
            }

            // Log results
            console.log(`[Spotify] Added ${addedCount} tracks, skipped ${skippedCount}, invalid ${invalidCount}`);

            // If no tracks were added (queue is full)
            if (addedCount === 0) {
                const errorContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **Queue is Full!**\n\nThe queue has reached its maximum capacity of ${MAX_QUEUE_SIZE} songs.\n\nPlease wait for some songs to finish or use \`/clear\` to clear the queue.`
                        )
                    );
                return interaction.editReply({
                    components: [errorContainer],
                    flags: MessageFlags.IsComponentsV2
                });
            }

            if (skippedCount > 0) {
                const warningContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} Queue limit reached! Added ${addedCount} songs, skipped ${skippedCount} songs. Maximum queue size is ${MAX_QUEUE_SIZE}.`
                        )
                    );
                await interaction.followUp({
                    components: [warningContainer],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }

            if (!player.isPlaying && !player.isPaused && player.isConnected) await player.play();

            // Calculate total duration of ADDED tracks only
            const addedTracks = res.tracks.slice(0, addedCount);
            const totalDuration = addedTracks.reduce((acc, track) => acc + (track.info.length || 0), 0);
            const formattedDuration = formatDuration(totalDuration);

            const message = formatPlaylistAddedMessage(
                addedCount,  // Use actual added count, not total tracks
                res.playlistInfo?.name || 'Spotify Playlist',
                query,
                interaction.user.username,
                formattedDuration,
                'spotify'
            );

            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(message));

            return interaction.editReply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        }

        if (res.loadType === 'search') {
            const filteredTracks = res.tracks.filter((track) => !track.info.isStream && track.info.length > 0);
            if (!filteredTracks.length) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.error} No results found (filtered out shorts).`)
                    );
                return interaction.editReply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2
                });
            }
            res.tracks = filteredTracks;
        }

        if (res.loadType === 'error') {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Failed to Load Track**\n\n` +
                        `Unable to load the track. Please try again.\n\n` +
                        `-# Error: ${res.exception?.message || 'Unknown error'}`
                    )
                );
            return interaction.editReply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        }

        if (res.loadType === 'empty' || !res.tracks?.length) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No results found.`)
                );
            return interaction.editReply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        }

        // Create player with proper voice connection
        const { createPlayerWithConnection, ensurePlayerReady } = require('../helpers/voiceConnectionFix');
        const player = await createPlayerWithConnection(client, {
            guildId: guild.id,
            voiceChannel: member.voice.channel.id,
            textChannel: channel.id,
            deaf: true
        });

        // Ensure player is ready before continuing
        const isReady = await ensurePlayerReady(player);
        if (!isReady) {
            return interaction.editReply('I could not connect. Check my Connect and Speak permissions, then try again.');
        }

        if (res.loadType === 'playlist' || res.loadType === 'PLAYLIST_LOADED') {
            const MAX_QUEUE_SIZE = 50;
            let addedCount = 0;
            let skippedCount = 0;

            for (const track of res.tracks) {
                if (player.queue.length >= MAX_QUEUE_SIZE) {
                    skippedCount++;
                    continue;
                }
                track.info.requester = interaction.user;
                player.queue.add(track);
                addedCount++;
            }

            // If no tracks were added (queue is full)
            if (addedCount === 0) {
                const errorContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **Queue is Full!**\n\nThe queue has reached its maximum capacity of ${MAX_QUEUE_SIZE} songs.\n\nPlease wait for some songs to finish or use \`/clear\` to clear the queue.`
                        )
                    );
                return interaction.editReply({
                    components: [errorContainer],
                    flags: MessageFlags.IsComponentsV2
                });
            }

            if (skippedCount > 0) {
                const warningContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} Queue limit reached! Added ${addedCount} songs, skipped ${skippedCount} songs. Maximum queue size is ${MAX_QUEUE_SIZE}.`
                        )
                    );
                await interaction.followUp({
                    components: [warningContainer],
                    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }

            if (!player.isPlaying && !player.isPaused && player.isConnected) await player.play();

            // Calculate total duration of ADDED tracks only
            const addedTracks = res.tracks.slice(0, addedCount);
            const totalDuration = addedTracks.reduce((acc, track) => acc + (track.info.length || 0), 0);
            const formattedDuration = formatDuration(totalDuration);

            // Determine source
            let source = 'youtube';
            if (query.includes('spotify')) source = 'spotify';
            else if (query.includes('soundcloud')) source = 'soundcloud';

            const message = formatPlaylistAddedMessage(
                addedCount,  // Use actual added count, not total tracks
                res.playlistInfo?.name || 'Playlist',
                query,
                interaction.user.username,
                formattedDuration,
                source
            );

            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(message));

            return interaction.editReply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        } else {
            const MAX_QUEUE_SIZE = 50;

            if (player.queue.length >= MAX_QUEUE_SIZE) {
                const errorContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} Queue is full! Maximum queue size is ${MAX_QUEUE_SIZE} songs. Please wait for some songs to finish or use \`/clear\` to clear the queue.`
                        )
                    );
                return interaction.editReply({
                    components: [errorContainer],
                    flags: MessageFlags.IsComponentsV2
                });
            }

            const track = res.tracks[0];
            track.info.requester = interaction.user;

            // Check queue space before adding
            const { checkQueueSpace } = require('../helpers/queueManager');
            const { saveQueue } = require('../helpers/queuePersistence');
            const spaceCheck = checkQueueSpace(player, 1);

            if (!spaceCheck.hasSpace) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **Queue is Full!**\n\n` +
                            `The queue has reached its maximum capacity of **50 songs**.\n\n` +
                            `Current queue: \`${spaceCheck.current}/50\` songs\n\n` +
                            `-# Please wait for some songs to finish or use \`/clear\` to clear the queue.`
                        )
                    );
                return interaction.editReply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2
                });
            }

            player.queue.add(track);

            if (!player.isPlaying && !player.isPaused && player.isConnected) await player.play();

            // Save queue data using unified system
            saveQueue(guild.id, player);

            // Get position in queue (current queue length before adding)
            const position = player.queue.length;

            const message = formatTrackAddedMessage(
                track,
                position,
                interaction.user.username
            );

            const container = new ContainerBuilder().setAccentColor(0x8376ff);

            // Add thumbnail accessory on the right side if available
            const artworkUrl = track?.info?.artworkUrl || track?.info?.image;
            const trackTitle = track?.info?.title || 'Track';

            if (artworkUrl) {
                try {
                    // Create section with text and thumbnail
                    const section = new SectionBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(message))
                        .setThumbnailAccessory(
                            new ThumbnailBuilder()
                                .setDescription(trackTitle)
                                .setURL(artworkUrl)
                        );
                    container.addSectionComponents(section);
                } catch (e) {
                    // If thumbnail fails, use text only
                    console.error('Failed to add section with thumbnail:', e);
                    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(message));
                }
            } else {
                // No artwork, just add text
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(message));
            }

            return interaction.editReply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        }
    },
};
