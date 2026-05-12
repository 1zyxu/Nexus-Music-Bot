const fs = require('fs');
const path = require('path');

const VOLUME_DIR = path.join(__dirname, '../data/volume');

// Ensure directory exists
if (!fs.existsSync(VOLUME_DIR)) {
    fs.mkdirSync(VOLUME_DIR, { recursive: true });
}

/**
 * Save volume setting for a guild
 * @param {string} guildId - Guild ID
 * @param {number} volume - Volume level (0-100)
 */
function saveVolume(guildId, volume) {
    try {
        const filePath = path.join(VOLUME_DIR, `${guildId}.json`);
        const data = { volume, lastUpdated: Date.now() };
        fs.writeFileSync(filePath, JSON.stringify(data));
    } catch (error) {
        console.error(`[Volume Manager] Error saving volume for ${guildId}:`, error.message);
    }
}

/**
 * Load volume setting for a guild
 * @param {string} guildId - Guild ID
 * @returns {number|null} Volume level or null if not found
 */
function loadVolume(guildId) {
    try {
        const filePath = path.join(VOLUME_DIR, `${guildId}.json`);
        if (!fs.existsSync(filePath)) {
            return null;
        }
        
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        return data.volume;
    } catch (error) {
        console.error(`[Volume Manager] Error loading volume for ${guildId}:`, error.message);
        return null;
    }
}

/**
 * Delete volume setting for a guild
 * @param {string} guildId - Guild ID
 */
function deleteVolume(guildId) {
    try {
        const filePath = path.join(VOLUME_DIR, `${guildId}.json`);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    } catch (error) {
        console.error(`[Volume Manager] Error deleting volume for ${guildId}:`, error.message);
    }
}

module.exports = {
    saveVolume,
    loadVolume,
    deleteVolume
};
