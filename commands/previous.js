const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('previous')
        .setDescription('Play or add the previous track')
        .addStringOption(option =>
            option.setName('action')
                .setDescription('Choose action')
                .setRequired(true)
                .addChoices(
                    { name: 'Play - Go back to previous track', value: 'play' },
                    { name: 'Add - Add previous track to queue', value: 'add' }
                )),
    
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

        const player = interaction.client.poru.players.get(interaction.guildId);
        
        if (!player) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No music player found!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        if (interaction.member.voice.channelId !== player.voiceChannel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You need to be in the same voice channel as the bot!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        const previousTrack = player._lastPlayedTrack;
        
        if (!previousTrack || !previousTrack.info) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No previous track found!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        const action = interaction.options.getString('action');
        
        if (action === 'play') {
            // Stop current track and play previous immediately
            player.queue.unshift(previousTrack);
            
            // If there's a current track, stop it to trigger the next track
            if (player.currentTrack) {
                player.stop();
            } else {
                // If nothing is playing, start playing
                const track = player.queue.shift();
                await player.play(track);
            }
            
            // Remove emojis from title
            const removeEmojis = (text) => {
                if (!text) return text;
                return text.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]|[\u{FE00}-\u{FE0F}]/gu, '').trim();
            };
            const cleanTitle = removeEmojis(previousTrack.info.title || 'Unknown Track');
            const trackUri = previousTrack.info.uri || '#';
            
            const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `### Playing Previous Track ${emojis.success}\n\n` +
                        `Now playing: **[${cleanTitle}](${trackUri})**`
                    )
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# Requested by: \`${interaction.user.username}\``
                    )
                );
            
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        } else {
            // Add to queue
            const MAX_QUEUE_SIZE = 50;
            
            if (player.queue.length >= MAX_QUEUE_SIZE) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} Queue is full! Maximum queue size is ${MAX_QUEUE_SIZE} songs.`
                        )
                    );
                return interaction.reply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }
            
            player.queue.add(previousTrack);
            
            // Remove emojis from title
            const removeEmojis = (text) => {
                if (!text) return text;
                return text.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]|[\u{FE00}-\u{FE0F}]/gu, '').trim();
            };
            const cleanTitle = removeEmojis(previousTrack.info.title || 'Unknown Track');
            const trackUri = previousTrack.info.uri || '#';
            
            const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `### Track Added ${emojis.success}\n\n` +
                        `**[${cleanTitle}](${trackUri})** added to queue.`
                    )
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# Position: \`#${player.queue.length}\` • Added by: \`${interaction.user.username}\``
                    )
                );
            
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }
    },
};

