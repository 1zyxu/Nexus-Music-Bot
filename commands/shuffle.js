const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { hexToDecimal } = require('../helpers/colorHelper');
const { hasControlPermission } = require('../helpers/musicHelpers');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('shuffle')
        .setDescription('Shuffle the queue order'),

    async execute(interaction) {
        const { client, member, guild } = interaction;
        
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

        if (!player.queue || player.queue.length < 2) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Not Enough Tracks**\n\n` +
                        `Need at least 2 tracks in the queue to shuffle.`
                    )
                );
            return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        // Unified spam detection
        const { checkSpam } = require('../helpers/spamDetection');
        const spamCheck = checkSpam(interaction.user.id, 'shuffle', player);
        
        if (!spamCheck.allowed) {
            if (spamCheck.isSpammer) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **Spam Detected!**\n\n` +
                            `Please wait \`${spamCheck.timeLeft}s\` before using music controls again.\n\n` +
                            `-# Spamming buttons or commands will result in longer cooldowns.`
                        )
                    );
                return interaction.reply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            } else {
                return interaction.deferReply({ flags: MessageFlags.Ephemeral }).then(() => 
                    interaction.deleteReply().catch((e) => console.error('Delete reply error:', e.message))
                );
            }
        }

        const queueSize = player.queue ? player.queue.length : 0;
        player.queue.shuffle();
        
        // Delete previous shuffle message if exists
        if (player._lastShuffleMessage) {
            try {
                await player._lastShuffleMessage.delete();
            } catch (e) {}
        }
        
        const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `### Queue Shuffled ${emojis.shuffle}\n\n` +
                    `Queue has been shuffled randomly.`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# Tracks: \`${queueSize}\` • Shuffled by: \`${interaction.user.username}\``
                )
            );
        
        await interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        
        const sentMessage = await interaction.fetchReply();
        player._lastShuffleMessage = sentMessage;
    },
};

