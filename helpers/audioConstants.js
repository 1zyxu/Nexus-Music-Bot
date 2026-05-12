/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║       NEXUS — PROFESSIONAL AUDIO CONSTANTS v3.0             ║
 * ║  Studio-grade EQ · Surround Sound · Voice Mod · HiFi       ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * Lavalink EQ bands 0–14 map to:
 *   25 Hz, 40 Hz, 63 Hz, 100 Hz, 160 Hz, 250 Hz, 400 Hz,
 *   630 Hz, 1 kHz, 1.6 kHz, 2.5 kHz, 4 kHz, 6.3 kHz, 10 kHz, 16 kHz
 *
 * Gain range: -0.25 to +1.0 (Lavalink spec)
 * Safe ceiling kept at 0.25 to prevent clipping on normalized sources.
 */

// ── STUDIO REFERENCE EQ ─────────────────────────────────────────
// Mastering-grade: subtle warmth + air, like high-end monitors
const PREMIUM_STUDIO_EQ = [
    { band: 0,  gain:  0.04 },   // 25 Hz  — sub-bass body
    { band: 1,  gain:  0.06 },   // 40 Hz  — bass punch
    { band: 2,  gain:  0.05 },   // 63 Hz  — bass warmth
    { band: 3,  gain:  0.03 },   // 100 Hz — low-mid fullness
    { band: 4,  gain:  0.01 },   // 160 Hz — low-mid clarity
    { band: 5,  gain:  0.00 },   // 250 Hz — neutral (box freq)
    { band: 6,  gain: -0.02 },   // 400 Hz — slight cut (mud)
    { band: 7,  gain:  0.02 },   // 630 Hz — vocal body
    { band: 8,  gain:  0.04 },   // 1 kHz  — presence
    { band: 9,  gain:  0.06 },   // 1.6 kHz — definition
    { band: 10, gain:  0.07 },   // 2.5 kHz — clarity
    { band: 11, gain:  0.06 },   // 4 kHz  — brilliance
    { band: 12, gain:  0.05 },   // 6.3 kHz — air
    { band: 13, gain:  0.04 },   // 10 kHz — sparkle
    { band: 14, gain:  0.03 }    // 16 kHz — ultra-high extension
];

// ── HIGH-FIDELITY (HiFi) EQ ────────────────────────────────────
// Audiophile-grade: extended highs, tight bass, wide stereo image
const HIFI_EQ = [
    { band: 0,  gain:  0.06 },   // 25 Hz  — deep sub extension
    { band: 1,  gain:  0.08 },   // 40 Hz  — controlled bass
    { band: 2,  gain:  0.07 },   // 63 Hz  — warm low-end
    { band: 3,  gain:  0.04 },   // 100 Hz — full body
    { band: 4,  gain:  0.01 },   // 160 Hz — clean low-mids
    { band: 5,  gain: -0.02 },   // 250 Hz — cut mud
    { band: 6,  gain: -0.03 },   // 400 Hz — tighten mids
    { band: 7,  gain:  0.02 },   // 630 Hz — vocal warmth
    { band: 8,  gain:  0.05 },   // 1 kHz  — presence push
    { band: 9,  gain:  0.08 },   // 1.6 kHz — detail
    { band: 10, gain:  0.10 },   // 2.5 kHz — upper clarity
    { band: 11, gain:  0.10 },   // 4 kHz  — brilliance peak
    { band: 12, gain:  0.08 },   // 6.3 kHz — air band
    { band: 13, gain:  0.07 },   // 10 kHz — shimmer
    { band: 14, gain:  0.06 }    // 16 kHz — ultra-high sparkle
];

// ── HEADPHONE SURROUND EQ ───────────────────────────────────────
// Optimized for headphone surround imaging — wider soundstage
const HEADPHONE_SURROUND_EQ = [
    { band: 0,  gain:  0.05 },   // 25 Hz  — sub-bass rumble
    { band: 1,  gain:  0.07 },   // 40 Hz  — bass impact
    { band: 2,  gain:  0.06 },   // 63 Hz  — warm bass
    { band: 3,  gain:  0.03 },   // 100 Hz — chest feel
    { band: 4,  gain:  0.00 },   // 160 Hz — neutral
    { band: 5,  gain: -0.04 },   // 250 Hz — cut for width
    { band: 6,  gain: -0.03 },   // 400 Hz — open mids
    { band: 7,  gain:  0.03 },   // 630 Hz — spatial body
    { band: 8,  gain:  0.06 },   // 1 kHz  — forward presence
    { band: 9,  gain:  0.08 },   // 1.6 kHz — imaging detail
    { band: 10, gain:  0.10 },   // 2.5 kHz — surround clarity
    { band: 11, gain:  0.12 },   // 4 kHz  — air + width
    { band: 12, gain:  0.10 },   // 6.3 kHz — spatial air
    { band: 13, gain:  0.08 },   // 10 kHz — high extension
    { band: 14, gain:  0.06 }    // 16 kHz — ultra-high air
];

// ── BASS BOOST EQ ───────────────────────────────────────────────
// Powerful but controlled low-end — no clipping, no mud
const BASS_BOOST_EQ = [
    { band: 0,  gain:  0.18 },   // 25 Hz  — deep sub
    { band: 1,  gain:  0.22 },   // 40 Hz  — main bass hit
    { band: 2,  gain:  0.20 },   // 63 Hz  — bass body
    { band: 3,  gain:  0.14 },   // 100 Hz — low-mid warmth
    { band: 4,  gain:  0.06 },   // 160 Hz — controlled
    { band: 5,  gain: -0.02 },   // 250 Hz — cut mud
    { band: 6,  gain: -0.04 },   // 400 Hz — tighten
    { band: 7,  gain:  0.00 },   // 630 Hz — flat
    { band: 8,  gain:  0.02 },   // 1 kHz  — slight presence
    { band: 9,  gain:  0.04 },   // 1.6 kHz — clarity
    { band: 10, gain:  0.04 },   // 2.5 kHz — definition
    { band: 11, gain:  0.03 },   // 4 kHz  — air
    { band: 12, gain:  0.02 },   // 6.3 kHz — sparkle
    { band: 13, gain:  0.01 },   // 10 kHz — smooth top
    { band: 14, gain:  0.00 }    // 16 kHz — natural
];

// ── NIGHTCORE EQ ────────────────────────────────────────────────
const NIGHTCORE_EQ = [
    { band: 0,  gain: -0.04 },   // Cut sub for speed
    { band: 1,  gain: -0.02 },
    { band: 2,  gain:  0.00 },
    { band: 3,  gain:  0.02 },
    { band: 4,  gain:  0.04 },
    { band: 5,  gain:  0.04 },
    { band: 6,  gain:  0.03 },
    { band: 7,  gain:  0.04 },
    { band: 8,  gain:  0.06 },
    { band: 9,  gain:  0.08 },   // Presence boost
    { band: 10, gain:  0.10 },   // Clarity
    { band: 11, gain:  0.10 },   // Brilliance
    { band: 12, gain:  0.08 },
    { band: 13, gain:  0.06 },
    { band: 14, gain:  0.05 }
];

// ── VOICE MOD PRESETS ───────────────────────────────────────────
const VOICE_MOD_PRESETS = {
    // Deep/radio announcer voice
    deep: {
        timescale: { speed: 0.92, pitch: 0.72, rate: 1.0 },
        eq: [
            { band: 0, gain: 0.20 }, { band: 1, gain: 0.18 },
            { band: 2, gain: 0.14 }, { band: 3, gain: 0.08 },
            { band: 4, gain: 0.02 }, { band: 5, gain: -0.02 },
            { band: 6, gain: -0.04 }, { band: 7, gain: -0.02 },
            { band: 8, gain: 0.00 }, { band: 9, gain: 0.00 },
            { band: 10, gain: -0.02 }, { band: 11, gain: -0.04 },
            { band: 12, gain: -0.06 }, { band: 13, gain: -0.08 },
            { band: 14, gain: -0.10 }
        ],
        description: 'Deep radio announcer voice — low-pitched with bass presence'
    },
    // Chipmunk/helium voice
    chipmunk: {
        timescale: { speed: 1.4, pitch: 1.45, rate: 1.0 },
        eq: [
            { band: 0, gain: -0.10 }, { band: 1, gain: -0.08 },
            { band: 2, gain: -0.04 }, { band: 3, gain: 0.00 },
            { band: 4, gain: 0.02 }, { band: 5, gain: 0.04 },
            { band: 6, gain: 0.04 }, { band: 7, gain: 0.06 },
            { band: 8, gain: 0.08 }, { band: 9, gain: 0.10 },
            { band: 10, gain: 0.12 }, { band: 11, gain: 0.12 },
            { band: 12, gain: 0.10 }, { band: 13, gain: 0.08 },
            { band: 14, gain: 0.06 }
        ],
        description: 'Chipmunk helium voice — high-pitched, playful'
    },
    // Robot/vocoder-style
    robot: {
        timescale: { speed: 1.0, pitch: 1.0, rate: 1.0 },
        vibrato: { frequency: 14.0, depth: 0.6 },
        tremolo: { frequency: 14.0, depth: 0.5 },
        eq: [
            { band: 0, gain: -0.10 }, { band: 1, gain: -0.06 },
            { band: 2, gain: -0.02 }, { band: 3, gain: 0.02 },
            { band: 4, gain: 0.06 }, { band: 5, gain: 0.06 },
            { band: 6, gain: 0.08 }, { band: 7, gain: 0.10 },
            { band: 8, gain: 0.10 }, { band: 9, gain: 0.08 },
            { band: 10, gain: 0.06 }, { band: 11, gain: 0.04 },
            { band: 12, gain: 0.02 }, { band: 13, gain: 0.00 },
            { band: 14, gain: -0.02 }
        ],
        description: 'Robot vocoder — mechanical, futuristic sound'
    },
    // Echo/reverb hall effect
    echo: {
        timescale: { speed: 0.96, pitch: 0.98, rate: 1.0 },
        tremolo: { frequency: 1.5, depth: 0.25 },
        eq: [
            { band: 0, gain: 0.04 }, { band: 1, gain: 0.04 },
            { band: 2, gain: 0.03 }, { band: 3, gain: 0.02 },
            { band: 4, gain: 0.02 }, { band: 5, gain: 0.00 },
            { band: 6, gain: 0.00 }, { band: 7, gain: 0.02 },
            { band: 8, gain: 0.04 }, { band: 9, gain: 0.06 },
            { band: 10, gain: 0.08 }, { band: 11, gain: 0.08 },
            { band: 12, gain: 0.06 }, { band: 13, gain: 0.06 },
            { band: 14, gain: 0.04 }
        ],
        description: 'Concert hall echo — spacious, reverberant atmosphere'
    },
    // Telephone/vintage
    telephone: {
        timescale: { speed: 1.0, pitch: 1.02, rate: 1.0 },
        eq: [
            { band: 0, gain: -0.25 }, { band: 1, gain: -0.22 },
            { band: 2, gain: -0.18 }, { band: 3, gain: -0.10 },
            { band: 4, gain: 0.05 }, { band: 5, gain: 0.12 },
            { band: 6, gain: 0.14 }, { band: 7, gain: 0.12 },
            { band: 8, gain: 0.08 }, { band: 9, gain: 0.04 },
            { band: 10, gain: -0.06 }, { band: 11, gain: -0.14 },
            { band: 12, gain: -0.20 }, { band: 13, gain: -0.24 },
            { band: 14, gain: -0.25 }
        ],
        description: 'Vintage telephone — band-limited retro sound'
    },
    // Underwater/muffled
    underwater: {
        timescale: { speed: 0.88, pitch: 0.90, rate: 1.0 },
        tremolo: { frequency: 2.0, depth: 0.3 },
        eq: [
            { band: 0, gain: 0.15 }, { band: 1, gain: 0.12 },
            { band: 2, gain: 0.10 }, { band: 3, gain: 0.06 },
            { band: 4, gain: 0.02 }, { band: 5, gain: -0.02 },
            { band: 6, gain: -0.06 }, { band: 7, gain: -0.10 },
            { band: 8, gain: -0.14 }, { band: 9, gain: -0.16 },
            { band: 10, gain: -0.18 }, { band: 11, gain: -0.20 },
            { band: 12, gain: -0.22 }, { band: 13, gain: -0.24 },
            { band: 14, gain: -0.25 }
        ],
        description: 'Underwater — deep, muffled subaquatic sound'
    },
    // Demon/dark voice
    demon: {
        timescale: { speed: 0.85, pitch: 0.60, rate: 1.0 },
        vibrato: { frequency: 3.0, depth: 0.3 },
        eq: [
            { band: 0, gain: 0.22 }, { band: 1, gain: 0.20 },
            { band: 2, gain: 0.16 }, { band: 3, gain: 0.10 },
            { band: 4, gain: 0.04 }, { band: 5, gain: -0.04 },
            { band: 6, gain: -0.06 }, { band: 7, gain: -0.04 },
            { band: 8, gain: -0.02 }, { band: 9, gain: 0.00 },
            { band: 10, gain: -0.04 }, { band: 11, gain: -0.08 },
            { band: 12, gain: -0.12 }, { band: 13, gain: -0.14 },
            { band: 14, gain: -0.16 }
        ],
        description: 'Demon voice — extremely low-pitched, dark and menacing'
    }
};

// ── SURROUND SOUND PROFILES ─────────────────────────────────────
const SURROUND_PROFILES = {
    // Standard headphone surround — slight cross-feed for natural imaging
    headphone: {
        channelMix: {
            leftToLeft: 1.0,
            leftToRight: 0.05,
            rightToLeft: 0.05,
            rightToRight: 1.0
        },
        rotation: { rotationHz: 0.0 },
        eq: HEADPHONE_SURROUND_EQ,
        description: 'Headphone surround — natural cross-feed for immersive imaging'
    },
    // Cinema surround — wider field with rotation
    cinema: {
        channelMix: {
            leftToLeft: 0.92,
            leftToRight: 0.08,
            rightToLeft: 0.08,
            rightToRight: 0.92
        },
        rotation: { rotationHz: 0.0 },
        eq: [
            { band: 0, gain: 0.08 }, { band: 1, gain: 0.10 },
            { band: 2, gain: 0.08 }, { band: 3, gain: 0.04 },
            { band: 4, gain: 0.00 }, { band: 5, gain: -0.04 },
            { band: 6, gain: -0.02 }, { band: 7, gain: 0.04 },
            { band: 8, gain: 0.08 }, { band: 9, gain: 0.10 },
            { band: 10, gain: 0.12 }, { band: 11, gain: 0.12 },
            { band: 12, gain: 0.10 }, { band: 13, gain: 0.08 },
            { band: 14, gain: 0.06 }
        ],
        description: 'Cinema surround — wide soundstage like a theater'
    },
    // 8D rotating surround
    rotating: {
        channelMix: {
            leftToLeft: 1.0,
            leftToRight: 0.0,
            rightToLeft: 0.0,
            rightToRight: 1.0
        },
        rotation: { rotationHz: 0.15 },
        eq: HEADPHONE_SURROUND_EQ,
        description: '8D rotating surround — sound orbits around your head'
    },
    // Wide stereo — maximum separation
    wideStereo: {
        channelMix: {
            leftToLeft: 1.0,
            leftToRight: -0.04,
            rightToLeft: -0.04,
            rightToRight: 1.0
        },
        rotation: { rotationHz: 0.0 },
        eq: HIFI_EQ,
        description: 'Wide stereo — maximum channel separation, expansive sound'
    }
};

// ── AUDIO QUALITY MODES ─────────────────────────────────────────
const AUDIO_MODES = {
    studio: {
        eq: PREMIUM_STUDIO_EQ,
        label: 'Studio Reference',
        description: 'Mastering-grade balanced sound — warm bass, clear mids, airy highs'
    },
    hifi: {
        eq: HIFI_EQ,
        label: 'HiFi Audiophile',
        description: 'Extended frequency response — deep bass, crystal highs, wide imaging'
    },
    flat: {
        eq: Array.from({ length: 15 }, (_, i) => ({ band: i, gain: 0.0 })),
        label: 'Flat / Bypass',
        description: 'Zero processing — pure source audio, no enhancement'
    },
    vocal: {
        eq: [
            { band: 0, gain: -0.06 }, { band: 1, gain: -0.04 },
            { band: 2, gain: -0.02 }, { band: 3, gain: 0.02 },
            { band: 4, gain: 0.04 }, { band: 5, gain: 0.06 },
            { band: 6, gain: 0.08 }, { band: 7, gain: 0.10 },
            { band: 8, gain: 0.10 }, { band: 9, gain: 0.08 },
            { band: 10, gain: 0.06 }, { band: 11, gain: 0.04 },
            { band: 12, gain: 0.02 }, { band: 13, gain: 0.00 },
            { band: 14, gain: -0.02 }
        ],
        label: 'Vocal Clarity',
        description: 'Voice-optimized — enhanced mid-range for clear vocals'
    },
    loudness: {
        eq: [
            { band: 0, gain: 0.12 }, { band: 1, gain: 0.14 },
            { band: 2, gain: 0.10 }, { band: 3, gain: 0.06 },
            { band: 4, gain: 0.02 }, { band: 5, gain: -0.02 },
            { band: 6, gain: -0.04 }, { band: 7, gain: 0.00 },
            { band: 8, gain: 0.04 }, { band: 9, gain: 0.08 },
            { band: 10, gain: 0.12 }, { band: 11, gain: 0.14 },
            { band: 12, gain: 0.12 }, { band: 13, gain: 0.10 },
            { band: 14, gain: 0.08 }
        ],
        label: 'Loudness',
        description: 'Maximum impact — boosted bass and treble for powerful sound'
    }
};

// ── SAFE VOLUME LIMITS ──────────────────────────────────────────
const VOLUME_LIMITS = {
    DEFAULT: 100,
    BASS_BOOST: 95,      // Slight reduction to compensate for bass gain
    NIGHTCORE: 100,
    EIGHT_D: 100,
    SLOWED: 105,
    SURROUND: 100,
    VOICE_MOD: 100,
    MAX_SAFE: 200        // Hard ceiling
};

module.exports = {
    PREMIUM_STUDIO_EQ,
    HIFI_EQ,
    HEADPHONE_SURROUND_EQ,
    BASS_BOOST_EQ,
    NIGHTCORE_EQ,
    VOICE_MOD_PRESETS,
    SURROUND_PROFILES,
    AUDIO_MODES,
    VOLUME_LIMITS
};
