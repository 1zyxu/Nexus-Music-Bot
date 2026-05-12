const { formatDuration } = require('./musicHelpers');
const emojis = require('../emojis.json');

/**
 * Remove emojis from text to prevent markdown link breaking
 * @param {string} text - Text to clean
 * @returns {string} Text without emojis
 */
function removeEmojis(text) {
    if (!text) return text;
    // Remove all emojis and special unicode characters that break markdown
    return text.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]|[\u{1FA70}-\u{1FAFF}]|[\u{FE00}-\u{FE0F}]|[\u{1F004}]|[\u{1F0CF}]|[\u{1F170}-\u{1F251}]|[\u{00A9}\u{00AE}\u{203C}\u{2049}\u{2122}\u{2139}\u{2194}-\u{2199}\u{21A9}-\u{21AA}\u{231A}-\u{231B}\u{2328}\u{23CF}\u{23E9}-\u{23F3}\u{23F8}-\u{23FA}\u{24C2}\u{25AA}-\u{25AB}\u{25B6}\u{25C0}\u{25FB}-\u{25FE}\u{2600}-\u{2604}\u{260E}\u{2611}\u{2614}-\u{2615}\u{2618}\u{261D}\u{2620}\u{2622}-\u{2623}\u{2626}\u{262A}\u{262E}-\u{262F}\u{2638}-\u{263A}\u{2640}\u{2642}\u{2648}-\u{2653}\u{265F}-\u{2660}\u{2663}\u{2665}-\u{2666}\u{2668}\u{267B}\u{267E}-\u{267F}\u{2692}-\u{2697}\u{2699}\u{269B}-\u{269C}\u{26A0}-\u{26A1}\u{26A7}\u{26AA}-\u{26AB}\u{26B0}-\u{26B1}\u{26BD}-\u{26BE}\u{26C4}-\u{26C5}\u{26C8}\u{26CE}-\u{26CF}\u{26D1}\u{26D3}-\u{26D4}\u{26E9}-\u{26EA}\u{26F0}-\u{26F5}\u{26F7}-\u{26FA}\u{26FD}\u{2702}\u{2705}\u{2708}-\u{270D}\u{270F}\u{2712}\u{2714}\u{2716}\u{271D}\u{2721}\u{2728}\u{2733}-\u{2734}\u{2744}\u{2747}\u{274C}\u{274E}\u{2753}-\u{2755}\u{2757}\u{2763}-\u{2764}\u{2795}-\u{2797}\u{27A1}\u{27B0}\u{27BF}\u{2934}-\u{2935}\u{2B05}-\u{2B07}\u{2B1B}-\u{2B1C}\u{2B50}\u{2B55}\u{3030}\u{303D}\u{3297}\u{3299}]/gu, '').trim();
}

/**
 * Format the now playing message according to specifications
 * @param {Object} track - The track object
 * @param {Object} player - The player object
 * @returns {string} Formatted message text
 */
function formatNowPlayingMessage(track, player) {
    // Safety checks
    if (!track || !track.info) {
        return { message: 'Now Playing: Unknown Track', volumeInfo: 'Volume: 100%' };
    }
    
    const title = removeEmojis(track.info.title || 'Unknown Track');
    const url = track.info.uri || '#';
    const author = removeEmojis(track.info.author || 'Unknown Artist');
    const duration = formatDuration(track.info.length || 0);
    const requester = track.info.requester?.username || track.info.requester?.tag || 'Unknown';
    const volume = player?.volume || 100;
    const queueSize = player?.queue?.length || 0;
    const autoplayStatus = player?.autoplayEnabled ? 'On' : 'Off';
    
    // Determine the emoji based on source
    let sourceEmoji = emojis.youtube;
    if (url.includes('spotify')) {
        sourceEmoji = emojis.spotify;
    } else if (url.includes('soundcloud')) {
        sourceEmoji = emojis.soundcloud;
    } else if (url.includes('youtube') || url.includes('youtu.be')) {
        sourceEmoji = emojis.youtube;
    }
    
    const message = `### ${sourceEmoji} Now Playing\n` +
                   `**[${title}](${url})** by **${author}**\n` +
                   `-# Duration: \`${duration}\` • requested by: \`${requester}\``;
    
    const volumeInfo = `-# Volume: \`${volume}%\` • Queue: \`${queueSize}\` songs • Autoplay: \`${autoplayStatus}\``;
    
    return { message, volumeInfo };
}

/**
 * Format track added message
 * @param {Object} track - The track object
 * @param {number} position - Position in queue
 * @param {string} requester - Username of requester
 * @returns {string} Formatted message text
 */
function formatTrackAddedMessage(track, position, requester) {
    // Safety checks
    if (!track || !track.info) {
        return 'Track added to queue';
    }
    
    const title = removeEmojis(track.info.title || 'Unknown Track');
    const url = track.info.uri || '#';
    const author = removeEmojis(track.info.author || 'Unknown Artist');
    const duration = formatDuration(track.info.length || 0);
    
    // Determine the emoji based on source
    let sourceEmoji = emojis.youtube;
    if (url.includes('spotify')) {
        sourceEmoji = emojis.spotify;
    } else if (url.includes('soundcloud')) {
        sourceEmoji = emojis.soundcloud;
    } else if (url.includes('youtube') || url.includes('youtu.be')) {
        sourceEmoji = emojis.youtube;
    }
    
    const message = `### Track Added ${emojis.music}\n\n` +
                   `${sourceEmoji} **[${title}](${url})** by \`${author}\` added to queue.\n\n` +
                   `-# Position \`#${position}\` • Duration: \`${duration}\` • By: \`${requester}\``;
    
    return message;
}

/**
 * Format playlist added message
 * @param {number} trackCount - Number of tracks added
 * @param {string} playlistName - Name of the playlist
 * @param {string} playlistUrl - URL of the playlist
 * @param {string} requester - Username of requester
 * @param {string} duration - Total duration
 * @param {string} source - Source platform (spotify, youtube, etc)
 * @returns {string} Formatted message text
 */
function formatPlaylistAddedMessage(trackCount, playlistName, playlistUrl, requester, duration, source = 'youtube') {
    // Determine the emoji based on source
    let sourceEmoji = emojis.youtube;
    if (source.includes('spotify')) {
        sourceEmoji = emojis.spotify;
    } else if (source.includes('soundcloud')) {
        sourceEmoji = emojis.soundcloud;
    }
    
    const message = `### Playlist Added ${emojis.playlist}\n\n` +
                   `${sourceEmoji} **${trackCount}** tracks from **[${playlistName}](${playlistUrl})** added to queue\n\n` +
                   `-# By: \`${requester}\` • Duration: ${duration}`;
    
    return message;
}

module.exports = { formatNowPlayingMessage, formatTrackAddedMessage, formatPlaylistAddedMessage };
