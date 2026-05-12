const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { customFilter } = require('poru');
const emojis = require('../emojis.json');
const { PREMIUM_STUDIO_EQ } = require('../helpers/audioConstants');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('chipmunk')
        .setDescription('Toggle chipmunk voice effect (high-pitched and fast)'),
    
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

        if (member.voice.channel.id !== player.voiceChannel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You must be in the same voice channel as the bot!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }

        await interaction.deferReply();

        try {
            if (!(player.filters instanceof customFilter)) {
                player.filters = new customFilter(player);
            }

            if (!player._activeFilters) player._activeFilters = {};
            const isEnabled = player._activeFilters.chipmunk;
            
            if (isEnabled) {
                // Disable chipmunk and restore Premium Studio EQ
                delete player._activeFilters.chipmunk;
                player.filters.clearFilters();
                
                if (typeof player.filters.setEqualizer === 'function') {
                    player.filters.setEqualizer(PREMIUM_STUDIO_EQ);
                }
                
                await player.filters.updateFilters();
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.success} **Chipmunk** filter has been **disabled**.\n\n-# Restored to premium audio quality.`)
                    );
                return interaction.editReply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                });
            } else {
                // Enable Chipmunk
                player._activeFilters.chipmunk = true;
                player.filters.clearFilters();
                
                if (typeof player.filters.setTimescale === 'function') {
                    player.filters.setTimescale({ speed: 1.5, pitch: 1.5, rate: 1.0 });
                }
                
                // Use flat EQ to prevent clipping
                if (typeof player.filters.setEqualizer === 'function') {
                    player.filters.setEqualizer(PREMIUM_STUDIO_EQ);
                }
                
                await player.filters.updateFilters();
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`🐿️ **Chipmunk Voice Enabled**\n\nHigh-pitched, fast playback for a fun effect!`)
                    );
                return interaction.editReply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                });
            }
        } catch (error) {
            console.error('Chipmunk filter error:', error);
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} Failed to apply filter: ${error.message}\n\n-# Please try again or contact support.`)
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }
    },
};
