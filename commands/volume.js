const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { hexToDecimal } = require('../helpers/colorHelper');
const { hasControlPermission } = require('../helpers/musicHelpers');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('volume')
        .setDescription('Set music volume (up to 200% with anti-clipping protection)')
        .addIntegerOption(option =>
            option.setName('level')
                .setDescription('Volume level (1-200) - Premium quality, no audio cutting')
                .setRequired(true)
                .setMinValue(1)
                .setMaxValue(200)
        ),

    async execute(interaction) {
        const { client, member, guild, options } = interaction;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`));
            return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const player = client.poru.players.get(guild.id);
        
        if (!player) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`));
            return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        if (member.voice.channel.id !== player.voiceChannel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You must be in the same voice channel as the bot!`));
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

        const requestedLevel = options.getInteger('level');
        const oldVolume = player.volume;
        
        // Apply volume protection to prevent clipping
        const { validateVolume } = require('../helpers/volumeProtection');
        const validation = validateVolume(requestedLevel);
        
        // Set validated volume
        player.setVolume(validation.volume);
        
        // No need for soft limiter - Lavalink handles this internally
        // Applying filters can cause audio quality degradation
        
        // Save volume preference for this guild
        const { saveVolume } = require('../helpers/volumeManager');
        saveVolume(guild.id, validation.volume);
        
        const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
        
        // Build response with warnings if needed
        let responseText = `### Volume Adjusted ${emojis.volume}\n\n` +
            `Volume set to \`${validation.volume}%\``;
        
        if (validation.adjusted) {
            responseText += `\n\n⚠️ **Adjusted from ${requestedLevel}% for audio protection**`;
        }
        
        if (validation.volume > 130) {
            responseText += `\n\n✨ **Premium Mode Active**\nAnti-clipping protection enabled for crystal-clear audio`;
        }
        
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(responseText)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# Previous: \`${oldVolume}%\` • Adjusted by: \`${interaction.user.username}\`${validation.warnings.length > 0 ? '\n-# ' + validation.warnings.join('\n-# ') : ''}`
                )
            );
        
        return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    },
};

