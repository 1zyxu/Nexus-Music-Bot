const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const config = require('../config');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('switchaudionode')
        .setDescription('View or switch Lavalink audio nodes')
        .addStringOption(option =>
            option.setName('node')
                .setDescription('Node name to switch to (leave empty to view stats)')
                .setRequired(false)
        ),
    
    async execute(interaction) {
        const { client, member } = interaction;
        
        // Check if user is bot owner or has admin permissions
        const isOwner = interaction.user.id === config.OWNER_ID;
        const isAdmin = member.permissions.has('Administrator');
        
        if (!isOwner && !isAdmin) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Permission Denied**\n\n` +
                        `Only bot owner or administrators can use this command.`
                    )
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const nodeName = interaction.options.getString('node');

        // If no node specified, show stats
        if (!nodeName) {
            return this.showNodeStats(interaction, client);
        }

        // Switch to specified node
        return this.switchNode(interaction, client, nodeName);
    },

    async showNodeStats(interaction, client) {
        if (!client.nodeSelector) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Node Selector Not Available**\n\n` +
                        `The automatic node selector is not initialized.`
                    )
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }

        const stats = client.nodeSelector.getNodeStats();
        const currentNode = client.nodeSelector.getCurrentNode();

        if (stats.length === 0) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **No Nodes Available**\n\n` +
                        `No Lavalink nodes are configured.`
                    )
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }

        let statsText = '## 🌐 Lavalink Node Statistics\n\n';
        
        for (const node of stats) {
            const isCurrent = currentNode && currentNode.name === node.name;
            const statusEmoji = node.connected ? '🟢' : '🔴';
            const currentMarker = isCurrent ? ' **← CURRENT**' : '';
            const pingDisplay = typeof node.ping === 'number' ? `${node.ping}ms` : 'N/A';
            
            statsText += `${statusEmoji} **${node.name}**${currentMarker}\n`;
            statsText += `   • Host: \`${node.host}:${node.port}\`\n`;
            statsText += `   • Ping: \`${pingDisplay}\`\n`;
            statsText += `   • Status: ${node.connected ? 'Connected' : 'Disconnected'}\n\n`;
        }

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(statsText)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# Use \`/switchaudionode node:[name]\` to manually switch nodes\n` +
                    `-# Automatic switching enabled (switches to lowest ping node)`
                )
            );

        return interaction.editReply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
        });
    },

    async switchNode(interaction, client, nodeName) {
        if (!client.nodeSelector) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Node Selector Not Available**\n\n` +
                        `The automatic node selector is not initialized.`
                    )
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }

        try {
            const targetNode = await client.nodeSelector.forceSwitchToNode(nodeName);
            const pingData = client.nodeSelector.nodePings.get(targetNode.name);
            const ping = pingData?.ping || 'N/A';

            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.success} **Node Switched Successfully**\n\n` +
                        `Switched to **${targetNode.name}**\n` +
                        `• Host: \`${targetNode.host}:${targetNode.port}\`\n` +
                        `• Ping: \`${typeof ping === 'number' ? ping + 'ms' : ping}\`\n\n` +
                        `All active players have been migrated to the new node.`
                    )
                );

            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });

        } catch (error) {
            console.error('Node switch error:', error);
            
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Node Switch Failed**\n\n` +
                        `${error.message}\n\n` +
                        `-# Use \`/switchaudionode\` without parameters to see available nodes.`
                    )
                );

            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }
    }
};
