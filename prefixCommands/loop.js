const { ContainerBuilder, TextDisplayBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { hasControlPermission } = require('../helpers/musicHelpers');
const emojis = require('../emojis.json');

module.exports = {
    name: 'loop',
    async execute(message, args) {
        const { client, member, guild } = message;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const player = client.poru.players.get(guild.id);
        
        if (!player) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        if (member.voice.channel.id !== player.voiceChannel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You must be in the same voice channel as the bot!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const mode = args[0]?.toLowerCase();
        let loopText = '';
        let newLoopMode = 0;

        if (!mode || !['off', 'track', 'queue', 'none'].includes(mode)) {
            const currentMode = player.loop === 'TRACK' ? 'Track' : player.loop === 'QUEUE' ? 'Queue' : 'Off';
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.loop} Current loop mode: **${currentMode}**\n\n` +
                        `Usage: \`@${client.user.username} loop <off|track|queue>\``
                    )
                );
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        if (mode === 'off' || mode === 'none') {
            player.setLoop('NONE');
            loopText = `${emojis.loopOff} Loop mode disabled.`;
            newLoopMode = 0;
        } else if (mode === 'track') {
            player.setLoop('TRACK');
            loopText = `${emojis.loopTrack} Loop track enabled.`;
            newLoopMode = 1;
        } else if (mode === 'queue') {
            player.setLoop('QUEUE');
            loopText = `${emojis.loopQueue} Queue repeat enabled.`;
            newLoopMode = 1;
        }

        // Update the Now Playing message buttons
        if (player.nowPlayingMessage && player.nowPlayingMessage.editable) {
            try {
                const queueEmpty = !player.queue || player.queue.length === 0;
                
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
                        .setLabel(newLoopMode === 1 ? 'Loop ON' : 'Loop OFF')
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
                    components: [currentComponents[0], updatedRow]
                });
            } catch (e) {
                console.error('Failed to update Now Playing buttons:', e.message);
            }
        }

        // Delete previous loop message if exists
        if (player._lastLoopMessage) {
            try {
                await player._lastLoopMessage.delete();
            } catch (e) {}
        }

        const container = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(loopText));
        const sentMessage = await message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        player._lastLoopMessage = sentMessage;
    },
};
