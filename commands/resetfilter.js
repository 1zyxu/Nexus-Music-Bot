const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { customFilter } = require('poru');
const emojis = require('../emojis.json');
const { PREMIUM_STUDIO_EQ, AUDIO_MODES } = require('../helpers/audioConstants');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('resetfilter')
        .setDescription('Remove all audio effects and restore studio-quality sound'),
    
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

            // 1. Clear all Lavalink filters
            player.filters.clearFilters();
            
            // 2. Explicitly reset each filter type with proper default values
            if (typeof player.filters.setEqualizer === 'function') {
                player.filters.setEqualizer(PREMIUM_STUDIO_EQ);
            }
            if (typeof player.filters.setTimescale === 'function') {
                player.filters.setTimescale({ speed: 1.0, pitch: 1.0, rate: 1.0 });
            }
            if (typeof player.filters.setRotation === 'function') {
                player.filters.setRotation({ rotationHz: 0.0 });
            }
            if (typeof player.filters.setTremolo === 'function') {
                player.filters.setTremolo({ frequency: 0, depth: 0 });
            }
            if (typeof player.filters.setVibrato === 'function') {
                player.filters.setVibrato({ frequency: 0, depth: 0 });
            }
            if (typeof player.filters.setChannelMix === 'function') {
                player.filters.setChannelMix({
                    leftToLeft: 1.0, leftToRight: 0.0,
                    rightToLeft: 0.0, rightToRight: 1.0
                });
            }
            
            await player.filters.updateFilters();

            // 3. Reset ALL tracked audio state
            player._activeFilters = {};
            player._voiceMod = 'none';
            player._surroundProfile = 'none';
            player._audioMode = 'studio';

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
                new TextDisplayBuilder().setContent(
                    `${emojis.success} **All Audio Effects Cleared!**\n\n` +
                    `All filters, voice mods, surround sound, and EQ effects have been removed.\n` +
                    `Restored to **Studio Reference** audio quality.`
                )
            );
        
        await interaction.reply({
            components: [container],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    },
};
