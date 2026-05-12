const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('connect')
        .setDescription('Make the bot join your voice channel'),
    
    async execute(interaction) {
        if (!interaction.member.voice.channelId) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        const voiceChannel = interaction.member.voice.channel;
        
        // Check bot permissions
        const permissions = voiceChannel.permissionsFor(interaction.client.user);
        if (!permissions.has(PermissionFlagsBits.Connect) || !permissions.has(PermissionFlagsBits.Speak)) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Missing permissions!**\n\n` +
                        `I need \`Connect\` and \`Speak\` permissions in ${voiceChannel}.`
                    )
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        let player = interaction.client.poru.players.get(interaction.guildId);
        
        if (player) {
            if (player.voiceChannel === interaction.member.voice.channelId) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.info} I'm already connected to ${voiceChannel}!`
                        )
                    );
                return interaction.reply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            } else {
                // Move to new channel
                player.voiceChannel = interaction.member.voice.channelId;
                player.connect({
                    guildId: interaction.guildId,
                    voiceChannel: interaction.member.voice.channelId,
                    textChannel: interaction.channelId,
                    deaf: true,
                    mute: false
                });
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.success} **Moved to your channel**\n\n` +
                            `Connected to ${voiceChannel}`
                        )
                    );
                return interaction.reply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }
        }

        // Create new player
        player = interaction.client.poru.createConnection({
            guildId: interaction.guildId,
            voiceChannel: interaction.member.voice.channelId,
            textChannel: interaction.channelId,
            deaf: true,
            mute: false
        });

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${emojis.success} **Connected!**\n\n` +
                    `Joined ${voiceChannel}\n\n` +
                    `-# Use \`/play\` to start playing music.`
                )
            );
        
        return interaction.reply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    },
};

