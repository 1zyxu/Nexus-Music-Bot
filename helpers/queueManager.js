const fs = require('fs');
const path = require('path');

const MAX_QUEUE_SIZE = 50;
const QUEUE_DATA_DIR = path.join(__dirname, '../data/enqueue'); // Use same directory as queuePersistence

/**
 * Ensure queue data directory exists
 */
function ensureQueueDir() {
    if (!fs.existsSync(QUEUE_DATA_DIR)) {
        fs.mkdirSync(QUEUE_DATA_DIR, { recursive: true });
    }
}

/**
 * Get queue file path for a guild
 * @param {string} guildId - Guild ID
 * @returns {string} File path
 */
function getQueueFilePath(guildId) {
    ensureQueueDir();
    return path.join(QUEUE_DATA_DIR, `${guildId}.json`);
}

/**
 * Load queue data from file
 * @param {string} guildId - Guild ID
 * @returns {Object} Queue data
 */
function loadQueueData(guildId) {
    try {
        const filePath = getQueueFilePath(guildId);
        if (fs.existsSync(filePath)) {
            const data = fs.readFileSync(filePath, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error(`[Queue Manager] Error loading queue data for ${guildId}:`, error.message);
    }
    return {
        guildId,
        currentTrack: null,
        queue: [],
        volume: 100,
        loop: 'NONE',
        autoplay: false,
        lastUpdated: Date.now()
    };
}

// saveQueueData removed - use saveQueue from queuePersistence.js instead

/**
 * Check if queue has space for more tracks
 * @param {Object} player - Player instance
 * @param {number} tracksToAdd - Number of tracks to add
 * @returns {Object} { hasSpace: boolean, available: number, current: number }
 */
function checkQueueSpace(player, tracksToAdd = 1) {
    const currentSize = (player.queue?.length || 0) + (player.currentTrack ? 1 : 0);
    const available = MAX_QUEUE_SIZE - currentSize;
    const hasSpace = available >= tracksToAdd;
    
    return {
        hasSpace,
        available,
        current: currentSize,
        max: MAX_QUEUE_SIZE,
        canAdd: Math.min(tracksToAdd, available)
    };
}

/**
 * Get current queue size
 * @param {Object} player - Player instance
 * @returns {number} Current queue size
 */
function getQueueSize(player) {
    return (player.queue?.length || 0) + (player.currentTrack ? 1 : 0);
}

/**
 * Check if queue is full
 * @param {Object} player - Player instance
 * @returns {boolean} True if queue is full
 */
function isQueueFull(player) {
    return getQueueSize(player) >= MAX_QUEUE_SIZE;
}

/**
 * Delete queue data file
 * @param {string} guildId - Guild ID
 */
function deleteQueueData(guildId) {
    try {
        const filePath = getQueueFilePath(guildId);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    } catch (error) {
        console.error(`[Queue Manager] Error deleting queue data for ${guildId}:`, error.message);
    }
}

module.exports = {
    MAX_QUEUE_SIZE,
    loadQueueData,
    // saveQueueData removed - use saveQueue from queuePersistence.js instead
    checkQueueSpace,
    getQueueSize,
    isQueueFull,
    deleteQueueData
};
