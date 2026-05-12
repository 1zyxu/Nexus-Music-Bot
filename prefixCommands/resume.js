const { ContainerBuilder, TextDisplayBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const emojis = require('../emojis.json');

module.exports = {
    name: 'resume',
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

        if (!player.isPaused) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.resume} The music is already playing.`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        // Check if pause/resume was used recently (10 second cooldown)
        const now = Date.now();
        if (player._lastPauseResumeTime && (now - player._lastPauseResumeTime) < 10000) {
            const timeLeft = ((10000 - (now - player._lastPauseResumeTime)) / 1000).toFixed(1);
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} Please wait ${timeLeft}s before using pause/resume again!`)
                );
            return message.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }

        const track = player.currentTrack;
        const { formatDuration } = require('../helpers/musicHelpers');
        const position = formatDuration(player.position || 0);
        
        // Remove emojis from title to prevent markdown breaking
        const removeEmojis = (text) => {
            if (!text) return text;
            return text.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]|[\u{FE00}-\u{FE0F}]/gu, '').trim();
        };
        const cleanTitle = removeEmojis(track.info.title);
        
        player.pause(false);
        player._lastPauseResumeTime = now;

        // Update the Now Playing message buttons
        if (player.nowPlayingMessage && player.nowPlayingMessage.editable) {
            try {
                const queueEmpty = !player.queue || player.queue.length === 0;
                const loopMode = (player.loop === 'TRACK' || player.loop === 'QUEUE') ? 1 : 0;
                
                const updatedRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('music_pause_resume')
                        .setLabel('Pause')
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
                await player.nowPlayingMessage.edit({ 
                    components: [currentComponents[0], updatedRow]
                });
            } catch (e) {
                console.error('Failed to update Now Playing buttons:', e.message);
            }
        }

        // Delete previous pause/resume message if exists
        if (player._lastPauseResumeMessage) {
            try {
                await player._lastPauseResumeMessage.delete();
            } catch (e) {}
        }
        
        const state = `<:tick:1439864754771460177> [${cleanTitle}](${track.info.uri}) \`resumed\` by ${message.author} at \`${position}\``;
        const container = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
        
        const sentMessage = await message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        player._lastPauseResumeMessage = sentMessage;
    },
};
