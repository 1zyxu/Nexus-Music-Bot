/**
 * Voice Connection Fix
 * Ensures proper audio output and connection stability
 */

/**
 * Create player with proper voice connection settings
 * @param {Object} client - Discord client
 * @param {Object} options - Connection options
 * @returns {Promise<Object>} Player instance
 */
async function createPlayerWithConnection(client, options) {
    const {
        guildId,
        voiceChannel,
        textChannel,
        deaf = true
    } = options;
    
    try {
        // Create player with proper settings
        const player = client.poru.createConnection({
            guildId,
            voiceChannel,
            textChannel,
            deaf: true,
            selfDeaf: true,
            selfMute: false,
        });
        
        // Wait for connection to establish
        if (!player.isConnected) {
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        // Verify connection
        if (!player.isConnected) {
            console.warn(`[Voice] Player created but not connected for guild ${guildId}`);
        }
        
        // Initialize player properties
        if (player.autoplayEnabled === undefined) {
            player.autoplayEnabled = false;
        }
        
        // Set initial volume if not set
        if (!player.volume || player.volume === 0) {
            const { loadVolume } = require('./volumeManager');
            const savedVolume = loadVolume(guildId);
            player.setVolume(savedVolume || 100);
        }
        
        console.log(`[Voice] Player created for guild ${guildId} - Volume: ${player.volume}%`);
        
        return player;
    } catch (error) {
        console.error(`[Voice] Failed to create player for guild ${guildId}:`, error);
        throw error;
    }
}

/**
 * Ensure player is ready to play audio
 * @param {Object} player - Player instance
 * @returns {Promise<boolean>} Ready status
 */
async function ensurePlayerReady(player) {
    if (!player) {
        console.error('[Voice] Player is null or undefined');
        return false;
    }
    
    try {
        // Check connection
        if (!player.isConnected) {
            console.warn('[Voice] Player not connected, waiting...');
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            if (!player.isConnected) {
                console.error('[Voice] Player still not connected after wait');
                return false;
            }
        }
        
        // Check volume
        if (!player.volume || player.volume === 0) {
            console.warn('[Voice] Volume is 0, setting to 100%');
            player.setVolume(100);
        }
        
        // Check if player has voice connection
        if (!player.voiceChannel) {
            console.error('[Voice] Player has no voice channel');
            return false;
        }
        
        console.log(`[Voice] Player ready - Connected: ${player.isConnected}, Volume: ${player.volume}%`);
        return true;
    } catch (error) {
        console.error('[Voice] Error checking player readiness:', error);
        return false;
    }
}

/**
 * Fix audio output issues
 * @param {Object} player - Player instance
 * @returns {Promise<boolean>} Success status
 */
async function fixAudioOutput(player) {
    if (!player) return false;
    
    try {
        console.log('[Voice Fix] Attempting to fix audio output...');
        
        // 1. Check and fix volume
        if (!player.volume || player.volume === 0) {
            console.log('[Voice Fix] Volume was 0, setting to 100%');
            player.setVolume(100);
        }
        
        // 2. Ensure connection
        if (!player.isConnected) {
            console.log('[Voice Fix] Player not connected, reconnecting...');
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        // 3. Reset filters if they might be blocking audio
        if (player.filters) {
            try {
                // Clear any problematic filters
                if (typeof player.filters.clearFilters === 'function') {
                    await player.filters.clearFilters();
                    console.log('[Voice Fix] Cleared filters');
                }
            } catch (e) {
                console.log('[Voice Fix] Could not clear filters:', e.message);
            }
        }
        
        // 4. If track is paused, resume it
        if (player.isPaused) {
            console.log('[Voice Fix] Player was paused, resuming...');
            player.pause(false);
        }
        
        // 5. If not playing and has queue, start playing
        if (!player.isPlaying && player.queue && player.queue.length > 0) {
            console.log('[Voice Fix] Starting playback...');
            player.play();
        }
        
        console.log('[Voice Fix] Audio output fix completed');
        return true;
    } catch (error) {
        console.error('[Voice Fix] Failed to fix audio output:', error);
        return false;
    }
}

/**
 * Diagnose audio issues
 * @param {Object} player - Player instance
 * @returns {Object} Diagnostic information
 */
function diagnoseAudioIssues(player) {
    if (!player) {
        return {
            issue: 'Player not found',
            fixes: ['Create a new player', 'Use /play command']
        };
    }
    
    const issues = [];
    const fixes = [];
    
    // Check connection
    if (!player.isConnected) {
        issues.push('Player not connected to voice channel');
        fixes.push('Reconnect bot to voice channel');
    }
    
    // Check volume
    if (!player.volume || player.volume === 0) {
        issues.push('Volume is set to 0%');
        fixes.push('Use /volume command to set volume');
    }
    
    // Check if paused
    if (player.isPaused) {
        issues.push('Player is paused');
        fixes.push('Use /resume command');
    }
    
    // Check if playing
    if (!player.isPlaying && !player.isPaused) {
        issues.push('Player is not playing');
        fixes.push('Use /play command to start playback');
    }
    
    // Check queue
    if (!player.queue || player.queue.length === 0) {
        issues.push('Queue is empty');
        fixes.push('Add songs using /play command');
    }
    
    // Check current track
    if (!player.currentTrack) {
        issues.push('No current track');
        fixes.push('Start playback with /play command');
    }
    
    return {
        connected: player.isConnected,
        volume: player.volume || 0,
        paused: player.isPaused,
        playing: player.isPlaying,
        queueLength: player.queue ? player.queue.length : 0,
        hasTrack: !!player.currentTrack,
        issues,
        fixes,
        healthy: issues.length === 0
    };
}

module.exports = {
    createPlayerWithConnection,
    ensurePlayerReady,
    fixAudioOutput,
    diagnoseAudioIssues
};
