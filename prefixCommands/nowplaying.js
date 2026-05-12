const { ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');

module.exports = {
    name: 'nowplaying',
    async execute(message, args) {
        const { client, member, guild } = message;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const player = client.poru.players.get(guild.id);
        
        if (!player || !player.currentTrack) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const track = player.currentTrack;
        
        // Remove emojis from title and author to prevent markdown breaking
        const removeEmojis = (text) => {
            if (!text) return text;
            return text.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]|[\u{FE00}-\u{FE0F}]/gu, '').trim();
        };
        
        const getSourceEmoji = () => {
            const uri = track.info.uri || '';
            if (uri.includes('spotify.com')) return emojis.spotify;
            if (uri.includes('youtube.com') || uri.includes('youtu.be')) return emojis.youtube;
            if (uri.includes('soundcloud.com')) return emojis.soundcloud;
            if (uri.includes('apple.com')) return emojis.apple;
            return emojis.music;
        };

        const formatDuration = (ms) => {
            if (!ms || ms === 0) return '0:00';
            const totalSeconds = Math.floor(ms / 1000);
            const minutes = Math.floor(totalSeconds / 60);
            const seconds = totalSeconds % 60;
            return `${minutes}m ${seconds}s`;
        };

        const sourceEmoji = getSourceEmoji();
        const duration = formatDuration(track.info.length);
        const requester = track.info.requester?.username || 'Unknown';
        const queueLength = player.queue.length || 0;
        const autoplayStatus = player.autoplayEnabled ? 'On' : 'Off';
        const volumeLevel = player.volume || 100;
        
        const cleanTitle = removeEmojis(track.info.title);
        const cleanAuthor = removeEmojis(track.info.author);

        const nowPlayingText = `### ${sourceEmoji} Now Playing\n\n**[${cleanTitle}](${track.info.uri})** by **${cleanAuthor}**\n\n-# Duration: \`${duration}\` • requested by: \`${requester}\``;

        const container = new ContainerBuilder();

        // Get thumbnail with fallbacks
        const { getTrackThumbnail } = require('../helpers/thumbnailResolver');
        const artworkUrl = getTrackThumbnail(track);
        
        if (artworkUrl) {
            try {
                const section = new SectionBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(nowPlayingText))
                    .setThumbnailAccessory(
                        new ThumbnailBuilder()
                            .setDescription(track.info.title || 'Track')
                            .setURL(artworkUrl)
                    );
                container.addSectionComponents(section);
            } catch (e) {
                console.error('Failed to add section with thumbnail:', e);
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(nowPlayingText));
            }
        } else {
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(nowPlayingText));
        }

        container
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Volume: \`${volumeLevel}%\` • Queue: \`${queueLength}\` songs • Autoplay: \`${autoplayStatus}\``)
            );

        return message.reply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
        });
    },
};
