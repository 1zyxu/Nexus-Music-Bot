const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, MessageFlags, SectionBuilder, ThumbnailBuilder } = require('discord.js');
const { formatDuration } = require('../helpers/musicHelpers');
const fs = require('fs');
const path = require('path');
const emojis = require('../emojis.json');

// Helper function to remove emojis from text
function removeEmojis(text) {
    if (!text) return text;
    return text.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]|[\u{FE00}-\u{FE0F}]/gu, '').trim();
}

// Helper functions for file-based storage
function getFavoritesPath(userId) {
    const dir = path.join(__dirname, '../data/favorite');
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    return path.join(dir, `${userId}.json`);
}

function loadFavorites(userId) {
    const filePath = getFavoritesPath(userId);
    if (!fs.existsSync(filePath)) {
        return [];
    }
    try {
        const data = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error loading favorites:', error);
        return [];
    }
}

function saveFavorites(userId, favorites) {
    const filePath = getFavoritesPath(userId);
    try {
        fs.writeFileSync(filePath, JSON.stringify(favorites, null, 2), 'utf8');
    } catch (error) {
        console.error('Error saving favorites:', error);
    }
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('favoritelist')
        .setDescription('Show your favorite songs'),
    
    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        
        const userId = interaction.user.id;
        let favorites = loadFavorites(userId);

        if (!favorites || favorites.length === 0) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You don't have any favorite songs yet!`)
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        const itemsPerPage = 10;
        let selectedSongIndex = null;

        function createFavoriteListContainer(page = 1, selectedSong = null) {
            const totalPages = Math.ceil(favorites.length / itemsPerPage) || 1;
            page = Math.max(1, Math.min(page, totalPages));
            const start = (page - 1) * itemsPerPage;
            const end = start + itemsPerPage;
            const currentPageFavorites = favorites.slice(start, end);

            if (selectedSong) {
                // Show selected song view with thumbnail
                let thumbnailUrl = 'https://i.imgur.com/QpjVOmM.png';
                
                if (selectedSong.uri && selectedSong.uri.includes('youtube.com') || selectedSong.uri && selectedSong.uri.includes('youtu.be')) {
                    const videoIdMatch = selectedSong.uri.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\s]+)/);
                    if (videoIdMatch) {
                        thumbnailUrl = `https://img.youtube.com/vi/${videoIdMatch[1]}/maxresdefault.jpg`;
                    }
                } else if (selectedSong.thumbnail) {
                    thumbnailUrl = selectedSong.thumbnail;
                }
                
                const section = new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `<a:like:1440594480922361886> **Selected Track**\n\n` +
                            `**[${removeEmojis(selectedSong.title)}](${selectedSong.uri})**\n` +
                            `Duration: \`${formatDuration(selectedSong.length)}\``
                        )
                    );
                
                try {
                    section.setThumbnailAccessory(
                        new ThumbnailBuilder()
                            .setDescription(selectedSong.title || 'Track')
                            .setURL(thumbnailUrl)
                    );
                } catch (e) {
                    console.error('Failed to add thumbnail:', e);
                }

                const container = new ContainerBuilder()
                    .addSectionComponents(section)
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

                const actionButtons = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('favorite_play')
                        .setLabel('Play')
                        .setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder()
                        .setCustomId('favorite_queue')
                        .setLabel('Queue')
                        .setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder()
                        .setCustomId('favorite_remove')
                        .setLabel('Remove')
                        .setStyle(ButtonStyle.Secondary),
                    new ButtonBuilder()
                        .setCustomId('favorite_back')
                        .setLabel('Back')
                        .setStyle(ButtonStyle.Secondary)
                );

                container.addActionRowComponents(actionButtons)
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `-# Page ${page}/${totalPages} • Total: ${favorites.length} songs`
                        )
                    );

                return { container };
            }

            // Show list view
            const list = currentPageFavorites.map((f, idx) => 
                `**\`${start + idx + 1}.\`** [${f.title}](${f.uri}) - \`${formatDuration(f.length)}\``
            ).join('\n');

            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId(`favorite_select_${page}`)
                .setPlaceholder('Select a song')
                .addOptions(
                    currentPageFavorites.map((f, idx) => ({
                        label: f.title && f.title.length > 100 ? f.title.substring(0, 97) + '...' : (f.title || 'Unknown'),
                        description: `Duration: ${formatDuration(f.length || 0)}`,
                        value: (start + idx).toString(),
                    }))
                );

            const selectRow = new ActionRowBuilder().addComponents(selectMenu);

            const navButtons = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`favorite_prev_${page}`)
                    .setLabel('Previous')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === 1),
                new ButtonBuilder()
                    .setCustomId('favorite_all_play')
                    .setLabel('Play All')
                    .setStyle(ButtonStyle.Secondary),
                new ButtonBuilder()
                    .setCustomId(`favorite_next_${page}`)
                    .setLabel('Next')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === totalPages)
            );

            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`<a:like:1440594480922361886> **Your Favorite Songs**`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(list)
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addActionRowComponents(selectRow)
                .addActionRowComponents(navButtons)
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# Page ${page}/${totalPages} • Total: ${favorites.length} songs`
                    )
                );

            return { container };
        }

        let currentPage = 1;
        const { container } = createFavoriteListContainer(currentPage);
        const message = await interaction.editReply({
            components: [container],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
        });

        const collector = message.createMessageComponentCollector({
            filter: (i) => i.user.id === interaction.user.id,
            time: 5 * 60 * 1000,
        });

        collector.on('collect', async (i) => {
            const customId = i.customId;

            if (customId.startsWith('favorite_select_')) {
                selectedSongIndex = parseInt(i.values[0], 10);
                const selectedSong = favorites[selectedSongIndex];
                const { container } = createFavoriteListContainer(currentPage, selectedSong);
                await i.update({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                });
            } else if (customId === 'favorite_play') {
                if (selectedSongIndex === null) return;
                
                if (!i.member.voice.channelId) {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`)
                        );
                    return i.reply({
                        components: [container],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }

                await i.deferUpdate();

                const selectedSong = favorites[selectedSongIndex];
                let player = i.client.poru.players.get(i.guildId);
                
                if (!player) {
                    player = i.client.poru.createConnection({
                        guildId: i.guildId,
                        voiceChannel: i.member.voice.channelId,
                        textChannel: i.channelId,
                        deaf: true,
                    });
                }

                player.queue.clear();
                const res = await i.client.poru.resolve({ query: selectedSong.uri, requester: i.user });
                if (res && res.tracks && res.tracks[0]) {
                    const track = res.tracks[0];
                    player.queue.add(track);
                    if (!player.isPlaying && player.isConnected) player.play();
                    
                    // Delete and recreate Now Playing message
                    const { recreateNowPlayingMessage } = require('../helpers/updateNowPlaying');
                    await recreateNowPlayingMessage(player, i.client);
                    
                    // Send non-ephemeral success message
                    const successContainer = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `### Track Added <a:like:1440594480922361886>\n\n` +
                                `**[${removeEmojis(selectedSong.title)}](${selectedSong.uri})** by \`${removeEmojis(selectedSong.author || 'Unknown')}\` added to queue.`
                            )
                        )
                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `-# Position \`#${player.queue.length}\` • Duration: \`${formatDuration(track.info.length)}\` • By: \`${i.user.username}\``
                            )
                        );
                    await i.followUp({
                        components: [successContainer],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    });
                }

                selectedSongIndex = null;
                const { container } = createFavoriteListContainer(currentPage);
                await i.editReply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                });
            } else if (customId === 'favorite_queue') {
                if (selectedSongIndex === null) return;
                
                if (!i.member.voice.channelId) {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`)
                        );
                    return i.reply({
                        components: [container],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }

                await i.deferUpdate();

                const selectedSong = favorites[selectedSongIndex];
                let player = i.client.poru.players.get(i.guildId);
                
                if (!player) {
                    player = i.client.poru.createConnection({
                        guildId: i.guildId,
                        voiceChannel: i.member.voice.channelId,
                        textChannel: i.channelId,
                        deaf: true,
                    });
                }

                const res = await i.client.poru.resolve({ query: selectedSong.uri, requester: i.user });
                if (res && res.tracks && res.tracks[0]) {
                    const track = res.tracks[0];
                    player.queue.add(track);
                    if (!player.isPlaying && player.isConnected) player.play();
                    
                    // Delete and recreate Now Playing message
                    const { recreateNowPlayingMessage } = require('../helpers/updateNowPlaying');
                    await recreateNowPlayingMessage(player, i.client);
                    
                    // Send non-ephemeral success message
                    const successContainer = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `### Track Added <a:like:1440594480922361886>\n\n` +
                                `**[${removeEmojis(selectedSong.title)}](${selectedSong.uri})** by \`${removeEmojis(selectedSong.author || 'Unknown')}\` added to queue.`
                            )
                        )
                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `-# Position \`#${player.queue.length}\` • Duration: \`${formatDuration(track.info.length)}\` • By: \`${i.user.username}\``
                            )
                        );
                    await i.followUp({
                        components: [successContainer],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    });
                }

                selectedSongIndex = null;
                const { container } = createFavoriteListContainer(currentPage);
                await i.editReply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                });
            } else if (customId === 'favorite_remove') {
                if (selectedSongIndex === null) return;
                
                const removedSong = favorites[selectedSongIndex];
                favorites.splice(selectedSongIndex, 1);
                saveFavorites(userId, favorites);
                selectedSongIndex = null;

                if (favorites.length === 0) {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `${emojis.success} **${removedSong.title}** removed from favorites!\n\n` +
                                `${emojis.error} You don't have any favorite songs left.`
                            )
                        );
                    return i.update({ 
                        components: [container], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                    });
                }

                const totalPages = Math.ceil(favorites.length / itemsPerPage);
                if (currentPage > totalPages) currentPage = totalPages;

                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.success} **${removedSong.title}** removed from favorites!`)
                    );
                await i.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });

                const { container: listContainer } = createFavoriteListContainer(currentPage);
                await i.message.edit({
                    components: [listContainer],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                });
            } else if (customId === 'favorite_back') {
                selectedSongIndex = null;
                const { container } = createFavoriteListContainer(currentPage);
                await i.update({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                });
            } else if (customId === 'favorite_all_play') {
                if (!i.member.voice.channelId) {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`)
                        );
                    return i.reply({
                        components: [container],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }

                await i.deferUpdate();

                let player = i.client.poru.players.get(i.guildId);
                
                if (!player) {
                    player = i.client.poru.createConnection({
                        guildId: i.guildId,
                        voiceChannel: i.member.voice.channelId,
                        textChannel: i.channelId,
                        deaf: true,
                    });
                }

                player.queue.clear();
                let addedCount = 0;

                for (const fav of favorites) {
                    try {
                        const res = await i.client.poru.resolve({ query: fav.uri, requester: i.user });
                        if (res && res.tracks && res.tracks[0]) {
                            player.queue.add(res.tracks[0]);
                            addedCount++;
                        }
                    } catch (error) {
                        console.error('Error adding favorite:', error);
                    }
                }

                if (!player.isPlaying && player.isConnected) player.play();

                // Delete and recreate Now Playing message with updated queue
                const { recreateNowPlayingMessage } = require('../helpers/updateNowPlaying');
                await recreateNowPlayingMessage(player, i.client);

                // Calculate total duration
                const totalDuration = favorites.reduce((sum, f) => sum + (f.length || 0), 0);

                // Send non-ephemeral success message
                const successContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `### Playlist Added <a:like:1440594480922361886>\n\n` +
                            `**Favorites** with \`${addedCount}\` tracks added to queue.`
                        )
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `-# Total Duration: \`${formatDuration(totalDuration)}\` • By: \`${i.user.username}\``
                        )
                    );
                await i.followUp({
                    components: [successContainer],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            } else if (customId.startsWith('favorite_prev_')) {
                currentPage--;
                selectedSongIndex = null;
                const { container } = createFavoriteListContainer(currentPage);
                await i.update({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                });
            } else if (customId.startsWith('favorite_next_')) {
                currentPage++;
                selectedSongIndex = null;
                const { container } = createFavoriteListContainer(currentPage);
                await i.update({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2,
                });
            }
        });

        collector.on('end', () => {
            const { container } = createFavoriteListContainer(currentPage);
            interaction.editReply({
                components: [container],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(() => {});
        });
    },
};
