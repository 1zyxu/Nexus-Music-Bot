const { SlashCommandBuilder, ContainerBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { accent, text } = require('../helpers/playerView');
module.exports = {
    data: new SlashCommandBuilder().setName('about').setDescription('Learn how to use Nexus and invite it to a server'),
    async execute(interaction) {
        const { client } = interaction;
        const card = new ContainerBuilder().setAccentColor(accent).addTextDisplayComponents(
            text('## Nexus Music\nPlay music together in voice channels. Save your favorites, build playlists and share the queue.\n\n**/play**   Start listening\n**/help**   Browse all commands'),
            text(`-# ${client.guilds.cache.size} servers   •   ${client.poru.players.size} active players`))
            .addActionRowComponents(new ActionRowBuilder().addComponents(new ButtonBuilder()
                .setLabel('Invite Nexus').setStyle(ButtonStyle.Link)
                .setURL(`https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=3206144&scope=bot%20applications.commands`)));
        return interaction.reply({components:[card], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral});
    }
};
