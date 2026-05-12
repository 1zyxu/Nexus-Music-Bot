const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { customFilter } = require('poru');
const { applyPremiumEQ } = require('../helpers/premiumFilters');
const emojis = require('../emojis.json');

module.exports = {
    name: 'resetfilter',
    async execute(message, args) {
        const { client, member, guild } = message;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const player = client.poru.players.get(guild.id);
        if (!player) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        if (!(player.filters instanceof customFilter)) player.filters = new customFilter(player);

        player._activeFilters = {};
        player.filters.clearFilters();
        await applyPremiumEQ(player);

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`${emojis.success} **Audio Filters Cleared!**\n\nAll effects have been removed. Music is now playing with premium audio quality.`)
            );
        
        return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    },
};
