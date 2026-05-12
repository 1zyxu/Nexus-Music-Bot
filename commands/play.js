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

            // Handle Spotify URLs
            if (focusedValue.toLowerCase().includes('spotify.com')) {
                const truncatedUrl = focusedValue.length > 90 ? focusedValue.slice(0, 87) + '...' : focusedValue;
                const truncatedValue = focusedValue.length > 100 ? focusedValue.slice(0, 100) : focusedValue;
                return interaction.respond([{ 
                    name: truncatedUrl, 
                    value: truncatedValue 
                }]);
            }
            
            // Handle YouTube URLs
            if (focusedValue.toLowerCase().includes('youtube.com') || focusedValue.toLowerCase().includes('youtu.be')) {
                const truncatedUrl = focusedValue.length > 90 ? focusedValue.slice(0, 87) + '...' : focusedValue;
                const truncatedValue = focusedValue.length > 100 ? focusedValue.slice(0, 100) : focusedValue;
                return interaction.respond([{ 
                    name: truncatedUrl, 
                    value: truncatedValue 
                }]);
            }
            
            // Handle Apple Music URLs
            if (focusedValue.toLowerCase().includes('music.apple.com')) {
                const truncatedUrl = focusedValue.length > 90 ? focusedValue.slice(0, 87) + '...' : focusedValue;
                const truncatedValue = focusedValue.length > 100 ? focusedValue.slice(0, 100) : focusedValue;
                return interaction.respond([{ 
                    name: truncatedUrl, 
                    value: truncatedValue 
                }]);
            }
            
            // Handle SoundCloud URLs
            if (focusedValue.toLowerCase().includes('soundcloud.com')) {
                const truncatedUrl = focusedValue.length > 90 ? focusedValue.slice(0, 87) + '...' : focusedValue;
                const truncatedValue = focusedValue.length > 100 ? focusedValue.slice(0, 100) : focusedValue;
                return interaction.respond([{ 
                    name: truncatedUrl, 
                    value: truncatedValue 
                }]);
            }
            
            // Handle other URLs
            if (/^https?:\/\//.test(focusedValue)) {
                const truncatedUrl = focusedValue.length > 90 ? focusedValue.slice(0, 87) + '...' : focusedValue;
                const truncatedValue = focusedValue.length > 100 ? focusedValue.slice(0, 100) : focusedValue;
                return interaction.respond([{ 
                    name: truncatedUrl, 
                    value: truncatedValue 
                }]);
            }

            // Check if Lavalink is ready
            if (!client.poru || !client.poru.nodes || client.poru.nodes.size === 0) {
                return interaction.respond([{ 
                    name: 'Music system is starting up, please wait...', 
                    value: focusedValue 
                }]);
            }

            // Check if resolve function exists
            if (typeof client.poru.resolve !== 'function') {
                return interaction.respond([{ 
                    name: 'Music system initializing...', 
                    value: focusedValue 
                }]);
            }

            // Initialize cache
            if (!client._musicAutocompleteCache) {
                client._musicAutocompleteCache = new Map();
            }
            const searchCache = client._musicAutocompleteCache;

            // Check cache
            if (searchCache.has(focusedValue)) {
                return interaction.respond(searchCache.get(focusedValue));
            }

            // Improved single-platform search for better relevance
            try {
                // Use YouTube Music search for better music results
                const res = await client.poru.resolve({ 
                    query: focusedValue, 
                    source: 'ytmsearch', // YouTube Music for better music-specific results
                    requester: interaction.user 
                }).catch(() => null);

                if (!res || !res.tracks || res.tracks.length === 0) {
                    return interaction.respond([{ 
                        name: `No results found for: ${focusedValue.slice(0, 75)}`, 
                        value: focusedValue 
                    }]);
                }

                const allChoices = [];
                const seenTitles = new Set(); // Track unique titles to avoid duplicates
                
                // Process tracks with deduplication
                for (const track of res.tracks) {
                    // Filter out tracks longer than 10 minutes (600000ms) or shorter than 30 seconds
                    if (track.info.length > 600000 || track.info.length < 30000) continue;
                    
                    // Normalize title for duplicate detection
                    const normalizedTitle = track.info.title
                        .toLowerCase()
                        .replace(/\s*\(.*?\)\s*/g, '') // Remove parentheses content
                        .replace(/\s*\[.*?\]\s*/g, '') // Remove brackets content
                        .replace(/official|video|audio|lyric|lyrics|music|hd|hq|4k/gi, '')
                        .replace(/\s+/g, ' ')
                        .trim();
                    
                    // Skip if we've seen this title before
                    if (seenTitles.has(normalizedTitle)) continue;
                    seenTitles.add(normalizedTitle);
                    
                    let valueUri = track.info.uri;
                    
                    // Truncate URI to max 100 characters
                    if (valueUri.length > 100) {
                        if (valueUri.includes('youtube.com/watch?v=')) {
                            const videoId = valueUri.match(/v=([^&]+)/)?.[1];
                            valueUri = videoId ? `https://youtu.be/${videoId}` : valueUri.slice(0, 100);
                        } else if (valueUri.includes('youtu.be/')) {
                            valueUri = valueUri.split('?')[0].slice(0, 100);
                        } else {
                            valueUri = valueUri.slice(0, 100);
                        }
                    }
                    
                    // Clean up title - remove excessive info
                    let cleanTitle = track.info.title
                        .replace(/\s*\(Official.*?\)/gi, '')
                        .replace(/\s*\[Official.*?\]/gi, '')
                        .replace(/\s*-\s*Official.*$/gi, '')
                        .replace(/\s{2,}/g, ' ')
                        .trim();
                    
                    // Add artist if available and not already in title
                    if (track.info.author && !cleanTitle.toLowerCase().includes(track.info.author.toLowerCase())) {
                        cleanTitle = `${track.info.author} - ${cleanTitle}`;
                    }
                    
                    // Truncate to fit Discord's limit
                    if (cleanTitle.length > 100) {
                        cleanTitle = cleanTitle.slice(0, 97) + '…';
                    }
                    
                    allChoices.push({
                        name: cleanTitle,
                        value: valueUri
                    });
                    
                    // Limit to 25 results
                    if (allChoices.length >= 25) break;
                }

                if (allChoices.length === 0) {
                    return interaction.respond([{ 
                        name: `No suitable results found for: ${focusedValue.slice(0, 75)}`, 
                        value: focusedValue 
                    }]);
                }

                // Already limited to 25 choices above
                const finalChoices = allChoices.slice(0, 25);
                searchCache.set(focusedValue, finalChoices);
                return interaction.respond(finalChoices);
            } catch (error) {
                return interaction.respond([{ 
                    name: `Search error, try again`, 
                    value: focusedValue 
                }]);
            }
        } catch (error) {
            // Silently fail - interaction may have expired
            return;
        }
    },

    async execute(interaction) {
        const { client, member, guild, options, channel } = interaction;
        
        // Initialize Spotify resolver if not already done
        if (!spotifyResolver) {
            spotifyResolver = new SpotifyResolver(client);
        }
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel to play music!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }

        await interaction.deferReply();
        const query = options.getString('search');

        if (query.toLowerCase().includes('spotify') && (!config.SPOTIFY.CLIENT_ID || !config.SPOTIFY.CLIENT_SECRET)) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} Spotify is not configured by the bot owner.`)
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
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
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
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
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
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
                console.warn('[Play] Player not ready, but continuing anyway');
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
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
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
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }

            if (!player.isPlaying && !player.isPaused && player.isConnected) player.play();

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
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }

        if (res.loadType === 'search') {
            const filteredTracks = res.tracks.filter((track) => !track.info.isStream && track.info.length > 70000 && track.info.length <= 600000);
            if (!filteredTracks.length) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.error} No results found (filtered out shorts).`)
                    );
                return interaction.editReply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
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
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }

        if (res.loadType === 'empty') {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No results found.`)
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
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
            console.warn('[Play] Player not ready, but continuing anyway');
        }

        // Delete and recreate the Now Playing message if song is currently playing
        if (player.isPlaying && player.currentTrack && player.nowPlayingMessage && player.nowPlayingMessage.deletable) {
            try {
                await player.nowPlayingMessage.delete().catch(() => {});
                player.nowPlayingMessage = null;
                
                if (player.updateInterval) {
                    clearInterval(player.updateInterval);
                    player.updateInterval = null;
                }
                
                if (player.buttonCollector) {
                    try {
                        player.buttonCollector.stop('recreate');
                    } catch (e) {}
                    player.buttonCollector = null;
                }
                
                // Recreate the Now Playing message using the helper
                const { recreateNowPlayingMessage } = require('../helpers/updateNowPlaying');
                await recreateNowPlayingMessage(player, client);
            } catch (e) {
                console.error('Could not recreate now playing message:', e);
            }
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
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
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
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }

            if (!player.isPlaying && !player.isPaused && player.isConnected) player.play();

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
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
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
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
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
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }
            
            player.queue.add(track);

            if (!player.isPlaying && !player.isPaused && player.isConnected) player.play();
            
            // Save queue data using unified system
            saveQueue(guild.id, player);

            // Get position in queue (current queue length before adding)
            const position = player.queue.length;
            
            const message = formatTrackAddedMessage(
                track,
                position,
                interaction.user.username
            );

            const container = new ContainerBuilder();
            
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
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }
    },
};


