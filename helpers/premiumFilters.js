// Premium audio filter configurations and helper functions

const PREMIUM_EQ = [
    { band: 0, gain: 0.03 },   // 25 Hz - Sub bass (controlled)
    { band: 1, gain: 0.04 },   // 40 Hz - Bass (punchy)
    { band: 2, gain: 0.05 },   // 63 Hz - Bass (warm)
    { band: 3, gain: 0.04 },   // 100 Hz - Low mids (full)
    { band: 4, gain: 0.03 },   // 160 Hz - Mids (clear)
    { band: 5, gain: 0.02 },   // 250 Hz - Mids (natural)
    { band: 6, gain: 0.03 },   // 400 Hz - Upper mids (presence)
    { band: 7, gain: 0.04 },   // 630 Hz - Upper mids (clarity)
    { band: 8, gain: 0.05 },   // 1 kHz - Presence (vocal)
    { band: 9, gain: 0.06 },   // 1.6 kHz - Presence (definition)
    { band: 10, gain: 0.05 },  // 2.5 kHz - Brilliance (sparkle)
    { band: 11, gain: 0.04 },  // 4 kHz - Brilliance (air)
    { band: 12, gain: 0.03 },  // 6.3 kHz - High (shimmer)
    { band: 13, gain: 0.02 },  // 10 kHz - Ultra high (space)
    { band: 14, gain: 0.02 }   // 16 kHz - Ultra high (extension)
];

/**
 * Apply premium EQ to player
 * @param {Object} player - The music player
 */
async function applyPremiumEQ(player) {
    try {
        if (player.filters && typeof player.filters.setEqualizer === 'function') {
            player.filters.setEqualizer(PREMIUM_EQ);
            await player.filters.updateFilters();
        }
    } catch (error) {
        console.error('Failed to apply premium EQ:', error);
    }
}

/**
 * Toggle a filter with premium quality and persistence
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
            
            // Apply the filter using the provided function
            try {
                await enableFunction(player.filters);
                await player.filters.updateFilters();
                return { enabled: true, error: null };
            } catch (filterError) {
                // If filter method doesn't exist, try alternative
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

module.exports = {
    PREMIUM_EQ,
    applyPremiumEQ,
    togglePremiumFilter
};
