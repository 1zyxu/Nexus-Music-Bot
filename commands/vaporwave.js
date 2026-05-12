const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { customFilter } = require('poru');
const emojis = require('../emojis.json');
const { PREMIUM_STUDIO_EQ } = require('../helpers/audioConstants');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('vaporwave')
        .setDescription('Toggle vaporwave effect (slowed down with dreamy vibes)'),
    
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
            const isEnabled = player._activeFilters.vaporwave;
            
            if (isEnabled) {
                // Disable vaporwave and restore Premium Studio EQ
                delete player._activeFilters.vaporwave;
                player.filters.clearFilters();
                
                if (typeof player.filters.setEqualizer === 'function') {
                    player.filters.setEqualizer(PREMIUM_STUDIO_EQ);
                }
                
                await player.filters.updateFilters();
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.success} **Vaporwave** filter has been **disabled**.\n\n-# Restored to premium audio quality.`)
                    );
                return interaction.editReply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                });
            } else {
                // Enable Vaporwave
                player._activeFilters.vaporwave = true;
                player.filters.clearFilters();
                
                if (typeof player.filters.setTimescale === 'function') {
                    player.filters.setTimescale({ speed: 0.8, pitch: 0.8, rate: 1.0 });
                }
                
                // Apply subtle EQ for dreamy effect
                if (typeof player.filters.setEqualizer === 'function') {
                    player.filters.setEqualizer([
                        { band: 0, gain: 0.05 },
                        { band: 1, gain: 0.05 },
                        { band: 2, gain: 0.03 },
                        { band: 8, gain: -0.05 },
                        { band: 9, gain: -0.05 },
                        { band: 10, gain: -0.08 },
                        { band: 11, gain: -0.08 },
                        { band: 12, gain: -0.10 },
                        { band: 13, gain: -0.10 },
                    ]);
                }
                
                // Clear conflicting states
                player._voiceMod = 'none';
                player._surroundProfile = 'none';
                
                await player.filters.updateFilters();
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`**Vaporwave Enabled**\n\nSlowed down with dreamy, nostalgic vibes.`)
                    );
                return interaction.editReply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                });
            }
        } catch (error) {
            console.error('Vaporwave filter error:', error);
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
