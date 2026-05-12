const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { customFilter } = require('poru');
const emojis = require('../emojis.json');
const { PREMIUM_STUDIO_EQ, BASS_BOOST_EQ, VOLUME_LIMITS } = require('../helpers/audioConstants');
const { validateVolume } = require('../helpers/volumeProtection');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('bassboost')
        .setDescription('Toggle premium bass boost filter for powerful low-frequency sound'),
    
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
        if (!player || !player.isConnected) {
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
            const isEnabled = player._activeFilters.bassboost;
            
            if (isEnabled) {
                delete player._activeFilters.bassboost;
                player.filters.clearFilters();
                
                // Restore Premium Studio EQ
                if (typeof player.filters.setEqualizer === 'function') {
                    player.filters.setEqualizer(PREMIUM_STUDIO_EQ);
                }
                await player.filters.updateFilters();
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.success} **Bass Boost** filter has been **disabled**.\n\n-# Restored to premium audio quality.`)
                    );
                return interaction.editReply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                });
            } else {
                player._activeFilters.bassboost = true;
                player.filters.clearFilters();
                
                // Apply Bass Boost EQ
                if (typeof player.filters.setEqualizer === 'function') {
                    player.filters.setEqualizer(BASS_BOOST_EQ);
                }
                
                // DO NOT apply low-pass filter - it causes audio muffling and cutting
                // The EQ boost is sufficient for bass enhancement
                
                // Only cap volume if above safe limit for bass boost (prevent clipping)
                const currentVol = player.volume || 100;
                if (currentVol > VOLUME_LIMITS.BASS_BOOST) {
                    player.setVolume(VOLUME_LIMITS.BASS_BOOST);
                }
                
                // Clear conflicting audio states
                player._voiceMod = 'none';
                player._surroundProfile = 'none';
                
                await player.filters.updateFilters();
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.bassboost} **Bass Boost Enabled**\n\nEnhanced low-frequency response for powerful bass. Volume: ${player.volume}%.`)
                    );
                return interaction.editReply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                });
            }
        } catch (error) {
            console.error('Bass boost filter error:', error);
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
