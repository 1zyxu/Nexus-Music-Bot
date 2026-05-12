const { SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('report')
        .setDescription('Report a bug or issue with the bot'),
    
    async execute(interaction) {
        // Create professional modal for bug report
        const modal = new ModalBuilder()
            .setCustomId('bug_report_modal')
            .setTitle('🐛 Bug Report');

        // Bug title input
        const titleInput = new TextInputBuilder()
            .setCustomId('bug_title')
            .setLabel('Bug Title')
            .setPlaceholder('e.g., Music stops playing after 2 songs')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMinLength(5)
            .setMaxLength(100);

        // Bug description input
        const descriptionInput = new TextInputBuilder()
            .setCustomId('bug_description')
            .setLabel('Detailed Description')
            .setPlaceholder('Describe what happened, steps to reproduce, and any error messages you saw')
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true)
            .setMinLength(10)
            .setMaxLength(1000);

        // Expected behavior input
        const expectedInput = new TextInputBuilder()
            .setCustomId('bug_expected')
            .setLabel('Expected Behavior (Optional)')
            .setPlaceholder('What did you expect to happen instead?')
            .setStyle(TextInputStyle.Short)
            .setRequired(false)
            .setMaxLength(200);

        // Add inputs to action rows
        const titleRow = new ActionRowBuilder().addComponents(titleInput);
        const descriptionRow = new ActionRowBuilder().addComponents(descriptionInput);
        const expectedRow = new ActionRowBuilder().addComponents(expectedInput);

        modal.addComponents(titleRow, descriptionRow, expectedRow);

        // Show modal to user
        await interaction.showModal(modal);
    },
};
