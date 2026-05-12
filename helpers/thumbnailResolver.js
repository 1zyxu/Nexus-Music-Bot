/**
 * Thumbnail Resolver
 * Generates thumbnails for tracks from various sources
 */

/**
 * Get thumbnail URL for a track
 * @param {Object} track - Track object
 * @returns {string|null} - Thumbnail URL or null
 */
function getTrackThumbnail(track) {
    if (!track || !track.info) return null;
    
    // Priority 1: Use existing artwork
    let artworkUrl = track.info.artworkUrl || 
                     track.pluginInfo?.artworkUrl || 
                     track.info.image || 
                     track.info.thumbnail;
    
    if (artworkUrl) return artworkUrl;
    
    // Priority 2: Generate from source
    const sourceName = track.info.sourceName?.toLowerCase();
    const uri = track.info.uri || '';
    
    // YouTube thumbnails
    if (sourceName === 'youtube' || uri.includes('youtube.com') || uri.includes('youtu.be')) {
        if (track.info.identifier) {
            return `https://img.youtube.com/vi/${track.info.identifier}/maxresdefault.jpg`;
        }
    }
    
    // Spotify thumbnails
    if (sourceName === 'spotify' || uri.includes('spotify.com')) {
        // Try to extract track ID from URI
        const spotifyMatch = uri.match(/track\/([a-zA-Z0-9]+)/);
        if (spotifyMatch && spotifyMatch[1]) {
            // Note: This endpoint might not work for all tracks
            // The proper way is to use Spotify API, but this is a fallback
            return `https://i.scdn.co/image/${spotifyMatch[1]}`;
        }
        
        // Alternative: Try to get from identifier
        if (track.info.identifier) {
            return `https://i.scdn.co/image/${track.info.identifier}`;
        }
    }
    
    // SoundCloud thumbnails
    if (sourceName === 'soundcloud' || uri.includes('soundcloud.com')) {
        // SoundCloud artwork is usually in track.info.artworkUrl
        // If not available, we can't generate it
        return null;
    }
    
    return null;
}

/**
 * Get thumbnail URL with Spotify API support
 * @param {Object} track - Track object
 * @param {Object} client - Discord client (for Spotify API access)
 * @returns {Promise<string|null>} - Thumbnail URL or null
 */
async function getTrackThumbnailWithAPI(track, client) {
    // First try the basic resolver
    const basicThumbnail = getTrackThumbnail(track);
    if (basicThumbnail) return basicThumbnail;
    
    // If Spotify track and no thumbnail, try to fetch from API
    const uri = track.info?.uri || '';
    if (uri.includes('spotify.com/track/')) {
        try {
            const spotifyMatch = uri.match(/track\/([a-zA-Z0-9]+)/);
            if (spotifyMatch && spotifyMatch[1] && client.poru) {
                // The Poru Spotify plugin should have already resolved this
                // But if not, we can't do much without direct API access
                console.log('[Thumbnail] Spotify track without artwork:', track.info.title);
            }
        } catch (error) {
            console.error('[Thumbnail] Error fetching Spotify artwork:', error);
        }
    }
    
    return null;
}

/**
 * Get YouTube thumbnail URL from video ID
 * @param {string} videoId - YouTube video ID
 * @param {string} quality - Thumbnail quality (default, mqdefault, hqdefault, sddefault, maxresdefault)
 * @returns {string} - Thumbnail URL
 */
function getYouTubeThumbnail(videoId, quality = 'maxresdefault') {
    return `https://img.youtube.com/vi/${videoId}/${quality}.jpg`;
}

/**
 * Extract video ID from YouTube URL
 * @param {string} url - YouTube URL
 * @returns {string|null} - Video ID or null
 */
function extractYouTubeId(url) {
    if (!url) return null;
    
    // Match various YouTube URL formats
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
        /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
        /youtube\.com\/v\/([a-zA-Z0-9_-]{11})/
    ];
    
    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match && match[1]) return match[1];
    }
    
    return null;
}

module.exports = {
    getTrackThumbnail,
    getTrackThumbnailWithAPI,
    getYouTubeThumbnail,
    extractYouTubeId
};
