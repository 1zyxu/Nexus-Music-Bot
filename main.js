// Main entry point for Nexus Music Bot
// This file starts Lavalink first, then starts the bot
// Designed to work with hosting services that run a single .js file

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const colors = {
    CYAN:   '\x1b[96m',
    GREEN:  '\x1b[92m',
    RED:    '\x1b[91m',
    YELLOW: '\x1b[93m',
    PINK:   '\x1b[38;5;213m',
    PURPLE: '\x1b[95m',
    BLUE:   '\x1b[94m',
    GRAY:   '\x1b[90m',
    WHITE:  '\x1b[97m',
    BOLD:   '\x1b[1m',
    RESET:  '\x1b[0m'
};

const W = 60;
function ts() {
    const d = new Date();
    return `${colors.GRAY}${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}:${String(d.getSeconds()).padStart(2,'0')}${colors.RESET}`;
}
const ok  = (m) => console.log(`  ${ts()} ${colors.GREEN}✔${colors.RESET}  ${m}`);
const err = (m) => console.log(`  ${ts()} ${colors.RED}✖${colors.RESET}  ${colors.RED}${m}${colors.RESET}`);
const inf = (m) => console.log(`  ${ts()} ${colors.CYAN}ℹ${colors.RESET}  ${colors.GRAY}${m}${colors.RESET}`);
const wrn = (m) => console.log(`  ${ts()} ${colors.YELLOW}⚠${colors.RESET}  ${colors.YELLOW}${m}${colors.RESET}`);

const line  = `${colors.PINK}${'─'.repeat(W + 4)}${colors.RESET}`;
const empty = `${colors.PINK}│${colors.RESET}${' '.repeat(W + 2)}${colors.PINK}│${colors.RESET}`;

console.clear();
console.log();
console.log(line);
console.log(empty);
console.log(`${colors.PINK}│${colors.RESET}  ${colors.BOLD}${colors.PINK}  ♪  NEXUS MUSIC${colors.RESET}   ${colors.GRAY}v2.0  — Combined Launcher${colors.RESET}  ${colors.PINK}│${colors.RESET}`);
console.log(`${colors.PINK}│${colors.RESET}  ${colors.GRAY}  Lavalink + Bot startup sequence${' '.repeat(26)}${colors.RESET}${colors.PINK}│${colors.RESET}`);
console.log(empty);
console.log(line);
console.log();

// Check config.yml
if (!fs.existsSync('config.yml')) {
    err('config.yml not found! Fill in your credentials before starting.');
    process.exit(1);
}

// Check node_modules
if (!fs.existsSync('node_modules')) {
    err('Dependencies not installed! Run: npm install');
    process.exit(1);
}

inf(`Starting Lavalink server...`);

// Load Spotify credentials from config.yml for Lavalink env passthrough
const yaml = require('js-yaml');
let spotifyClientId = '';
let spotifyClientSecret = '';
try {
    const cfg = yaml.load(fs.readFileSync('config.yml', 'utf8'));
    spotifyClientId     = cfg.spotify?.client_id     || '';
    spotifyClientSecret = cfg.spotify?.client_secret || '';
} catch (e) { /* non-fatal */ }

// Start Lavalink with environment variables for plugins
const lavalink = spawn('java', ['-jar', 'Lavalink.jar'], {
    cwd: path.join(__dirname, 'Lavalink'),
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
        ...process.env,
        SPOTIFY_CLIENT_ID: spotifyClientId,
        SPOTIFY_CLIENT_SECRET: spotifyClientSecret,
        APPLE_MUSIC_TOKEN: ''
    }
});

let lavalinkReady = false;
let botProcess = null;

// Monitor Lavalink output
lavalink.stdout.on('data', (data) => {
    const output = data.toString();
    if (output.includes('Lavalink is ready to accept connections')) {
        lavalinkReady = true;
        ok('Lavalink is ready');
        startBot();
    }
});

lavalink.stderr.on('data', (data) => {
    const output = data.toString();
    if (output.toLowerCase().includes('error') || output.toLowerCase().includes('exception')) {
        process.stderr.write(`  ${colors.RED}✖${colors.RESET}  ${colors.RED}[Lavalink]${colors.RESET} ${output}`);
    }
});

lavalink.on('error', (error) => {
    console.log();
    err('Java not found — Lavalink requires Java 17 or higher');
    console.log();
    inf('Download Java 17+: https://adoptium.net/temurin/releases/');
    inf('Or run:  winget install EclipseAdoptium.Temurin.17.JDK');
    console.log();
    inf('Alternative: run  node index.js  if Lavalink is already running.');
    console.log();
    process.exit(1);
});

const timeout = setTimeout(() => {
    if (!lavalinkReady) {
        wrn('Lavalink init timeout — starting bot anyway');
        startBot();
    }
}, 15000);

function startBot() {
    clearTimeout(timeout);
    console.log();
    inf('Starting Nexus bot process...');
    console.log();

    botProcess = spawn('node', ['index.js'], { stdio: 'inherit' });
    
    botProcess.on('error', (error) => {
        err(`Failed to start bot: ${error.message}`);
        cleanup();
    });
    
    botProcess.on('exit', (code) => {
        console.log();
        wrn(`Bot process exited with code ${code}`);
        cleanup();
    });
}

function cleanup() {
    wrn('Shutting down...');
    if (botProcess) botProcess.kill();
    if (lavalink)   lavalink.kill();
    process.exit(0);
}

process.on('SIGINT',  () => { console.log(); wrn('SIGINT received'); cleanup(); });
process.on('SIGTERM', () => { console.log(); wrn('SIGTERM received'); cleanup(); });
process.on('uncaughtException', (error) => { err(`Uncaught exception: ${error.message}`); cleanup(); });
