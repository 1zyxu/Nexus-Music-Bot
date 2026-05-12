// ╔══════════════════════════════════════════════════════════════╗
// ║       NEXUS — PREMIUM FILTERS ENGINE v3.0                   ║
// ║  Studio-grade filter management with surround + voice mod   ║
// ╚══════════════════════════════════════════════════════════════╝

const { PREMIUM_STUDIO_EQ, AUDIO_MODES, SURROUND_PROFILES, VOICE_MOD_PRESETS } = require('./audioConstants');

/**
 * Apply the selected audio mode EQ (or Studio Reference by default)
 * @param {Object} player - The music player
 */
async function applyPremiumEQ(player) {
    try {
        if (!player?.filters || typeof player.filters.setEqualizer !== 'function') return;

        const activeMode = player._audioMode || 'studio';
        const modeData = AUDIO_MODES[activeMode];
        const eq = modeData ? modeData.eq : PREMIUM_STUDIO_EQ;

        player.filters.setEqualizer(eq);
        await player.filters.updateFilters();
        console.log(`[Audio] ${modeData?.label || 'Studio Reference'} EQ applied`);
    } catch (error) {
        console.error('Failed to apply premium EQ:', error);
    }
}

/**
 * Toggle a filter with premium quality and persistence
 * Automatically restores the player's selected audio mode when disabling.
 * @param {Object} player - The music player
 * @param {String} filterName - Name of the filter
 * @param {Function} enableFunction - Function to enable the filter
 * @returns {Object} - { enabled: boolean, error: string|null }
 */
async function togglePremiumFilter(player, filterName, enableFunction) {
    try {
        if (!player._activeFilters) player._activeFilters = {};

        const isEnabled = player._activeFilters[filterName];

        if (isEnabled) {
            // Disable filter and restore premium EQ
            delete player._activeFilters[filterName];
            player.filters.clearFilters();
            await applyPremiumEQ(player);
            return { enabled: false, error: null };
        } else {
            // Enable filter
            player._activeFilters[filterName] = true;
            player.filters.clearFilters();

            // Clear conflicting audio states centrally
            player._voiceMod = 'none';
            player._surroundProfile = 'none';

            try {
                await enableFunction(player.filters);
                await player.filters.updateFilters();
                return { enabled: true, error: null };
            } catch (filterError) {
                console.error(`Filter method error for ${filterName}:`, filterError.message);
                delete player._activeFilters[filterName];
                return { enabled: false, error: `Filter method not supported: ${filterError.message}` };
            }
        }
    } catch (error) {
        console.error(`Filter ${filterName} error:`, error);
        return { enabled: false, error: error.message };
    }
}

/**
 * Apply a surround sound profile to the player
 * @param {Object} player - The music player
 * @param {String} profileName - Profile key from SURROUND_PROFILES
 * @returns {Object} - { applied: boolean, description: string }
 */
async function applySurroundProfile(player, profileName) {
    try {
        const profile = SURROUND_PROFILES[profileName];
        if (!profile) return { applied: false, description: 'Unknown surround profile' };

        if (typeof player.filters.setChannelMix === 'function') {
            player.filters.setChannelMix(profile.channelMix);
        }
        if (typeof player.filters.setRotation === 'function') {
            player.filters.setRotation(profile.rotation);
        }
        if (typeof player.filters.setEqualizer === 'function') {
            player.filters.setEqualizer(profile.eq);
        }
        await player.filters.updateFilters();
        player._surroundProfile = profileName;

        return { applied: true, description: profile.description };
    } catch (error) {
        console.error(`Surround profile ${profileName} error:`, error);
        return { applied: false, description: error.message };
    }
}

/**
 * Apply a voice mod preset to the player
 * @param {Object} player - The music player
 * @param {String} presetName - Preset key from VOICE_MOD_PRESETS
 * @returns {Object} - { applied: boolean, description: string }
 */
async function applyVoiceMod(player, presetName) {
    try {
        const preset = VOICE_MOD_PRESETS[presetName];
        if (!preset) return { applied: false, description: 'Unknown voice mod preset' };

        if (preset.timescale && typeof player.filters.setTimescale === 'function') {
            player.filters.setTimescale(preset.timescale);
        }
        if (preset.vibrato && typeof player.filters.setVibrato === 'function') {
            player.filters.setVibrato(preset.vibrato);
        }
        if (preset.tremolo && typeof player.filters.setTremolo === 'function') {
            player.filters.setTremolo(preset.tremolo);
        }
        if (preset.eq && typeof player.filters.setEqualizer === 'function') {
            player.filters.setEqualizer(preset.eq);
        }
        await player.filters.updateFilters();
        player._voiceMod = presetName;

        return { applied: true, description: preset.description };
    } catch (error) {
        console.error(`Voice mod ${presetName} error:`, error);
        return { applied: false, description: error.message };
    }
}

/**
 * Reset all audio processing to default (Studio Reference)
 * @param {Object} player - The music player
 */
async function resetAllAudio(player) {
    try {
        if (typeof player.filters.clearFilters === 'function') {
            player.filters.clearFilters();
        }

        // Reset all tracked states
        player._audioMode = 'studio';
        player._surroundProfile = 'none';
        player._voiceMod = 'none';
        player._activeFilters = {};

        // Restore Studio Reference EQ
        await applyPremiumEQ(player);

        // Reset channel mix + rotation
        if (typeof player.filters.setChannelMix === 'function') {
            player.filters.setChannelMix({ leftToLeft: 1.0, leftToRight: 0.0, rightToLeft: 0.0, rightToRight: 1.0 });
        }
        if (typeof player.filters.setRotation === 'function') {
            player.filters.setRotation({ rotationHz: 0.0 });
        }
        if (typeof player.filters.setTimescale === 'function') {
            player.filters.setTimescale({ speed: 1.0, pitch: 1.0, rate: 1.0 });
        }

        await player.filters.updateFilters();
        console.log('[Audio] All audio processing reset to Studio Reference');
    } catch (error) {
        console.error('Failed to reset audio:', error);
    }
}

module.exports = {
    PREMIUM_EQ: PREMIUM_STUDIO_EQ,
    applyPremiumEQ,
    togglePremiumFilter,
    applySurroundProfile,
    applyVoiceMod,
    resetAllAudio
};
