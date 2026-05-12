const { ContainerBuilder, TextDisplayBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ComponentType } = require('discord.js');
const emojis = require('../emojis.json');

function setupButtonCollector(message, player, client, getControlButtonRow) {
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
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        try {
            switch (interaction.customId) {
                case 'music_pause_resume': {
                    player.pause(!player.isPaused);
                    const track = player.currentTrack;
                    const action = player.isPaused ? 'paused' : 'resumed';
                    const position = require('../helpers/musicHelpers').formatDuration(player.position || 0);
                    const state = `<:tick:1439864754771460177> [${track.info.title}](${track.info.uri}) \`${action}\` by ${interaction.user} at \`${position}\``;
                    
                    const queueEmpty = !player.queue || player.queue.length === 0;
                    const loopMode = (player.loop === 'TRACK' || player.loop === 'QUEUE') ? 1 : 0;
                    const updatedRow = getControlButtonRow(player.isPaused, loopMode, false, queueEmpty);
                    
                    try {
                        const originalComponents = interaction.message.components;
                        const newComponents = [originalComponents[0], updatedRow];
                        await interaction.message.edit({ components: newComponents });
                    } catch (e) {
                        // Button update failed - not critical
                    }
                    
                    const Container = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
                    await interaction.reply({ 
                        components: [Container], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    });
                    break;
                }
                case 'music_skip': {
                    if (!player.currentTrack) {
                        const Container = new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} nothing to skip!`));
                        return interaction.reply({ 
                            components: [Container], 
                            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                    }
                    const track = player.currentTrack;
                    const state = `<:tick:1439864754771460177> [${track.info.title}](${track.info.uri}) \`skipped\` by ${interaction.user}`;
                    player.skip();
                    const Container = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
                    await interaction.reply({ 
                        components: [Container], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    });
                    break;
                }
                case 'music_stop': {
                    const track = player.currentTrack;
                    const state = `<:tick:1439864754771460177> [${track.info.title}](${track.info.uri}) Playback \`stopped\` by ${interaction.user}`;
                    
                    const disabledRow = getControlButtonRow(false, 0, true, true);
                    
                    try {
                        const originalComponents = interaction.message.components;
                        const newComponents = [originalComponents[0], disabledRow];
                        await interaction.message.edit({ components: newComponents });
                    } catch (e) {
                        // Button update failed - not critical
                    }
                    
                    player.queue.clear();
                    player.destroy();
                    
                    const Container = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
                    await interaction.reply({ 
                        components: [Container], 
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
                    
                    const queueEmpty = !player.queue || player.queue.length === 0;
                    const updatedRow = getControlButtonRow(player.isPaused, newLoopMode, false, queueEmpty);
                    
                    try {
                        const originalComponents = interaction.message.components;
                        const newComponents = [originalComponents[0], updatedRow];
                        await interaction.message.edit({ components: newComponents });
                    } catch (e) {
                        // Button update failed - not critical
                    }
                    
                    const Container = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(msg));
                    await interaction.reply({ 
                        components: [Container], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    });
                    break;
                }
                case 'music_shuffle': {
                    if (player.queue.length === 0) {
                        const Container = new ContainerBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} The queue is empty!`));
                        return interaction.reply({ 
                            components: [Container], 
                            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                    }
                    const track = player.currentTrack;
                    player.queue.shuffle();
                    const state = `<:tick:1439864754771460177> [${track.info.title}](${track.info.uri}) Shuffle mode \`ON\` by ${interaction.user}`;
                    const Container = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(state));
                    await interaction.reply({ 
                        components: [Container], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    });
                    break;
                }
            }
        } catch (error) {
            // Button interaction failed - user will see error message
        }
    });

    return collector;
}

module.exports = { setupButtonCollector };
