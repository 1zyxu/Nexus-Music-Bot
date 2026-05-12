const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { customFilter } = require('poru');
const { togglePremiumFilter } = require('../helpers/premiumFilters');
const emojis = require('../emojis.json');

module.exports = {
    name: 'vibrato',
    async execute(message, args) {
        const { client, member, guild } = message;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const player = client.poru.players.get(guild.id);
        if (!player || !player.isConnected) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        if (member.voice.channel.id !== player.voiceChannel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You must be in the same voice channel as the bot!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        if (!(player.filters instanceof customFilter)) player.filters = new customFilter(player);

        const result = await togglePremiumFilter(player, 'vibrato', (filters) => {
            filters.setVibrato({ frequency: 2.0, depth: 0.5 });
        });
        
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    result.error ? `${emojis.error} Failed to apply filter. Please try again.` :
                    result.enabled ? `${emojis.success} **Premium Vibrato** filter has been **enabled**!\n\n-# Creates a wavering pitch effect.` :
                    `${emojis.success} **Vibrato** filter has been **disabled**.\n\n-# Restored to premium audio quality.`
                )
            );
        return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    },
};
