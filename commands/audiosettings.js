const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, MessageFlags, ComponentType } = require('discord.js');
const { customFilter } = require('poru');
const emojis = require('../emojis.json');
const { AUDIO_MODES, SURROUND_PROFILES, VOICE_MOD_PRESETS, VOLUME_LIMITS } = require('../helpers/audioConstants');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('audiosettings')
        .setDescription('Professional audio settings — EQ modes, surround sound, voice mods'),

    async execute(interaction) {
        const { client, member, guild } = interaction;

        if (!member.voice.channel) {
            const c = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`));
            return interaction.reply({ components: [c], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const player = client.poru.players.get(guild.id);
        if (!player || !player.isConnected) {
            const c = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`));
            return interaction.reply({ components: [c], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        if (member.voice.channel.id !== player.voiceChannel) {
            const c = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You must be in the same voice channel as the bot!`));
            return interaction.reply({ components: [c], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        if (!(player.filters instanceof customFilter)) {
            player.filters = new customFilter(player);
        }

        // ── Build the settings panel ────────────────────────────────
        const currentMode = player._audioMode || 'studio';
        const currentSurround = player._surroundProfile || 'none';
        const currentVoiceMod = player._voiceMod || 'none';

        // Audio Mode Select
        const modeOptions = Object.entries(AUDIO_MODES).map(([key, mode]) => ({
            label: mode.label,
            description: mode.description.slice(0, 100),
            value: `mode_${key}`,
            default: key === currentMode
        }));

        const modeSelect = new StringSelectMenuBuilder()
            .setCustomId('audio_mode_select')
            .setPlaceholder('Select Audio Quality Mode')
            .addOptions(modeOptions);

        // Surround Sound Select
        const surroundOptions = [
            { label: 'Off', description: 'Disable surround sound processing', value: 'surround_none', default: currentSurround === 'none' },
            ...Object.entries(SURROUND_PROFILES).map(([key, profile]) => ({
                label: profile.description.split('—')[0].trim(),
                description: profile.description.split('—')[1]?.trim().slice(0, 100) || '',
                value: `surround_${key}`,
                default: key === currentSurround
            }))
        ];

        const surroundSelect = new StringSelectMenuBuilder()
            .setCustomId('audio_surround_select')
            .setPlaceholder('Select Surround Sound Profile')
            .addOptions(surroundOptions);

        // Voice Mod Select
        const voiceModOptions = [
            { label: 'Off', description: 'Disable voice modifications', value: 'voicemod_none', default: currentVoiceMod === 'none' },
            ...Object.entries(VOICE_MOD_PRESETS).map(([key, preset]) => ({
                label: key.charAt(0).toUpperCase() + key.slice(1),
                description: preset.description.slice(0, 100),
                value: `voicemod_${key}`,
                default: key === currentVoiceMod
            }))
        ];

        const voiceModSelect = new StringSelectMenuBuilder()
            .setCustomId('audio_voicemod_select')
            .setPlaceholder('Select Voice Mod Effect')
            .addOptions(voiceModOptions);

        // Reset button
        const resetRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('audio_reset_all')
                .setLabel('Reset All to Default')
                .setStyle(ButtonStyle.Danger)
        );

        // Status text
        const activeFilters = [];
        if (currentMode !== 'flat') activeFilters.push(`EQ: **${AUDIO_MODES[currentMode]?.label || currentMode}**`);
        if (currentSurround !== 'none') activeFilters.push(`Surround: **${currentSurround}**`);
        if (currentVoiceMod !== 'none') activeFilters.push(`Voice Mod: **${currentVoiceMod}**`);
        const statusText = activeFilters.length > 0 ? activeFilters.join(' · ') : 'No active effects';

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `## ${emojis.filters} Professional Audio Settings\n\n` +
                    `Configure studio-grade audio processing for maximum quality.\n\n` +
                    `**Active:** ${statusText}\n` +
                    `**Volume:** \`${player.volume || 100}%\``
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Select options below to configure your audio experience`)
            );

        const modeRow = new ActionRowBuilder().addComponents(modeSelect);
        const surroundRow = new ActionRowBuilder().addComponents(surroundSelect);
        const voiceModRow = new ActionRowBuilder().addComponents(voiceModSelect);

        await interaction.reply({
            components: [container, modeRow, surroundRow, voiceModRow, resetRow],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

        // ── Collector ───────────────────────────────────────────────
        if (player._audioSettingsCollector) player._audioSettingsCollector.stop();

        const collector = interaction.channel.createMessageComponentCollector({
            filter: (i) => i.message.interaction?.id === interaction.id && i.user.id === interaction.user.id,
            time: 300000
        });
        player._audioSettingsCollector = collector;

        collector.on('collect', async (i) => {
            try {
                if (!(player.filters instanceof customFilter)) {
                    player.filters = new customFilter(player);
                }

                // ── Audio Mode ──────────────────────────────────────
                if (i.customId === 'audio_mode_select') {
                    const selected = i.values[0].replace('mode_', '');
                    const mode = AUDIO_MODES[selected];
                    if (!mode) return i.reply({ content: 'Unknown mode', flags: MessageFlags.Ephemeral });

                    // Apply EQ
                    if (typeof player.filters.setEqualizer === 'function') {
                        player.filters.setEqualizer(mode.eq);
                    }
                    await player.filters.updateFilters();
                    player._audioMode = selected;

                    const c = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `${emojis.success} **${mode.label} Applied**\n\n${mode.description}`
                        ));
                    await i.reply({ components: [c], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }

                // ── Surround Sound ──────────────────────────────────
                else if (i.customId === 'audio_surround_select') {
                    const selected = i.values[0].replace('surround_', '');

                    if (selected === 'none') {
                        // Remove surround effects
                        if (typeof player.filters.setChannelMix === 'function') {
                            player.filters.setChannelMix({ leftToLeft: 1.0, leftToRight: 0.0, rightToLeft: 0.0, rightToRight: 1.0 });
                        }
                        if (typeof player.filters.setRotation === 'function') {
                            player.filters.setRotation({ rotationHz: 0.0 });
                        }
                        await player.filters.updateFilters();
                        player._surroundProfile = 'none';

                        const c = new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                                `${emojis.success} **Surround Sound Disabled**\n\nRestored to standard stereo output.`
                            ));
                        await i.reply({ components: [c], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                    } else {
                        const profile = SURROUND_PROFILES[selected];
                        if (!profile) return i.reply({ content: 'Unknown profile', flags: MessageFlags.Ephemeral });

                        // Apply surround
                        if (typeof player.filters.setChannelMix === 'function') {
                            player.filters.setChannelMix(profile.channelMix);
                        }
                        if (typeof player.filters.setRotation === 'function') {
                            player.filters.setRotation(profile.rotation);
                        }
                        if (typeof player.filters.setEqualizer === 'function') {
                            player.filters.setEqualizer(profile.eq);
                        }
                        await player.filters.updateFilters();
                        player._surroundProfile = selected;

                        const c = new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                                `${emojis.success} **${profile.description.split('—')[0].trim()} Enabled**\n\n${profile.description}\n\n-# Best experienced with headphones for full spatial effect.`
                            ));
                        await i.reply({ components: [c], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                    }
                }

                // ── Voice Mod ───────────────────────────────────────
                else if (i.customId === 'audio_voicemod_select') {
                    const selected = i.values[0].replace('voicemod_', '');

                    if (selected === 'none') {
                        // Reset voice mod effects
                        if (typeof player.filters.setTimescale === 'function') {
                            player.filters.setTimescale({ speed: 1.0, pitch: 1.0, rate: 1.0 });
                        }
                        if (typeof player.filters.setVibrato === 'function') {
                            player.filters.setVibrato({ frequency: 0, depth: 0 });
                        }
                        if (typeof player.filters.setTremolo === 'function') {
                            player.filters.setTremolo({ frequency: 0, depth: 0 });
                        }
                        // Restore current audio mode EQ
                        const currentEqMode = player._audioMode || 'studio';
                        const modeData = AUDIO_MODES[currentEqMode];
                        if (modeData && typeof player.filters.setEqualizer === 'function') {
                            player.filters.setEqualizer(modeData.eq);
                        }
                        await player.filters.updateFilters();
                        player._voiceMod = 'none';

                        const c = new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                                `${emojis.success} **Voice Mod Disabled**\n\nRestored to normal audio processing.`
                            ));
                        await i.reply({ components: [c], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                    } else {
                        const preset = VOICE_MOD_PRESETS[selected];
                        if (!preset) return i.reply({ content: 'Unknown voice mod', flags: MessageFlags.Ephemeral });

                        // Apply voice mod
                        if (preset.timescale && typeof player.filters.setTimescale === 'function') {
                            player.filters.setTimescale(preset.timescale);
                        }
                        if (preset.vibrato && typeof player.filters.setVibrato === 'function') {
                            player.filters.setVibrato(preset.vibrato);
                        }
                        if (preset.tremolo && typeof player.filters.setTremolo === 'function') {
                            player.filters.setTremolo(preset.tremolo);
                        }
                        if (preset.eq && typeof player.filters.setEqualizer === 'function') {
                            player.filters.setEqualizer(preset.eq);
                        }

                        // Safe volume
                        if (player.volume > VOLUME_LIMITS.VOICE_MOD) {
                            player.setVolume(VOLUME_LIMITS.VOICE_MOD);
                        }

                        await player.filters.updateFilters();
                        player._voiceMod = selected;

                        const c = new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                                `${emojis.success} **${selected.charAt(0).toUpperCase() + selected.slice(1)} Voice Mod Active**\n\n${preset.description}`
                            ));
                        await i.reply({ components: [c], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                    }
                }

                // ── Reset All ───────────────────────────────────────
                else if (i.customId === 'audio_reset_all') {
                    player.filters.clearFilters();

                    // Apply studio default
                    const studioEq = AUDIO_MODES.studio.eq;
                    if (typeof player.filters.setEqualizer === 'function') {
                        player.filters.setEqualizer(studioEq);
                    }
                    if (typeof player.filters.setTimescale === 'function') {
                        player.filters.setTimescale({ speed: 1.0, pitch: 1.0, rate: 1.0 });
                    }
                    if (typeof player.filters.setChannelMix === 'function') {
                        player.filters.setChannelMix({ leftToLeft: 1.0, leftToRight: 0.0, rightToLeft: 0.0, rightToRight: 1.0 });
                    }
                    if (typeof player.filters.setRotation === 'function') {
                        player.filters.setRotation({ rotationHz: 0.0 });
                    }
                    await player.filters.updateFilters();

                    player._audioMode = 'studio';
                    player._surroundProfile = 'none';
                    player._voiceMod = 'none';
                    player._activeFilters = {};

                    const c = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                            `${emojis.success} **All Audio Settings Reset**\n\nRestored to Studio Reference quality.\nAll surround, voice mods, and filters cleared.`
                        ));
                    await i.reply({ components: [c], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }
            } catch (error) {
                console.error('Audio settings error:', error);
                try {
                    const c = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} Failed to apply setting: ${error.message}`));
                    await i.reply({ components: [c], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                } catch (e) {}
            }
        });

        collector.on('end', () => {
            player._audioSettingsCollector = null;
        });
    },
};
