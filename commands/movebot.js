const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, ChannelType } = require('discord.js');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('movebot')
        .setDescription('Move the music bot to another voice channel')
        .addChannelOption(option =>
            option
                .setName('channel')
                .setDescription('The voice channel to move the bot to')
                .addChannelTypes(ChannelType.GuildVoice)
                .setRequired(true)
        ),
    
    async execute(interaction) {
        const { client, member, guild } = interaction;
        const targetChannel = interaction.options.getChannel('channel');
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        const player = client.poru.players.get(guild.id);
        if (!player) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        // Check if target channel is a voice channel
        if (!targetChannel.isVoiceBased()) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} Please select a valid voice channel!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        // Check if bot has permission to join the target channel
        const permissions = targetChannel.permissionsFor(guild.members.me);
        if (!permissions.has('Connect') || !permissions.has('Speak')) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} I don't have permission to join ${targetChannel}!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        try {
            // Move the bot to the new channel
            player.voiceChannel = targetChannel.id;
            await guild.members.me.voice.setChannel(targetChannel);

            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.success} **Bot Moved Successfully!**\n\nI'm now in ${targetChannel}. Music will continue playing without interruption!`)
                );
            
            await interaction.reply({
                components: [container],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        } catch (error) {
            console.error('Error moving bot:', error);
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Failed to Move Bot**\n\n` +
                        `Unable to move the bot to the voice channel. Please try again.`
                    )
                );
            
            await interaction.reply({
                components: [container],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }
    },
};
