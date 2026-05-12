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
                
                // Use flat EQ to prevent clipping
                if (typeof player.filters.setEqualizer === 'function') {
                    player.filters.setEqualizer(PREMIUM_STUDIO_EQ);
                }
                
                // Validate and set volume
                const volumeValidation = validateVolume(VOLUME_LIMITS.SLOWED);
                player.setVolume(volumeValidation.volume);
                
                await player.filters.updateFilters();
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.moon} **Slowed + Reverb Enabled**\n\nRelaxed tempo with atmospheric reverb. Volume set to ${volumeValidation.volume}%.`)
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
