const { SlashCommandBuilder, ContainerBuilder, MessageFlags, SeparatorBuilder } = require('discord.js');
const { checkBotHealth } = require('../helpers/healthCheck');
const { text, accent } = require('../helpers/playerView');
module.exports = {
    data: new SlashCommandBuilder().setName('stats').setDescription('Check audio availability, active players and latency'),
    async execute(i) {
        const {client} = i;
        const {healthy, discord, lavalink} = checkBotHealth(client);
        const started = Math.floor((Date.now()-client.uptime)/1000);
        const card = new ContainerBuilder().setAccentColor(healthy ? accent : 0xf5af52)
            .addTextDisplayComponents(text(`-# NEXUS   /   SYSTEM STATUS\n## ${healthy ? 'Ready to play' : 'Reconnecting'}\nOnline since <t:${started}:R>`))
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(text(`**Discord**   ${discord.ping < 0 ? 'Measuring latency' : discord.ping+' ms'}\n**Lavalink**   ${lavalink.connectedNodes} of ${lavalink.totalNodes} connected\n**Players**   ${client.poru.players.size} active across ${discord.guilds} servers`));
        return i.reply({components:[card], flags:MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral});
    }
};
