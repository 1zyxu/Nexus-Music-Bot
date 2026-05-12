const config = require('../config');

/**
 * Aggressive Spotify resolver for direct playback
 * Handles Spotify URLs with optimized resolution
 */
class SpotifyResolver {
    constructor(client) {
        this.client = client;
        this.cache = new Map();
        this.cacheTimeout = 300000; // 5 minutes cache
    }

    /**
     * Check if query is a Spotify URL
     * @param {string} query - Query string
     * @returns {boolean}
     */
    isSpotifyUrl(query) {
        return query.includes('spotify.com') || query.includes('spotify:');
    }

    /**
     * Get Spotify URL type
     * @param {string} url - Spotify URL
     * @returns {string|null} - track, album, playlist, or null
     */
    getSpotifyType(url) {
        if (url.includes('/track/')) return 'track';
        if (url.includes('/album/')) return 'album';
        if (url.includes('/playlist/')) return 'playlist';
        if (url.includes('/artist/')) return 'artist';
        return null;
    }

    /**
     * Extract Spotify ID from URL
     * @param {string} url - Spotify URL
     * @returns {string|null}
     */
    extractSpotifyId(url) {
        const match = url.match(/\/(track|album|playlist|artist)\/([a-zA-Z0-9]+)/);
        return match ? match[2] : null;
    }

    /**
     * Resolve Spotify URL aggressively
     * @param {string} query - Spotify URL
     * @param {Object} requester - User who requested
     * @returns {Promise<Object>} - Resolved tracks
     */
    async resolve(query, requester) {
        // Check cache first
        const cacheKey = `${query}_${requester.id}`;
        if (this.cache.has(cacheKey)) {
            const cached = this.cache.get(cacheKey);
            if (Date.now() - cached.timestamp < this.cacheTimeout) {
                console.log('[Spotify Resolver] Using cached result');
                return cached.data;
            }
            this.cache.delete(cacheKey);
        }

        try {
            // Use Poru's Spotify plugin for resolution
            const result = await this.client.poru.resolve({
                query,
                source: 'spotify',
                requester
            });

            // Cache the result
            this.cache.set(cacheKey, {
                data: result,
                timestamp: Date.now()
            });

            // Clean old cache entries
            this.cleanCache();

            return result;
        } catch (error) {
            console.error('[Spotify Resolver] Resolution failed:', error);
            throw error;
        }
    }

    /**
     * Clean expired cache entries
     */
    cleanCache() {
        const now = Date.now();
        for (const [key, value] of this.cache.entries()) {
            if (now - value.timestamp > this.cacheTimeout) {
                this.cache.delete(key);
            }
        }
    }

    /**
     * Get cache statistics
     * @returns {Object}
     */
    getCacheStats() {
        return {
            size: this.cache.size,
            timeout: this.cacheTimeout
        };
    }

    /**
     * Clear all cache
     */
    clearCache() {
        this.cache.clear();
    }
}

module.exports = { SpotifyResolver };
