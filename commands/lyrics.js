const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle, MessageFlags, ComponentType } = require('discord.js');
const { hexToDecimal } = require('../helpers/colorHelper');
const { formatDuration } = require('../helpers/musicHelpers');
const config = require('../config');
const emojis = require('../emojis.json');
const Genius = require('genius-lyrics');

// Translation API helper
async function translateText(text, targetLang) {
    try {
        const axios = require('axios');
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;
        const response = await axios.get(url);
        const data = response.data;
        
        if (data && data[0]) {
            return data[0].map(item => item[0]).join('');
        }
    } catch (error) {
        console.error('Translation error:', error);
    }
    return null;
}

// Parse synced lyrics (LRC format)
function parseSyncedLyrics(syncedLyrics) {
    const lines = syncedLyrics.split('\n');
    const parsed = [];
    
    for (const line of lines) {
        const match = line.match(/\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/);
        if (match) {
            const minutes = parseInt(match[1]);
            const seconds = parseInt(match[2]);
            const milliseconds = parseInt(match[3].padEnd(3, '0'));
            const text = match[4].trim();
            
            const timeMs = (minutes * 60 + seconds) * 1000 + milliseconds;
            parsed.push({ time: timeMs, text });
        }
    }
    
    return parsed.sort((a, b) => a.time - b.time);
}

// Get current line index based on player position
function getCurrentLineIndex(syncedLines, position) {
    for (let i = syncedLines.length - 1; i >= 0; i--) {
        if (position >= syncedLines[i].time) {
            return i;
        }
    }
    return 0;
}

// Format lyrics with current line highlighted
function formatLyricsWithHighlight(syncedLines, currentIndex, contextLines = 5) {
    const start = Math.max(0, currentIndex - contextLines);
    const end = Math.min(syncedLines.length, currentIndex + contextLines + 1);
    
    let formatted = '';
    for (let i = start; i < end; i++) {
        const line = syncedLines[i];
        if (i === currentIndex) {
            // Current line - bold
            formatted += `**${line.text}**\n`;
        } else {
            // Other lines - normal
            formatted += `${line.text}\n`;
        }
    }
    
    return formatted || 'No lyrics available';
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('lyrics')
        .setDescription('Show live synced lyrics with translation support'),
    
    async execute(interaction) {
        const { client, member, guild } = interaction;
        
        // Delete previous lyrics message if it exists
        const player = client.poru.players.get(guild.id);
        if (player && player._lyricsMessage) {
            try {
                await player._lyricsMessage.delete();
                player._lyricsMessage = null;
            } catch (error) {
                // Message might already be deleted
                // Previous message already deleted
            }
        }
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }

        // Player already declared above, just check if it exists
        if (!player) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }

        await interaction.deferReply();

        const track = player.currentTrack;
        if (!track) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No track is currently playing!`)
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }

        let artist, titleForSearch;
        const separators = ['-', '–', '|'];
        let potentialSplit = null;
        const originalTitle = track.info.title || '';

        for (const sep of separators) {
            if (originalTitle.includes(sep)) {
                potentialSplit = originalTitle.split(sep);
                break;
            }
        }

        if (potentialSplit && potentialSplit.length >= 2) {
            artist = potentialSplit[0].trim();
            titleForSearch = potentialSplit.slice(1).join(' ').trim();
        } else {
            artist = track.info.author || '';
            titleForSearch = originalTitle;
        }

        const cleanUpRegex = /official|lyric|video|audio|mv|hd|hq|ft|feat/gi;
        artist = artist.replace(cleanUpRegex, '').trim();
        titleForSearch = titleForSearch.replace(cleanUpRegex, '').trim();
        titleForSearch = titleForSearch.replace(/\(.*?\)|\[.*?\]/g, '').trim();

        let lyrics = null;
        let foundRecord = null;
        let embedArtist = artist;
        let embedTitle = titleForSearch;

        try {
            const axios = require('axios');
            const params = new URLSearchParams();
            if (titleForSearch) {
                params.set('track_name', titleForSearch);
            } else if (originalTitle) {
                params.set('q', originalTitle);
            }

            if (artist) params.set('artist_name', artist);

            const headers = {
                'user-agent': 'Nexus-Music Bot v1.0',
            };

            const lrclibUrl = `https://lrclib.net/api/search?${params.toString()}`;
            const response = await axios.get(lrclibUrl, { headers });
            
            if (response.status === 200) {
                const list = response.data;
                if (Array.isArray(list) && list.length > 0) {
                    foundRecord = list.find(record => {
                        return (
                            record.trackName &&
                            record.artistName &&
                            record.trackName.toLowerCase().includes(titleForSearch.toLowerCase()) &&
                            record.artistName.toLowerCase().includes(artist.toLowerCase())
                        );
                    }) || list[0];

                    if (foundRecord && (foundRecord.plainLyrics || foundRecord.syncedLyrics)) {
                        lyrics = foundRecord.plainLyrics || foundRecord.syncedLyrics;
                    }
                }
            }
        } catch (e) {
            console.error('LRCLIB API request failed:', e);
        }

        if (!lyrics && artist && titleForSearch) {
            try {
                const axios = require('axios');
                const lyricsOvhUrl = `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(titleForSearch)}`;
                const response = await axios.get(lyricsOvhUrl);
                
                if (response.status === 200) {
                    const data = response.data;
                    if (data && data.lyrics) {
                        lyrics = data.lyrics;
                        foundRecord = { source: 'lyrics.ovh' };
                    }
                }
            } catch (e) {
                console.error('Lyrics.ovh API request failed:', e);
            }
        }

        if (!lyrics && config.GENIUS && config.GENIUS.API_KEY) {
            try {
                const searchQuery = `${artist} ${titleForSearch}`.trim();
                
                if (searchQuery.length > 0) {
                    const GeniusClient = new Genius.Client(config.GENIUS.API_KEY);
                    const searches = await GeniusClient.songs.search(searchQuery);
                    
                    if (searches && searches.length > 0) {
                        const song = searches[0];
                        lyrics = await song.lyrics();
                        
                        if (lyrics) {
                            embedArtist = song.artist.name;
                            embedTitle = song.title;
                            foundRecord = { source: 'Genius' };
                        }
                    }
                }
            } catch (e) {
                console.error('Genius API request failed:', e);
            }
        }

        if (!lyrics) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} **Lyrics Not Found**\n\nCouldn't find lyrics for this song. Try searching manually or check if the song title is correct.`)
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }

        if (foundRecord && foundRecord.source !== 'Genius') {
            embedArtist = foundRecord.artistName || embedArtist;
            embedTitle = foundRecord.trackName || embedTitle;
        }

        const lyricsSource = foundRecord?.source === 'Genius' ? 'Genius.com' : foundRecord?.source === 'lyrics.ovh' ? 'lyrics.ovh' : 'lrclib.net';
        const hasSyncedLyrics = foundRecord?.syncedLyrics && foundRecord.syncedLyrics.length > 0;
        
        // Store lyrics data on player for live updates
        if (!player._lyricsData) player._lyricsData = {};
        player._lyricsData = {
            artist: embedArtist,
            title: embedTitle,
            plainLyrics: lyrics,
            syncedLyrics: hasSyncedLyrics ? parseSyncedLyrics(foundRecord.syncedLyrics) : null,
            source: lyricsSource,
            translatedLyrics: null,
            currentLanguage: 'original'
        };

        // Create language selector
        const languageSelect = new StringSelectMenuBuilder()
            .setCustomId('lyrics_translate')
            .setPlaceholder('Translate Lyrics')
            .addOptions([
                { label: 'Original', value: 'original', description: 'Show original lyrics', default: true },
                { label: 'Spanish', value: 'es', emoji: '🇪🇸', description: 'Traducir al español' },
                { label: 'French', value: 'fr', emoji: '🇫🇷', description: 'Traduire en français' },
                { label: 'German', value: 'de', emoji: '🇩🇪', description: 'Auf Deutsch übersetzen' },
                { label: 'Italian', value: 'it', emoji: '🇮🇹', description: 'Traduci in italiano' },
                { label: 'Portuguese', value: 'pt', emoji: '🇵🇹', description: 'Traduzir para português' },
                { label: 'Russian', value: 'ru', emoji: '🇷🇺', description: 'Перевести на русский' },
                { label: 'Japanese', value: 'ja', emoji: '🇯🇵', description: '日本語に翻訳' },
                { label: 'Korean', value: 'ko', emoji: '🇰🇷', description: '한국어로 번역' },
                { label: 'Chinese', value: 'zh', emoji: '🇨🇳', description: '翻译成中文' },
                { label: 'Hindi', value: 'hi', emoji: '🇮🇳', description: 'हिंदी में अनुवाद करें' },
                { label: 'Arabic', value: 'ar', emoji: '🇸🇦', description: 'ترجمة إلى العربية' }
            ]);

        const selectRow = new ActionRowBuilder().addComponents(languageSelect);

        // Control buttons
        const buttonRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('lyrics_live')
                .setLabel(hasSyncedLyrics ? 'Live Lyrics' : 'Static Lyrics')
                .setStyle(ButtonStyle.Primary)
                .setDisabled(!hasSyncedLyrics),
            new ButtonBuilder()
                .setCustomId('lyrics_full')
                .setLabel('Full Lyrics')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId('lyrics_refresh')
                .setLabel('Refresh')
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId('lyrics_close')
                .setLabel('Close')
                .setStyle(ButtonStyle.Danger)
        );

        // Get thumbnail
        const { getTrackThumbnail } = require('../helpers/thumbnailResolver');
        const artworkUrl = getTrackThumbnail(track);

        // Create initial lyrics display
        let lyricsText;
        if (hasSyncedLyrics) {
            const currentIndex = getCurrentLineIndex(player._lyricsData.syncedLyrics, player.position || 0);
            lyricsText = formatLyricsWithHighlight(player._lyricsData.syncedLyrics, currentIndex);
        } else {
            lyricsText = lyrics.length > 1800 ? lyrics.substring(0, 1797) + '...' : lyrics;
        }

        const container = new ContainerBuilder();
        
        const headerSection = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `## ${emojis.lyrics} Live Lyrics\n\n` +
                    `**${embedArtist}** - **${embedTitle}**\n\n` +
                    `-# ${hasSyncedLyrics ? 'Synced lyrics available • Live highlighting enabled' : 'Static lyrics'}`
                )
            );

        if (artworkUrl) {
            try {
                headerSection.setThumbnailAccessory(
                    new ThumbnailBuilder()
                        .setDescription(embedTitle)
                        .setURL(artworkUrl)
                );
            } catch (e) {
                console.error('Failed to add thumbnail:', e);
            }
        }

        container
            .addSectionComponents(headerSection)
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(lyricsText)
            )
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# Source: ${lyricsSource} • [View on YouTube](${track.info.uri})`
                )
            )
            .addActionRowComponents(selectRow)
            .addActionRowComponents(buttonRow);

        const lyricsMessage = await interaction.editReply({ 
            components: [container], 
            flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
        });

        // Store lyrics message reference on player for deletion on next /lyrics command
        player._lyricsMessage = lyricsMessage;

        // Set up live lyrics update interval if synced lyrics available
        let liveUpdateInterval = null;
        if (hasSyncedLyrics) {
            liveUpdateInterval = setInterval(async () => {
                try {
                    if (!player || !player.isPlaying || !player._lyricsData) {
                        clearInterval(liveUpdateInterval);
                        return;
                    }

                    const currentIndex = getCurrentLineIndex(player._lyricsData.syncedLyrics, player.position || 0);
                    const updatedLyrics = formatLyricsWithHighlight(player._lyricsData.syncedLyrics, currentIndex);

                    const updatedContainer = new ContainerBuilder();
                    const updatedSection = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## ${emojis.lyrics} Live Lyrics\n\n` +
                                `**${player._lyricsData.artist}** - **${player._lyricsData.title}**\n\n` +
                                `-# ${hasSyncedLyrics ? 'Synced lyrics • Currently playing line is **bold**' : 'Static lyrics'}`
                            )
                        );

                    if (artworkUrl) {
                        try {
                            updatedSection.setThumbnailAccessory(
                                new ThumbnailBuilder()
                                    .setDescription(player._lyricsData.title)
                                    .setURL(artworkUrl)
                            );
                        } catch (e) {}
                    }

                    updatedContainer
                        .addSectionComponents(updatedSection)
                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(updatedLyrics)
                        )
                        .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `-# Source: ${player._lyricsData.source} • Language: ${player._lyricsData.currentLanguage === 'original' ? 'Original' : player._lyricsData.currentLanguage.toUpperCase()}`
                            )
                        )
                        .addActionRowComponents(selectRow)
                        .addActionRowComponents(buttonRow);

                    await lyricsMessage.edit({ 
                        components: [updatedContainer], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                    });
                } catch (error) {
                    // Silently fail - message might be deleted
                    clearInterval(liveUpdateInterval);
                }
            }, 2000); // Update every 2 seconds
        }

        // Set up button/select collector
        const collector = lyricsMessage.createMessageComponentCollector({
            time: 600000 // 10 minutes
        });

        collector.on('collect', async (i) => {
            if (i.user.id !== interaction.user.id) {
                return i.reply({ 
                    content: `${emojis.error} Only the command user can use these controls!`, 
                    flags: MessageFlags.Ephemeral 
                });
            }

            if (i.customId === 'lyrics_close') {
                if (liveUpdateInterval) clearInterval(liveUpdateInterval);
                collector.stop();
                // Clear the stored message reference
                if (player._lyricsMessage) {
                    player._lyricsMessage = null;
                }
                await i.update({ components: [] });
                return;
            }

            if (i.customId === 'lyrics_full') {
                await i.deferUpdate();
                const fullLyrics = player._lyricsData.translatedLyrics || player._lyricsData.plainLyrics;
                const chunks = [];
                const maxLength = 1800;
                
                for (let j = 0; j < fullLyrics.length; j += maxLength) {
                    chunks.push(fullLyrics.substring(j, j + maxLength));
                }

                for (let k = 0; k < Math.min(chunks.length, 3); k++) {
                    const chunkContainer = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                k === 0 ? `## ${emojis.lyrics} Full Lyrics (Part ${k + 1}/${Math.min(chunks.length, 3)})\n\n${chunks[k]}` : chunks[k]
                            )
                        );
                    
                    await interaction.followUp({ 
                        components: [chunkContainer], 
                        flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
                    });
                }
                return;
            }

            if (i.customId === 'lyrics_refresh') {
                await i.deferUpdate();
                // Refresh is handled by live update interval
                return;
            }

            if (i.customId === 'lyrics_translate') {
                await i.deferUpdate();
                const targetLang = i.values[0];

                if (targetLang === 'original') {
                    player._lyricsData.translatedLyrics = null;
                    player._lyricsData.currentLanguage = 'original';
                } else {
                    const translated = await translateText(player._lyricsData.plainLyrics, targetLang);
                    if (translated) {
                        player._lyricsData.translatedLyrics = translated;
                        player._lyricsData.currentLanguage = targetLang;
                    }
                }

                // Update display with translated lyrics
                const displayLyrics = player._lyricsData.translatedLyrics || player._lyricsData.plainLyrics;
                const trimmed = displayLyrics.length > 1800 ? displayLyrics.substring(0, 1797) + '...' : displayLyrics;

                const translatedContainer = new ContainerBuilder();
                const translatedSection = new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `## ${emojis.lyrics} Translated Lyrics\n\n` +
                            `**${player._lyricsData.artist}** - **${player._lyricsData.title}**\n\n` +
                            `-# Language: ${targetLang === 'original' ? 'Original' : targetLang.toUpperCase()}`
                        )
                    );

                if (artworkUrl) {
                    try {
                        translatedSection.setThumbnailAccessory(
                            new ThumbnailBuilder()
                                .setDescription(player._lyricsData.title)
                                .setURL(artworkUrl)
                        );
                    } catch (e) {}
                }

                translatedContainer
                    .addSectionComponents(translatedSection)
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(trimmed)
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `-# Source: ${player._lyricsData.source} • Translated by Google Translate`
                        )
                    )
                    .addActionRowComponents(selectRow)
                    .addActionRowComponents(buttonRow);

                await i.editReply({ 
                    components: [translatedContainer], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
                });
            }
        });

        collector.on('end', () => {
            if (liveUpdateInterval) clearInterval(liveUpdateInterval);
            // Clear the stored message reference when collector ends
            if (player && player._lyricsMessage) {
                player._lyricsMessage = null;
            }
        });
    },
};
