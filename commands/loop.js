const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { hexToDecimal } = require('../helpers/colorHelper');
const { hasControlPermission } = require('../helpers/musicHelpers');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('loop')
        .setDescription('Set repeat mode')
        .addStringOption(option =>
            option.setName('mode')
                .setDescription('Choose repeat mode')
                .setRequired(true)
                .addChoices(
                    { name: 'Off', value: 'none' },
                    { name: 'Track', value: 'track' },
                    { name: 'Queue', value: 'queue' }
                )
        ),

    async execute(interaction) {
        const { client, member, guild, options } = interaction;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`));
            return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const player = client.poru.players.get(guild.id);
        
        if (!player) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`));
            return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        if (member.voice.channel.id !== player.voiceChannel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You must be in the same voice channel as the bot!`));
            return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        // Check DJ role and permissions
        const { checkMusicPermission } = require('../helpers/permissionChecker');
        const permCheck = checkMusicPermission(interaction, player);
        
        if (!permCheck.allowed) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Permission Denied**\n\n` +
                        `${permCheck.reason}\n\n` +
                        `-# Only DJ role members, track requesters, or admins can control music.`
                    )
                );
            return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const mode = options.getString('mode');
        let loopText = '';
        let newLoopMode = 0;
        
        if (mode === 'none') {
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
        
        // Aggressive mode - update buttons without waiting
        if (player.nowPlayingMessage && player.nowPlayingMessage.editable) {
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
            // Non-blocking update
            player.nowPlayingMessage.edit({ 
                components: [currentComponents[0], updatedRow]
            }).catch(() => {});
        }
        
        // Delete previous loop message if exists
        if (player._lastLoopMessage) {
            try {
                await player._lastLoopMessage.delete();
            } catch (e) {}
        }
        
        const container = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(loopText));
        
        await interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        
        const sentMessage = await interaction.fetchReply();
        player._lastLoopMessage = sentMessage;
    },
};

