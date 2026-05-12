/**
 * Centralized Audio Constants
 * Single source of truth for all EQ presets
 * OPTIMIZED TO PREVENT AUDIO CLIPPING/CUTTING
 */

/**
 * Premium Studio EQ - Balanced enhancement
 * REDUCED GAINS to prevent audio clipping
 */
const PREMIUM_STUDIO_EQ = [
    { band: 0,  gain: 0.00 },   // 25 Hz  – Flat (prevents clipping)
    { band: 1,  gain: 0.00 },   // 40 Hz  – Flat
    { band: 2,  gain: 0.00 },   // 63 Hz  – Flat
    { band: 3,  gain: 0.00 },   // 100 Hz – Flat
    { band: 4,  gain: 0.00 },   // 160 Hz – Flat
    { band: 5,  gain: 0.00 },   // 250 Hz – Flat
    { band: 6,  gain: 0.00 },   // 400 Hz – Flat
    { band: 7,  gain: 0.00 },   // 630 Hz – Flat
    { band: 8,  gain: 0.00 },   // 1 kHz  – Flat
    { band: 9,  gain: 0.00 },   // 1.6 kHz – Flat
    { band: 10, gain: 0.00 },   // 2.5 kHz – Flat
    { band: 11, gain: 0.00 },   // 4 kHz  – Flat
    { band: 12, gain: 0.00 },   // 6.3 kHz – Flat
    { band: 13, gain: 0.00 },   // 10 kHz – Flat
    { band: 14, gain: 0.00 }    // 16 kHz – Flat
];

/**
 * Bass Boost EQ - SAFE bass enhancement (no clipping)
 */
const BASS_BOOST_EQ = [
    { band: 0, gain: 0.15 },    // Reduced from 0.45
    { band: 1, gain: 0.20 },    // Reduced from 0.55
    { band: 2, gain: 0.25 },    // Reduced from 0.60
    { band: 3, gain: 0.15 },    // Reduced from 0.30
    { band: 4, gain: 0.05 },    // Reduced from 0.10
    { band: 5, gain: -0.05 },   // Less cut
    { band: 6, gain: 0.00 },
    { band: 7, gain: 0.00 },
    { band: 8, gain: 0.00 },
    { band: 9, gain: 0.00 },
    { band: 10, gain: 0.00 },
    { band: 11, gain: 0.00 },
    { band: 12, gain: 0.00 },
    { band: 13, gain: 0.00 },
    { band: 14, gain: 0.00 }
];

/**
 * Nightcore EQ - SAFE high frequency enhancement
 */
const NIGHTCORE_EQ = [
    { band: 0, gain: 0.00 },
    { band: 1, gain: 0.00 },
    { band: 2, gain: 0.00 },
    { band: 3, gain: 0.00 },
    { band: 4, gain: 0.00 },
    { band: 5, gain: 0.00 },
    { band: 6, gain: 0.00 },
    { band: 7, gain: 0.00 },
    { band: 8, gain: 0.00 },
    { band: 9, gain: 0.05 },    // Slight boost
    { band: 10, gain: 0.05 },
    { band: 11, gain: 0.05 },
    { band: 12, gain: 0.05 },
    { band: 13, gain: 0.03 },
    { band: 14, gain: 0.03 }
];

/**
 * Safe volume limits - REDUCED to prevent clipping
 */
const VOLUME_LIMITS = {
    DEFAULT: 100,
    BASS_BOOST: 110,    // Reduced from 140
    NIGHTCORE: 115,     // Reduced from 145
    EIGHT_D: 105,       // Reduced from 135
    SLOWED: 110,        // Reduced from 130
    MAX_SAFE: 120       // Reduced from 150
};

module.exports = {
    PREMIUM_STUDIO_EQ,
    BASS_BOOST_EQ,
    NIGHTCORE_EQ,
    VOLUME_LIMITS
};
