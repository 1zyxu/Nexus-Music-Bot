const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { customFilter } = require('poru');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('resetfilter')
        .setDescription('Remove all audio effects and return to normal sound'),
    
    async execute(interaction) {
        const { client, member, guild } = interaction;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        const player = client.poru.players.get(guild.id);
        if (!player) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        try {
            if (!(player.filters instanceof customFilter)) {
                player.filters = new customFilter(player);
            }

            // Clear all filters immediately
            player.filters.clearFilters();
            
            // Reset individual filters safely
            if (typeof player.filters.setEqualizer === 'function') {
                player.filters.setEqualizer([]);
            }
            if (typeof player.filters.setTimescale === 'function') {
                player.filters.setTimescale({});
            }
            if (typeof player.filters.setRotation === 'function') {
                player.filters.setRotation({});
            }
            if (typeof player.filters.setTremolo === 'function') {
                player.filters.setTremolo({});
            }
            if (typeof player.filters.setVibrato === 'function') {
                player.filters.setVibrato({});
            }
            
            await player.filters.updateFilters();
        } catch (error) {
            console.error('Reset filter error:', error);
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} **Failed to reset filters**\n\n-# ${error.message}`)
                );
            return interaction.reply({
                components: [container],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`${emojis.success} **Audio Filters Cleared!**\n\nAll effects have been removed. Music is now playing with normal audio quality.`)
            );
        
        await interaction.reply({
            components: [container],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    },
};
