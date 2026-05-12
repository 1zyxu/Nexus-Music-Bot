const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, StringSelectMenuBuilder, ActionRowBuilder, MessageFlags, ComponentType } = require('discord.js');
const emojis = require('../emojis.json');

const categories = {
    playback: {
        name: 'Playback Controls',
        commands: [
            { name: '/play [song/link/playlist]', description: 'Play a song or add it to the queue from YouTube, Spotify, or SoundCloud' },
            { name: '/pause', description: 'Pause the currently playing track' },
            { name: '/resume', description: 'Resume playback of the paused track' },
            { name: '/skip', description: 'Skip to the next track in the queue' },
            { name: '/skipto [track #]', description: 'Jump directly to a specific track number in the queue' },
            { name: '/stop', description: 'Stop playback and clear the entire queue' },
            { name: '/previous play', description: 'Play the previous track from history' },
            { name: '/previous add', description: 'Add the previous track back to the queue' },
            { name: '/replay', description: 'Restart the current track from the beginning' },
            { name: '/forward +[seconds]', description: 'Skip forward in the current track (example: /forward +10)' },
            { name: '/rewind -[seconds]', description: 'Rewind the current track (example: /rewind -15)' },
            { name: '/grab', description: 'Save the currently playing song information to your DMs' },
            { name: '/nowplaying', description: 'Display the currently playing track with progress and timestamp' },
            { name: '/loop', description: 'Toggle loop mode between off, track repeat, and queue repeat' },
            { name: '/volume [0-100]', description: 'View or adjust the playback volume (example: /volume 75)' }
        ]
    },
    queue: {
        name: 'Queue Management',
        commands: [
            { name: '/queue info', description: 'Display all tracks currently in the queue with details' },
            { name: '/queue reverse', description: 'Reverse the order of all tracks in the queue' },
            { name: '/shuffle', description: 'Randomly shuffle all tracks in the queue' },
            { name: '/clear', description: 'Remove all tracks from the queue' },
            { name: '/remove track [track #]', description: 'Remove a specific track by its position number' },
            { name: '/remove user [@user]', description: 'Remove all tracks that were added by a specific user' },
            { name: '/remove dupes', description: 'Remove all duplicate tracks from the queue' },
            { name: '/move [track #] [position]', description: 'Move a track from one position to another in the queue' }
        ]
    },
    filters: {
        name: 'Audio Filters & Effects',
        commands: [
            { name: '/8d', description: 'Toggle 8D surround sound audio effect' },
            { name: '/bassboost', description: 'Toggle bass boost for enhanced low-frequency sound' },
            { name: '/nightcore', description: 'Toggle nightcore filter (higher pitch and faster tempo)' },
            { name: '/slowed', description: 'Toggle slowed and reverb filter for a relaxed vibe' },
            { name: '/tremolo', description: 'Toggle tremolo effect (volume modulation)' },
            { name: '/vibrato', description: 'Toggle vibrato effect (pitch modulation)' },
            { name: '/vibration', description: 'Toggle vibration audio filter' },
            { name: '/resetfilter', description: 'Remove all active audio filters and return to normal playback' }
        ]
    },
    connection: {
        name: 'Connection & Bot Control',
        commands: [
            { name: '/connect', description: 'Connect the bot to your current voice channel' },
            { name: '/disconnect', description: 'Disconnect the bot from the voice channel' },
            { name: '/movebot [channel]', description: 'Move the bot to a different voice channel' },
            { name: '/switchaudionode', description: 'Switch to a different audio node (useful for fixing lag or audio issues)' }
        ]
    },
    search: {
        name: 'Search & Discovery',
        commands: [
            { name: '/search [query]', description: 'Search for songs across YouTube, Spotify, and SoundCloud' },
            { name: '/searchalbum [album name]', description: 'Search and play a complete Spotify album' },
            { name: '/searchartist [artist]', description: 'Play the top tracks from a specific artist' },
            { name: '/searchplaylist [playlist name]', description: 'Search and play public Spotify playlists' }
        ]
    },
    favorites: {
        name: 'Favorites',
        commands: [
            { name: '/favoriteadd', description: 'Add the currently playing song to your personal favorites' },
            { name: '/favoritelist', description: 'View all songs in your favorites collection' },
            { name: '/favoriteplay', description: 'Play all songs from your favorites in order' },
            { name: '/favoriteremove', description: 'Remove a song from your favorites collection' }
        ]
    },
    playlists: {
        name: 'Playlist Management',
        commands: [
            { name: '/playlistcreate', description: 'Create a new empty playlist with a custom name' },
            { name: '/playlistsave', description: 'Save the current queue as a new playlist' },
            { name: '/playlistload', description: 'Clear the current queue and load a saved playlist' },
            { name: '/playlistappend', description: 'Add all songs from a playlist to the current queue' },
            { name: '/playlistlist', description: 'View all of your saved playlists' },
            { name: '/playlistdelete', description: 'Permanently delete one of your playlists' },
            { name: '/playlistrename', description: 'Rename an existing playlist' },
            { name: '/playlistshare', description: 'Generate a share code to share your playlist with others' },
            { name: '/playlistimport', description: 'Import a playlist using a share code or Spotify URL' },
            { name: '/playlisttrackadd', description: 'Add a specific song to one of your playlists' },
            { name: '/playlisttracklist', description: 'View all tracks in a specific playlist' },
            { name: '/playlisttrackremove', description: 'Remove a specific track from one of your playlists' }
        ]
    },
    spotify: {
        name: 'Spotify Integration',
        commands: [
            { name: '/spotify login [url or user ID]', description: 'Link your Spotify account for access to your playlists (public read-only)' },
            { name: '/spotify logout', description: 'Unlink your Spotify account from Nexus' },
            { name: '/spotify playlists', description: 'Browse and play your public Spotify playlists' },
            { name: '/autoplay', description: 'Toggle automatic queueing of recommended songs when the queue ends' }
        ]
    },
    admin: {
        name: 'DJ & Administration',
        commands: [
            { name: '/dj setup [role]', description: 'Set up DJ mode with a specific role that can control music' },
            { name: '/dj restrict [command]', description: 'Make a command DJ-only (requires DJ role to use)' },
            { name: '/dj unrestrict [command]', description: 'Remove DJ restriction from a command' },
            { name: '/dj reset', description: 'Reset all DJ settings and disable DJ mode' },
            { name: '/dj info', description: 'Display current DJ mode configuration and settings' },
            { name: '/restrictcommand add [command] [channel]', description: 'Restrict a command to only work in specific channels' },
            { name: '/restrictcommand remove [command] [channel]', description: 'Remove a channel from command restrictions' },
            { name: '/restrictcommand clear [command]', description: 'Clear all channel restrictions for a command' },
            { name: '/restrictcommand list', description: 'View all active channel restrictions' }
        ]
    },
    dj: {
        name: 'DJ & Administration',
        commands: [
            { name: '/dj setup', description: 'Configure DJ mode to require a specific role for music commands' },
            { name: '/dj restrict [command]', description: 'Restrict a specific command to DJ role only' },
            { name: '/dj reset', description: 'Reset all DJ settings to default' },
            { name: '/dj info', description: 'Display current DJ mode configuration and settings' },
            { name: '/setprefix [new prefix]', description: 'Change the bot command prefix for this server' },
            { name: '/restrictcommand [command] [#channel]', description: 'Restrict a command to only work in specific channels' }
        ]
    },
    info: {
        name: 'Information & Support',
        commands: [
            { name: '/lyrics', description: 'Display the lyrics for the currently playing song' },
            { name: '/about', description: 'Learn more about Nexus Music and its features' },
            { name: '/ping', description: 'Check the bot\'s response time and latency' },
            { name: '/stats', description: 'View detailed bot statistics and system information' },
            { name: '/help', description: 'Display this comprehensive command reference guide' }
        ]
    }
};

function createHelpContainer(categoryKey = null) {
    const container = new ContainerBuilder();

    if (!categoryKey) {
        container
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`# ${emojis.searchAnimated} Nexus !`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `Hey there! I'm **Nexus**, a music bot that delivers high-quality sound, prioritizes a clean and seamless user experience. Also, offers all essential music features to ensure you enjoy the best listening experience possible.\n\n-# **Supports:** ${emojis.spotify} [Spotify](https://www.spotify.com/) ${emojis.apple} [Apple Music](https://www.apple.com/apple-music/) and ${emojis.soundcloud} [SoundCloud](https://soundcloud.com/).`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent('## Categories')
            )
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    '**Playback** **Queue** **Filters** **Control** **Favorites** **Information** **Management** **Spotify** **DJ** **Support**'
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    } else {
        const category = categories[categoryKey];
        if (!category) return container;

        container
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`# ${category.name}`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));

        const commandList = category.commands.map((cmd, index) => 
            `**\`${index + 1}.\` ${cmd.name}**\n${cmd.description}`
        ).join('\n\n');
        
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(commandList)
        );
        
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    }

    return container;
}

function createSelectMenu(currentCategory = null) {
    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('help_category_select')
        .setPlaceholder(`${emojis.home} Select a category`);

    selectMenu.addOptions({
        label: 'Home',
        description: 'Return to main help page',
        value: 'home',
        emoji: emojis.home,
        default: currentCategory === null
    });

    const categoryEmojis = {
        playback: emojis.playback,
        queue: emojis.queueManagement,
        filters: emojis.filters,
        connection: emojis.connection,
        favorites: emojis.favorites,
        info: emojis.information,
        playlists: emojis.playlists,
        spotify: emojis.spotify,
        dj: emojis.dj,
        admin: emojis.dj,
        search: emojis.search
    };

    for (const [key, category] of Object.entries(categories)) {
        selectMenu.addOptions({
            label: category.name,
            description: `${category.commands.length} commands`,
            value: key,
            emoji: categoryEmojis[key] || emojis.pin,
            default: currentCategory === key
        });
    }

    return new ActionRowBuilder().addComponents(selectMenu);
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('help')
        .setDescription('Show all available commands'),

    async execute(interaction) {
        const container = createHelpContainer();
        const selectMenuRow = createSelectMenu();

        container.addActionRowComponents(selectMenuRow);

        await interaction.reply({
            components: [container],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
        
        const message = await interaction.fetchReply();

        const collector = message.createMessageComponentCollector({
            componentType: ComponentType.StringSelect,
            time: 300000
        });

        collector.on('collect', async (selectInteraction) => {
            if (selectInteraction.user.id !== interaction.user.id) {
                const errorContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent('Only the command user can use this menu!')
                    );
                return selectInteraction.reply({
                    components: [errorContainer],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }

            const selectedCategory = selectInteraction.values[0];
            const newContainer = createHelpContainer(selectedCategory === 'home' ? null : selectedCategory);
            const newSelectMenu = createSelectMenu(selectedCategory === 'home' ? null : selectedCategory);

            newContainer.addActionRowComponents(newSelectMenu);

            await selectInteraction.update({
                components: [newContainer],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        });
    },

    async executePrefix(message) {
        const container = createHelpContainer();
        const selectMenuRow = createSelectMenu();

        container.addActionRowComponents(selectMenuRow);

        const reply = await message.reply({
            components: [container],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });

        const collector = reply.createMessageComponentCollector({
            componentType: ComponentType.StringSelect,
            time: 300000
        });

        collector.on('collect', async (selectInteraction) => {
            if (selectInteraction.user.id !== message.author.id) {
                const errorContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent('Only the command user can use this menu!')
                    );
                return selectInteraction.reply({
                    components: [errorContainer],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }

            const selectedCategory = selectInteraction.values[0];
            const newContainer = createHelpContainer(selectedCategory === 'home' ? null : selectedCategory);
            const newSelectMenu = createSelectMenu(selectedCategory === 'home' ? null : selectedCategory);

            newContainer.addActionRowComponents(newSelectMenu);

            await selectInteraction.update({
                components: [newContainer],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        });
    }
};
