const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, MessageFlags, SectionBuilder, ThumbnailBuilder } = require('discord.js');
const emojis = require('../emojis.json');
const { saveSpotifyUser, loadSpotifyUser, deleteSpotifyUser } = require('../helpers/spotifyStorage');
const config = require('../config');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('spotify')
        .setDescription('Spotify integration commands')
        .addSubcommand(subcommand =>
            subcommand
                .setName('login')
                .setDescription('Connect your Spotify account')
                .addStringOption(option =>
                    option.setName('url')
                        .setDescription('Your Spotify profile URL or user ID')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('logout')
                .setDescription('Disconnect your Spotify account'))
        .addSubcommand(subcommand =>
            subcommand
                .setName('playlists')
                .setDescription('View and play your Spotify playlists')),
    
    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        
        if (subcommand === 'login') {
            await handleLogin(interaction);
        } else if (subcommand === 'logout') {
            await handleLogout(interaction);
        } else if (subcommand === 'playlists') {
            await handlePlaylists(interaction);
        }
    },
};

// LOGIN SUBCOMMAND
async function handleLogin(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    
    const input = interaction.options.getString('url');
    let spotifyUserId;
    
    // Extract Spotify user ID from URL or use direct ID
    if (input.includes('spotify.com/user/')) {
        const match = input.match(/user\/([a-zA-Z0-9]+)/);
        spotifyUserId = match ? match[1] : input;
    } else {
        spotifyUserId = input;
    }
    
    try {
        // Fetch Spotify user data using Spotify API
        const token = await getSpotifyToken();
        const response = await fetch(`https://api.spotify.com/v1/users/${spotifyUserId}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (!response.ok) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Invalid Spotify profile!**\n\n` +
                        `Could not find a Spotify user with that URL or ID.\n\n` +
                        `-# Make sure your profile is public.`
                    )
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }
        
        const spotifyData = await response.json();
        
        // Save to file
        saveSpotifyUser(interaction.user.id, spotifyData);
        
        // Get profile image URL
        const profileImage = spotifyData.images && spotifyData.images.length > 0 
            ? spotifyData.images[0].url
            : 'https://i.scdn.co/image/ab6775700000ee85306c2f6f0e5e7c8e3f0e4e0e';
        
        const { SectionBuilder, ThumbnailBuilder } = require('discord.js');
        
        const messageText = `### ${emojis.spotify} Spotify Connected\n\n` +
            `**${emojis.success} Successfully connected your spotify account ` +
            `[${spotifyData.display_name || spotifyUserId}](${spotifyData.external_urls?.spotify}) ` +
            `with (${spotifyData.followers?.total || 0} Followers)**\n\n` +
            `**I can see your playlists** <a:black1:1440394021024563251>`;
        
        const section = new SectionBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(messageText));
        
        try {
            section.setThumbnailAccessory(
                new ThumbnailBuilder()
                    .setDescription(spotifyData.display_name || 'Spotify Profile')
                    .setURL(profileImage)
            );
        } catch (e) {
            console.error('Failed to add thumbnail:', e);
        }
        
        const container = new ContainerBuilder()
            .addSectionComponents(section)
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# Use the spotify playlists command to directly play your playlists.`
                )
            );
        
        return interaction.editReply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
        
    } catch (error) {
        console.error('Spotify login error:', error);
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${emojis.error} **Connection failed!**\n\n` +
                    `Unable to connect to Spotify. Please try again later.`
                )
            );
        return interaction.editReply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    }
}

// LOGOUT SUBCOMMAND  
async function handleLogout(interaction) {
    // Check if user has connected Spotify
    const spotifyData = loadSpotifyUser(interaction.user.id);
    
    if (!spotifyData) {
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${emojis.error} You don't have any spotify account connected.`
                )
            );
        return interaction.reply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
        });
    }
    
    // Delete Spotify data
    deleteSpotifyUser(interaction.user.id);
    
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `**${emojis.success} Successfully removed your connected spotify account.**`
            )
        );
    
    return interaction.reply({ 
        components: [container], 
        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
    });
}

// PLAYLISTS SUBCOMMAND
async function handlePlaylists(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    
    // Check if user has connected Spotify
    const spotifyData = loadSpotifyUser(interaction.user.id);
    
    if (!spotifyData) {
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${emojis.error} You don't have any spotify account connected.`
                )
            );
        return interaction.editReply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    }
    
    try {
        // Get Spotify access token
        const token = await getSpotifyToken();
        
        // Fetch user's playlists
        const response = await fetch(`https://api.spotify.com/v1/users/${spotifyData.spotifyId}/playlists?limit=50`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to fetch playlists');
        }
        
        const data = await response.json();
        const playlists = data.items || [];
        
        if (playlists.length === 0) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} You don't have any public Spotify playlists.`
                    )
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }
        
        // Pagination
        const ITEMS_PER_PAGE = 5;
        let currentPage = 0;
        const totalPages = Math.ceil(playlists.length / ITEMS_PER_PAGE);
        
        const generatePage = (page, errorMessage = null) => {
            const start = page * ITEMS_PER_PAGE;
            const end = start + ITEMS_PER_PAGE;
            const pagePlaylists = playlists.slice(start, end);
            
            // Build playlist list
            let playlistText = '';
            pagePlaylists.forEach((playlist) => {
                const num = start + pagePlaylists.indexOf(playlist) + 1;
                const ownerUrl = playlist?.owner?.external_urls?.spotify || '#';
                const ownerName = playlist?.owner?.display_name || 'Unknown';
                const playlistUrl = playlist?.external_urls?.spotify || '#';
                const playlistName = playlist?.name || 'Unknown Playlist';
                const trackCount = playlist?.tracks?.total || 0;
                playlistText += `\`${num}.\` **[${playlistName}](${playlistUrl})** by **[${ownerName}](${ownerUrl})** (${trackCount} tracks)\n`;
            });
            
            // Get profile image URL
            const profileImage = spotifyData.images && spotifyData.images.length > 0 
                ? spotifyData.images[0].url
                : 'https://i.scdn.co/image/ab6775700000ee85306c2f6f0e5e7c8e3f0e4e0e';
            
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## ${emojis.spotify} ${spotifyData.display_name || interaction.user.username}'s Public Spotify Playlists!`
                    )
                );
            
            try {
                section.setThumbnailAccessory(
                    new ThumbnailBuilder()
                        .setDescription(spotifyData.display_name || 'Spotify Profile')
                        .setURL(profileImage)
                );
            } catch (e) {
                console.error('Failed to add thumbnail:', e);
            }
            
            const container = new ContainerBuilder()
                .addSectionComponents(section)
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(playlistText)
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# Showing Page ${page + 1}/${totalPages} â€¢ <t:${Math.floor(Date.now() / 1000)}:t>`
                    )
                );
            
            // Add error message if present
            if (errorMessage) {
                container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(errorMessage)
                    );
            }
            
            // Create dropdown menu
            const selectMenu = new StringSelectMenuBuilder()
                .setCustomId('spotify_playlist_select')
                .setPlaceholder('Please Select a Playlist')
                .addOptions(
                    pagePlaylists.map((playlist) => ({
                        label: playlist?.name && playlist.name.length > 100 ? playlist.name.substring(0, 97) + '...' : (playlist?.name || 'Unknown'),
                        description: `${playlist?.tracks?.total || 0} tracks`,
                        value: playlist?.id || `playlist_${Math.random()}`
                    }))
                );
            
            const selectRow = new ActionRowBuilder().addComponents(selectMenu);
            
            // Create navigation buttons
            const buttonRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('spotify_prev')
                    .setLabel('Previous')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === 0),
                new ButtonBuilder()
                    .setCustomId('spotify_next')
                    .setLabel('Next')
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(page === totalPages - 1)
            );
            
            return { container, selectRow, buttonRow };
        };
        
        const { container, selectRow, buttonRow } = generatePage(currentPage);
        
        const message = await interaction.editReply({
            components: [container, selectRow, buttonRow],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
        
        // Store session data outside of message object
        const sessionData = {
            selectedPlaylist: null,
            playlistTracks: null,
            currentTrackPage: 0
        };
        
        // Create collector for interactions
        const collector = message.createMessageComponentCollector({
            time: 300000 // 5 minutes
        });
        
        collector.on('collect', async (i) => {
            if (i.user.id !== interaction.user.id) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.error} This menu is not for you!`)
                    );
                return i.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }
            
            if (i.customId === 'spotify_prev') {
                currentPage--;
                const { container, selectRow, buttonRow } = generatePage(currentPage, null);
                await i.update({
                    components: [container, selectRow, buttonRow],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            } else if (i.customId === 'spotify_next') {
                currentPage++;
                const { container, selectRow, buttonRow } = generatePage(currentPage, null);
                await i.update({
                    components: [container, selectRow, buttonRow],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            } else if (i.customId === 'spotify_playlist_select') {
                await i.deferUpdate();
                
                const playlistId = i.values[0];
                const playlist = playlists.find(p => p.id === playlistId);
                
                // Fetch playlist tracks
                const token = await getSpotifyToken();
                const tracksResponse = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=50`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                
                if (!tracksResponse.ok) {
                    const { container, selectRow, buttonRow } = generatePage(
                        currentPage, 
                        `${emojis.error} **Failed to Load Playlist**\n\nUnable to load playlist tracks. Please try again.`
                    );
                    return i.editReply({
                        components: [container, selectRow, buttonRow],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                    });
                }
                
                const tracksData = await tracksResponse.json();
                const playlistTracks = tracksData.items.filter(item => item.track).map(item => item.track);
                
                // Store in session
                sessionData.selectedPlaylist = playlist;
                sessionData.playlistTracks = playlistTracks;
                sessionData.currentTrackPage = 0;
                
                // Show playlist track selection view
                await showPlaylistTracks(i, playlist, playlistTracks, token, 0);
            } else if (i.customId === 'spotify_track_select') {
                // Handle individual track selection
                if (!i.values || i.values.length === 0) return;
                
                const trackUri = i.values[0];
                const tracks = sessionData.playlistTracks;
                
                if (!tracks || !Array.isArray(tracks)) {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`${emojis.error} Session expired. Please select the playlist again.`)
                        );
                    return i.reply({
                        components: [container],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }
                
                const selectedTrack = tracks.find(t => t.uri === trackUri);
                
                if (!selectedTrack) {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`${emojis.error} Track not found!`)
                        );
                    return i.reply({
                        components: [container],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }
                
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
                
                try {
                    let player = i.client.poru.players.get(i.guildId);
                    if (!player) {
                        player = i.client.poru.createConnection({
                            guildId: i.guildId,
                            voiceChannel: i.member.voice.channelId,
                            textChannel: i.channelId,
                            deaf: true,
                        });
                    }
                    
                    const res = await i.client.poru.resolve({ query: trackUri, source: 'spotify', requester: i.user });
                    if (res && res.tracks && res.tracks[0]) {
                        const addedTrack = res.tracks[0];
                        // Ensure requester info is attached
                        if (!addedTrack.info.requester) {
                            addedTrack.info.requester = i.user;
                        }
                        player.queue.add(addedTrack);
                        
                        const wasPlaying = player.isPlaying;
                        if (!player.isPlaying && player.isConnected) player.play();
                        
                        // Only recreate Now Playing message if player was already playing
                        // If it just started, trackStart event will create the message
                        if (wasPlaying) {
                            const { recreateNowPlayingMessage } = require('../helpers/updateNowPlaying');
                            await recreateNowPlayingMessage(player, i.client);
                        }
                        
                        // Get queue position
                        const queuePosition = player.queue.length;
                        const trackDuration = addedTrack.info.length;
                        const artistName = (selectedTrack.artists && selectedTrack.artists.length > 0 && selectedTrack.artists[0]?.name) || 'Unknown';
                        
                        // Format duration
                        const formatDuration = (ms) => {
                            const minutes = Math.floor(ms / 60000);
                            const seconds = Math.floor((ms % 60000) / 1000);
                            return `${minutes}:${seconds.toString().padStart(2, '0')}`;
                        };
                        
                        // Remove emojis from title and artist to prevent markdown breaking
                        const cleanTitle = selectedTrack.name.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]|[\u{FE00}-\u{FE0F}]/gu, '').trim();
                        const cleanArtist = artistName.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]|[\u{FE00}-\u{FE0F}]/gu, '').trim();
                        
                        // Get proper Spotify URL
                        const trackUrl = selectedTrack.external_urls?.spotify || selectedTrack.uri;
                        
                        // Show success message
                        const container = new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `### Track Added ${emojis.spotify}\n\n` +
                                    `**[${cleanTitle}](${trackUrl})** by \`${cleanArtist}\` added to queue.`
                                )
                            )
                            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `-# Position \`#${queuePosition}\` • Duration: \`${formatDuration(trackDuration)}\` • By: \`${i.user.username}\``
                                )
                            );
                        await i.followUp({
                            components: [container],
                            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                        });
                    } else {
                        const container = new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(`${emojis.error} Could not resolve track!`)
                            );
                        await i.followUp({
                            components: [container],
                            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                    }
                } catch (error) {
                    console.error('Error playing track:', error);
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `${emojis.error} **Failed to Play Track**\n\n` +
                                `Unable to play the selected track. Please try again.`
                            )
                        );
                    return i.followUp({
                        components: [container],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }
            } else if (i.customId === 'spotify_track_prev' || i.customId === 'spotify_track_next') {
                // Handle track pagination
                const playlist = sessionData.selectedPlaylist;
                const tracks = sessionData.playlistTracks;
                const currentTrackPage = sessionData.currentTrackPage || 0;
                
                if (!playlist || !tracks || !Array.isArray(tracks)) {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`${emojis.error} Session expired. Please select the playlist again.`)
                        );
                    return i.reply({
                        components: [container],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }
                
                await i.deferUpdate();
                const newPage = i.customId === 'spotify_track_next' ? currentTrackPage + 1 : currentTrackPage - 1;
                sessionData.currentTrackPage = newPage;
                const token = await getSpotifyToken();
                await showPlaylistTracks(i, playlist, tracks, token, newPage);
            } else if (i.customId === 'spotify_all_play') {
                // Play all tracks from playlist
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
                
                const tracks = sessionData.playlistTracks;
                
                if (!tracks || !Array.isArray(tracks) || tracks.length === 0) {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`${emojis.error} No tracks found in cache!`)
                        );
                    return i.followUp({
                        components: [container],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }
                
                let player = i.client.poru.players.get(i.guildId);
                
                if (!player) {
                    player = i.client.poru.createConnection({
                        guildId: i.guildId,
                        voiceChannel: i.member.voice.channelId,
                        textChannel: i.channelId,
                        deaf: true,
                    });
                }
                
                // Use queue manager to check space
                const { checkQueueSpace } = require('../helpers/queueManager');
                const { saveQueue } = require('../helpers/queuePersistence');
                const spaceCheck = checkQueueSpace(player, tracks.length);
                
                if (!spaceCheck.hasSpace && spaceCheck.available === 0) {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `${emojis.error} **Queue is Full!**\n\n` +
                                `The queue has reached its maximum capacity of **50 songs**.\n\n` +
                                `Current queue: \`${spaceCheck.current}/50\` songs\n\n` +
                                `-# Please wait for some songs to finish or use \`/clear\` to clear the queue.`
                            )
                        );
                    return i.followUp({
                        components: [container],
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }
                
                const tracksToAdd = Math.min(tracks.length, spaceCheck.available);
                let addedCount = 0;
                let skippedCount = tracks.length - tracksToAdd;
                
                for (const track of tracks.slice(0, tracksToAdd)) {
                    try {
                        if (!track.uri) continue;
                        const res = await i.client.poru.resolve({ query: track.uri, source: 'spotify', requester: i.user });
                        if (res && res.tracks && res.tracks[0]) {
                            const resolvedTrack = res.tracks[0];
                            // Ensure requester info is attached
                            if (!resolvedTrack.info.requester) {
                                resolvedTrack.info.requester = i.user;
                            }
                            player.queue.add(resolvedTrack);
                            addedCount++;
                        }
                    } catch (error) {
                        console.error('Error adding track:', error);
                    }
                }
                
                // Save queue data using unified system
                saveQueue(i.guildId, player);
                
                const wasPlaying = player.isPlaying;
                if (!player.isPlaying && player.isConnected) player.play();
                
                // Only recreate Now Playing message if player was already playing
                // If it just started, trackStart event will create the message
                if (wasPlaying) {
                    const { recreateNowPlayingMessage } = require('../helpers/updateNowPlaying');
                    await recreateNowPlayingMessage(player, i.client);
                }
                
                // Show success message
                const playlistName = sessionData.selectedPlaylist?.name || 'Unknown';
                const playlistUrl = sessionData.selectedPlaylist?.external_urls?.spotify || '#';
                
                // Calculate total duration
                const totalDuration = tracks.slice(0, addedCount).reduce((sum, track) => sum + (track.duration_ms || 0), 0);
                const formatDuration = (ms) => {
                    const minutes = Math.floor(ms / 60000);
                    const seconds = Math.floor((ms % 60000) / 1000);
                    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
                };
                
                let successMessage = `### Playlist Added ${emojis.spotify}\n\n` +
                    `**[${playlistName}](${playlistUrl})** with \`${addedCount}\` tracks added to queue.`;
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(successMessage)
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
                
                let footerText = `-# Total Duration: \`${formatDuration(totalDuration)}\` • By: \`${i.user.username}\``;
                if (skippedCount > 0) {
                    footerText += ` • Skipped: \`${skippedCount}\` tracks`;
                }
                
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(footerText)
                );
                
                await i.followUp({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            } else if (i.customId === 'spotify_back') {
                // Go back to playlist list
                const { container, selectRow, buttonRow } = generatePage(currentPage, null);
                await i.update({
                    components: [container, selectRow, buttonRow],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }
        });
        
        collector.on('end', () => {
            // Disable components after timeout
            const { container } = generatePage(currentPage, null);
            interaction.editReply({
                components: [container],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            }).catch(() => {});
        });
        
    } catch (error) {
        console.error('Spotify playlists error:', error);
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${emojis.error} **Failed to Load Playlists**\n\n` +
                    `Unable to fetch your Spotify playlists. Please try again later.`
                )
            );
        return interaction.editReply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    }
}

async function showPlaylistTracks(interaction, playlist, tracks, token, trackPage = 0) {
    // Check if tracks exist and have length
    if (!tracks || !Array.isArray(tracks) || tracks.length === 0) {
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${emojis.error} **This playlist has no tracks!**`
                )
            );
        return interaction.editReply({
            components: [container],
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
        });
    }
    
    const TRACKS_PER_PAGE = 25;
    const totalTrackPages = Math.ceil(tracks.length / TRACKS_PER_PAGE) || 1;
    trackPage = Math.max(0, Math.min(trackPage, totalTrackPages - 1));
    
    const start = trackPage * TRACKS_PER_PAGE;
    const end = start + TRACKS_PER_PAGE;
    const pageTracks = tracks.slice(start, end);
    
    // Calculate total duration
    const totalDuration = tracks.reduce((sum, track) => sum + (track.duration_ms || 0), 0);
    const formatDuration = (ms) => {
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        return `${minutes}:${seconds.toString().padStart(2, '0')}`;
    };
    
    // Get playlist image - check if playlist and images exist
    const playlistImage = playlist?.images && playlist.images.length > 0 
        ? playlist.images[0].url 
        : 'https://i.imgur.com/QpjVOmM.png';
    
    // Safely get playlist name and URL
    const playlistName = playlist?.name || 'Unknown Playlist';
    const playlistUrl = playlist?.external_urls?.spotify || '#';
    
    const section = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `${emojis.spotify} **Selected Playlist**\n\n` +
                `**[${playlistName}](${playlistUrl})**\n` +
                `Total Duration: \`${formatDuration(totalDuration)}\`\n` +
                `Tracks: \`${tracks.length}\``
            )
        );
    
    try {
        section.setThumbnailAccessory(
            new ThumbnailBuilder()
                .setDescription(playlistName || 'Playlist')
                .setURL(playlistImage)
        );
    } catch (e) {
        console.error('Failed to add thumbnail:', e);
    }
    
    const container = new ContainerBuilder()
        .addSectionComponents(section)
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
    
    // Create track selection dropdown only if we have tracks
    if (pageTracks.length > 0) {
        const trackSelectMenu = new StringSelectMenuBuilder()
            .setCustomId('spotify_track_select')
            .setPlaceholder('Select the song')
            .addOptions(
                pageTracks.map((track) => ({
                    label: track.name && track.name.length > 100 ? track.name.substring(0, 97) + '...' : (track.name || 'Unknown'),
                    description: `${(track.artists && track.artists.length > 0 && track.artists[0]?.name) || 'Unknown'} - ${formatDuration(track.duration_ms || 0)}`,
                    value: track.uri || track.id || `track_${Math.random()}`
                }))
            );
        
        const trackSelectRow = new ActionRowBuilder().addComponents(trackSelectMenu);
        container.addActionRowComponents(trackSelectRow);
    }
    
    // Create action buttons
    const actionButtons = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('spotify_track_prev')
            .setLabel('Previous')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(trackPage === 0),
        new ButtonBuilder()
            .setCustomId('spotify_all_play')
            .setLabel('All Play')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('spotify_back')
            .setLabel('Spotify')
            .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('spotify_track_next')
            .setLabel('Next')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(trackPage >= totalTrackPages - 1)
    );
    
    container.addActionRowComponents(actionButtons)
        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `-# Showing Page \`${trackPage + 1}/${totalTrackPages}\` Duration: \`${formatDuration(totalDuration)}\``
            )
        );
    
    await interaction.editReply({
        components: [container],
        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
    });
}

async function getSpotifyToken() {
    try {
        if (!config.SPOTIFY.CLIENT_ID || !config.SPOTIFY.CLIENT_SECRET) {
            throw new Error('Spotify credentials not configured');
        }
        
        const response = await fetch('https://accounts.spotify.com/api/token', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Authorization': 'Basic ' + Buffer.from(config.SPOTIFY.CLIENT_ID + ':' + config.SPOTIFY.CLIENT_SECRET).toString('base64')
            },
            body: 'grant_type=client_credentials'
        });
        
        if (!response.ok) {
            throw new Error(`Spotify API error: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (!data.access_token) {
            throw new Error('No access token received from Spotify');
        }
        
        return data.access_token;
    } catch (error) {
        console.error('Error getting Spotify token:', error);
        throw error;
    }
}

