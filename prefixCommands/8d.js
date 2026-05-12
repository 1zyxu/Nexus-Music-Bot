const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { customFilter } = require('poru');
const emojis = require('../emojis.json');

module.exports = {
    name: '8d',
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

        try {
            if (!(player.filters instanceof customFilter)) {
                player.filters = new customFilter(player);
            }

            if (!player._activeFilters) player._activeFilters = {};
            const isEnabled = player._activeFilters['8d'];
            
            if (isEnabled) {
                delete player._activeFilters['8d'];
                player.filters.clearFilters();
                player.filters.setEqualizer([
                    { band: 0, gain: 0.03 }, { band: 1, gain: 0.04 }, { band: 2, gain: 0.05 },
                    { band: 3, gain: 0.04 }, { band: 4, gain: 0.03 }, { band: 5, gain: 0.02 },
                    { band: 6, gain: 0.03 }, { band: 7, gain: 0.04 }, { band: 8, gain: 0.05 },
                    { band: 9, gain: 0.06 }, { band: 10, gain: 0.05 }, { band: 11, gain: 0.04 },
                    { band: 12, gain: 0.03 }, { band: 13, gain: 0.02 }, { band: 14, gain: 0.02 }
                ]);
                await player.filters.updateFilters();
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.success} **8D Audio** filter has been **disabled**.\n\n-# Restored to premium audio quality.`)
                    );
                return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
            } else {
                player._activeFilters['8d'] = true;
                player.filters.clearFilters();
                player.filters.setRotation({ rotationHz: 0.2 });
                await player.filters.updateFilters();
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.success} **Premium 8D Audio** filter has been **enabled**!\n\n-# Experience immersive 360° surround sound effect.`)
                    );
                return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
            }
        } catch (error) {
            console.error('8D filter error:', error);
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} Failed to apply filter: ${error.message}`)
                );
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }
    },
};
