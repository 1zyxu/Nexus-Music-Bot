const { playerView } = require('../helpers/playerView');
const { ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ComponentType, AttachmentBuilder } = require('discord.js');
const { customFilter } = require('poru');
const config = require('../config');
const emojis = require('../emojis.json');
const { formatDuration: formatDur } = require('../helpers/musicHelpers');
const { saveQueue, deleteQueue } = require('../helpers/queuePersistence');

function setupMusicEvents(client) {
    client.poru.on('trackStart', async (player, track) => {
        try {
            const channel = client.channels.cache.get(player.textChannel);
            if (!channel) return;

        player._failedTrack = null;
        player._lastPlayedTrack = track;

        // Aggressive Spotify track handling
        if (track.info?.isSpotify || track.info?.sourceName === 'spotify') {
            console.log(`[Spotify] Playing track: ${track.info.title}`);
            // Mark as Spotify for better handling
            track.info.platform = 'spotify';
        }

        // ── Professional Audio Engine v3.0 ─────────────────────────
        // Apply studio-grade audio enhancement asynchronously (zero-lag)
        setImmediate(() => {
            try {
                const { PREMIUM_STUDIO_EQ, AUDIO_MODES, SURROUND_PROFILES, VOICE_MOD_PRESETS } = require('../helpers/audioConstants');

                // Initialize customFilter if not already initialized
                if (!(player.filters instanceof customFilter)) {
                    player.filters = new customFilter(player);
                }

                // CRITICAL: Ensure volume is set (prevents no audio issue)
                if (player.volume == null) {
                    const { loadVolume } = require('../helpers/volumeManager');
                    const savedVolume = loadVolume(player.guildId);
                    const volumeToSet = Math.min(savedVolume ?? 100, 200);
                    player.setVolume(volumeToSet);
                    console.log(`[Audio] Volume set to ${volumeToSet}% for guild ${player.guildId}`);
                } else {
                    console.log(`[Audio] Current volume: ${player.volume}%`);
                }

                // Check if user has active custom filters / voice mods / surround
                const hasUserFilters = player._activeFilters && Object.keys(player._activeFilters).some(key => player._activeFilters[key]);
                const hasVoiceMod = player._voiceMod && player._voiceMod !== 'none';
                const hasSurround = player._surroundProfile && player._surroundProfile !== 'none';

                // Reapply voice mod if active
                if (hasVoiceMod) {
                    const preset = VOICE_MOD_PRESETS[player._voiceMod];
                    if (preset) {
                        if (preset.timescale && typeof player.filters.setTimescale === 'function') player.filters.setTimescale(preset.timescale);
                        if (preset.vibrato && typeof player.filters.setVibrato === 'function') player.filters.setVibrato(preset.vibrato);
                        if (preset.tremolo && typeof player.filters.setTremolo === 'function') player.filters.setTremolo(preset.tremolo);
                        if (preset.eq && typeof player.filters.setEqualizer === 'function') player.filters.setEqualizer(preset.eq);
                        player.filters.updateFilters().catch((e) => console.error('[Audio] Voice mod reapply error:', e.message));
                        return; // Voice mod includes its own EQ
                    }
                }

                // Reapply surround if active
                if (hasSurround) {
                    const profile = SURROUND_PROFILES[player._surroundProfile];
                    if (profile) {
                        if (typeof player.filters.setChannelMix === 'function') player.filters.setChannelMix(profile.channelMix);
                        if (typeof player.filters.setRotation === 'function') player.filters.setRotation(profile.rotation);
                        if (typeof player.filters.setEqualizer === 'function') player.filters.setEqualizer(profile.eq);
                        player.filters.updateFilters().catch((e) => console.error('[Audio] Surround reapply error:', e.message));
                        return; // Surround includes its own EQ
                    }
                }

                // Reapply legacy user filters if they exist
                if (hasUserFilters && player._activeFilters) {
                    if (player._activeFilters.nightcore && typeof player.filters.setNightcore === 'function') player.filters.setNightcore(true);
                    if (player._activeFilters.bassboost && typeof player.filters.setBassboost === 'function') player.filters.setBassboost(true);
                    if (player._activeFilters['8d'] && typeof player.filters.set8D === 'function') player.filters.set8D(true);
                    if (player._activeFilters.slowed && typeof player.filters.setSlowmode === 'function') player.filters.setSlowmode(true);
                    if (player._activeFilters.tremolo && typeof player.filters.setTremolo === 'function') player.filters.setTremolo(true);
                    if (player._activeFilters.vibrato && typeof player.filters.setVibrato === 'function') player.filters.setVibrato(true);
                    if (player._activeFilters.vaporwave && typeof player.filters.setVaporwave === 'function') player.filters.setVaporwave(true);
                    if (player._activeFilters.karaoke && typeof player.filters.setKaraoke === 'function') player.filters.setKaraoke(true);
                    player.filters.updateFilters().catch((e) => console.error('[Audio] User filter reapply error:', e.message));
                    return;
                }

                // No active effects — apply the selected audio mode EQ (default: Studio Reference)
                const activeMode = player._audioMode || 'studio';
                const modeData = AUDIO_MODES[activeMode];
                const eqToApply = modeData ? modeData.eq : PREMIUM_STUDIO_EQ;

                if (typeof player.filters.setEqualizer === 'function') {
                    player.filters.setEqualizer(eqToApply);
                }
                if (typeof player.filters.updateFilters === 'function') {
                    player.filters.updateFilters().catch((e) => console.error('[Audio] EQ apply error:', e.message));
                }
                console.log(`[Audio] ${modeData?.label || 'Studio Reference'} EQ applied for guild ${player.guildId}`);
            } catch (error) {
                console.error('[Audio] Professional audio setup error:', error.message);
            }
        });

        // Update voice channel status using Discord API
        try {
            const voiceChannel = client.channels.cache.get(player.voiceChannel);
            if (voiceChannel) {
                const txt = track.info.author ? `${track.info.title} ― ${track.info.author}` : track.info.title;
                const statusText = Array.from(txt).slice(0, 120).join('');

                const axios = require('axios');
                await axios.put(
                    `https://discord.com/api/v10/channels/${voiceChannel.id}/voice-status`,
                    { status: statusText },
                    {
                        timeout: 2500,
                        headers: {
                            'Authorization': `Bot ${client.token}`,
                            'Content-Type': 'application/json'
                        }
                    }
                );
            }
        } catch (error) {
            // Silently fail - voice status is not critical
        }

        if (player.currentTrack !== track || player._failedTrack) return;
        // Save queue to file when track starts
        saveQueue(player.guildId, player);

        if (!player._autoplayHistory) {
            player._autoplayHistory = new Set();
        }
        if (track.info?.identifier) {
            player._autoplayHistory.add(track.info.identifier);
        }

        // Delete previous "Now Playing" message - simplified deletion logic
        if (player.nowPlayingMessage) {
            try {
                if (player.nowPlayingMessage.deletable) {
                    await player.nowPlayingMessage.delete();
                }
            } catch (e) {
                // Message might already be deleted or not accessible
            }
            player.nowPlayingMessage = null;
        }

        // Also delete any old pause/resume/shuffle/loop messages
        const messagesToDelete = [
            player._lastPauseResumeMessage,
            player._lastShuffleMessage,
            player._lastLoopMessage
        ];

        for (const msg of messagesToDelete) {
            if (msg) {
                try {
                    if (msg.deletable) {
                        await msg.delete();
                    }
                } catch (e) {
                    // Silently ignore deletion errors
                }
            }
        }

        player._lastPauseResumeMessage = null;
        player._lastShuffleMessage = null;
        player._lastLoopMessage = null;

        // Clear any existing update interval
        if (player.updateInterval) {
            clearInterval(player.updateInterval);
            player.updateInterval = null;
        }

        // Clear any existing queue check interval
        if (player.queueCheckInterval) {
            clearInterval(player.queueCheckInterval);
            player.queueCheckInterval = null;
        }

        // Stop any existing button collector
        if (player.buttonCollector) {
            try {
                player.buttonCollector.stop('newTrack');
            } catch (e) {}
            player.buttonCollector = null;
        }

        function getControlButtonRow(isPaused, loopMode, disabled = false, queueEmpty = false) {
            const loopLabel = loopMode === 1 ? 'Loop on' : 'Loop';
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('music_pause_resume')
                    .setLabel(isPaused ? 'Resume' : 'Pause')
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(disabled),
                new ButtonBuilder()
                    .setCustomId('music_skip')
                    .setLabel('Skip')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(disabled || queueEmpty),
                new ButtonBuilder()
                    .setCustomId('music_loop')
                    .setLabel(loopLabel)
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(disabled),
                new ButtonBuilder()
                    .setCustomId('music_shuffle')
                    .setLabel('Shuffle')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(disabled || queueEmpty),
                new ButtonBuilder()
                    .setCustomId('music_stop')
                    .setLabel('Stop')
                    .setStyle(ButtonStyle.Danger)
                    .setDisabled(disabled)
            );
        }

        // Check if queue has songs (queue length > 0 means there are songs waiting)
        const queueEmpty = !player.queue || player.queue.length === 0;
        const loopMode = (player.loop === 'TRACK' || player.loop === 'QUEUE') ? 1 : 0;
        // Use player.isPaused to get correct initial state
        let controlButtonRow = getControlButtonRow(player.isPaused || false, loopMode, false, queueEmpty);

        const container = playerView(player, track);
        try {
            const messageOptions = {
                components: [container, controlButtonRow],
                flags: MessageFlags.IsComponentsV2,
            };

            const message = await channel.send(messageOptions);
            player.nowPlayingMessage = message;
            console.log(`✓ Now Playing message sent for: ${track.info.title}`);

            // Cool live progress bar in console
            let previous, busy = false;
            const refresh = async () => {
                if (busy || player.nowPlayingMessage !== message || !player.currentTrack || !message.editable) return;
                const state = JSON.stringify([player.isPaused, player.loop, player.queue.length,
                    player.queue[0]?.info?.title, player.volume, player.autoplayEnabled, Math.floor(player.position / 20000)]);
                if (state === previous) return;
                busy = true;
                try {
                    const row = getControlButtonRow(player.isPaused, ['TRACK', 'QUEUE'].includes(player.loop) ? 1 : 0, false, !player.queue.length);
                    await message.edit({ components: [playerView(player), row] });
                    previous = state;
                } catch (error) {
                    if (error.code === 10008) clearInterval(timer);
                    else console.warn('[Player]', error.message);
                } finally { busy = false; }
            };
            player.refreshPlayer = refresh;
            const timer = player.queueCheckInterval = setInterval(refresh, 5000);

            const filter = (i) => i.isButton() && i.message.id === message.id && i.guildId === player.guildId && i.customId.startsWith('music_');
            const collector = message.createMessageComponentCollector({
                componentType: ComponentType.Button,
                filter,
            });
            player.buttonCollector = collector;

            collector.on('collect', async (interaction) => {
                if (!interaction.member.voice.channelId || interaction.member.voice.channelId !== player.voiceChannel) {
                    const errorContainer = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You must be in the same voice channel as the bot!`));
                    return interaction.reply({
                        components: [errorContainer],
                        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }

                const actionName = interaction.customId === 'music_pause_resume'
                    ? (player.isPaused ? 'resume' : 'pause') : interaction.customId.slice(6);
                const denied = require('../helpers/permissionChecker').denial(interaction, actionName);
                if (denied) return interaction.reply({content: denied, flags: MessageFlags.Ephemeral});

                // Cooldown system (6 seconds)
                if (!player._buttonCooldowns) player._buttonCooldowns = new Map();
                const cooldownKey = `${interaction.user.id}_${interaction.customId}`;
                const now = Date.now();
                const cooldownAmount = 6000; // 6 seconds

                if (player._buttonCooldowns.has(cooldownKey)) {
                    const expirationTime = player._buttonCooldowns.get(cooldownKey) + cooldownAmount;
                    if (now < expirationTime) {
                        const timeLeft = ((expirationTime - now) / 1000).toFixed(1);
                        const container = new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} Please wait ${timeLeft}s before using this button again!`));
                        return interaction.reply({
                            components: [container],
                            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                    }
                }

                player._buttonCooldowns.set(cooldownKey, now);
                setTimeout(() => player._buttonCooldowns.delete(cooldownKey), cooldownAmount);

                try {
                    switch (interaction.customId) {
                        case 'music_pause_resume': {
                            const wasPaused = player.isPaused;
                            await player.pause(!player.isPaused);
                            const track = player.currentTrack;
                            const action = wasPaused ? 'resumed' : 'paused';
                            const position = formatDur(player.position || 0);
                            const state = `✅ [${track.info.title}](${track.info.uri}) \`${action}\` by ${interaction.user} at \`${position}\``;

                            // Defer the reply first
                            await interaction.deferUpdate();

                            // Update button label (now it's the opposite of what it was)
                            const queueEmpty = !player.queue || player.queue.length === 0;
                            const loopMode = (player.loop === 'TRACK' || player.loop === 'QUEUE') ? 1 : 0;
                            const updatedRow = getControlButtonRow(player.isPaused, loopMode, false, queueEmpty);

                            // Edit the message directly with new button states
                            // Keep the container (index 0) and replace the button row (index 1)
                            try {
                                const currentComponents = interaction.message.components;
                                await interaction.message.edit({
                                    components: [playerView(player), updatedRow]
                                });
                            } catch (e) {
                                // Button update failed - not critical
                            }

                            // Delete previous pause/resume message if exists
                            if (player._lastPauseResumeMessage) {
                                try {
                                    await player._lastPauseResumeMessage.delete();
                                } catch (e) {
                                    // Message already deleted or doesn't exist
                                }
                            }

                            // Send follow-up message and store reference
                            const container = new ContainerBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
                            const sentMessage = await interaction.followUp({
                                components: [container],
                                flags: MessageFlags.IsComponentsV2
                            });
                            player._lastPauseResumeMessage = sentMessage;
                            break;
                        }
                        case 'music_skip': {
                            if (!player.currentTrack) {
                                const container = new ContainerBuilder()
                                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} Nothing to skip!`));
                                return interaction.reply({
                                    components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                                });
                            }
                            const track = player.currentTrack;
                            const state = `✅ [${track.info.title}](${track.info.uri}) \`skipped\` by ${interaction.user}`;
                            player.skip();
                            const container = new ContainerBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
                            await interaction.reply({
                                components: [container],
                                flags: MessageFlags.IsComponentsV2
                            });
                            break;
                        }
                        case 'music_stop': {
                            const track = player.currentTrack;
                            const state = `✅ [${track.info.title}](${track.info.uri}) Playback \`stopped\` by ${interaction.user}`;

                            // Defer the reply first
                            await interaction.deferUpdate();

                            // Disable all buttons
                            const disabledRow = getControlButtonRow(false, 0, true, true);

                            // Edit the message directly with disabled buttons
                            try {
                                const currentComponents = interaction.message.components;
                                await interaction.message.edit({
                                    components: [currentComponents[0], disabledRow]
                                });
                            } catch (e) {
                                // Button update failed - not critical
                            }

                            player.queue.clear();
                            player.destroy();

                            // Send follow-up message
                            const container = new ContainerBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
                            await interaction.followUp({
                                components: [container],
                                flags: MessageFlags.IsComponentsV2
                            });
                            break;
                        }
                        case 'music_loop': {
                            const track = player.currentTrack;
                            let msg;
                            let newLoopMode;
                            if (player.loop === 'NONE' || !player.loop) {
                                player.setLoop('TRACK');
                                msg = `✅ [${track.info.title}](${track.info.uri}) Loop mode \`ON\` by ${interaction.user}`;
                                newLoopMode = 1;
                            } else {
                                player.setLoop('NONE');
                                msg = `✅ [${track.info.title}](${track.info.uri}) Loop mode \`OFF\` by ${interaction.user}`;
                                newLoopMode = 0;
                            }

                            // Defer the reply first
                            await interaction.deferUpdate();

                            // Update button label
                            const queueEmpty = !player.queue || player.queue.length === 0;
                            const updatedRow = getControlButtonRow(player.isPaused, newLoopMode, false, queueEmpty);

                            // Edit the message directly with new button states
                            try {
                                const currentComponents = interaction.message.components;
                                await interaction.message.edit({
                                    components: [playerView(player), updatedRow]
                                });
                            } catch (e) {
                                // Button update failed - not critical
                            }

                            // Delete previous loop message if exists
                            if (player._lastLoopMessage) {
                                try {
                                    await player._lastLoopMessage.delete();
                                } catch (e) {}
                            }

                            // Send follow-up message and store reference
                            const container = new ContainerBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent(msg));
                            const sentMessage = await interaction.followUp({
                                components: [container],
                                flags: MessageFlags.IsComponentsV2
                            });
                            player._lastLoopMessage = sentMessage;
                            break;
                        }
                        case 'music_shuffle': {
                            if (player.queue.length === 0) {
                                const container = new ContainerBuilder()
                                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} The queue is empty!`));
                                return interaction.reply({
                                    components: [container], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                                });
                            }
                            const track = player.currentTrack;
                            player.queue.shuffle();
                            const state = `✅ [${track.info.title}](${track.info.uri}) Shuffle mode \`ON\` by ${interaction.user}`;
                            const container = new ContainerBuilder()
                                .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
                            await interaction.reply({
                                components: [container],
                                flags: MessageFlags.IsComponentsV2
                            });
                            break;
                        }
                    }
                } catch (error) {
                    // Button interaction failed - user will see error message
                }
            });

            // Update interval disabled to prevent message glitches
            // The message will remain static and not update every 5 seconds
        } catch (e) {
            console.error('Failed to send Now Playing message:', e);
            console.error('Track info:', track?.info);
            console.error('Channel:', channel?.id);
        }
        } catch (error) {
            console.error('Critical error in trackStart event:', error);
            // Don't crash, just log and continue
        }
    });

    client.poru.on('trackEnd', async (player, track, data) => {
        try {
            if (player.updateInterval) clearInterval(player.updateInterval);
            if (player.consoleLogInterval) {
                clearInterval(player.consoleLogInterval);
                player.consoleLogInterval = null;
                // Clear the progress line and move to new line
                process.stdout.clearLine?.(0);
                process.stdout.cursorTo?.(0);
                console.log(''); // New line after track ends
            }
            if (player.queueCheckInterval) clearInterval(player.queueCheckInterval);
        } catch (error) {
            console.error('Error in trackEnd event:', error);
        }
    });

    // Update buttons when a track is added to queue
    client.poru.on('queueAdd', async (player, track) => {
        try {
            // Save queue to file
            saveQueue(player.guildId, player);

        if (player.nowPlayingMessage && player.nowPlayingMessage.editable) {
            try {
                const queueEmpty = !player.queue || player.queue.length === 0;
                const loopMode = (player.loop === 'TRACK' || player.loop === 'QUEUE') ? 1 : 0;
                const updatedRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('music_pause_resume')
                        .setLabel(player.isPaused ? 'Resume' : 'Pause')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(false),
                    new ButtonBuilder()
                        .setCustomId('music_skip')
                        .setLabel('Skip')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(queueEmpty),
                    new ButtonBuilder()
                        .setCustomId('music_loop')
                        .setLabel(loopMode === 1 ? 'Loop on' : 'Loop')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(false),
                    new ButtonBuilder()
                        .setCustomId('music_shuffle')
                        .setLabel('Shuffle')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(queueEmpty),
                    new ButtonBuilder()
                        .setCustomId('music_stop')
                        .setLabel('Stop')
                        .setStyle(ButtonStyle.Danger)
                        .setDisabled(false)
                );

                const currentComponents = player.nowPlayingMessage.components;
                await player.nowPlayingMessage.edit({
                    components: [playerView(player), updatedRow]
                });
            } catch (e) {
                // Button update failed - not critical
            }
        }
        } catch (error) {
            console.error('Error in queueAdd event:', error);
        }
    });

    client.poru.on('queueEnd', async (player) => {
        try {
            if (player.updateInterval) clearInterval(player.updateInterval);
            if (player.consoleLogInterval) {
                clearInterval(player.consoleLogInterval);
                player.consoleLogInterval = null;
                // Clear the progress line
                process.stdout.clearLine?.(0);
                process.stdout.cursorTo?.(0);
            }

        // Queue end log on new line
        const guildName = client.guilds.cache.get(player.guildId)?.name || 'Unknown';
        console.log(`\x1b[33m⏸\x1b[0m Queue ended \x1b[90m|\x1b[0m ${guildName}`);

        // Clear voice channel status using Discord API
        try {
            const voiceChannel = client.channels.cache.get(player.voiceChannel);
            if (voiceChannel) {
                const axios = require('axios');
                await axios.put(
                    `https://discord.com/api/v10/channels/${voiceChannel.id}/voice-status`,
                    { status: '' },
                    {
                        timeout: 2500,
                        headers: {
                            'Authorization': `Bot ${client.token}`,
                            'Content-Type': 'application/json'
                        }
                    }
                );
            }
        } catch (error) {
            // Voice status clear failed - not critical
        }

        const channel = client.channels.cache.get(player.textChannel);

        // Disable buttons on the Now Playing message
        if (player.nowPlayingMessage) {
            try {
                const disabledButtonRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('music_pause_resume')
                        .setLabel('Pause')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true),
                    new ButtonBuilder()
                        .setCustomId('music_skip')
                        .setLabel('Skip')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true),
                    new ButtonBuilder()
                        .setCustomId('music_loop')
                        .setLabel('Loop OFF')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true),
                    new ButtonBuilder()
                        .setCustomId('music_shuffle')
                        .setLabel('Shuffle')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true),
                    new ButtonBuilder()
                        .setCustomId('music_stop')
                        .setLabel('Stop')
                        .setStyle(ButtonStyle.Danger)
                        .setDisabled(true)
                );

                const currentComponents = player.nowPlayingMessage.components;
                await player.nowPlayingMessage.edit({
                    components: [currentComponents[0], disabledButtonRow]
                });
            } catch (e) {
                // Button disable failed - not critical
            }
        }

        // Stop the button collector to prevent further interactions
        if (player.buttonCollector) {
            try {
                player.buttonCollector.stop('queueEnd');
            } catch (e) {}
            player.buttonCollector = null;
        }

        // Clear queue check interval
        if (player.queueCheckInterval) {
            clearInterval(player.queueCheckInterval);
            player.queueCheckInterval = null;
        }

        // Check if player is still connected before doing anything
        if (!player.isConnected) {
            return;
        }

        if (!client.shuttingDown) deleteQueue(player.guildId);
        if (player._failedTrack) {
            player.isPlaying = false;
            player.currentTrack = null;
            return;
        }
        if (!player.autoplayEnabled) {
            if (channel) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## Queue Completed!`)
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`All songs have been played. Ready for more?\n\nUse \`/play\` or \`/autoplay\` to continue automatically.`)
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`-# ⚠️ Use /play to start another track.`)
                    );
                await channel.send({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2
                }).catch(() => {});
            }
            return;
        }

        const lastTrack = player._lastPlayedTrack || player.currentTrack;

        if (!lastTrack || !lastTrack.info) return;

        // Double check player is still connected before fetching autoplay tracks
        if (!player.isConnected) {
            return;
        }

        try {
            const trackTitle = lastTrack.info.title || '';
            const trackArtist = lastTrack.info.author || '';
            const trackUri = lastTrack.info.uri || '';

            let resolve;

            if (trackUri && trackUri.includes('youtube.com')) {
                resolve = await client.poru.resolve({
                    query: `https://music.youtube.com/watch?v=${lastTrack.info.identifier}&list=RD${lastTrack.info.identifier}`,
                    source: 'ytmsearch',
                    requester: lastTrack.info.requester
                });
            }

            if (!resolve || !resolve.tracks || resolve.tracks.length === 0) {
                const searchQuery = `${trackTitle} ${trackArtist}`.trim();
                resolve = await client.poru.resolve({
                    query: searchQuery,
                    source: 'ytmsearch',
                    requester: lastTrack.info.requester
                });
            }

            if (!resolve || !resolve.tracks || resolve.tracks.length === 0) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.autoplay} Autoplay couldn't find related tracks. Use \`/play\` to add more songs!`)
                    );
                await channel.send({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2
                }).catch(() => {});
                return;
            }

            const maxAutoplayTracks = 6;
            const addedTracks = [];
            const seenTracks = new Set();

            const normalizeTitle = (title) => {
                return title.toLowerCase()
                    .replace(/\s*\(.*?\)\s*/g, '')
                    .replace(/\s*\[.*?\]\s*/g, '')
                    .replace(/[^\w\s]/g, '')
                    .replace(/\s+/g, ' ')
                    .trim();
            };

            const lastTrackNormalized = normalizeTitle(trackTitle);
            seenTracks.add(lastTrackNormalized);

            if (!player._autoplayHistory) {
                player._autoplayHistory = new Set();
            }

            for (const track of resolve.tracks) {
                if (addedTracks.length >= maxAutoplayTracks) break;

                const currentTitle = normalizeTitle(track.info?.title || '');
                const trackId = track.info?.identifier;

                if (trackId && player._autoplayHistory.has(trackId)) {
                    continue;
                }

                if (!seenTracks.has(currentTitle) && currentTitle && track.info?.author) {
                    addedTracks.push(track);
                    seenTracks.add(currentTitle);
                }
            }

            if (addedTracks.length === 0) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.autoplay} Autoplay found only duplicates. Use \`/play\` to add more songs!`)
                    );
                await channel.send({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2
                }).catch(() => {});
                return;
            }

            // Final check before adding tracks - ensure player is still connected
            if (!player.isConnected) {
                return;
            }

            for (const track of addedTracks) {
                player.queue.add(track);
            }

            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.autoplay} **Autoplay Active**\n\n` +
                        `Added ${addedTracks.length} similar track${addedTracks.length > 1 ? 's' : ''} to queue\n` +
                        `Based on: **${trackTitle}**`
                    )
                );
            await channel.send({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            }).catch(() => {});

            if (player.isConnected && !player.isPlaying) {
                try {
                    player.play();
                } catch (err) {
                    // Autoplay playback failed - silently continue
                }
            }

        } catch (error) {
            // Autoplay failed - silently continue
            console.error('Autoplay error:', error);
            if (channel) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.error} Autoplay encountered an error. Use \`/play\` to continue!`)
                    );
                await channel.send({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2
                }).catch(() => {});
            }
        }
        } catch (error) {
            console.error('Critical error in queueEnd event:', error);
        }
    });

    client.poru.on('playerDestroy', async (player) => {
        try {
            if (player.updateInterval) clearInterval(player.updateInterval);
            if (player.consoleLogInterval) clearInterval(player.consoleLogInterval);
            if (player.queueCheckInterval) clearInterval(player.queueCheckInterval);
            if (player.buttonCollector) {
                try {
                    player.buttonCollector.stop();
                } catch (e) {}
            }

        // Disable buttons on the Now Playing message
        if (player.nowPlayingMessage && player.nowPlayingMessage.editable) {
            try {
                const disabledButtonRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('music_pause_resume')
                        .setLabel('Pause')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true),
                    new ButtonBuilder()
                        .setCustomId('music_skip')
                        .setLabel('Skip')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true),
                    new ButtonBuilder()
                        .setCustomId('music_loop')
                        .setLabel('Loop OFF')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true),
                    new ButtonBuilder()
                        .setCustomId('music_shuffle')
                        .setLabel('Shuffle')
                        .setStyle(ButtonStyle.Secondary)
                        .setDisabled(true),
                    new ButtonBuilder()
                        .setCustomId('music_stop')
                        .setLabel('Stop')
                        .setStyle(ButtonStyle.Danger)
                        .setDisabled(true)
                );

                const currentComponents = player.nowPlayingMessage.components;
                await player.nowPlayingMessage.edit({
                    components: [currentComponents[0], disabledButtonRow]
                });
            } catch (e) {
                // Button disable failed - not critical
            }
        }

        // Clear voice channel status using Discord API
        try {
            const voiceChannel = client.channels.cache.get(player.voiceChannel);
            if (voiceChannel) {
                const axios = require('axios');
                await axios.put(
                    `https://discord.com/api/v10/channels/${voiceChannel.id}/voice-status`,
                    { status: '' },
                    {
                        timeout: 2500,
                        headers: {
                            'Authorization': `Bot ${client.token}`,
                            'Content-Type': 'application/json'
                        }
                    }
                );
            }
        } catch (error) {
            // Voice status clear failed - not critical
        }

        if (player._autoplayHistory) {
            player._autoplayHistory.clear();
        }

            // Delete queue file when player is destroyed
            if (!client.shuttingDown) deleteQueue(player.guildId);
        } catch (error) {
            console.error('Error in playerDestroy event:', error);
        }
    });
}

module.exports = { setupMusicEvents };
