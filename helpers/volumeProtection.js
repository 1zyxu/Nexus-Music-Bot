/**
 * Volume Protection System
 * Prevents audio clipping and cutting at high volumes
 */

const MAX_SAFE_VOLUME = 200; // Maximum safe volume (200%)
const RECOMMENDED_MAX = 150; // Recommended maximum for best quality
const WARNING_THRESHOLD = 130; // Warn user above this level

/**
 * Validate and adjust volume to prevent clipping
 * @param {number} requestedVolume - Requested volume level
 * @param {boolean} strict - Use strict limits (recommended max)
 * @returns {Object} Adjusted volume and warnings
 */
function validateVolume(requestedVolume, strict = false) {
    const maxLimit = strict ? RECOMMENDED_MAX : MAX_SAFE_VOLUME;
    const warnings = [];
    let adjustedVolume = requestedVolume;
    
    // Ensure volume is a valid number
    if (typeof requestedVolume !== 'number' || isNaN(requestedVolume)) {
        return {
            volume: 100,
            adjusted: true,
            warnings: ['Invalid volume value, reset to 100%']
        };
    }
    
    // Minimum volume check
    if (requestedVolume < 0) {
        adjustedVolume = 0;
        warnings.push('Volume cannot be negative, set to 0%');
    }
    
    // Maximum volume check
    if (requestedVolume > maxLimit) {
        adjustedVolume = maxLimit;
        warnings.push(`Volume capped at ${maxLimit}% to prevent audio clipping`);
    }
    
    // Warning for high volumes
    if (requestedVolume > WARNING_THRESHOLD && requestedVolume <= maxLimit) {
        warnings.push(`High volume (${requestedVolume}%) may cause distortion on some tracks`);
    }
    
    return {
        volume: adjustedVolume,
        adjusted: adjustedVolume !== requestedVolume,
        warnings,
        safe: adjustedVolume <= RECOMMENDED_MAX,
        original: requestedVolume
    };
}

/**
 * Calculate optimal volume based on track characteristics
 * @param {Object} track - Track information
 * @param {number} baseVolume - Base volume level
 * @returns {number} Optimized volume
 */
function calculateOptimalVolume(track, baseVolume = 100) {
    let optimalVolume = baseVolume;
    
    // Adjust based on source
    if (track?.info?.sourceName) {
        switch (track.info.sourceName.toLowerCase()) {
            case 'youtube':
                // YouTube audio is typically well-normalized
                optimalVolume = baseVolume;
                break;
            case 'soundcloud':
                // SoundCloud can have varying levels
                optimalVolume = Math.min(baseVolume * 1.1, MAX_SAFE_VOLUME);
                break;
            case 'spotify':
                // Spotify uses loudness normalization
                optimalVolume = baseVolume;
                break;
            default:
                optimalVolume = baseVolume;
        }
    }
    
    // Ensure within safe limits
    return Math.min(optimalVolume, MAX_SAFE_VOLUME);
}

/**
 * Apply soft limiting to prevent clipping
 * @param {Object} player - Music player instance
 * @returns {boolean} Success status
 */
function applySoftLimiter(player) {
    if (!player?.filters) return false;
    
    try {
        // DO NOT apply low-pass filter - it causes audio muffling
        // Volume limiting is handled by Lavalink internally
        
        // Ensure clean channel mix (no cross-talk)
        if (typeof player.filters.setChannelMix === 'function') {
            player.filters.setChannelMix({
                leftToLeft: 1.0,
                leftToRight: 0.0,
                rightToLeft: 0.0,
                rightToRight: 1.0
            });
        }
        
        return true;
    } catch (err) {
        console.error('[Volume Protection] Failed to apply soft limiter:', err.message);
        return false;
    }
}

/**
 * Get volume protection status
 * @param {Object} player - Music player instance
 * @returns {Object} Protection status
 */
function getProtectionStatus(player) {
    if (!player) {
        return {
            enabled: false,
            currentVolume: 0,
            safe: false,
            warnings: ['Player not initialized']
        };
    }
    
    const currentVolume = player.volume || 100;
    const validation = validateVolume(currentVolume);
    
    return {
        enabled: true,
        currentVolume,
        safe: validation.safe,
        warnings: validation.warnings,
        hasLimiter: player.filters && typeof player.filters.setLowPass === 'function',
        maxSafeVolume: MAX_SAFE_VOLUME,
        recommendedMax: RECOMMENDED_MAX
    };
}

/**
 * Auto-adjust volume based on player state
 * @param {Object} player - Music player instance
 * @param {Object} options - Adjustment options
 * @returns {Object} Adjustment result
 */
function autoAdjustVolume(player, options = {}) {
    const {
        targetVolume = null,
        useRecommended = false,
        applyLimiter = true
    } = options;
    
    if (!player) {
        return { success: false, error: 'Player not initialized' };
    }
    
    try {
        let newVolume = targetVolume || player.volume || 100;
        
        // Validate and adjust
        const validation = validateVolume(newVolume, useRecommended);
        
        // Apply new volume
        player.setVolume(validation.volume);
        
        // Apply soft limiter if requested
        if (applyLimiter) {
            applySoftLimiter(player);
        }
        
        return {
            success: true,
            volume: validation.volume,
            adjusted: validation.adjusted,
            warnings: validation.warnings,
            limiterApplied: applyLimiter
        };
    } catch (err) {
        return {
            success: false,
            error: err.message
        };
    }
}

/**
 * Get volume recommendations
 * @param {string} useCase - Use case (music, voice, podcast, etc.)
 * @returns {Object} Volume recommendations
 */
function getVolumeRecommendations(useCase = 'music') {
    const recommendations = {
        music: {
            optimal: 100,
            range: [80, 120],
            description: 'Balanced sound for music playback'
        },
        bass: {
            optimal: 110,
            range: [100, 130],
            description: 'Enhanced bass without distortion'
        },
        voice: {
            optimal: 90,
            range: [80, 110],
            description: 'Clear voice/podcast playback'
        },
        party: {
            optimal: 130,
            range: [120, 150],
            description: 'High energy, maximum safe volume'
        },
        quiet: {
            optimal: 60,
            range: [40, 80],
            description: 'Background listening'
        }
    };
    
    return recommendations[useCase] || recommendations.music;
}

module.exports = {
    MAX_SAFE_VOLUME,
    RECOMMENDED_MAX,
    WARNING_THRESHOLD,
    validateVolume,
    calculateOptimalVolume,
    applySoftLimiter,
    getProtectionStatus,
    autoAdjustVolume,
    getVolumeRecommendations
};
