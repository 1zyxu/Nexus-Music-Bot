const { ContainerBuilder, TextDisplayBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');
const { formatDuration } = require('../helpers/musicHelpers');
const { checkSpam } = require('../helpers/spamDetection');

/**
 * Set up button handlers for Now Playing message
 * @param {Object} collector - The button collector
 * @param {Object} player - The music player
 * @param {Object} client - The Discord client
 */
function setupButtonHandlers(collector, player, client) {
    if (!collector || !player) return;
    
    collector.on('collect', async (interaction) => {
        // Validate player still exists and is playing
        if (!player || !player.currentTrack) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`));
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }
        
        // Check if user is in the same voice channel
        if (!interaction.member.voice.channelId || interaction.member.voice.channelId !== player.voiceChannel) {
            const errorContainer = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You must be in the same voice channel as the bot!`));
            return interaction.reply({ 
                components: [errorContainer], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        // Unified spam detection - detects spam across buttons and slash commands
        const actionType = interaction.customId.replace('music_', ''); // pause_resume, skip, loop, etc.
        const spamCheck = checkSpam(interaction.user.id, actionType, player);
        
        if (!spamCheck.allowed) {
            // User is on cooldown
            if (spamCheck.isSpammer) {
                // Spammer detected - show warning
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **Spam Detected!**\n\n` +
                            `Please wait \`${spamCheck.timeLeft}s\` before using music controls again.\n\n` +
                            `-# Spamming buttons or commands will result in longer cooldowns.`
                        )
                    );
                return interaction.reply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            } else {
                // Normal cooldown - silently ignore
                return;
            }
        }
        
        // Log if user was flagged as spammer
        if (spamCheck.isSpammer) {
            console.log(`\x1b[33m[Spam]\x1b[0m ${interaction.user.tag} flagged for spamming ${actionType} - 6s cooldown applied`);
        }

        // Helper function to get updated button row with proper queue checking
        function getControlButtonRow(isPaused, loopMode, disabled = false, queueEmpty = false) {
            const loopLabel = loopMode === 1 ? 'Loop ON' : 'Loop OFF';
            
            // Double-check queue state from player
            const actualQueueEmpty = !player || !player.queue || player.queue.length === 0;
            const shouldDisableQueueButtons = disabled || actualQueueEmpty;
            
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('music_pause_resume')
                    .setLabel(isPaused ? 'Resume' : 'Pause')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(disabled),
                new ButtonBuilder()
                    .setCustomId('music_skip')
                    .setLabel('Skip')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(shouldDisableQueueButtons),
                new ButtonBuilder()
                    .setCustomId('music_loop')
                    .setLabel(loopLabel)
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(disabled),
                new ButtonBuilder()
                    .setCustomId('music_shuffle')
                    .setLabel('Shuffle')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(shouldDisableQueueButtons),
                new ButtonBuilder()
                    .setCustomId('music_stop')
                    .setLabel('Stop')
                    .setStyle(ButtonStyle.Danger)
                    .setDisabled(disabled)
            );
        }

        try {
            switch (interaction.customId) {
                case 'music_pause_resume': {
                    const wasPaused = player.isPaused;
                    player.pause(!player.isPaused);
                    const track = player.currentTrack;
                    const action = wasPaused ? 'resumed' : 'paused';
                    const position = formatDuration(player.position || 0);
                    const state = `<:tick:1439864754771460177> [${track.info.title}](${track.info.uri}) \`${action}\` by ${interaction.user} at \`${position}\``;
                    
                    // Aggressive mode - defer and update without waiting
                    interaction.deferUpdate().catch(() => {});
                    
                    const queueEmpty = !player.queue || player.queue.length === 0;
                    const loopMode = (player.loop === 'TRACK' || player.loop === 'QUEUE') ? 1 : 0;
                    const updatedRow = getControlButtonRow(player.isPaused, loopMode, false, queueEmpty);
                    
                    // Non-blocking update
                    const currentComponents = interaction.message.components;
                    interaction.message.edit({ 
                        components: [currentComponents[0], updatedRow]
                    }).catch(() => {});
                    
                    // Clean message management - delete previous pause/resume message
                    if (player._lastPauseResumeMessage) {
                        try {
                            await player._lastPauseResumeMessage.delete();
                        } catch (e) {}
                        player._lastPauseResumeMessage = null;
                    }
                    
                    // Send new message and store reference
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
                    const sentMessage = await interaction.followUp({ 
                        components: [container], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    });
                    player._lastPauseResumeMessage = sentMessage;
                    break;
                }
                case 'music_skip': {
                    if (!player.currentTrack) {
                        const container = new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} Nothing to skip!`));
                        return interaction.reply({ 
                            components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                    }
                    
                    if (!player.queue || player.queue.length === 0) {
                        const container = new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No songs in queue to skip to!`));
                        return interaction.reply({ 
                            components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                    }
                    
                    const track = player.currentTrack;
                    const state = `<:tick:1439864754771460177> [${track.info.title}](${track.info.uri}) \`skipped\` by ${interaction.user}`;
                    player.skip();
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
                    await interaction.reply({ 
                        components: [container], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    });
                    break;
                }
                case 'music_stop': {
                    const track = player.currentTrack;
                    const state = `<:tick:1439864754771460177> [${track.info.title}](${track.info.uri}) Playback \`stopped\` by ${interaction.user}`;
                    
                    // Aggressive mode - defer and update without waiting
                    interaction.deferUpdate().catch(() => {});
                    
                    const disabledRow = getControlButtonRow(false, 0, true, true);
                    
                    // Non-blocking update
                    const currentComponents = interaction.message.components;
                    interaction.message.edit({ 
                        components: [currentComponents[0], disabledRow]
                    }).catch(() => {});
                    
                    player.queue.clear();
                    player.destroy();
                    
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
                    await interaction.followUp({ 
                        components: [container], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    });
                    break;
                }
                case 'music_loop': {
                    const track = player.currentTrack;
                    let msg;
                    let newLoopMode;
                    if (player.loop === 'NONE' || !player.loop) {
                        player.setLoop('TRACK');
                        msg = `<:tick:1439864754771460177> [${track.info.title}](${track.info.uri}) Loop mode \`ON\` by ${interaction.user}`;
                        newLoopMode = 1;
                    } else {
                        player.setLoop('NONE');
                        msg = `<:tick:1439864754771460177> [${track.info.title}](${track.info.uri}) Loop mode \`OFF\` by ${interaction.user}`;
                        newLoopMode = 0;
                    }
                    
                    // Aggressive mode - defer and update without waiting
                    interaction.deferUpdate().catch(() => {});
                    
                    const queueEmpty = !player.queue || player.queue.length === 0;
                    const updatedRow = getControlButtonRow(player.isPaused, newLoopMode, false, queueEmpty);
                    
                    // Non-blocking update
                    const currentComponents = interaction.message.components;
                    interaction.message.edit({ 
                        components: [currentComponents[0], updatedRow]
                    }).catch(() => {});
                    
                    // Clean message management - delete previous loop message
                    if (player._lastLoopMessage) {
                        try {
                            await player._lastLoopMessage.delete();
                        } catch (e) {}
                        player._lastLoopMessage = null;
                    }
                    
                    // Send new message and store reference
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(msg));
                    const sentMessage = await interaction.followUp({ 
                        components: [container], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    });
                    player._lastLoopMessage = sentMessage;
                    break;
                }
                case 'music_shuffle': {
                    if (!player.queue || player.queue.length === 0) {
                        const container = new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} The queue is empty!`));
                        return interaction.reply({ 
                            components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                    }
                    
                    if (player.queue.length < 2) {
                        const container = new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} Need at least 2 songs in queue to shuffle!`));
                        return interaction.reply({ 
                            components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                    }
                    
                    const track = player.currentTrack;
                    player.queue.shuffle();
                    const state = `<:tick:1439864754771460177> [${track.info.title}](${track.info.uri}) Queue \`shuffled\` by ${interaction.user}`;
                    
                    // Clean message management - delete previous shuffle message
                    if (player._lastShuffleMessage) {
                        try {
                            await player._lastShuffleMessage.delete();
                        } catch (e) {}
                        player._lastShuffleMessage = null;
                    }
                    
                    // Send new message and store reference
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
                    const sentMessage = await interaction.reply({ 
                        components: [container], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    });
                    player._lastShuffleMessage = sentMessage;
                    break;
                }
            }
        } catch (error) {
            console.error('[Button Handler] Error:', error);
        }
    });
}

module.exports = { setupButtonHandlers };
