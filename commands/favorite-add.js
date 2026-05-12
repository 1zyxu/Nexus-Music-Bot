const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('../config');
const emojis = require('../emojis.json');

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
        .setName('favoriteadd')
        .setDescription('Add a song to your favorites')
        .addStringOption(option =>
            option.setName('search')
                .setDescription('Song title or URL (leave empty to add current track)')
                .setRequired(false)
                .setAutocomplete(true)
        ),
    
    async autocomplete(interaction) {
        const { client } = interaction;
        const focusedValue = interaction.options.getFocused();

        if (focusedValue.toLowerCase().includes('spotify') || focusedValue.toLowerCase().includes('youtube')) {
            const truncatedUrl = focusedValue.length > 50 ? focusedValue.slice(0, 47) + '...' : focusedValue;
            return interaction.respond([{ 
                name: `Add: ${truncatedUrl}`, 
                value: focusedValue 
            }]);
        }

        if (!client._musicAutocompleteCache) client._musicAutocompleteCache = new Map();
        const searchCache = client._musicAutocompleteCache;

        if (searchCache.has(focusedValue)) {
            return interaction.respond(searchCache.get(focusedValue));
        }

        if (!focusedValue || focusedValue.trim().length === 0) {
            return interaction.respond([]);
        }

        if (!client.poru || typeof client.poru.resolve !== 'function') {
            return interaction.respond([]);
        }

        try {
            let source = config.MUSIC.DEFAULT_PLATFORM || 'ytsearch';
            const res = await client.poru.resolve({ query: focusedValue, source: source, requester: interaction.user });
            if (!res || !res.tracks || !Array.isArray(res.tracks) || res.tracks.length === 0) {
                return interaction.respond([]);
            }
            const choices = res.tracks.slice(0, config.MUSIC.AUTOCOMPLETE_LIMIT).map((choice) => ({
                name: choice.info.title.length > 90 ? choice.info.title.slice(0, 87) + '…' : choice.info.title,
                value: choice.info.uri,
            }));
            searchCache.set(focusedValue, choices);
            return interaction.respond(choices);
        } catch (e) {
            return interaction.respond([]);
        }
    },

    async execute(interaction) {
        const { client, guild } = interaction;
        
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        
        const userId = interaction.user.id;
        const query = interaction.isChatInputCommand() ? interaction.options.getString('search') : null;

        // Load current favorites
        const favorites = loadFavorites(userId);
        const MAX_FAVORITES = 50;

        if (favorites.length >= MAX_FAVORITES) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Favorites Limit Reached**\n\n` +
                        `You've reached the maximum limit of \`${MAX_FAVORITES}\` favorite songs.\n` +
                        `Please remove some favorites before adding more.`
                    )
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        let tracks = [];

        if (query) {
            const res = await client.poru.resolve({ query, requester: interaction.user });
            
            if (!res || !res.tracks || res.tracks.length === 0) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **No Results Found**\n\n` +
                            `Could not find any songs matching your search.`
                        )
                    );
                return interaction.editReply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }

            // Check if it's a playlist
            if (res.loadType === 'playlist' || res.loadType === 'PLAYLIST_LOADED') {
                tracks = res.tracks;
            } else {
                tracks = [res.tracks[0]];
            }
        } else {
            const player = client.poru.players.get(guild.id);
            const currentTrack = player?.currentTrack;
            
            if (!currentTrack) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **No Track Playing**\n\n` +
                            `There's no track currently playing.\n` +
                            `Either search for a song or play music first.`
                        )
                    );
                return interaction.editReply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }
            tracks = [currentTrack];
        }

        // Calculate how many can be added
        const remainingSlots = MAX_FAVORITES - favorites.length;
        const tracksToAdd = tracks.slice(0, remainingSlots);
        const skippedCount = tracks.length - tracksToAdd.length;

        let addedCount = 0;
        let duplicateCount = 0;

        for (const track of tracksToAdd) {
            const existing = favorites.find(f => f.identifier === track.info.identifier);

            if (existing) {
                duplicateCount++;
                continue;
            }

            favorites.push({
                identifier: track.info.identifier,
                title: track.info.title,
                author: track.info.author,
                length: track.info.length,
                uri: track.info.uri,
                thumbnail: track.info.artworkUrl || track.info.image || null,
                addedAt: Date.now()
            });
            addedCount++;
        }

        if (addedCount > 0) {
            saveFavorites(userId, favorites);
        }

        // Build professional response message
        const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
        
        if (addedCount === 0 && duplicateCount === 0) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **No Songs Added**\n\n` +
                        `No songs were added to your favorites.`
                    )
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        let message = '';
        
        if (addedCount === 1) {
            message = `### Track Added <a:like:1440594480922361886>\n\n` +
                `**[${tracksToAdd[0].info.title}](${tracksToAdd[0].info.uri})** by \`${tracksToAdd[0].info.author || 'Unknown'}\` added to favorites.`;
        } else if (addedCount > 1) {
            message = `### Playlist Added <a:like:1440594480922361886>\n\n` +
                `**Your Selection** with \`${addedCount}\` tracks added to favorites.`;
        }

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(message)
            );

        // Add footer with additional info
        let footerParts = [];
        if (duplicateCount > 0) {
            footerParts.push(`Skipped \`${duplicateCount}\` duplicate${duplicateCount > 1 ? 's' : ''}`);
        }
        if (skippedCount > 0) {
            footerParts.push(`Skipped \`${skippedCount}\` (limit: ${MAX_FAVORITES})`);
        }
        footerParts.push(`Total: \`${favorites.length}/${MAX_FAVORITES}\``);

        if (footerParts.length > 0) {
            container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`-# ${footerParts.join(' • ')}`)
                );
        }
        
        return interaction.editReply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
        });
    },
};


