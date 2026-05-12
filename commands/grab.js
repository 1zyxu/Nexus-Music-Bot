const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');
const { formatDuration } = require('../helpers/musicHelpers');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('grab')
        .setDescription('Save the current song to your DMs'),
    
    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guildId);
        
        if (!player || !player.currentTrack) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        const track = player.currentTrack;
        
        // Get source emoji
        const getSourceEmoji = () => {
            const uri = track.info.uri || '';
            if (uri.includes('spotify.com')) return emojis.spotify;
            if (uri.includes('youtube.com') || uri.includes('youtu.be')) return emojis.youtube;
            if (uri.includes('soundcloud.com')) return emojis.soundcloud;
            if (uri.includes('apple.com')) return emojis.apple;
            return emojis.music;
        };

        const sourceEmoji = getSourceEmoji();
        const duration = formatDuration(track.info.length);
        
        // Create DM message
        const dmContainer = new ContainerBuilder();
        
        const dmSection = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `### ${emojis.music} Song Saved from ${interaction.guild.name}\n\n` +
                    `${sourceEmoji} **[${track.info.title}](${track.info.uri})**\n` +
                    `By: **${track.info.author}**\n\n` +
                    `-# Duration: \`${duration}\``
                )
            );
        
        // Add thumbnail if available
        const artworkUrl = track.info.artworkUrl || track.info.image;
        if (artworkUrl) {
            try {
                dmSection.setThumbnailAccessory(
                    new ThumbnailBuilder()
                        .setDescription(track.info.title || 'Track')
                        .setURL(artworkUrl)
                );
            } catch (e) {
                console.error('Failed to add thumbnail:', e);
            }
        }
        
        dmContainer
            .addSectionComponents(dmSection)
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Saved on: <t:${Math.floor(Date.now() / 1000)}:F>`)
            );

        // Try to send DM
        try {
            await interaction.user.send({
                components: [dmContainer],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
            
            const successContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.success} **Song saved!**\n\n` +
                        `I've sent **${track.info.title}** to your DMs.`
                    )
                );
            
            return interaction.reply({ 
                components: [successContainer], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        } catch (error) {
            const errorContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Cannot send DM!**\n\n` +
                        `Please enable DMs from server members in your privacy settings.`
                    )
                );
            
            return interaction.reply({ 
                components: [errorContainer], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }
    },
};

