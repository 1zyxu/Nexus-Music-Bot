/**
 * Nexus Music Bot — Configuration Loader
 * Reads all settings from config.yml
 */

const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

// ── Load config.yml ──────────────────────────────────────────────
const configPath = path.join(__dirname, 'config.yml');

if (!fs.existsSync(configPath)) {
    console.error('\x1b[31m[Config]\x1b[0m config.yml not found! Please create it from the template.');
    process.exit(1);
}

let raw;
try {
    raw = yaml.load(fs.readFileSync(configPath, 'utf8'));
} catch (err) {
    console.error('\x1b[31m[Config]\x1b[0m Failed to parse config.yml:', 'Check YAML syntax.');
    process.exit(1);
}

// ── Validate required fields ─────────────────────────────────────
const missing = [];
if (!raw.discord?.token)     missing.push('discord.token');
if (!raw.discord?.client_id) missing.push('discord.client_id');

if (missing.length > 0) {
    console.error('\x1b[31m[Config]\x1b[0m Missing required fields in config.yml:');
    missing.forEach(f => console.error(`  • ${f}`));
    process.exit(1);
}

// ── Build and export config ──────────────────────────────────────
module.exports = {
    // Discord
    BOT_TOKEN:  raw.discord.token,
    CLIENT_ID:  raw.discord.client_id,
    OWNER_ID:   raw.discord.owner_id || '',

    // Music
    PREFIX: raw.music?.prefix || ',',

    MUSIC: {
        DEFAULT_PLATFORM:   raw.music?.default_platform   || 'ytsearch',
        AUTOCOMPLETE_LIMIT: raw.music?.autocomplete_limit || 5,
        PLAYLIST_LIMIT:     raw.music?.playlist_limit     || 3,
    },

    // Lavalink — nodes array for Poru
    LAVALINK_NODES: process.env.NEXUS_AUDIO_KEY ? [{ name: "Nexus", host: "127.0.0.1", port: 2333, password: process.env.NEXUS_AUDIO_KEY, secure: false }] : (raw.lavalink?.nodes || []).map((n, i) => ({
        name:     n.name     || `Node-${i + 1}`,
        host:     n.host     || 'localhost',
        port:     Number(n.port) || 2333,
        password: n.password || 'youshallnotpass',
        secure:   Boolean(n.secure),
    })),

    // Legacy flat LAVALINK object (kept for any fallback paths in index.js)
    LAVALINK: {
        HOSTS:     (raw.lavalink?.nodes || []).map(n => n.host).join(',')     || 'localhost',
        PORTS:     (raw.lavalink?.nodes || []).map(n => n.port).join(',')     || '2333',
        PASSWORDS: (raw.lavalink?.nodes || []).map(n => n.password).join(',') || 'youshallnotpass',
        SECURES:   (raw.lavalink?.nodes || []).map(n => String(n.secure)).join(',') || 'false',
    },

    // Spotify
    SPOTIFY: {
        CLIENT_ID:     raw.spotify?.client_id     || '',
        CLIENT_SECRET: raw.spotify?.client_secret || '',
    },

    // Genius
    GENIUS: {
        API_KEY: raw.genius?.api_key || '',
    },

    // Bug reports
    BUG_REPORT_WEBHOOK: raw.bug_report?.webhook_url || '',

    // Pterodactyl panel (optional — only needed if using music/client.js panel integration)
    PTERO: {
        PANEL_URL:    raw.pterodactyl?.panel_url    || '',
        API_KEY:      raw.pterodactyl?.api_key      || '',
        USER_API_KEY: raw.pterodactyl?.user_api_key || '',
    },

    // Emojis — full object, consumed by emojis.json consumers via this config
    EMOJIS: raw.emojis || {},

    // Prefix commands — map of command name → { shortcuts, description, usage }
    PREFIX_COMMANDS: raw.prefix_commands || {},

    // Debug
    DEBUG: Boolean(raw.debug),
};
