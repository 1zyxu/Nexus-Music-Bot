// Main entry point for Nexus Music Bot
// This file starts Lavalink first, then starts the bot
// Designed to work with hosting services that run a single .js file

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const colors = {
    CYAN: '\x1b[96m',
    GREEN: '\x1b[92m',
    RED: '\x1b[91m',
    YELLOW: '\x1b[93m',
    PINK: '\x1b[38;5;213m',
    PURPLE: '\x1b[95m',
    BLUE: '\x1b[94m',
    RESET: '\x1b[0m',
    BOLD: '\x1b[1m'
};

console.log(`\n${colors.PINK}╔${'═'.repeat(65)}╗${colors.RESET}`);
console.log(`${colors.PINK}║${colors.RESET}  ${colors.BOLD}${colors.BLUE}█▀▄▀█ █▀▀ ▀▄▀ █░█ █▀   ${colors.PINK}█▀▄▀█ █░█ █▀ █ █▀▀${colors.RESET}  ${colors.PINK}║${colors.RESET}`);
console.log(`${colors.PINK}║${colors.RESET}  ${colors.BOLD}${colors.PURPLE}█░▀░█ ██▄ █░█ █▄█ ▄█   ${colors.PINK}█░▀░█ █▄█ ▄█ █ █▄▄${colors.RESET}  ${colors.PINK}║${colors.RESET}`);
console.log(`${colors.PINK}╚${'═'.repeat(65)}╝${colors.RESET}\n`);

// Check config.yml
if (!fs.existsSync('config.yml')) {
    console.log(`${colors.RED}[ERROR]${colors.RESET} config.yml not found!`);
    console.log('Please fill in your credentials in config.yml before starting.');
    process.exit(1);
}

// Check node_modules
if (!fs.existsSync('node_modules')) {
    console.log(`${colors.RED}[ERROR]${colors.RESET} Dependencies not installed!`);
    console.log('Please run: npm install');
    process.exit(1);
}

console.log(`${colors.CYAN}[1/2]${colors.RESET} Starting Lavalink server...`);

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

// Monitor Lavalink output
lavalink.stdout.on('data', (data) => {
    const output = data.toString();
    if (output.includes('Lavalink is ready to accept connections')) {
        lavalinkReady = true;
        console.log(`${colors.GREEN}✓${colors.RESET} Lavalink is ready!`);
        startBot();
    }
});

lavalink.stderr.on('data', (data) => {
    const output = data.toString();
    // Only show errors
    if (output.toLowerCase().includes('error') || output.toLowerCase().includes('exception')) {
        process.stderr.write(`${colors.RED}[Lavalink Error]${colors.RESET} ${output}`);
    }
});

lavalink.on('error', (error) => {
    console.log(`\n${colors.RED}╔${'═'.repeat(65)}╗${colors.RESET}`);
    console.log(`${colors.RED}║${colors.RESET}  ${colors.BOLD}${colors.RED}⚠ JAVA NOT FOUND${colors.RESET}                                              ${colors.RED}║${colors.RESET}`);
    console.log(`${colors.RED}╚${'═'.repeat(65)}╝${colors.RESET}\n`);
    
    console.log(`${colors.YELLOW}Error:${colors.RESET} ${error.message}\n`);
    
    console.log(`${colors.CYAN}Lavalink requires Java 17 or higher to run.${colors.RESET}\n`);
    
    // Check if running on Pterodactyl/hosting
    if (process.env.P_SERVER_UUID || process.env.PTERODACTYL) {
        console.log(`${colors.BOLD}${colors.YELLOW}⚠ Detected Pterodactyl/Hosting Environment${colors.RESET}\n`);
        console.log(`${colors.CYAN}Your hosting doesn't have Java. Use external Lavalink instead:${colors.RESET}\n`);
        console.log(`${colors.BOLD}Quick Fix:${colors.RESET}`);
        console.log(`  ${colors.GREEN}1.${colors.RESET} Update .env with: ${colors.CYAN}LAVALINK_HOSTS=lava.link${colors.RESET}`);
        console.log(`  ${colors.GREEN}2.${colors.RESET} Change startup to: ${colors.CYAN}node index.js${colors.RESET}`);
        console.log(`  ${colors.GREEN}3.${colors.RESET} Restart server\n`);
        console.log(`${colors.YELLOW}See README_HOSTING.md for detailed instructions.${colors.RESET}\n`);
    } else {
        console.log(`${colors.BOLD}Download Java:${colors.RESET}`);
        console.log(`  ${colors.GREEN}→${colors.RESET} Windows: https://adoptium.net/temurin/releases/`);
        console.log(`  ${colors.GREEN}→${colors.RESET} Or use: ${colors.CYAN}winget install EclipseAdoptium.Temurin.17.JDK${colors.RESET}\n`);
        
        console.log(`${colors.BOLD}After installing Java:${colors.RESET}`);
        console.log(`  ${colors.GREEN}1.${colors.RESET} Restart your terminal/CMD`);
        console.log(`  ${colors.GREEN}2.${colors.RESET} Run: ${colors.CYAN}java -version${colors.RESET} (to verify)`);
        console.log(`  ${colors.GREEN}3.${colors.RESET} Run: ${colors.CYAN}node main.js${colors.RESET} (to start bot)\n`);
    }
    
    console.log(`${colors.YELLOW}Alternative:${colors.RESET} Use ${colors.CYAN}node index.js${colors.RESET} if Lavalink is already running separately.\n`);
    
    process.exit(1);
});

// Timeout to start bot even if we don't detect ready message
const timeout = setTimeout(() => {
    if (!lavalinkReady) {
        console.log(`${colors.YELLOW}[INFO]${colors.RESET} Lavalink initialization timeout, starting bot anyway...`);
        startBot();
    }
}, 15000);

let botProcess = null;

function startBot() {
    clearTimeout(timeout);
    
    console.log(`${colors.CYAN}[2/2]${colors.RESET} Starting Nexus Music Bot...\n`);
    console.log(`${colors.PINK}${'━'.repeat(67)}${colors.RESET}`);
    console.log(`${colors.BOLD}${colors.BLUE}   Bot Output:${colors.RESET}`);
    console.log(`${colors.PINK}${'━'.repeat(67)}${colors.RESET}\n`);
    
    // Start the bot
    botProcess = spawn('node', ['index.js'], {
        stdio: 'inherit'
    });
    
    botProcess.on('error', (error) => {
        console.log(`${colors.RED}[ERROR]${colors.RESET} Failed to start bot: ${error.message}`);
        cleanup();
    });
    
    botProcess.on('exit', (code) => {
        console.log(`\n${colors.YELLOW}Bot process exited with code ${code}${colors.RESET}`);
        cleanup();
    });
}

function cleanup() {
    console.log(`\n${colors.YELLOW}Shutting down...${colors.RESET}`);
    
    if (botProcess) {
        botProcess.kill();
    }
    
    if (lavalink) {
        lavalink.kill();
    }
    
    process.exit(0);
}

// Handle Ctrl+C
process.on('SIGINT', () => {
    console.log(`\n${colors.YELLOW}Received SIGINT, shutting down gracefully...${colors.RESET}`);
    cleanup();
});

process.on('SIGTERM', () => {
    console.log(`\n${colors.YELLOW}Received SIGTERM, shutting down gracefully...${colors.RESET}`);
    cleanup();
});

// Handle uncaught errors
process.on('uncaughtException', (error) => {
    console.log(`${colors.RED}[ERROR]${colors.RESET} Uncaught exception: ${error.message}`);
    cleanup();
});
