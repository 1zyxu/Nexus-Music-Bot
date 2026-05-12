/**
 * Audio Quality Configuration v3.0
 * Studio-grade audio settings — real mastering EQ, not flat
 * All presets sourced from helpers/audioConstants.js
 */

const {
    PREMIUM_STUDIO_EQ,
    HIFI_EQ,
    HEADPHONE_SURROUND_EQ,
    AUDIO_MODES
} = require('./audioConstants');

// Legacy aliases for backward compatibility
const ULTIMATE_PREMIUM_EQ_2025 = PREMIUM_STUDIO_EQ;
const GOD_TIER_PREMIUM_EQ = PREMIUM_STUDIO_EQ;
const PREMIUM_EQ_PRESET = PREMIUM_STUDIO_EQ;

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
        maxVolume = 200
    } = options;
    
    try {
        // Clear all filters first for clean slate
        if (typeof player.filters.clearFilters === 'function') {
            await player.filters.clearFilters();
        }
        
        // Apply the player's selected audio mode EQ (default: Studio Reference)
        const activeMode = player._audioMode || 'studio';
        const modeData = AUDIO_MODES[activeMode];
        const eq = modeData ? modeData.eq : PREMIUM_STUDIO_EQ;
        
        if (typeof player.filters.setEqualizer === 'function') {
            player.filters.setEqualizer(eq);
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
            player.setVolume(100);
        } else if (savedVolume > maxVolume) {
            player.setVolume(maxVolume);
            console.log(`\x1b[33m[AUDIO]\x1b[0m Volume capped at ${maxVolume}%`);
        } else {
            player.setVolume(savedVolume);
        }
        
        // Apply filters
        await player.filters.updateFilters();
        console.log(`\x1b[35m[AUDIO]\x1b[0m ${modeData?.label || 'Studio Reference'} audio profile applied`);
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
        description: 'Professional Studio-Grade Audio v3.0',
        features: [
            '320kbps bitrate (Opus)',
            '48kHz sample rate',
            'True stereo output',
            '15-band mastering EQ',
            'Headphone surround sound',
            '7 voice mod presets',
            '5 audio quality modes',
            '4 surround sound profiles',
            'Extended high-frequency (16kHz)',
            'Deep sub-bass extension (25Hz)',
            'Anti-clipping volume protection'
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
