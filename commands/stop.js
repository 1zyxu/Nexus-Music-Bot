const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { hexToDecimal } = require('../helpers/colorHelper');
const { hasControlPermission } = require('../helpers/musicHelpers');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('stop')
        .setDescription('Stop music and clear the queue'),

    async execute(interaction) {
        const { client, member, guild } = interaction;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Voice Channel Required**\n\n` +
                        `You need to be in a voice channel to use this command.`
                    )
                );
            return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const player = client.poru.players.get(guild.id);
        
        if (!player) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **No Music Playing**\n\n` +
                        `There is no music currently playing.`
                    )
                );
            return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        if (member.voice.channel.id !== player.voiceChannel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Wrong Voice Channel**\n\n` +
                        `You must be in the same voice channel as the bot.`
                    )
                );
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

        const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
        const queueSize = player.queue ? player.queue.length : 0;
        
        if (player.queue) {
            player.queue.clear();
        }
        
        try {
            player.destroy();
        } catch (error) {
            console.error('[Stop] Player destroy error:', error.message);
        }
        
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `### Music Stopped ${emojis.stop}\n\n` +
                    `Music has been stopped and queue cleared.`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# Cleared: \`${queueSize}\` tracks • Stopped by: \`${interaction.user.username}\``
                )
            );
        
        return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    },
};

