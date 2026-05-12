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
        .setName('favoriteremove')
        .setDescription('Remove a song from your favorites')
        .addStringOption(option =>
            option.setName('name')
                .setDescription('The name of the song to remove')
                .setRequired(true)
                .setAutocomplete(true)
        ),
    
    async autocomplete(interaction) {
        const userId = interaction.user.id;
        const focusedValue = interaction.options.getFocused();

        try {
            const favorites = loadFavorites(userId);

            if (!favorites || favorites.length === 0) {
                return interaction.respond([]);
            }

            const filteredChoices = favorites
                .map((favorite) => favorite.title)
                .filter((name) => name.toLowerCase().includes(focusedValue.toLowerCase()))
                .map((name) => ({
                    name: name.length > 100 ? name.slice(0, 97) + '...' : name,
                    value: String(name).slice(0, 100),
                }));
            
            return interaction.respond(filteredChoices.slice(0, 25));
        } catch (error) {
            console.error('Favorite autocomplete error:', error);
            return interaction.respond([]);
        }
    },

    async execute(interaction) {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        
        const userId = interaction.user.id;
        const name = interaction.options.getString('name');

        const favorites = loadFavorites(userId);
        const favoriteIndex = favorites.findIndex(f => f.title === name);

        if (favoriteIndex === -1) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Song Not Found**\n\n` +
                        `Could not find that song in your favorites.`
                    )
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        const removedSong = favorites[favoriteIndex];
        favorites.splice(favoriteIndex, 1);
        saveFavorites(userId, favorites);

        const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${emojis.success} **Removed from Favorites**\n\n` +
                    `**${removedSong.title}** has been removed from your favorites.`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# Remaining: \`${favorites.length}/50\` favorites`
                )
            );
        
        return interaction.editReply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
        });
    },
};


