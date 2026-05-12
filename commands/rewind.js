const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { hasControlPermission, formatDuration } = require('../helpers/musicHelpers');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rewind')
        .setDescription('Rewind the current track')
        .addIntegerOption(option =>
            option.setName('seconds')
                .setDescription('Number of seconds to rewind (e.g., 15)')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(600)
        ),
    
    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guild.id);
        
        if (!player || !player.currentTrack) {
            return interaction.reply({
                content: `${emojis.error} Nothing is currently playing.`,
                flags: MessageFlags.Ephemeral
            });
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

        const seconds = interaction.options.getInteger('seconds');
        const newPosition = Math.max(0, player.position - (seconds * 1000));
        
        player.seek(newPosition);

        const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `### Rewound Track ${emojis.back}\n\n` +
                    `Jumped back **${seconds}s** in the track.`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# New position: \`${formatDuration(newPosition)}\` • By: \`${interaction.user.username}\``
                )
            );

        await interaction.reply({
            components: [container],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    },
};
