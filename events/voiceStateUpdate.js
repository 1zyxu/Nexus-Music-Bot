const { Events, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');

const aloneTimeouts = new Map();

module.exports = {
    name: Events.VoiceStateUpdate,
    async execute(oldState, newState) {
        const client = newState.client || oldState.client;
        const guild = newState.guild;
        const player = client.poru.players.get(guild.id);
        
        if (!player) return;

        if (newState.id === client.user.id) {
            // Bot was moved to a different channel
            if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
                // Update player voice channel
                player.voiceChannel = newState.channelId;
                
                const channel = client.channels.cache.get(player.textChannel);
                if (channel) {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `${emojis.info} I was moved to <#${newState.channelId}>. Music will continue playing.`
                            )
                        );
                    await channel.send({
                        components: [container],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    }).catch(() => {});
                }
                return;
            }
            
            // Bot was disconnected
            if (!newState.channelId) {
                // Clear inactivity timeout first to prevent duplicate messages
                if (aloneTimeouts.has(guild.id)) {
                    clearTimeout(aloneTimeouts.get(guild.id));
                    aloneTimeouts.delete(guild.id);
                }
                
                const channel = client.channels.cache.get(player.textChannel);
                if (channel) {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `${emojis.stop} I was disconnected from the voice channel. Clearing the queue.`
                            )
                        );
                    await channel.send({
                        components: [container],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    }).catch(() => {});
                }
                
                if (player.updateInterval) clearInterval(player.updateInterval);
                if (player.buttonCollector) {
                    try {
                        player.buttonCollector.stop('botDisconnected');
                    } catch (e) {}
                }
                if (player.filterCollector) {
                    try {
                        player.filterCollector.stop('botDisconnected');
                    } catch (e) {}
                }
                
                player.destroy();
                
                return;
            }
        }
        
        const voiceChannel = guild.channels.cache.get(player.voiceChannel);
        if (!voiceChannel) return;
        
        const members = voiceChannel.members.filter(m => !m.user.bot);
        
        if (members.size === 0) {
            if (!aloneTimeouts.has(guild.id)) {
                const timeout = setTimeout(async () => {
                    const currentPlayer = client.poru.players.get(guild.id);
                    if (!currentPlayer) {
                        aloneTimeouts.delete(guild.id);
                        return;
                    }
                    
                    const currentVoiceChannel = guild.channels.cache.get(currentPlayer.voiceChannel);
                    if (!currentVoiceChannel) {
                        aloneTimeouts.delete(guild.id);
                        return;
                    }
                    
                    const currentMembers = currentVoiceChannel.members.filter(m => !m.user.bot);
                    if (currentMembers.size === 0) {
                        const channel = client.channels.cache.get(currentPlayer.textChannel);
                        if (channel) {
                            const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
                            const container = new ContainerBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`## Bot Left Voice Channel`)
                                )
                                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`I left the voice channel because everyone left.`)
                                )
                                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`-# \`/247\` is not available`)
                                )
                                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                            await channel.send({
                                components: [container],
                                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                            }).catch(() => {});
                        }
                        
                        if (currentPlayer.updateInterval) clearInterval(currentPlayer.updateInterval);
                        if (currentPlayer.buttonCollector) {
                            try {
                                currentPlayer.buttonCollector.stop('aloneInChannel');
                            } catch (e) {}
                        }
                        if (currentPlayer.filterCollector) {
                            try {
                                currentPlayer.filterCollector.stop('aloneInChannel');
                            } catch (e) {}
                        }
                        
                        currentPlayer.destroy();
                    }
                    
                    aloneTimeouts.delete(guild.id);
                }, 60000);
                
                aloneTimeouts.set(guild.id, timeout);
            }
        } else {
            if (aloneTimeouts.has(guild.id)) {
                clearTimeout(aloneTimeouts.get(guild.id));
                aloneTimeouts.delete(guild.id);
            }
        }
    },
};

