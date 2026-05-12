const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { customFilter } = require('poru');
const emojis = require('../emojis.json');
const { PREMIUM_STUDIO_EQ, VOLUME_LIMITS } = require('../helpers/audioConstants');
const { validateVolume } = require('../helpers/volumeProtection');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('slowed')
        .setDescription('Toggle Slowed + Reverb filter for a relaxed vibe'),
    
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
            const isEnabled = player._activeFilters.slowed;
            
            if (isEnabled) {
                // Disable slowed and restore Premium Studio EQ
                delete player._activeFilters.slowed;
                player.filters.clearFilters();
                
                if (typeof player.filters.setEqualizer === 'function') {
                    player.filters.setEqualizer(PREMIUM_STUDIO_EQ);
                }
                
                await player.filters.updateFilters();
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.success} **Slowed + Reverb** filter has been **disabled**.\n\n-# Restored to premium audio quality.`)
                    );
                return interaction.editReply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                });
            } else {
                // Enable SLOWED + REVERB (Heavenly / Darkpool)
                player._activeFilters.slowed = true;
                player.filters.clearFilters();
                
                if (typeof player.filters.setTimescale === 'function') {
                    player.filters.setTimescale({ speed: 0.78, pitch: 0.78, rate: 1.0 });
                }
                
                // Reduced reverb settings to prevent audio muddiness
                if (typeof player.filters.setReverb === 'function') {
                    player.filters.setReverb({
                        decays: 2.5,
                        density: 0.6,
                        diffusion: 0.5,
                        gain: 0.2,
                        highCut: 8000,
                        lowCut: 100
                    });
                }
                
                // Gentle warm EQ for slowed — slight bass warmth, no aggressive boosts
                if (typeof player.filters.setEqualizer === 'function') {
                    player.filters.setEqualizer([
                        { band: 0,  gain:  0.03 },
                        { band: 1,  gain:  0.04 },
                        { band: 2,  gain:  0.03 },
                        { band: 3,  gain:  0.02 },
                        { band: 4,  gain:  0.00 },
                        { band: 5,  gain:  0.00 },
                        { band: 6,  gain:  0.00 },
                        { band: 7,  gain:  0.01 },
                        { band: 8,  gain:  0.02 },
                        { band: 9,  gain:  0.03 },
                        { band: 10, gain:  0.03 },
                        { band: 11, gain:  0.02 },
                        { band: 12, gain:  0.02 },
                        { band: 13, gain:  0.01 },
                        { band: 14, gain:  0.01 }
                    ]);
                }
                
                // Only cap volume if above safe limit
                const currentVol = player.volume || 100;
                if (currentVol > VOLUME_LIMITS.SLOWED) {
                    player.setVolume(VOLUME_LIMITS.SLOWED);
                }
                
                // Clear conflicting states
                player._voiceMod = 'none';
                player._surroundProfile = 'none';
                
                await player.filters.updateFilters();
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`**Slowed + Reverb Enabled**\n\nRelaxed tempo with atmospheric reverb.\n\n-# Volume: ${player.volume}%`)
                    );
                return interaction.editReply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                });
            }
        } catch (error) {
            console.error('Slowed filter error:', error);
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
