
const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('stats')
        .setDescription('View bot statistics'),
    
    async execute(interaction) {
        const { client } = interaction;
        
        // Calculate statistics
        const totalGuilds = client.guilds.cache.size;
        const totalUsers = client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0);
        
        const uptime = Math.floor(client.uptime / 1000);
        const days = Math.floor(uptime / 86400);
        const hours = Math.floor((uptime % 86400) / 3600);
        const minutes = Math.floor((uptime % 3600) / 60);
        const seconds = uptime % 60;
        const uptimeString = `${days}d ${hours}h ${minutes}m ${seconds}s`;
        
        const memUsed = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);
        const memTotal = (process.memoryUsage().heapTotal / 1024 / 1024).toFixed(2);
        const activePlayers = client.poru.players.size;
        const wsLatency = client.ws.ping;
        const nodeCount = client.poru.nodes.size;
        
        // Get Discord.js version
        const djsVersion = require('discord.js').version;
        
        // Format numbers with proper spacing
        const formatStat = (label, value) => {
            return `**${label}**\n\`[ ${value} ]\``;
        };
        
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `## <a:search:1432322032170700840> ${client.user.username} Statistics`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${formatStat('Used Memory', `${memUsed} MB`)}     ${formatStat('Total Memory', `${memTotal} MB`)}     ${formatStat('Servers', totalGuilds)}`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${formatStat('Users', totalUsers.toLocaleString())}     ${formatStat('Uptime', uptimeString)}     ${formatStat('Discord.js Version', djsVersion)}`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `### Statistics\n\n` +
                    `${emojis.dots} **Activity:** \`${activePlayers > 0 ? 'true' : 'false'}\`\n` +
                    `${emojis.dots} **Nodes:** \`${nodeCount}\`\n` +
                    `${emojis.dots} **Latency:** \`${wsLatency}ms\``
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# Bot is running on Node.js ${process.version} • Serving \`${totalGuilds.toLocaleString()}\` servers`
                )
            );

        await interaction.reply({
            components: [container],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
        });
    },
};

