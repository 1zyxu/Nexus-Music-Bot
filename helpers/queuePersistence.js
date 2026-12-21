const fs = require('fs');
const path = require('path');

const QUEUE_DIR = path.join(__dirname, '../data/enqueue');

// Ensure directory exists
if (!fs.existsSync(QUEUE_DIR)) {
    fs.mkdirSync(QUEUE_DIR, { recursive: true });
}

/**
 * Save queue data to file
 * @param {string} guildId - Guild ID
 * @param {Object} player - Poru player instance
 */
function saveQueue(guildId, player) {
    try {
        const queueData = {
            guildId: guildId,
            currentTrack: player.currentTrack ? {
                title: player.currentTrack.info.title,
                author: player.currentTrack.info.author,
                uri: player.currentTrack.info.uri,
                length: player.currentTrack.info.length,
                identifier: player.currentTrack.info.identifier,
                artworkUrl: player.currentTrack.info.artworkUrl || player.currentTrack.info.image,
                requester: {
                    id: player.currentTrack.info.requester?.id,
                    username: player.currentTrack.info.requester?.username,
                    tag: player.currentTrack.info.requester?.tag
                },
                position: player.position || 0
            } : null,
            queue: player.queue.map(track => ({
                title: track.info.title,
                author: track.info.author,
                uri: track.info.uri,
                length: track.info.length,
                identifier: track.info.identifier,
                artworkUrl: track.info.artworkUrl || track.info.image,
                requester: {
                    id: track.info.requester?.id,
                    username: track.info.requester?.username,
                    tag: track.info.requester?.tag
                }
            })),
            voiceChannel: player.voiceChannel,
            textChannel: player.textChannel,
            volume: player.volume ?? 100,
            loop: player.loop || 'NONE',
            isPaused: player.isPaused || false,
            autoplayEnabled: player.autoplayEnabled || false,
            timestamp: Date.now()
        };

        const filePath = path.join(QUEUE_DIR, `${guildId}.json`);
        const temp = filePath + '.tmp';
        fs.writeFileSync(temp, JSON.stringify(queueData), {mode: 0o600});
        fs.renameSync(temp, filePath);
        // Queue saved silently
    } catch (error) {
        console.error(`\x1b[31m[Queue Persistence]\x1b[0m Error saving queue for guild ${guildId}:`, error.message);
    }
}

/**
 * Load queue data from file
 * @param {string} guildId - Guild ID
 * @returns {Object|null} Queue data or null if not found
 */
function loadQueue(guildId) {
    try {
        const filePath = path.join(QUEUE_DIR, `${guildId}.json`);
        if (!fs.existsSync(filePath)) {
            return null;
        }

        const data = fs.readFileSync(filePath, 'utf8');
        const queueData = JSON.parse(data);
        console.log(`\x1b[36m[Queue Persistence]\x1b[0m Loaded queue for guild ${guildId} (\x1b[32m${queueData.queue.length}\x1b[0m tracks)`);
        return queueData;
    } catch (error) {
        console.error(`\x1b[31m[Queue Persistence]\x1b[0m Error loading queue for guild ${guildId}:`, error.message);
        return null;
    }
}

/**
 * Delete queue data file
 * @param {string} guildId - Guild ID
 */
function deleteQueue(guildId) {
    try {
        const filePath = path.join(QUEUE_DIR, `${guildId}.json`);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            // Queue deleted silently
        }
    } catch (error) {
        console.error(`\x1b[31m[Queue Persistence]\x1b[0m Error deleting queue for guild ${guildId}:`, error.message);
    }
}

/**
 * Clean up old queue files (older than 7 days)
 */
function cleanupOldQueues() {
    try {
        if (!fs.existsSync(QUEUE_DIR)) return;
        
        const files = fs.readdirSync(QUEUE_DIR).filter(f => f.endsWith('.json'));
        const now = Date.now();
        const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds
        let deletedCount = 0;
        
        for (const file of files) {
            const filePath = path.join(QUEUE_DIR, file);
            const stats = fs.statSync(filePath);
            const age = now - stats.mtimeMs;
            
            if (age > maxAge) {
                fs.unlinkSync(filePath);
                deletedCount++;
            }
        }
        
        if (deletedCount > 0) {
            console.log(`\x1b[36m[Queue Persistence]\x1b[0m Cleaned up ${deletedCount} old queue file(s)`);
        }
    } catch (error) {
        console.error(`\x1b[31m[Queue Persistence]\x1b[0m Error cleaning up old queues:`, error.message);
    }
}

/**
 * Save all active queues (used during shutdown)
 * @param {Object} client - Discord client with poru instance
 */
function saveAllQueues(client) {
    try {
        if (!client.poru || !client.poru.players) return;
        
        const players = Array.from(client.poru.players.values());
        let savedCount = 0;
        
        for (const player of players) {
            try {
                if (player.currentTrack || player.queue.length > 0) {
                    saveQueue(player.guildId, player);
                    savedCount++;
                }
            } catch (e) {
                console.error(`Failed to save queue for guild ${player.guildId}:`, e.message);
            }
        }
        
        if (savedCount > 0) {
            console.log(`\x1b[36m[Queue Persistence]\x1b[0m Saved ${savedCount} active queue(s)`);
        }
    } catch (error) {
        console.error(`\x1b[31m[Queue Persistence]\x1b[0m Error saving all queues:`, error.message);
    }
}

module.exports = {
    saveQueue,
    loadQueue,
    deleteQueue,
    cleanupOldQueues,
    saveAllQueues
};
