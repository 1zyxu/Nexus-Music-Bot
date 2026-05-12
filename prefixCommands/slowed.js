const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { customFilter } = require('poru');
const { togglePremiumFilter } = require('../helpers/premiumFilters');
const emojis = require('../emojis.json');

module.exports = {
    name: 'slowed',
    async execute(message, args) {
        const { client, member, guild } = message;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`)
                );
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const player = client.poru.players.get(guild.id);
        if (!player || !player.isConnected) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`)
                );
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        if (member.voice.channel.id !== player.voiceChannel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You must be in the same voice channel as the bot!`)
                );
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        if (!(player.filters instanceof customFilter)) {
            player.filters = new customFilter(player);
        }

        const result = await togglePremiumFilter(player, 'slowed', (filters) => {
            filters.setTimescale({ speed: 0.8, pitch: 0.8, rate: 1.0 });
        });
        
        if (result.error) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} Failed to apply filter. Please try again.`)
                );
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }
        
        if (result.enabled) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.success} **Premium Slowed + Reverb** filter has been **enabled**!\n\n-# Slower tempo with reverb for a chill, atmospheric vibe.`)
                );
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        } else {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.success} **Slowed + Reverb** filter has been **disabled**.\n\n-# Restored to premium audio quality.`)
                );
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }
    },
};
