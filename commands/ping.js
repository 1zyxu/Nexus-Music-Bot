const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Check the bot\'s latency'),
    
    async execute(interaction) {
        const start = Date.now();
        
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        
        const wsLatency = interaction.client.ws.ping;
        const apiLatency = Date.now() - start;
        const uptime = Math.floor(interaction.client.uptime / 1000);

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent('## Pong!')
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${emojis.dots} Websocket: \`${wsLatency}ms\`\n` +
                    `${emojis.dots} API Response: \`${apiLatency}ms\`\n` +
                    `${emojis.dots} Uptime: \`${uptime}s\``
                )
            );

        await interaction.editReply({
            components: [container],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    },
};


