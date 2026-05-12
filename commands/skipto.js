const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('skipto')
        .setDescription('Skip to a specific track in the queue')
        .addIntegerOption(option =>
            option.setName('position')
                .setDescription('Track position in queue (1, 2, 3...)')
                .setRequired(true)
                .setMinValue(1)),
    
    async execute(interaction) {
        if (!interaction.member.voice.channelId) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        const player = interaction.client.poru.players.get(interaction.guildId);
        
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

        if (interaction.member.voice.channelId !== player.voiceChannel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You need to be in the same voice channel as the bot!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        if (!player.queue || player.queue.length === 0) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} The queue is empty!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        const position = interaction.options.getInteger('position');
        
        if (position > player.queue.length) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} Invalid position!\n\n` +
                        `The queue only has ${player.queue.length} track${player.queue.length === 1 ? '' : 's'}.`
                    )
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        // Remove tracks before the target position
        const tracksToRemove = position - 1;
        for (let i = 0; i < tracksToRemove; i++) {
            player.queue.shift();
        }
        
        // Skip to the target track
        const targetTrack = player.queue[0];
        
        // Safety check
        if (!targetTrack || !targetTrack.info) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} Failed to skip to track. Queue might be empty.`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }
        
        player.skip();
        
        // Remove emojis from title
        const removeEmojis = (text) => {
            if (!text) return text;
            return text.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]|[\u{FE00}-\u{FE0F}]/gu, '').trim();
        };
        const cleanTitle = removeEmojis(targetTrack.info.title || 'Unknown Track');
        const trackUri = targetTrack.info.uri || '#';
        
        const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `### Skipped to Track ${emojis.skip}\n\n` +
                    `Now playing: **[${cleanTitle}](${trackUri})**`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# Position: \`#${position}\` • Skipped by: \`${interaction.user.username}\``
                )
            );
        
        return interaction.reply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    },
};

