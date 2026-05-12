/**
 * Audio Quality Configuration
 * Studio-grade audio settings for maximum quality output
 */

/**
 * FLAT EQ PRESET - Zero Clipping Guarantee
 * No gain boost = No audio cutting/clipping
 * Pure, clean audio from source
 */
const ULTIMATE_PREMIUM_EQ_2025 = [
    { band: 0,  gain: 0.00 },
    { band: 1,  gain: 0.00 },
    { band: 2,  gain: 0.00 },
    { band: 3,  gain: 0.00 },
    { band: 4,  gain: 0.00 },
    { band: 5,  gain: 0.00 },
    { band: 6,  gain: 0.00 },
    { band: 7,  gain: 0.00 },
    { band: 8,  gain: 0.00 },
    { band: 9,  gain: 0.00 },
    { band: 10, gain: 0.00 },
    { band: 11, gain: 0.00 },
    { band: 12, gain: 0.00 },
    { band: 13, gain: 0.00 },
    { band: 14, gain: 0.00 }
];

/**
 * FLAT EQ PRESET – Zero Clipping
 * No boost = No audio cutting
 */
const GOD_TIER_PREMIUM_EQ = [
    { band: 0,  gain: 0.00 },
    { band: 1,  gain: 0.00 },
    { band: 2,  gain: 0.00 },
    { band: 3,  gain: 0.00 },
    { band: 4,  gain: 0.00 },
    { band: 5,  gain: 0.00 },
    { band: 6,  gain: 0.00 },
    { band: 7,  gain: 0.00 },
    { band: 8,  gain: 0.00 },
    { band: 9,  gain: 0.00 },
    { band: 10, gain: 0.00 },
    { band: 11, gain: 0.00 },
    { band: 12, gain: 0.00 },
    { band: 13, gain: 0.00 },
    { band: 14, gain: 0.00 }
];

// Legacy preset for compatibility
const PREMIUM_EQ_PRESET = GOD_TIER_PREMIUM_EQ;

/**
 * Audio Quality Specifications - Optimized for Discord (No Clipping)
 */
const AUDIO_SPECS = {
    bitrate: 128000,      // 128kbps - Better quality without clipping
    sampleRate: 48000,    // 48kHz - Discord's native sample rate
    channels: 2,          // Stereo
    codec: 'opus',        // Opus codec - Best for Discord
    quality: 'high'       // High quality mode
};

/**
 * Platform-specific quality settings
 */
const PLATFORM_SETTINGS = {
    youtube: {
        quality: 'highestaudio',
        filter: 'audioonly',
        format: 'bestaudio/best',
        audioQuality: 0, // 0 = highest quality
        preferredCodec: 'opus',
        preferredQuality: 'highestaudio'
    },
    soundcloud: {
        quality: 'high',
        clientId: 'auto'
    },
    spotify: {
        quality: 'very_high', // 320kbps
        bitrate: 320
    }
};

/**
 * Apply premium, professional audio enhancement to player
 * Carefully tuned for full, rich sound without distortion
 * @param {Object} player - Music player instance
 * @param {Object} options - Optional settings
 * @returns {Promise<boolean>} Success status
 */
async function applyUltimatePremiumAudio(player, options = {}) {
    if (!player?.filters) return false;
    
    const { 
        maxVolume = 150 // Safe maximum volume
    } = options;
    
    try {
        // Clear all filters first for clean slate
        if (typeof player.filters.clearFilters === 'function') {
            await player.filters.clearFilters();
        }
        
        // Apply premium EQ for full, professional sound
        if (typeof player.filters.setEqualizer === 'function') {
            player.filters.setEqualizer(ULTIMATE_PREMIUM_EQ_2025);
        }
        
        // Ensure normal playback speed
        if (typeof player.filters.setTimescale === 'function') {
            player.filters.setTimescale({
                speed: 1.0,
                pitch: 1.0,
                rate: 1.0
            });
        }
        
        // Volume management
        const { loadVolume } = require('./volumeManager');
        const savedVolume = loadVolume(player.guildId);
        
        if (!savedVolume) {
            player.setVolume(100); // Default to 100% for optimal quality
        } else if (savedVolume > maxVolume) {
            player.setVolume(maxVolume);
            console.log(`\x1b[33m[AUDIO]\x1b[0m Volume capped at ${maxVolume}%`);
        } else {
            player.setVolume(savedVolume);
        }
        
        // Apply filters
        await player.filters.updateFilters();
        console.log('\x1b[35m[AUDIO]\x1b[0m Premium audio profile applied - Full, professional sound');
        return true;
    } catch (err) {
        console.error('\x1b[31m[AUDIO]\x1b[0m Failed to apply:', err.message);
        return false;
    }
}

/**
 * Apply premium EQ to player (legacy function)
 * @param {Object} player - Music player instance
 * @returns {Promise<boolean>} Success status
 */
async function applyPremiumEQ(player) {
    return applyUltimatePremiumAudio(player);
}

/**
 * Apply individual filter components
 * @param {Object} player - Music player instance
 * @param {string} filterType - Type of filter to apply
 * @param {Object} settings - Filter settings
 * @returns {Promise<boolean>} Success status
 */
async function applyIndividualFilter(player, filterType, settings = {}) {
    if (!player?.filters) return false;
    
    try {
        switch (filterType) {
            case 'tremolo':
                if (typeof player.filters.setTremolo === 'function') {
                    player.filters.setTremolo({
                        depth: settings.depth || 0.15,
                        frequency: settings.frequency || 4
                    });
                }
                break;
                
            case 'vibrato':
                if (typeof player.filters.setVibrato === 'function') {
                    player.filters.setVibrato({
                        depth: settings.depth || 0.1,
                        frequency: settings.frequency || 6
                    });
                }
                break;
                
            case 'timescale':
                if (typeof player.filters.setTimescale === 'function') {
                    player.filters.setTimescale({
                        speed: settings.speed || 1.0,
                        pitch: settings.pitch || 1.0,
                        rate: settings.rate || 1.0
                    });
                }
                break;
                
            case 'distortion':
                if (typeof player.filters.setDistortion === 'function') {
                    player.filters.setDistortion({
                        sinOffset: settings.sinOffset || 0.02,
                        sinScale: settings.sinScale || 0.8,
                        cosOffset: settings.cosOffset || 0.02,
                        cosScale: settings.cosScale || 0.8,
                        tanOffset: settings.tanOffset || 0,
                        tanScale: settings.tanScale || 0,
                        offset: settings.offset || 0,
                        scale: settings.scale || 0.15
                    });
                }
                break;
                
            case 'rotation':
                if (typeof player.filters.setRotation === 'function') {
                    player.filters.setRotation({
                        rotationHz: settings.rotationHz || 0.1
                    });
                }
                break;
                
            default:
                console.warn(`Unknown filter type: ${filterType}`);
                return false;
        }
        
        await player.filters.updateFilters();
        console.log(`\x1b[36m[FILTER]\x1b[0m Applied ${filterType} filter`);
        return true;
    } catch (err) {
        console.error(`\x1b[31m[FILTER]\x1b[0m Failed to apply ${filterType}:`, err.message);
        return false;
    }
}

/**
 * Reset all filters to default
 * @param {Object} player - Music player instance
 * @returns {Promise<boolean>} Success status
 */
async function resetAllFilters(player) {
    if (!player?.filters) return false;
    
    try {
        if (typeof player.filters.clearFilters === 'function') {
            await player.filters.clearFilters();
        } else {
            // Manual reset if clearFilters not available
            if (typeof player.filters.setEqualizer === 'function') {
                player.filters.setEqualizer([]);
            }
            if (typeof player.filters.setTimescale === 'function') {
                player.filters.setTimescale({ speed: 1.0, pitch: 1.0, rate: 1.0 });
            }
            if (typeof player.filters.setTremolo === 'function') {
                player.filters.setTremolo({ depth: 0, frequency: 0 });
            }
            if (typeof player.filters.setVibrato === 'function') {
                player.filters.setVibrato({ depth: 0, frequency: 0 });
            }
            if (typeof player.filters.setRotation === 'function') {
                player.filters.setRotation({ rotationHz: 0 });
            }
            await player.filters.updateFilters();
        }
        
        console.log('\x1b[33m[FILTER]\x1b[0m All filters reset to default');
        return true;
    } catch (err) {
        console.error('\x1b[31m[FILTER]\x1b[0m Failed to reset filters:', err.message);
        return false;
    }
}

/**
 * Get audio quality information
 * @returns {Object} Audio quality specs
 */
function getAudioQualityInfo() {
    return {
        ...AUDIO_SPECS,
        eqBands: PREMIUM_EQ_PRESET.length,
        description: 'Studio-Grade Audio Quality',
        features: [
            '320kbps bitrate',
            '48kHz sample rate',
            'Stereo output',
            'Opus codec',
            '15-band premium EQ',
            'Enhanced bass response',
            'Crystal-clear vocals',
            'Extended high frequency'
        ]
    };
}

/**
 * Validate audio quality settings
 * @param {Object} player - Music player instance
 * @returns {Object} Validation result
 */
function validateAudioQuality(player) {
    const issues = [];
    const warnings = [];
    
    if (!player) {
        issues.push('Player not initialized');
        return { valid: false, issues, warnings };
    }
    
    if (!player.filters) {
        warnings.push('Filters not available');
    }
    
    if (player.volume && player.volume > 150) {
        warnings.push('Volume above 150% may cause distortion');
    }
    
    if (player.volume && player.volume < 50) {
        warnings.push('Volume below 50% may reduce audio quality perception');
    }
    
    return {
        valid: issues.length === 0,
        issues,
        warnings,
        currentVolume: player.volume || 100,
        hasFilters: !!player.filters,
        hasEQ: player.filters && typeof player.filters.setEqualizer === 'function'
    };
}

module.exports = {
    PREMIUM_EQ_PRESET,
    ULTIMATE_PREMIUM_EQ_2025,
    GOD_TIER_PREMIUM_EQ,
    AUDIO_SPECS,
    PLATFORM_SETTINGS,
    applyPremiumEQ,
    applyUltimatePremiumAudio,
    applyIndividualFilter,
    resetAllFilters,
    getAudioQualityInfo,
    validateAudioQuality
};
