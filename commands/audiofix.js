const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');

// High-frequency stereo EQ — +6 dB equivalent on presence/air bands
// Lavalink gain range: -0.25 to +1.0  |  +6 dB ≈ 0.25
const STEREO_HQ_EQ = [
    { band: 0,  gain:  0.00 },  // 25 Hz   — flat
    { band: 1,  gain:  0.00 },  // 40 Hz   — flat
    { band: 2,  gain:  0.00 },  // 63 Hz   — flat
    { band: 3,  gain:  0.00 },  // 100 Hz  — flat
    { band: 4,  gain:  0.00 },  // 160 Hz  — flat
    { band: 5,  gain:  0.00 },  // 250 Hz  — flat
    { band: 6,  gain:  0.00 },  // 400 Hz  — flat
    { band: 7,  gain:  0.00 },  // 630 Hz  — flat
    { band: 8,  gain:  0.10 },  // 1 kHz   — presence lift
    { band: 9,  gain:  0.15 },  // 1.6 kHz — presence (+6 dB range)
    { band: 10, gain:  0.20 },  // 2.5 kHz — upper presence
    { band: 11, gain:  0.25 },  // 4 kHz   — clarity (+6 dB)
    { band: 12, gain:  0.25 },  // 6.3 kHz — air (+6 dB)
    { band: 13, gain:  0.25 },  // 10 kHz  — air (+6 dB)
    { band: 14, gain:  0.20 },  // 16 kHz  — brilliance
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('audiofix')
        .setDescription('Fix audio and apply high-frequency stereo enhancement'),
    
    async execute(interaction) {
        const { member, guild } = interaction;
        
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

        const player = interaction.client.poru.players.get(guild.id);
        if (!player) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No active player found!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }

        await interaction.deferReply();

        try {
            // 1. Clear all existing filters
            if (player.filters && typeof player.filters.clearFilters === 'function') {
                await player.filters.clearFilters();
            }

            // 2. Apply high-frequency stereo EQ — send only non-zero bands dynamically
            if (player.filters && typeof player.filters.setEqualizer === 'function') {
                const eq = STEREO_HQ_EQ.filter(b => b.gain !== 0);
                player.filters.setEqualizer(eq);
            }

            // 3. Reset timescale — normal speed/pitch
            if (player.filters && typeof player.filters.setTimescale === 'function') {
                player.filters.setTimescale({ speed: 1.0, pitch: 1.0, rate: 1.0 });
            }

            // 4. Apply true stereo channel mix — no cross-talk, full L/R separation
            if (player.filters && typeof player.filters.setChannelMix === 'function') {
                player.filters.setChannelMix({
                    leftToLeft:   1.0,
                    leftToRight:  0.0,
                    rightToLeft:  0.0,
                    rightToRight: 1.0,
                });
            }

            // 5. Push all filter changes to Lavalink
            if (player.filters && typeof player.filters.updateFilters === 'function') {
                await player.filters.updateFilters();
            }

            // 6. Safe volume
            if (player.volume > 100) player.setVolume(100);

            // 7. Clear active filter tracking so filters don't get wiped on next track
            player._activeFilters = {};

            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.success} **Audio Enhanced!**\n\n` +
                        `${emojis.dots} High-frequency EQ applied (1kHz – 16kHz boost)\n` +
                        `${emojis.dots} True stereo channel mix — full L/R separation\n` +
                        `${emojis.dots} Timescale normalized\n` +
                        `${emojis.dots} Volume: \`${player.volume}%\`\n\n` +
                        `-# Optimized for filterless true stereo — maximum clarity and presence.`
                    )
                );
            
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        } catch (error) {
            console.error('Audio fix error:', error);
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Failed to apply audio enhancement**\n\n` +
                        `-# Error: ${error.message}`
                    )
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }
    },
};
