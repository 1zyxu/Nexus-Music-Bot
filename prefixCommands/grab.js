const { ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');

module.exports = {
    name: 'grab',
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

        const sourceEmoji = getSourceEmoji();
        const cleanTitle = removeEmojis(track.info.title);
        const cleanAuthor = removeEmojis(track.info.author);

        try {
            const dmContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### ${sourceEmoji} Saved Track`)
                );

            // Get thumbnail with fallbacks
            const { getTrackThumbnail } = require('../helpers/thumbnailResolver');
            const artworkUrl = getTrackThumbnail(track);
            
            const messageText = `**[${cleanTitle}](${track.info.uri})**\n` +
                `by **${cleanAuthor}**\n\n` +
                `-# Saved from **${guild.name}**`;
            
            if (artworkUrl) {
                try {
                    const section = new SectionBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(messageText))
                        .setThumbnailAccessory(
                            new ThumbnailBuilder()
                                .setDescription(track.info.title || 'Track')
                                .setURL(artworkUrl)
                        );
                    dmContainer.addSectionComponents(section);
                } catch (e) {
                    console.error('Failed to add section with thumbnail:', e);
                    dmContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(messageText));
                }
            } else {
                dmContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(messageText));
            }

            await message.author.send({ 
                components: [dmContainer], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });

            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.success} Sent **${cleanTitle}** to your DMs!`)
                );
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        } catch (error) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} I couldn't send you a DM! Please enable DMs from server members.`)
                );
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }
    },
};
