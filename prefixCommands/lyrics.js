const { ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');

module.exports = {
    name: 'lyrics',
    async execute(message, args) {
        const { client, member, guild } = message;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const player = client.poru.players.get(guild.id);
        if (!player) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const track = player.currentTrack;
        if (!track) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No track is currently playing!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        // Parse artist and title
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

        // Try lrclib.net
        try {
            const params = new URLSearchParams();
            if (titleForSearch) params.set('track_name', titleForSearch);
            if (artist) params.set('artist_name', artist);

            const response = await fetch(`https://lrclib.net/api/search?${params.toString()}`, {
                headers: { 'user-agent': 'Nexus-Music Bot v1.0' }
            });
            
            if (response.status === 200) {
                const list = await response.json();
                if (Array.isArray(list) && list.length > 0) {
                    foundRecord = list[0];
                    lyrics = foundRecord.plainLyrics || foundRecord.syncedLyrics;
                }
            }
        } catch (e) {
            console.error('LRCLIB API failed:', e);
        }

        if (!lyrics) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} **Lyrics Not Found**\n\nCouldn't find lyrics for this song.\n\n-# Tip: Use slash command \`/lyrics\` for live synced lyrics with translation!`));
            return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
        }

        const trimmedLyrics = lyrics.length > 1800 ? lyrics.substring(0, 1797) + '...' : lyrics;
        const embedArtist = foundRecord?.artistName || artist;
        const embedTitle = foundRecord?.trackName || titleForSearch;

        const { getTrackThumbnail } = require('../helpers/thumbnailResolver');
        const artworkUrl = getTrackThumbnail(track);

        const container = new ContainerBuilder();
        
        const headerSection = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `## ${emojis.lyrics} Lyrics\n\n` +
                    `**${embedArtist}** - **${embedTitle}**\n\n` +
                    `-# Use \`/lyrics\` for live synced lyrics with translation!`
                )
            );

        if (artworkUrl) {
            try {
                headerSection.setThumbnailAccessory(
                    new ThumbnailBuilder()
                        .setDescription(embedTitle)
                        .setURL(artworkUrl)
                );
            } catch (e) {}
        }

        container
            .addSectionComponents(headerSection)
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(trimmedLyrics))
            .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Source: lrclib.net • [View on YouTube](${track.info.uri})`)
            );

        return message.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    },
};
