const fs = require('fs');
const path = require('path');

const SPOTIFY_DIR = path.join(__dirname, '../data/spotify');

// Ensure directory exists
if (!fs.existsSync(SPOTIFY_DIR)) {
    fs.mkdirSync(SPOTIFY_DIR, { recursive: true });
}

/**
 * Save Spotify user data
 * @param {string} userId - Discord user ID
 * @param {Object} spotifyData - Spotify user data
 */
function saveSpotifyUser(userId, spotifyData) {
    try {
        const filePath = path.join(SPOTIFY_DIR, `${userId}.json`);
        const data = {
            userId: userId,
            spotifyId: spotifyData.id,
            displayName: spotifyData.display_name,
            profileUrl: spotifyData.external_urls?.spotify,
            followers: spotifyData.followers?.total || 0,
            images: spotifyData.images || [],
            connectedAt: Date.now()
        };
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
        console.log(`\x1b[36m[Spotify]\x1b[0m Saved data for user ${userId}`);
        return data;
    } catch (error) {
        console.error(`\x1b[31m[Spotify]\x1b[0m Error saving user ${userId}:`, error.message);
        return null;
    }
}

/**
 * Load Spotify user data
 * @param {string} userId - Discord user ID
 * @returns {Object|null} Spotify data or null
 */
function loadSpotifyUser(userId) {
    try {
        const filePath = path.join(SPOTIFY_DIR, `${userId}.json`);
        if (!fs.existsSync(filePath)) {
            return null;
        }
        const data = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error(`\x1b[31m[Spotify]\x1b[0m Error loading user ${userId}:`, error.message);
        return null;
    }
}

/**
 * Delete Spotify user data
 * @param {string} userId - Discord user ID
 */
function deleteSpotifyUser(userId) {
    try {
        const filePath = path.join(SPOTIFY_DIR, `${userId}.json`);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log(`\x1b[36m[Spotify]\x1b[0m Deleted data for user ${userId}`);
            return true;
        }
        return false;
    } catch (error) {
        console.error(`\x1b[31m[Spotify]\x1b[0m Error deleting user ${userId}:`, error.message);
        return false;
    }
}

module.exports = {
    saveSpotifyUser,
    loadSpotifyUser,
    deleteSpotifyUser
};
