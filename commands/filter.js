const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ComponentType } = require('discord.js');
const { hexToDecimal } = require('../helpers/colorHelper');
const { customFilter } = require('poru');
const config = require('../config');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('filter')
        .setDescription('Apply audio filter (equalizer)'),
    
    async execute(interaction) {
        const { client, member, guild } = interaction;
        const isButton = interaction.isButton && interaction.isButton();
        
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

        if (!(player.filters instanceof customFilter)) {
            player.filters = new customFilter(player);
        }

        const filterList = [
            { id: 'nightcore', label: 'Nightcore', emoji: '⚡' },
            { id: 'vaporwave', label: 'Vaporwave', emoji: '🌊' },
            { id: 'bassboost', label: 'Bass Boost', emoji: '🔊' },
            { id: 'eightD', label: '8D Audio', emoji: '🎧' },
            { id: 'karaoke', label: 'Karaoke', emoji: '🎤' },
            { id: 'vibrato', label: 'Vibrato', emoji: '〰️' },
            { id: 'tremolo', label: 'Tremolo', emoji: '📳' },
            { id: 'slowed', label: 'Slowed', emoji: '🌙' },
            { id: 'chipmunk', label: 'Chipmunk', emoji: '🐿️' },
            { id: 'deep', label: 'Deep Voice', emoji: '🎙️' },
            { id: 'electronic', label: 'Electronic', emoji: '🎹' },
            { id: 'rock', label: 'Rock', emoji: '🎸' },
            { id: 'party', label: 'Party', emoji: '🎉' },
            { id: 'radio', label: 'Radio', emoji: '📻' },
            { id: 'pop', label: 'Pop', emoji: '🎵' },
            { id: 'soft', label: 'Soft', emoji: '☁️' },
        ];

        const resetButton = new ButtonBuilder()
            .setCustomId('filter_reset')
            .setLabel('Reset')
            .setStyle(ButtonStyle.Danger);

        const rows = [
            new ActionRowBuilder(), 
            new ActionRowBuilder(), 
            new ActionRowBuilder(), 
            new ActionRowBuilder()
        ];

        for (let i = 0; i < filterList.length; i++) {
            const filter = filterList[i];
            const btn = new ButtonBuilder()
                .setCustomId(`filter_${filter.id}`)
                .setLabel(`${filter.emoji} ${filter.label}`)
                .setStyle(ButtonStyle.Secondary);
            if (i < 5) rows[0].addComponents(btn);
            else if (i < 10) rows[1].addComponents(btn);
            else if (i < 15) rows[2].addComponents(btn);
            else rows[3].addComponents(btn);
        }
        rows[3].addComponents(resetButton);

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## 🎛️ Professional Audio Filters\n\nTransform your music with studio-quality effects:`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addActionRowComponents(rows[0])
            .addActionRowComponents(rows[1])
            .addActionRowComponents(rows[2])
            .addActionRowComponents(rows[3])
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Click a filter to apply • Click Reset to remove all effects`)
            );

        const replyOptions = {
            components: [container],
            withResponse: true,
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
        };
        
        await interaction.reply(replyOptions);

        // Create collector from the interaction channel instead
        if (player.filterCollector) player.filterCollector.stop();
        
        const collector = interaction.channel.createMessageComponentCollector({
            componentType: ComponentType.Button,
            filter: (i) => i.message.interaction?.id === interaction.id,
            time: 300000, // 5 minutes
        });
        player.filterCollector = collector;

        collector.on('collect', async (btnInt) => {
            if (btnInt.user.id !== interaction.user.id) {
                const errorContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.error} Only the command user can use these buttons!`)
                    );
                return btnInt.reply({ 
                    components: [errorContainer], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
                });
            }

            if (!(player.filters instanceof customFilter)) {
                player.filters = new customFilter(player);
            }

            if (btnInt.customId === 'filter_reset') {
                try {
                    // Clear all active filters
                    if (player._activeFilters) {
                        player._activeFilters = {};
                    }
                    
                    player.filters.clearFilters();
                    
                    // Reset to flat EQ
                    if (typeof player.filters.setEqualizer === 'function') {
                        player.filters.setEqualizer([]);
                    }
                    
                    // Reset timescale
                    if (typeof player.filters.setTimescale === 'function') {
                        player.filters.setTimescale({ speed: 1.0, pitch: 1.0, rate: 1.0 });
                    }
                    
                    await player.filters.updateFilters();
                    
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `${emojis.success} **All Filters Cleared**\n\nAudio restored to original quality.`
                            )
                        );
                    await btnInt.reply({
                        components: [container],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                } catch (error) {
                    console.error('Filter reset error:', error);
                    const errorContainer = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `${emojis.error} Failed to reset filters. Please try again.`
                            )
                        );
                    await btnInt.reply({
                        components: [errorContainer],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }
                return;
            }

            const filterId = btnInt.customId.replace('filter_', '');
            let applied = false;
            
            try {
                switch (filterId) {
                case 'nightcore':
                    if (typeof player.filters.setNightcore === 'function') {
                        player.filters.setNightcore(true);
                    } else {
                        player.filters.setTimescale({ speed: 1.2, pitch: 1.2, rate: 1 });
                    }
                    applied = true;
                    break;
                case 'vaporwave':
                    if (typeof player.filters.setVaporwave === 'function') {
                        player.filters.setVaporwave(true);
                    } else {
                        player.filters.setTimescale({ speed: 0.8, pitch: 0.8, rate: 1 });
                    }
                    applied = true;
                    break;
                case 'bassboost':
                    if (typeof player.filters.setBassboost === 'function') {
                        player.filters.setBassboost(true);
                    } else {
                        // Reduced gains to prevent clipping
                        player.filters.setEqualizer([
                            { band: 0, gain: 0.15 }, { band: 1, gain: 0.20 }, { band: 2, gain: 0.25 }
                        ]);
                    }
                    applied = true;
                    break;
                case 'eightD':
                    if (typeof player.filters.set8D === 'function') {
                        player.filters.set8D(true);
                    } else if (typeof player.filters.setRotation === 'function') {
                        player.filters.setRotation({ rotationHz: 0.2 });
                    }
                    applied = true;
                    break;
                case 'karaoke':
                    if (typeof player.filters.setKaraoke === 'function') {
                        player.filters.setKaraoke(true);
                    } else {
                        player.filters.setKaraoke({ level: 1.0, monoLevel: 1.0, filterBand: 220.0, filterWidth: 100.0 });
                    }
                    applied = true;
                    break;
                case 'vibrato':
                    if (typeof player.filters.setVibrato === 'function') {
                        player.filters.setVibrato(true);
                    } else {
                        player.filters.setVibrato({ frequency: 4.0, depth: 0.75 });
                    }
                    applied = true;
                    break;
                case 'tremolo':
                    if (typeof player.filters.setTremolo === 'function') {
                        player.filters.setTremolo(true);
                    } else {
                        player.filters.setTremolo({ frequency: 4.0, depth: 0.75 });
                    }
                    applied = true;
                    break;
                case 'slowed':
                    if (typeof player.filters.setSlowmode === 'function') {
                        player.filters.setSlowmode(true);
                    } else {
                        player.filters.setTimescale({ speed: 0.7, pitch: 0.85, rate: 1 });
                    }
                    applied = true;
                    break;
                case 'distortion':
                    if (typeof player.filters.setDistortion === 'function') {
                        player.filters.setDistortion(true);
                    } else {
                        player.filters.setDistortion({
                            sinOffset: 0, sinScale: 1, cosOffset: 0, cosScale: 1,
                            tanOffset: 0, tanScale: 1, offset: 0, scale: 1
                        });
                    }
                    applied = true;
                    break;
                case 'pop':
                    // Reduced gains to prevent clipping
                    player.filters.setEqualizer([
                        { band: 1, gain: 0.10 },
                        { band: 2, gain: 0.08 },
                        { band: 3, gain: 0.0 },
                        { band: 4, gain: -0.08 },
                        { band: 5, gain: -0.10 },
                        { band: 6, gain: -0.05 },
                        { band: 7, gain: 0.0 },
                        { band: 8, gain: 0.05 },
                        { band: 9, gain: 0.08 },
                    ]);
                    applied = true;
                    break;
                case 'soft':
                    player.filters.setEqualizer([
                        { band: 0, gain: 0 },
                        { band: 1, gain: 0 },
                        { band: 2, gain: 0 },
                        { band: 3, gain: 0 },
                        { band: 4, gain: 0 },
                        { band: 5, gain: 0 },
                        { band: 6, gain: 0 },
                        { band: 7, gain: 0 },
                        { band: 8, gain: -0.15 },
                        { band: 9, gain: -0.15 },
                        { band: 10, gain: -0.15 },
                        { band: 11, gain: -0.15 },
                        { band: 12, gain: -0.15 },
                        { band: 13, gain: -0.15 },
                    ]);
                    applied = true;
                    break;
                case 'chipmunk':
                    // High-pitched, fast playback
                    player.filters.setTimescale({ speed: 1.5, pitch: 1.5, rate: 1 });
                    applied = true;
                    break;
                case 'deep':
                    // Deep voice effect
                    player.filters.setTimescale({ speed: 0.9, pitch: 0.75, rate: 1 });
                    player.filters.setEqualizer([
                        { band: 0, gain: 0.20 },
                        { band: 1, gain: 0.15 },
                        { band: 2, gain: 0.10 },
                        { band: 3, gain: 0.05 },
                    ]);
                    applied = true;
                    break;
                case 'electronic':
                    // Electronic/EDM sound
                    player.filters.setEqualizer([
                        { band: 0, gain: 0.10 },
                        { band: 1, gain: 0.08 },
                        { band: 2, gain: 0.05 },
                        { band: 7, gain: 0.08 },
                        { band: 8, gain: 0.10 },
                        { band: 9, gain: 0.12 },
                        { band: 10, gain: 0.10 },
                    ]);
                    applied = true;
                    break;
                case 'rock':
                    // Rock/Metal sound
                    player.filters.setEqualizer([
                        { band: 0, gain: 0.12 },
                        { band: 1, gain: 0.10 },
                        { band: 2, gain: 0.08 },
                        { band: 3, gain: 0.05 },
                        { band: 4, gain: -0.05 },
                        { band: 5, gain: -0.08 },
                        { band: 6, gain: 0.05 },
                        { band: 7, gain: 0.10 },
                        { band: 8, gain: 0.12 },
                    ]);
                    applied = true;
                    break;
                case 'party':
                    // Party/Club sound with bass and highs
                    player.filters.setEqualizer([
                        { band: 0, gain: 0.15 },
                        { band: 1, gain: 0.12 },
                        { band: 2, gain: 0.10 },
                        { band: 8, gain: 0.10 },
                        { band: 9, gain: 0.12 },
                        { band: 10, gain: 0.10 },
                    ]);
                    applied = true;
                    break;
                case 'radio':
                    // AM Radio effect (limited frequency range)
                    player.filters.setEqualizer([
                        { band: 0, gain: -0.20 },
                        { band: 1, gain: -0.15 },
                        { band: 2, gain: -0.10 },
                        { band: 3, gain: 0.05 },
                        { band: 4, gain: 0.10 },
                        { band: 5, gain: 0.10 },
                        { band: 6, gain: 0.05 },
                        { band: 7, gain: 0.00 },
                        { band: 8, gain: -0.10 },
                        { band: 9, gain: -0.15 },
                        { band: 10, gain: -0.20 },
                        { band: 11, gain: -0.20 },
                        { band: 12, gain: -0.20 },
                        { band: 13, gain: -0.20 },
                    ]);
                    applied = true;
                    break;
                default:
                    applied = false;
                    break;
                }
            } catch (error) {
                console.error(`Filter application error (${filterId}):`, error);
                const errorContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **Filter Error**\n\nFailed to apply ${filterId} filter. This filter may not be supported by your Lavalink version.`
                        )
                    );
                await btnInt.reply({
                    components: [errorContainer],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
                return;
            }

            if (applied) {
                await player.filters.updateFilters();
                
                // Track this filter in _activeFilters so it persists across tracks
                if (!player._activeFilters) player._activeFilters = {};
                player._activeFilters[filterId] = true;
                
                // Clear conflicting audio states
                player._voiceMod = 'none';
                player._surroundProfile = 'none';
                
                // Get filter description
                const filterDescriptions = {
                    nightcore: 'Higher pitch and faster tempo',
                    vaporwave: 'Slowed down with dreamy vibes',
                    bassboost: 'Enhanced low-frequency response',
                    eightD: '360° surround sound effect',
                    karaoke: 'Reduced vocals for singing along',
                    vibrato: 'Wavering pitch modulation',
                    tremolo: 'Pulsating volume effect',
                    slowed: 'Relaxed tempo and pitch',
                    chipmunk: 'High-pitched, fast playback',
                    deep: 'Deep, low-pitched voice',
                    electronic: 'EDM-style frequency boost',
                    rock: 'Powerful mids and highs',
                    party: 'Club-ready bass and treble',
                    radio: 'Classic AM radio sound',
                    pop: 'Balanced pop music EQ',
                    soft: 'Gentle, reduced highs'
                };
                
                const description = filterDescriptions[filterId] || 'Audio filter applied';
                const filterEmoji = filterList.find(f => f.id === filterId)?.emoji || '🎵';
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.success} **${filterEmoji} ${filterId.charAt(0).toUpperCase() + filterId.slice(1)} Filter Applied**\n\n${description}`
                        )
                    );
                await btnInt.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }
        });

        player.on('destroy', () => {
            if (player.filterCollector) player.filterCollector.stop();
            player.filterCollector = null;
        });
    },
};
