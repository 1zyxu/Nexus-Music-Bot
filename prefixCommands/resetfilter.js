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

        // Reset ALL tracked audio states
        player._activeFilters = {};
        player._voiceMod = 'none';
        player._surroundProfile = 'none';
        player._audioMode = 'studio';

        // Clear and fully reset all filter types
        player.filters.clearFilters();
        
        if (typeof player.filters.setTimescale === 'function') {
            player.filters.setTimescale({ speed: 1.0, pitch: 1.0, rate: 1.0 });
        }
        if (typeof player.filters.setRotation === 'function') {
            player.filters.setRotation({ rotationHz: 0.0 });
        }
        if (typeof player.filters.setChannelMix === 'function') {
            player.filters.setChannelMix({
                leftToLeft: 1.0, leftToRight: 0.0,
                rightToLeft: 0.0, rightToRight: 1.0
            });
        }
        if (typeof player.filters.setTremolo === 'function') {
            player.filters.setTremolo({ frequency: 0, depth: 0 });
        }
        if (typeof player.filters.setVibrato === 'function') {
            player.filters.setVibrato({ frequency: 0, depth: 0 });
        }

        // Restore Studio Reference EQ
        await applyPremiumEQ(player);

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`${emojis.success} **All Audio Effects Cleared!**\n\nAll filters, voice mods, and surround effects removed.\nRestored to **Studio Reference** audio quality.`)
            );
        
        return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    },
};
