const { 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    TextDisplayBuilder,
    ContainerBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    MessageFlags,
    ComponentType
} = require('discord.js');
const emojis = require('../emojis.json');

/**
 * Delete and recreate the Now Playing message with updated queue info
 * @param {Object} player - The music player
 * @param {Object} client - The Discord client
 */
async function recreateNowPlayingMessage(player, client) {
    if (!player || !player.currentTrack) {
        return;
    }
    
    try {
        const channel = client.channels.cache.get(player.textChannel);
        if (!channel) return;
        
        // Delete the old Now Playing message
        if (player.nowPlayingMessage) {
            try {
                if (player.nowPlayingMessage.deletable) {
                    await player.nowPlayingMessage.delete();
                }
            } catch (e) {
                // Message might already be deleted
            }
            player.nowPlayingMessage = null;
        }
        
        // Stop existing button collector
        if (player.buttonCollector) {
            try {
                player.buttonCollector.stop('recreate');
            } catch (e) {}
            player.buttonCollector = null;
        }
        
        // Remove emojis from title and author
        const removeEmojis = (text) => {
            if (!text) return text;
            return text.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]|[\u{FE00}-\u{FE0F}]/gu, '').trim();
        };
        
        const track = player.currentTrack;
        const cleanTitle = removeEmojis(track.info.title);
        const cleanAuthor = removeEmojis(track.info.author);
        
        // Get source emoji
        const uri = track.info.uri || '';
        let sourceEmoji = emojis.youtube;
        if (uri.includes('spotify.com')) sourceEmoji = emojis.spotify;
        else if (uri.includes('soundcloud.com')) sourceEmoji = emojis.soundcloud;
        else if (uri.includes('apple.com')) sourceEmoji = emojis.apple;
        
        // Format duration
        const formatDuration = (ms) => {
            if (!ms || ms === 0) return '0:00';
            const totalSeconds = Math.floor(ms / 1000);
            const minutes = Math.floor(totalSeconds / 60);
            const seconds = totalSeconds % 60;
            return `${minutes}m ${seconds}s`;
        };
        
        const duration = formatDuration(track.info.length);
        const requester = track.info.requester?.username || 'Unknown';
        const queueLength = player.queue?.length || 0;
        const autoplayStatus = player.autoplayEnabled ? 'On' : 'Off';
        const volumeLevel = player.volume || 100;
        
        const nowPlayingText = `### ${sourceEmoji} Now Playing\n\n**[${cleanTitle}](${track.info.uri})** by **${cleanAuthor}**\n\n-# Duration: \`${duration}\` • requested by: \`${requester}\``;
        
        // Create buttons
        const queueEmpty = !player.queue || player.queue.length === 0;
        const loopMode = (player.loop === 'TRACK' || player.loop === 'QUEUE') ? 1 : 0;
        const loopLabel = loopMode === 1 ? 'Loop ON' : 'Loop OFF';
        
        const controlButtonRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('music_pause_resume')
                .setLabel(player.isPaused ? 'Resume' : 'Pause')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(false),
            new ButtonBuilder()
                .setCustomId('music_skip')
                .setLabel('Skip')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(queueEmpty),
            new ButtonBuilder()
                .setCustomId('music_loop')
                .setLabel(loopLabel)
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(false),
            new ButtonBuilder()
                .setCustomId('music_shuffle')
                .setLabel('Shuffle')
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(queueEmpty),
            new ButtonBuilder()
                .setCustomId('music_stop')
                .setLabel('Stop')
                .setStyle(ButtonStyle.Danger)
                .setDisabled(false)
        );
        
        // Create container
        const container = new ContainerBuilder();
        
        // Add thumbnail if available - with fallbacks
        let artworkUrl = track.info.artworkUrl || track.pluginInfo?.artworkUrl || track.info.image || track.info.thumbnail;
        
        // Generate YouTube thumbnail if not available
        if (!artworkUrl && track.info.identifier && track.info.sourceName === 'youtube') {
            artworkUrl = `https://img.youtube.com/vi/${track.info.identifier}/maxresdefault.jpg`;
            console.log(`[Thumbnail] Generated YouTube thumbnail for update: ${artworkUrl}`);
        }
        
        // Generate Spotify thumbnail if not available
        if (!artworkUrl && track.info.uri && track.info.uri.includes('spotify')) {
            // Try alternative Spotify artwork sources
            if (track.pluginInfo?.albumArt) {
                artworkUrl = track.pluginInfo.albumArt;
                console.log(`[Thumbnail] Using Spotify albumArt for update: ${artworkUrl}`);
            } else if (track.pluginInfo?.thumbnail) {
                artworkUrl = track.pluginInfo.thumbnail;
                console.log(`[Thumbnail] Using Spotify thumbnail for update: ${artworkUrl}`);
            } else {
                console.log(`[Spotify] Update: Track without artwork - ${track.info.title}`);
            }
        }
        
        const trackTitle = track.info.title || 'Track';
        
        if (artworkUrl) {
            try {
                // Create section with text and thumbnail together
                const section = new SectionBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(nowPlayingText))
                    .setThumbnailAccessory(
                        new ThumbnailBuilder()
                            .setDescription(trackTitle)
                            .setURL(artworkUrl)
                    );
                container.addSectionComponents(section);
            } catch (e) {
                console.error('Failed to add section with thumbnail:', e);
                // Fallback to text only
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(nowPlayingText));
            }
        } else {
            // No artwork, just add text
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(nowPlayingText));
        }
        
        container
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Volume: \`${volumeLevel}%\` • Queue: \`${queueLength}\` songs • Autoplay: \`${autoplayStatus}\``)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
        
        // Send new message
        const messageOptions = {
            components: [container, controlButtonRow],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
        };
        
        const message = await channel.send(messageOptions);
        player.nowPlayingMessage = message;
        
        console.log(`\x1b[32m[Update Now Playing]\x1b[0m Recreated Now Playing message for: ${cleanTitle}`);
        
        // Set up button collector with proper event handling
        const filter = (i) => i.isButton() && i.message.id === message.id && i.guildId === player.guildId && i.customId.startsWith('music_');
        const collector = message.createMessageComponentCollector({
            componentType: ComponentType.Button,
            filter,
        });
        player.buttonCollector = collector;
        
        // Import button handler from music events
        const { setupButtonHandlers } = require('../music/buttonHandlers');
        if (setupButtonHandlers) {
            setupButtonHandlers(collector, player, client);
        }
        
    } catch (error) {
        console.error('\x1b[31m[Update Now Playing]\x1b[0m Failed to recreate now playing message:', error.message);
    }
}

/**
 * Update the Now Playing message queue count immediately (legacy function)
 * @param {Object} player - The music player
 */
async function updateNowPlayingQueue(player) {
    // This function is deprecated, kept for backwards compatibility
    console.log('\x1b[33m[Update Now Playing]\x1b[0m updateNowPlayingQueue called (deprecated)');
}

module.exports = { recreateNowPlayingMessage, updateNowPlayingQueue };
