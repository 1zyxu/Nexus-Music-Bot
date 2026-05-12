const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { hexToDecimal } = require('../helpers/colorHelper');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('pause')
        .setDescription('Pause the currently playing song'),

    async execute(interaction) {
        const { client, member, guild } = interaction;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Voice Channel Required**\n\n` +
                        `You need to be in a voice channel to use this command.`
                    )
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
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **No Music Playing**\n\n` +
                        `There is no music currently playing.`
                    )
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }

        if (member.voice.channel.id !== player.voiceChannel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Wrong Voice Channel**\n\n` +
                        `You must be in the same voice channel as the bot.`
                    )
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }

        if (player.isPaused) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.pause} **Already Paused**\n\n` +
                        `The music is already paused.`
                    )
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }

        // Unified spam detection - same system as buttons
        const { checkSpam } = require('../helpers/spamDetection');
        const spamCheck = checkSpam(interaction.user.id, 'pause_resume', player);
        
        if (!spamCheck.allowed) {
            if (spamCheck.isSpammer) {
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
                return interaction.deferReply({ flags: MessageFlags.Ephemeral }).then(() => 
                    interaction.deleteReply().catch(() => {})
                );
            }
        }

        const track = player.currentTrack;
        const { formatDuration } = require('../helpers/musicHelpers');
        const position = formatDuration(player.position || 0);
        
        player.pause(true);
        
        // Aggressive mode - update buttons without waiting
        if (player.nowPlayingMessage && player.nowPlayingMessage.editable) {
            const queueEmpty = !player.queue || player.queue.length === 0;
            const loopMode = (player.loop === 'TRACK' || player.loop === 'QUEUE') ? 1 : 0;
            
            const updatedRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('music_pause_resume')
                    .setLabel('Resume')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(false),
                new ButtonBuilder()
                    .setCustomId('music_skip')
                    .setLabel('Skip')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(queueEmpty),
                new ButtonBuilder()
                    .setCustomId('music_loop')
                    .setLabel(loopMode === 1 ? 'Loop ON' : 'Loop OFF')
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
            // Non-blocking update
            player.nowPlayingMessage.edit({ 
                components: [currentComponents[0], updatedRow]
            }).catch(() => {});
        }
        
        // Delete previous pause/resume message if exists
        if (player._lastPauseResumeMessage) {
            try {
                await player._lastPauseResumeMessage.delete();
            } catch (e) {}
        }
        
        const state = `<:tick:1439864754771460177> [${track.info.title}](${track.info.uri}) \`paused\` by ${interaction.user} at \`${position}\``;
        const container = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
        
        await interaction.reply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
        
        const sentMessage = await interaction.fetchReply();
        player._lastPauseResumeMessage = sentMessage;
    },
};

