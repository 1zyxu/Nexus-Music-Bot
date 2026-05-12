const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('restrictcommand')
        .setDescription('Restrict a command to specific channels')
        .addStringOption(option =>
            option.setName('command')
                .setDescription('The command to restrict')
                .setRequired(true)
        )
        .addChannelOption(option =>
            option.setName('channel')
                .setDescription('The channel to restrict the command to')
                .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    
    async execute(interaction) {
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`${emojis.error} This command is currently under maintenance.`)
            );
        
        await interaction.reply({ 
            components: [container],
            flags: MessageFlags.Ephemeral | MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    },
};