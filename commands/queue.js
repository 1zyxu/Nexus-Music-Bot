const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, MessageFlags, ComponentType } = require('discord.js');
const { hexToDecimal } = require('../helpers/colorHelper');
const { formatDuration } = require('../helpers/musicHelpers');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('queue')
        .setDescription('Show the current song queue'),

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

        const createQueuePage = async (page = 1) => {
            const itemsPerPage = 5;
            const totalPages = Math.ceil(player.queue.length / itemsPerPage) || 1;
            page = Math.max(1, Math.min(page, totalPages));

            const start = (page - 1) * itemsPerPage;
            const end = start + itemsPerPage;
            const currentQueue = player.queue.slice(start, end);

            const nowPlaying = player.currentTrack;
            
            // Calculate total duration
            let totalDuration = 0;
            player.queue.forEach(track => {
                if (track && track.info && track.info.length) {
                    totalDuration += track.info.length;
                }
            });
            
            const container = new ContainerBuilder();
            
            // Queue header
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ${emojis.queueManagement} Queue!`)
            );
            
            // Now Playing
            if (nowPlaying) {
                let npTitle = nowPlaying.info.title || 'Unknown';
                npTitle = npTitle.replace(/[[\]()]/g, '');
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `**Now Playing:** [${npTitle}](${nowPlaying.info.uri}) \`${formatDuration(nowPlaying.info.length)}\``
                    )
                );
            }
            
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            
            // Queue info
            if (player.queue.length > 0) {
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `**Total Tracks:** ${player.queue.length} | **Duration:** ${formatDuration(totalDuration)} | **Page:** ${page}/${totalPages}`
                    )
                );
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# Showing tracks ${start + 1}-${Math.min(end, player.queue.length)}`
                    )
                );
                container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            }
            
            // Show tracks with thumbnails
            if (currentQueue.length === 0) {
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent('**No tracks in queue**'));
            } else {
                currentQueue.forEach((track, index) => {
                    if (!track || !track.info) {
                        container.addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`**\`${start + index + 1}.\`** Unknown Track`)
                        );
                    } else {
                        let title = track.info.title || 'Unknown Title';
                        title = title.replace(/[[\]()]/g, '');
                        const author = track.info.author || 'Unknown Artist';
                        const length = track.info.length || 0;
                        const artworkUrl = track.info.artworkUrl || track.info.image;
                        
                        // Only add thumbnail for tracks with artwork to save component space
                        if (artworkUrl) {
                            try {
                                const section = new SectionBuilder()
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(
                                            `**\`${start + index + 1}.\` ${title}**\nBy ${author} \`${formatDuration(length)}\``
                                        )
                                    )
                                    .setThumbnailAccessory(
                                        new ThumbnailBuilder()
                                            .setDescription(title || 'Track')
                                            .setURL(artworkUrl)
                                    );
                                container.addSectionComponents(section);
                            } catch (e) {
                                console.error('Failed to add thumbnail:', e);
                                container.addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(
                                        `**\`${start + index + 1}.\` ${title}**\nBy ${author} \`${formatDuration(length)}\``
                                    )
                                );
                            }
                        } else {
                            container.addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `**\`${start + index + 1}.\` ${title}**\nBy ${author} \`${formatDuration(length)}\``
                                )
                            );
                        }
                    }
                });
            }
            
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            
            // Create dropdown for jumping to songs (max 25 options per page)
            if (player.queue.length > 0) {
                // Pages 1-5 show tracks 1-25, Pages 6+ show tracks 26-50
                const dropdownStart = page <= 5 ? 0 : 25;
                const dropdownEnd = Math.min(dropdownStart + 25, player.queue.length);
                
                const dropdownOptions = player.queue.slice(dropdownStart, dropdownEnd).map((track, index) => {
                    const actualIndex = dropdownStart + index;
                    const title = track?.info?.title || 'Unknown Track';
                    const truncatedTitle = title.length > 90 ? title.substring(0, 87) + '...' : title;
                    return {
                        label: `${actualIndex + 1}. ${truncatedTitle}`,
                        description: `Jump to this track`,
                        value: `jump_${actualIndex}`
                    };
                });
                
                const selectMenu = new StringSelectMenuBuilder()
                    .setCustomId(`queue_jump_${page}`)
                    .setPlaceholder(`Jump to a song (${dropdownStart + 1}-${dropdownEnd})`)
                    .addOptions(dropdownOptions);
                
                const selectRow = new ActionRowBuilder().addComponents(selectMenu);
                container.addActionRowComponents(selectRow);
            }
            
            // Buttons
            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`queue_prev_${page}`)
                    .setLabel('Previous')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === 1 || totalPages === 1),
                new ButtonBuilder()
                    .setCustomId(`queue_next_${page}`)
                    .setLabel('Next')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === totalPages || totalPages === 1),
                new ButtonBuilder()
                    .setCustomId('queue_clear')
                    .setLabel('Clear')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(player.queue.length === 0),
                new ButtonBuilder()
                    .setCustomId('queue_close')
                    .setLabel('Close')
                    .setStyle(ButtonStyle.Danger)
            );
            
            container.addActionRowComponents(buttons);

            return { components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 };
        };

        await interaction.reply(await createQueuePage(1));
        const response = await interaction.fetchReply();

        const collector = response.createMessageComponentCollector({ time: 300000 });

        collector.on('collect', async (i) => {
            if (i.user.id !== interaction.user.id) {
                return i.reply({ content: `${emojis.error} Only the command user can use these buttons!`, flags: MessageFlags.Ephemeral });
            }

            const customId = i.customId;
            
            // Handle Close button
            if (customId === 'queue_close') {
                collector.stop();
                await i.update({ components: [] });
                return;
            }
            
            // Handle Clear button
            if (customId === 'queue_clear') {
                if (player.queue) {
                    player.queue.clear();
                }
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.success} Queue cleared successfully!`)
                    );
                
                await i.update({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                });
                
                collector.stop();
                return;
            }
            
            // Handle Jump dropdown
            if (customId.startsWith('queue_jump')) {
                const selectedIndex = parseInt(i.values[0].split('_')[1]);
                
                // Validate index
                if (selectedIndex < 0 || selectedIndex >= player.queue.length) {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`${emojis.error} Invalid track selection!`)
                        );
                    return i.reply({ components: [container], flags: MessageFlags.Ephemeral });
                }
                
                // Move all tracks before the selected one to the end
                const tracksToMove = [];
                for (let j = 0; j < selectedIndex && player.queue.length > 0; j++) {
                    const track = player.queue.shift();
                    if (track) tracksToMove.push(track);
                }
                
                // Add them to the end
                tracksToMove.forEach(track => player.queue.add(track));
                
                // Skip current track to play the selected one
                player.skip();
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.success} Jumped to track #${selectedIndex + 1}!`)
                    );
                
                await i.update({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                });
                
                collector.stop();
                return;
            }
            
            // Handle pagination
            const currentPage = parseInt(customId.split('_')[2]);
            let newPage = currentPage;

            if (customId.startsWith('queue_prev')) {
                newPage = currentPage - 1;
            } else if (customId.startsWith('queue_next')) {
                newPage = currentPage + 1;
            }

            await i.update(await createQueuePage(newPage));
        });

        collector.on('end', () => {
            response.edit({ components: [] }).catch(() => {});
        });
    },
};


