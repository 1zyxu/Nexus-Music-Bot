const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SectionBuilder, MessageFlags } = require('discord.js');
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

module.exports = {
    data: new SlashCommandBuilder()
        .setName('favoriteplay')
        .setDescription('Play songs from your favorites')
        .addStringOption(option =>
            option.setName('song')
                .setDescription('Select a specific song (leave empty to play all)')
                .setRequired(false)
                .setAutocomplete(true)
        )
        .addBooleanOption(option =>
            option.setName('append')
                .setDescription('Append the songs to the current queue')
                .setRequired(false)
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
                .filter((fav) => fav.title.toLowerCase().includes(focusedValue.toLowerCase()))
                .slice(0, 25)
                .map((fav) => ({
                    name: fav.title.length > 100 ? fav.title.slice(0, 97) + '...' : fav.title,
                    value: fav.identifier
                }));
            
            return interaction.respond(filteredChoices);
        } catch (error) {
            console.error('Favorite play autocomplete error:', error);
            return interaction.respond([]);
        }
    },
    
    async execute(interaction) {
        const { client, member, guild, channel } = interaction;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Voice Channel Required**\n\n` +
                        `You need to be in a voice channel to play favorites.`
                    )
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const songIdentifier = interaction.options.getString('song');
        const append = interaction.options.getBoolean('append') || false;
        const userId = interaction.user.id;

        const favorites = loadFavorites(userId);

        if (!favorites || favorites.length === 0) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **No Favorites Found**\n\n` +
                        `You don't have any favorite songs yet.\n` +
                        `Use \`/favoriteadd\` to add songs to your favorites.`
                    )
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
            });
        }

        let player = client.poru.players.get(guild.id);
        
        if (player && !append) {
            player.queue.clear();
        }

        if (!player) {
            player = client.poru.createConnection({
                guildId: guild.id,
                voiceChannel: member.voice.channel.id,
                textChannel: channel.id,
                deaf: true,
            });
            if (player.autoplayEnabled === undefined) player.autoplayEnabled = false;
        }

        const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
        const formatDuration = (ms) => {
            const minutes = Math.floor(ms / 60000);
            const seconds = Math.floor((ms % 60000) / 1000);
            return `${minutes}:${seconds.toString().padStart(2, '0')}`;
        };

        // Remove emojis from text
        const removeEmojis = (text) => {
            if (!text) return text;
            return text.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]|[\u{FE00}-\u{FE0F}]/gu, '').trim();
        };

        // If specific song selected, play only that song
        if (songIdentifier) {
            const selectedFav = favorites.find(f => f.identifier === songIdentifier);
            
            if (!selectedFav) {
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

            try {
                const poruTrack = await client.poru.resolve({ query: selectedFav.uri, requester: interaction.user });
                if (poruTrack.tracks && poruTrack.tracks[0]) {
                    const track = poruTrack.tracks[0];
                    
                    // Check queue space before adding
                    const { checkQueueSpace } = require('../helpers/queueManager');
                    const { saveQueue } = require('../helpers/queuePersistence');
                    const spaceCheck = checkQueueSpace(player, 1);
                    
                    if (!spaceCheck.hasSpace) {
                        const container = new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `${emojis.error} **Queue is Full!**\n\n` +
                                    `The queue has reached its maximum capacity of **50 songs**.\n\n` +
                                    `Current queue: \`${spaceCheck.current}/50\` songs\n\n` +
                                    `-# Please wait for some songs to finish or use \`/clear\` to clear the queue.`
                                )
                            );
                        return interaction.editReply({ 
                            components: [container], 
                            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                    }
                    
                    player.queue.add(track);
                    
                    const wasPlaying = player.isPlaying;
                    if (!player.isPlaying && player.isConnected) player.play();

                    // Save queue data using unified system
                    saveQueue(guild.id, player);

                    // Only recreate Now Playing message if player was already playing
                    // If it just started, trackStart event will create the message
                    if (wasPlaying) {
                        const { recreateNowPlayingMessage } = require('../helpers/updateNowPlaying');
                        await recreateNowPlayingMessage(player, client);
                    }

                    const queuePosition = player.queue.length;
                    const cleanTitle = removeEmojis(selectedFav.title);
                    const cleanAuthor = removeEmojis(selectedFav.author || 'Unknown');

                    // Send ephemeral confirmation
                    const ephemeralContainer = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `${emojis.success} **Favorite Loaded**\n\n` +
                                `Successfully loaded **${cleanTitle}** from your favorites.`
                            )
                        );
                    await interaction.editReply({ 
                        components: [ephemeralContainer], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });

                    // Send non-ephemeral public message with user profile
                    const publicContainer = new ContainerBuilder();
                    const section = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `### Track Added <a:like:1440594480922361886>\n\n` +
                                `**${cleanTitle}** by \`${cleanAuthor}\` added to queue.\n\n` +
                                `-# Position \`#${queuePosition}\` • Duration: \`${formatDuration(track.info.length)}\` • By: \`${interaction.user.username}\``
                            )
                        );
                    
                    // Add user profile picture on the right
                    const userAvatar = interaction.user.displayAvatarURL({ size: 256, extension: 'png' });
                    try {
                        section.setThumbnailAccessory(
                            new ThumbnailBuilder()
                                .setDescription(interaction.user.username || 'User')
                                .setURL(userAvatar)
                        );
                    } catch (e) {
                        console.error('Failed to add thumbnail:', e);
                    }
                    
                    publicContainer.addSectionComponents(section);

                    return interaction.followUp({ 
                        components: [publicContainer], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                    });
                } else {
                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `${emojis.error} **Failed to Load**\n\n` +
                                `Could not resolve the track from your favorites.`
                            )
                        );
                    return interaction.editReply({ 
                        components: [container], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }
            } catch (e) {
                console.error(`Failed to resolve favorite: ${selectedFav.title}`, e);
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **Error**\n\n` +
                            `An error occurred while loading the track.`
                        )
                    );
                return interaction.editReply({ 
                    components: [container], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }
        }

        // Play all favorites
        let added = 0;
        const { checkQueueSpace } = require('../helpers/queueManager');
        const { saveQueue } = require('../helpers/queuePersistence');
        
        for (const fav of favorites) {
            try {
                // Check queue space before adding
                const spaceCheck = checkQueueSpace(player, 1);
                if (!spaceCheck.hasSpace) {
                    break; // Stop adding if queue is full
                }
                
                const poruTrack = await client.poru.resolve({ query: fav.uri, requester: interaction.user });
                if (poruTrack.tracks && poruTrack.tracks[0]) {
                    player.queue.add(poruTrack.tracks[0]);
                    added++;
                }
            } catch (e) {
                console.error(`Failed to resolve favorite: ${fav.title}`, e);
            }
        }

        const wasPlaying = player.isPlaying;
        if (!player.isPlaying && player.isConnected) player.play();
        
        // Save queue data using unified system
        saveQueue(guild.id, player);

        // Only recreate Now Playing message if player was already playing
        // If it just started, trackStart event will create the message
        if (wasPlaying) {
            const { recreateNowPlayingMessage } = require('../helpers/updateNowPlaying');
            await recreateNowPlayingMessage(player, client);
        }

        // Calculate total duration
        const totalDuration = favorites.reduce((sum, f) => sum + (f.length || 0), 0);
        
        // Send ephemeral confirmation
        const ephemeralContainer = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `${emojis.success} **Favorites ${append ? 'Added' : 'Loaded'}**\n\n` +
                    `Successfully ${append ? 'added' : 'loaded'} \`${added}\` tracks from your favorites.`
                )
            );
        await interaction.editReply({ 
            components: [ephemeralContainer], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
        });
        
        // Send non-ephemeral public message with user profile
        const publicContainer = new ContainerBuilder();
        const section = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `### Playlist Added <a:like:1440594480922361886>\n\n` +
                    `**Favorites** with \`${added}\` tracks added to queue.\n\n` +
                    `-# Total Duration: \`${formatDuration(totalDuration)}\` • By: \`${interaction.user.username}\``
                )
            );
        
        // Add user profile picture on the right
        const userAvatar = interaction.user.displayAvatarURL({ size: 256, extension: 'png' });
        try {
            section.setThumbnailAccessory(
                new ThumbnailBuilder()
                    .setDescription(interaction.user.username || 'User')
                    .setURL(userAvatar)
            );
        } catch (e) {
            console.error('Failed to add thumbnail:', e);
        }
        
        publicContainer.addSectionComponents(section);
        
        return interaction.followUp({ 
            components: [publicContainer], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
        });
    },
};

