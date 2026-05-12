const { ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { formatDuration } = require('../helpers/musicHelpers');
const { formatTrackAddedMessage, formatPlaylistAddedMessage } = require('../helpers/nowPlayingFormatter');
const config = require('../config');
const emojis = require('../emojis.json');

module.exports = {
    name: 'play',
    async execute(message, args) {
        const { client, member, guild, channel } = message;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel to play music!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const query = args.join(' ');
        if (!query) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} Please provide a song name or URL!\n\nExample: \`@${client.user.username} p song name\``));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        if (query.toLowerCase().includes('spotify') && (!config.SPOTIFY.CLIENT_ID || !config.SPOTIFY.CLIENT_SECRET)) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} Spotify is not configured by the bot owner.`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        let res;
        try {
            res = await client.poru.resolve({ query, requester: message.author });
        } catch (e) {
            console.error('Poru resolve error:', e);
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} Failed to search: ${e?.message || 'Unknown error'}`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const isSpotifyPlaylist = /^https?:\/\/open\.spotify\.com\/playlist\/[a-zA-Z0-9]+/i.test(query.trim());
        if (isSpotifyPlaylist) {
            if (!res || res.loadType !== 'PLAYLIST_LOADED' || !Array.isArray(res.tracks) || res.tracks.length === 0) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No results found or invalid playlist.`));
                return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
            }

            const player = client.poru.createConnection({
                guildId: guild.id,
                voiceChannel: member.voice.channel.id,
                textChannel: channel.id,
                deaf: true,
            });

            if (player.autoplayEnabled === undefined) player.autoplayEnabled = false;

            const MAX_QUEUE_SIZE = 50;
            let addedCount = 0;
            let skippedCount = 0;

            for (const track of res.tracks) {
                if (player.queue.length >= MAX_QUEUE_SIZE) {
                    skippedCount++;
                    continue;
                }
                track.info.requester = message.author;
                player.queue.add(track);
                addedCount++;
            }

            if (addedCount === 0) {
                const errorContainer = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} **Queue is Full!**\n\nThe queue has reached its maximum capacity of ${MAX_QUEUE_SIZE} songs.\n\nPlease wait for some songs to finish or use \`/clear\` to clear the queue.`));
                return message.reply({ components: [errorContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
            }

            if (skippedCount > 0) {
                const warningContainer = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} Queue limit reached! Added ${addedCount} songs, skipped ${skippedCount} songs. Maximum queue size is ${MAX_QUEUE_SIZE}.`));
                await message.channel.send({ components: [warningContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
            }

            if (!player.isPlaying && !player.isPaused && player.isConnected) player.play();

            const addedTracks = res.tracks.slice(0, addedCount);
            const totalDuration = addedTracks.reduce((acc, track) => acc + (track.info.length || 0), 0);
            const formattedDuration = formatDuration(totalDuration);
            
            const msg = formatPlaylistAddedMessage(
                addedCount,
                res.playlistInfo?.name || 'Spotify Playlist',
                query,
                message.author.username,
                formattedDuration,
                'spotify'
            );

            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(msg));
            
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        if (res.loadType === 'search') {
            const filteredTracks = res.tracks.filter((track) => !track.info.isStream && track.info.length > 70000 && track.info.length <= 600000);
            if (!filteredTracks.length) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No results found (filtered out shorts).`));
                return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
            }
            res.tracks = filteredTracks;
        }

        if (res.loadType === 'error') {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} Failed to load: ${res.exception?.message || 'Unknown error'}`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        if (res.loadType === 'empty') {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No results found.`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const player = client.poru.createConnection({
            guildId: guild.id,
            voiceChannel: member.voice.channel.id,
            textChannel: channel.id,
            deaf: true,
        });

        if (player.autoplayEnabled === undefined) player.autoplayEnabled = false;

        // Delete and recreate the Now Playing message if song is currently playing
        if (player.isPlaying && player.currentTrack && player.nowPlayingMessage && player.nowPlayingMessage.deletable) {
            try {
                await player.nowPlayingMessage.delete().catch(() => {});
                player.nowPlayingMessage = null;
                
                if (player.updateInterval) {
                    clearInterval(player.updateInterval);
                    player.updateInterval = null;
                }
                
                if (player.queueCheckInterval) {
                    clearInterval(player.queueCheckInterval);
                    player.queueCheckInterval = null;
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
                track.info.requester = message.author;
                player.queue.add(track);
                addedCount++;
            }

            if (addedCount === 0) {
                const errorContainer = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} **Queue is Full!**\n\nThe queue has reached its maximum capacity of ${MAX_QUEUE_SIZE} songs.\n\nPlease wait for some songs to finish or use \`/clear\` to clear the queue.`));
                return message.reply({ components: [errorContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
            }

            if (skippedCount > 0) {
                const warningContainer = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} Queue limit reached! Added ${addedCount} songs, skipped ${skippedCount} songs. Maximum queue size is ${MAX_QUEUE_SIZE}.`));
                await message.channel.send({ components: [warningContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
            }

            if (!player.isPlaying && !player.isPaused && player.isConnected) player.play();

            const addedTracks = res.tracks.slice(0, addedCount);
            const totalDuration = addedTracks.reduce((acc, track) => acc + (track.info.length || 0), 0);
            const formattedDuration = formatDuration(totalDuration);
            
            let source = 'youtube';
            if (query.includes('spotify')) source = 'spotify';
            else if (query.includes('soundcloud')) source = 'soundcloud';
            
            const msg = formatPlaylistAddedMessage(
                addedCount,
                res.playlistInfo?.name || 'Playlist',
                query,
                message.author.username,
                formattedDuration,
                source
            );

            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(msg));

            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        } else {
            const MAX_QUEUE_SIZE = 50;
            
            if (player.queue.length >= MAX_QUEUE_SIZE) {
                const errorContainer = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} Queue is full! Maximum queue size is ${MAX_QUEUE_SIZE} songs. Please wait for some songs to finish or use \`/clear\` to clear the queue.`));
                return message.reply({ components: [errorContainer], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
            }
            
            const track = res.tracks[0];
            track.info.requester = message.author;
            player.queue.add(track);

            if (!player.isPlaying && !player.isPaused && player.isConnected) player.play();

            const position = player.queue.length;
            
            const msg = formatTrackAddedMessage(
                track,
                position,
                message.author.username
            );

            const container = new ContainerBuilder();
            
            const section = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(msg));
            
            const artworkUrl = track.info.artworkUrl || track.info.image;
            if (artworkUrl) {
                try {
                    section.setThumbnailAccessory(
                        new ThumbnailBuilder()
                            .setDescription(track.info.title || 'Track')
                            .setURL(artworkUrl)
                    );
                } catch (e) {
                    console.error('Failed to add thumbnail:', e);
                }
            }
            
            container.addSectionComponents(section);

            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }
    },
};
