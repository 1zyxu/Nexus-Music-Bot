const { Client, GatewayIntentBits, Collection, REST, Routes } = require('discord.js');
const { Poru } = require('poru');
const { Spotify } = require('poru-spotify');
const fs = require('fs');
const path = require('path');
const { setupMusicEvents } = require('./music/events');
const { initBadwordsWatcher } = require('./helpers/badwordsWatcher');
const config = require('./config');

// ── Sync emojis.json from config.yml on every startup ────────────
// config.yml is the single source of truth for emojis.
// emojis.json is auto-generated so all require('../emojis.json') calls stay working.
if (config.EMOJIS && Object.keys(config.EMOJIS).length > 0) {
    try {
        const emojisPath = path.join(__dirname, 'emojis.json');
        const existing = JSON.parse(fs.readFileSync(emojisPath, 'utf8'));

        // Map config.yml emoji keys to the flat emojis.json shape
        const e = config.EMOJIS;
        const merged = {
            ...existing,
            // Core UI
            success:        e.success        || existing.success,
            error:          e.error          || existing.error,
            music:          e.music          || existing.music,
            musicNote:      e.music          || existing.musicNote,
            musicNotes:     e.music          || existing.musicNotes,
            automod:        e.automod        || existing.automod,
            stats:          e.stats          || existing.stats,
            target:         e.target         || existing.target,
            green:          e.green          || existing.green,
            red:            e.red            || existing.red,
            checkMark:      e.success        || existing.checkMark,
            crossMark:      e.error          || existing.crossMark,
            checkmark:      e.success        || existing.checkmark,
            // Animated
            search:         e.search         || existing.search,
            searchAnimated: e.search         || existing.searchAnimated,
            wave:           e.wave           || existing.wave,
            crown:          e.crown          || existing.crown,
            favorites:      e.like           || existing.favorites,
            likeAnimated:   e.like           || existing.likeAnimated,
            home:           e.home           || existing.home,
            information:    e.home           || existing.information,
            // Platforms
            spotify:        e.spotify        || existing.spotify,
            youtube:        e.youtube        || existing.youtube,
            apple:          e.apple          || existing.apple,
            soundcloud:     e.soundcloud     || existing.soundcloud,
            // Queue / player
            queueManagement: e.queue_icon    || existing.queueManagement,
            playlists:       e.playlist_icon || existing.playlists,
            liveIndicator:   e.live_indicator|| existing.liveIndicator,
            progress:        e.progress_bar  || existing.progress,
            progressBar:     e.progress_bar  || existing.progressBar,
            dots:            e.dots          || existing.dots,
            // Misc
            lightbulb:      e.lightbulb      || existing.lightbulb,
            bulb:           e.lightbulb      || existing.bulb,
            connected:      e.connected      || existing.connected,
            filters:        e.filters        || existing.filters,
            connection:     e.connection     || existing.connection,
        };

        fs.writeFileSync(emojisPath, JSON.stringify(merged, null, 2));
    } catch (err) {
        // Non-fatal — emojis.json will keep its existing values
        console.warn('\x1b[33m[Config]\x1b[0m Could not sync emojis.json from config.yml:', err.message);
    }
}



const colors = {
    CYAN:        '\x1b[96m',
    PURPLE:      '\x1b[95m',
    PINK:        '\x1b[38;5;213m',
    MAGENTA:     '\x1b[35m',
    BLUE:        '\x1b[94m',
    BRIGHT_BLUE: '\x1b[38;5;39m',
    GREEN:       '\x1b[92m',
    YELLOW:      '\x1b[93m',
    RED:         '\x1b[91m',
    WHITE:       '\x1b[97m',
    GRAY:        '\x1b[90m',
    BOLD:        '\x1b[1m',
    DIM:         '\x1b[2m',
    RESET:       '\x1b[0m',
    BG_PURPLE:   '\x1b[48;5;55m',
    BG_BLUE:     '\x1b[48;5;17m'
};

// ── Professional Logger ───────────────────────────────────────────
const W = 60; // box width (inner)

function ts() {
    const d = new Date();
    const h = String(d.getHours()).padStart(2, '0');
    const m = String(d.getMinutes()).padStart(2, '0');
    const s = String(d.getSeconds()).padStart(2, '0');
    return `${colors.GRAY}${h}:${m}:${s}${colors.RESET}`;
}

function pad(str, len) {
    // strip ANSI codes for length calculation
    const plain = str.replace(/\x1b\[[0-9;]*m/g, '');
    const diff = len - plain.length;
    return str + ' '.repeat(Math.max(0, diff));
}

function printHeader() {
    console.clear();
    const line  = `${colors.PINK}${'─'.repeat(W + 4)}${colors.RESET}`;
    const empty = `${colors.PINK}│${colors.RESET}${' '.repeat(W + 2)}${colors.PINK}│${colors.RESET}`;

    console.log();
    console.log(line);
    console.log(empty);

    const title   = `${colors.BOLD}${colors.PINK}  ♪  NEXUS MUSIC${colors.RESET}`;
    const version = `${colors.GRAY}v2.0  ${colors.RESET}`;
    const inner   = `${title}   ${version}`;
    console.log(`${colors.PINK}│${colors.RESET}  ${pad(inner, W)}${colors.PINK}│${colors.RESET}`);

    const sub   = `${colors.GRAY}  High-Quality Discord Music Bot${colors.RESET}`;
    console.log(`${colors.PINK}│${colors.RESET}  ${pad(sub, W)}${colors.PINK}│${colors.RESET}`);

    console.log(empty);
    console.log(line);
    console.log();
}

function printSection(label) {
    console.log();
    console.log(`  ${colors.BOLD}${colors.GRAY}── ${label.toUpperCase()} ${'─'.repeat(Math.max(0, W - label.length - 4))}${colors.RESET}`);
}

function printLoading(message) {
    console.log(`  ${colors.GRAY}${ts()} ${colors.YELLOW}◌${colors.RESET}  ${colors.WHITE}${message}${colors.RESET}${colors.GRAY}...${colors.RESET}`);
}

function printSuccess(message) {
    console.log(`  ${colors.GRAY}${ts()} ${colors.GREEN}✔${colors.RESET}  ${message}`);
}

function printError(message) {
    console.log(`  ${colors.GRAY}${ts()} ${colors.RED}✖${colors.RESET}  ${colors.RED}${message}${colors.RESET}`);
}

function printInfo(message) {
    console.log(`  ${colors.GRAY}${ts()} ${colors.CYAN}ℹ${colors.RESET}  ${colors.GRAY}${message}${colors.RESET}`);
}

function printWarn(message) {
    console.log(`  ${colors.GRAY}${ts()} ${colors.YELLOW}⚠${colors.RESET}  ${colors.YELLOW}${message}${colors.RESET}`);
}

function printRow(label, value, valueColor = colors.WHITE) {
    const lbl = `${colors.GRAY}${label.padEnd(22)}${colors.RESET}`;
    console.log(`  ${colors.GRAY}${ts()}${colors.RESET}    ${lbl}${valueColor}${value}${colors.RESET}`);
}

function printSystemReady() {
    console.log();
    const line = `${colors.GREEN}${'─'.repeat(W + 4)}${colors.RESET}`;
    console.log(`  ${line}`);
    console.log(`  ${colors.GREEN}│${colors.RESET}  ${colors.BOLD}${colors.GREEN}✔  NEXUS IS ONLINE${colors.RESET}  ${colors.GRAY}— All systems operational${colors.RESET}  ${colors.GREEN}│${colors.RESET}`);
    console.log(`  ${line}`);
    console.log();
}


printHeader();
printSection('initializing');

// Initialize crash recovery system
const { logCrash, cleanupOldLogs, getLastCrash } = require('./helpers/crashRecovery');

// Check for previous crashes
const lastCrash = getLastCrash();
if (lastCrash) {
    const timeSince = Math.floor((Date.now() - new Date(lastCrash.lastCrash).getTime()) / 1000);
    if (timeSince < 300) { // Less than 5 minutes
        printInfo(`Recovered from crash ${timeSince}s ago: ${lastCrash.lastError}`);
    }
}

// Cleanup old crash logs
cleanupOldLogs();

global.nexus = {
    bot: {
        color: '#ff00bfff'
    },
    addons: {
        music: {
            spotify: {
                clientID: config.SPOTIFY.CLIENT_ID,
                clientSecret: config.SPOTIFY.CLIENT_SECRET
            },
            playlistLimit: config.MUSIC.PLAYLIST_LIMIT || 3,
            useAI: false
        },
        ai: {
            geminiApiKeys: null
        }
    },
    db: {
        timezone: '+00:00'
    }
};

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates
    ],
    rest: {
        timeout: 15000,
        retries: 3,
        globalRequestsPerSecond: 50,
        invalidRequestWarningInterval: 0,
        hashSweepInterval: 0,
        hashLifetime: 0,
        handlerSweepInterval: 0
    },
    sweepers: {
        messages: {
            interval: 3600,
            lifetime: 1800
        }
    }
});

client.commands = new Collection();


printLoading('Loading commands');
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

let loadedCommands = 0;
let skippedCommands = 0;

for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
        loadedCommands++;
    } else {
        skippedCommands++;
    }
}

printSuccess(`Commands loaded ${colors.GRAY}(${loadedCommands})${colors.RESET}`);
if (skippedCommands > 0) {
    printInfo(`Skipped ${skippedCommands} invalid command files`);
}


printLoading('Loading events');
const eventsPath = path.join(__dirname, 'events');
let loadedEvents = 0;

if (fs.existsSync(eventsPath)) {
    const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));
    
    for (const file of eventFiles) {
        const filePath = path.join(eventsPath, file);
        const event = require(filePath);
        if ('name' in event && 'execute' in event) {
            client.on(event.name, (...args) => event.execute(...args, client));
            loadedEvents++;
        }
    }
    printSuccess(`Events loaded ${colors.GRAY}(${loadedEvents})${colors.RESET}`);
} else {
    printInfo('No events directory found, skipping event loading');
}


printLoading('Connecting database');
require('./database/models');
printSuccess('Database initialized');


// Load Lavalink nodes directly from config.yml (via config.js)
const nodes = config.LAVALINK_NODES;

if (nodes.length === 0) {
    printError('No Lavalink nodes defined in config.yml under lavalink.nodes');
    process.exit(1);
}

printInfo(`Lavalink nodes ${colors.GRAY}(${nodes.length})${colors.RESET}`);

printLoading('Initializing music system');


let lavaLinkConnected;
const lavaLinkPromise = new Promise((resolve) => {
    lavaLinkConnected = resolve;
});

client.poru = new Poru(client, nodes, {
    library: 'discord.js',
    defaultPlatform: config.MUSIC.DEFAULT_PLATFORM,
    resumeKey: 'NexusMusicBot',
    resumeTimeout: 120,
    reconnectTimeout: 3000,
    reconnectTries: Infinity,
    autoResume: true,
    plugins: config.SPOTIFY.CLIENT_ID && config.SPOTIFY.CLIENT_SECRET ? [
        new Spotify({
            clientID: config.SPOTIFY.CLIENT_ID,
            clientSecret: config.SPOTIFY.CLIENT_SECRET,
            searchMarket: 'US',
            playlistLimit: 100,
            albumLimit: 50,
            autoResolve: true,
            cacheTrack: true,
            loaders: ['track', 'album', 'playlist', 'artist'],
            convertUnresolved: true
        })
    ] : []
});

// Add socket-level error handling to prevent uncaught exceptions
if (client.poru && client.poru.nodes) {
    client.poru.nodes.forEach(node => {
        // Wrap node's socket/connection with error handlers
        if (node.ws) {
            node.ws.on('error', (error) => {
                printError(`WebSocket error on ${node.name}: ${error.message}`);
            });
        }
        
        // Add error handler for any future socket connections
        const originalConnect = node.connect?.bind(node);
        if (originalConnect) {
            node.connect = async function(...args) {
                try {
                    const result = await originalConnect(...args);
                    // Add error handler to the socket after connection
                    if (this.ws) {
                        this.ws.on('error', (error) => {
                            printError(`WebSocket error on ${this.name}: ${error.message}`);
                        });
                    }
                    return result;
                } catch (error) {
                    printError(`Connection error on ${this.name}: ${error.message}`);
                    throw error;
                }
            };
        }
    });
}

// Strong Lavalink connection handling with automatic failover
client.poru.on('nodeConnect', (node) => {
    printSuccess(`LavaLink connected: ${node.name}`);
    if (lavaLinkConnected) {
        lavaLinkConnected(node);
        lavaLinkConnected = null; 
    }
    
    // Reset reconnection attempts on successful connection
    if (node._reconnectAttempts) {
        node._reconnectAttempts = 0;
    }
});

client.poru.on('nodeReconnect', (node) => {
    printInfo(`LavaLink reconnecting: ${node.name}`);
});

client.poru.on('nodeDisconnect', (node, reason) => {
    printError(`LavaLink disconnected: ${node.name} - ${reason || 'Unknown reason'}`);
    
    // Initialize reconnection tracking
    if (!node._reconnectAttempts) {
        node._reconnectAttempts = 0;
    }
    
    // Aggressive reconnection with exponential backoff
    const attemptReconnect = () => {
        if (!node || node.isConnected) return;
        
        node._reconnectAttempts++;
        const delay = Math.min(30000, 2000 * Math.pow(1.5, node._reconnectAttempts)); // Max 30s
        
        printInfo(`Reconnecting to ${node.name} in ${(delay/1000).toFixed(1)}s (attempt ${node._reconnectAttempts})`);
        
        setTimeout(async () => {
            if (node.isConnected) return;
            
            try {
                await node.connect();
                printSuccess(`Reconnected to ${node.name}`);
                node._reconnectAttempts = 0;
            } catch (err) {
                printError(`Reconnection failed: ${err.message}`);
                attemptReconnect(); // Keep trying
            }
        }, delay);
    };
    
    attemptReconnect();
});

client.poru.on('nodeError', (node, error) => {
    // Log all errors but don't crash
    const errorMsg = error?.message || error?.toString() || 'Unknown error';
    if (!errorMsg.includes('ECONNREFUSED') && !errorMsg.includes('ETIMEDOUT')) {
        printError(`LavaLink error (${node.name}): ${errorMsg}`);
    }
});

// Handle track errors gracefully
client.poru.on('trackError', (player, track, error) => {
    console.error(`Track error: ${track?.info?.title || 'Unknown'} - ${error?.message || error}`);
    
    // Skip to next track on error
    if (player && player.queue && player.queue.length > 0) {
        player.skip();
    } else if (player) {
        player.destroy();
    }
});

// Handle player errors
client.poru.on('playerError', (player, error) => {
    console.error(`Player error in guild ${player?.guildId}: ${error?.message || error}`);
    
    // Try to recover by skipping or destroying
    try {
        if (player.queue && player.queue.length > 0) {
            player.skip();
        } else {
            player.destroy();
        }
    } catch (e) {
        console.error('Failed to recover from player error:', e);
    }
});


client.poru.on('playerCreate', (player) => {
    
});

client.poru.on('playerDestroy', (player) => {
    
});

client.once('clientReady', async () => {
    printSuccess(`Logged in as ${colors.PINK}${client.user.tag}${colors.RESET}`);
    printSection('boot sequence');
    
    printLoading('Starting music player');
    try {
        client.poru.init(client.user.id);
        setupMusicEvents(client);
        printSuccess('Music player ready');
    } catch (error) {
        printError(`Music player initialization failed: ${error.message}`);
        printInfo('Bot will continue running, music features may be limited');
    }
    
    // Initialize automatic node selector
    printLoading('Starting node selector');
    const { NodeSelector } = require('./helpers/nodeSelector');
    client.nodeSelector = new NodeSelector(client);
    client.nodeSelector.start();
    printSuccess('Node selector active');
    
    // Restore queues from previous session
    printLoading('Restoring queues');
    try {
        const { loadQueue } = require('./helpers/queuePersistence');
        const fs = require('fs');
        const path = require('path');
        const queueDir = path.join(__dirname, 'data', 'enqueue');
        
        if (fs.existsSync(queueDir)) {
            const files = fs.readdirSync(queueDir).filter(f => f.endsWith('.json'));
            let restoredCount = 0;
            
            for (const file of files) {
                const guildId = file.replace('.json', '');
                const guild = client.guilds.cache.get(guildId);
                
                if (!guild) {
                    fs.unlinkSync(path.join(queueDir, file));
                    continue;
                }
                
                const queueData = loadQueue(guildId);
                if (!queueData || !queueData.voiceChannel) continue;
                
                const voiceChannel = guild.channels.cache.get(queueData.voiceChannel);
                if (!voiceChannel) continue;
                
                const members = voiceChannel.members.filter(m => !m.user.bot);
                if (members.size === 0) {
                    fs.unlinkSync(path.join(queueDir, file));
                    continue;
                }
                
                try {
                    const player = client.poru.createConnection({
                        guildId: guildId,
                        voiceChannel: queueData.voiceChannel,
                        textChannel: queueData.textChannel,
                        deaf: true,
                    });
                    
                    player.setVolume(queueData.volume || 100);
                    player.setLoop(queueData.loop || 'NONE');
                    player.autoplayEnabled = queueData.autoplayEnabled || false;
                    
                    for (const trackData of queueData.queue) {
                        const resolved = await client.poru.resolve({
                            query: trackData.uri,
                            requester: { id: trackData.requester?.id, username: trackData.requester?.username }
                        });
                        if (resolved && resolved.tracks && resolved.tracks.length > 0) {
                            player.queue.add(resolved.tracks[0]);
                        }
                    }
                    
                    if (queueData.currentTrack) {
                        const resolved = await client.poru.resolve({
                            query: queueData.currentTrack.uri,
                            requester: { id: queueData.currentTrack.requester?.id, username: queueData.currentTrack.requester?.username }
                        });
                        if (resolved && resolved.tracks && resolved.tracks.length > 0) {
                            player.queue.unshift(resolved.tracks[0]);
                        }
                    }
                    
                    if (player.queue.length > 0) {
                        player.play();
                        restoredCount++;
                    }
                } catch (err) {
                    printError(`Queue restore failed for ${guildId}: ${err.message}`);
                }
            }
            
            if (restoredCount > 0) {
                printSuccess(`Queues restored  ${colors.GRAY}(${restoredCount} sessions)${colors.RESET}`);
            } else {
                printInfo('No queues to restore');
            }
        }
    } catch (error) {
        printError(`Queue restoration failed: ${error.message}`);
    }

    printLoading('Connecting to Lavalink');
    try {
        const node = await Promise.race([
            lavaLinkPromise,
            new Promise((_, reject) => 
                setTimeout(() => reject(new Error('Connection timeout')), 10000)
            )
        ]);
        printSuccess(`Lavalink connected  ${colors.GRAY}(${node.name})${colors.RESET}`);
    } catch (error) {
        printError(`LavaLink connection failed: ${error.message}`);
    }

    printLoading('Syncing slash commands');
    try {
        await registerCommands();
        printSuccess(`Commands synced  ${colors.GRAY}(${client.commands.size} registered)${colors.RESET}`);
    } catch (error) {
        printError(`Failed to register commands: ${error.message}`);
    }

    // Status rotation
    const statuses = ['Made by love', 'For you.', 'Nexus Prime'];
    let currentStatusIndex = 0;
    const updateStatus = () => {
        const { ActivityType } = require('discord.js');
        client.user.setPresence({
            status: 'dnd',
            activities: [{ name: statuses[currentStatusIndex], type: ActivityType.Custom, state: statuses[currentStatusIndex] }]
        });
        currentStatusIndex = (currentStatusIndex + 1) % statuses.length;
    };
    client.defaultStatusRotation = updateStatus;
    updateStatus();
    setInterval(updateStatus, 5000);
    printSuccess('Status rotation active');

    // Health monitor
    printLoading('Starting health monitor');
    const { startHealthMonitoring } = require('./helpers/healthCheck');
    startHealthMonitoring(client, 60000);
    printSuccess('Health monitor active');

    // AutoMod watcher
    printLoading('Starting AutoMod watcher');
    try {
        initBadwordsWatcher(client);
        printSuccess('AutoMod watcher active');
    } catch (error) {
        printError(`AutoMod watcher failed: ${error.message}`);
    }

    // Queue cleanup
    printLoading('Cleaning stale queue files');
    try {
        const { cleanupOldQueues } = require('./helpers/queuePersistence');
        cleanupOldQueues();
        printSuccess('Queue cleanup complete');
    } catch (error) {
        printError(`Queue cleanup failed: ${error.message}`);
    }

    // Schedule daily cleanup
    const scheduleCleanup = () => {
        const now = new Date();
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(0, 0, 0, 0);
        setTimeout(() => {
            const { cleanupOldQueues } = require('./helpers/queuePersistence');
            cleanupOldQueues();
            scheduleCleanup();
        }, tomorrow - now);
    };
    scheduleCleanup();

    // ── Status summary ────────────────────────────────────────────
    printSection('status');
    printRow('Bot',        client.user.tag,                          colors.PINK);
    printRow('Servers',    String(client.guilds.cache.size),         colors.WHITE);
    printRow('Commands',   String(client.commands.size),             colors.WHITE);
    printRow('Nodes',      String(nodes.length),                     colors.WHITE);
    printRow('Platform',   `Node.js ${process.version}`,             colors.GRAY);
    printRow('Memory',     `${(process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1)} MB`, colors.GRAY);

    printSystemReady();
});

// Cooldown system for slash commands
const commandCooldowns = new Map();
const COMMAND_COOLDOWN = 3000; // 3 seconds

client.on('interactionCreate', async (interaction) => {
    // Handle AutoMod button/select menu interactions
    if (interaction.isButton() || interaction.isStringSelectMenu()) {
        if (interaction.customId && interaction.customId.startsWith('automod_')) {
            try {
                const automodCommand = client.commands.get('automod');
                if (automodCommand && automodCommand.handleAutomodInteraction) {
                    const handled = await automodCommand.handleAutomodInteraction(interaction);
                    if (handled) return;
                }
            } catch (error) {
                console.error('AutoMod Interaction Error:', error);
            }
        }
    }

    // Handle bug report modal submission
    if (interaction.isModalSubmit() && interaction.customId === 'bug_report_modal') {
        try {
            await interaction.deferReply({ flags: require('discord.js').MessageFlags.Ephemeral });
            
            const title = interaction.fields.getTextInputValue('bug_title');
            const description = interaction.fields.getTextInputValue('bug_description');
            const expected = interaction.fields.getTextInputValue('bug_expected') || 'Not specified';
            
            // Send to webhook
            const webhookUrl = config.BUG_REPORT_WEBHOOK;
            
            if (!webhookUrl) {
                const { ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
                const emojis = require('./emojis.json');
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **Configuration Error**\n\n` +
                            `Bug reporting system is not configured.`
                        )
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `-# Please contact the bot administrator to set up the bug report webhook.`
                        )
                    );
                
                return interaction.editReply({
                    components: [container],
                    flags: require('discord.js').MessageFlags.IsPersistent | require('discord.js').MessageFlags.IsComponentsV2
                });
            }
            
            const { WebhookClient, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
            const emojis = require('./emojis.json');
            
            // Create webhook with ContainerBuilder format
            const webhook = new WebhookClient({ url: webhookUrl });
            
            const reportId = `BUG-${Date.now().toString(36).toUpperCase()}`;
            
            // Format time in India Standard Time (IST - UTC+5:30)
            const now = new Date();
            const istOffset = 5.5 * 60 * 60 * 1000; // IST is UTC+5:30
            const istTime = new Date(now.getTime() + istOffset);
            
            const day = String(istTime.getUTCDate()).padStart(2, '0');
            const month = String(istTime.getUTCMonth() + 1).padStart(2, '0');
            const year = String(istTime.getUTCFullYear()).slice(-2);
            
            let hours = istTime.getUTCHours();
            const minutes = String(istTime.getUTCMinutes()).padStart(2, '0');
            const ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12 || 12;
            
            const formattedDate = `${day}-${month}-${year}`;
            const formattedTime = `${hours}:${minutes} ${ampm}`;
            
            // Create webhook message with ContainerBuilder
            const webhookContainer = new ContainerBuilder();
            
            const webhookSection = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## <:staff:1441410969262751754> Bug Report!\n\n` +
                        `**User:** \`${interaction.user.username}\`\n` +
                        `**Title:** ${title}\n` +
                        `**Description:** ${description}\n` +
                        `**Expected Behavior:** ${expected}`
                    )
                )
                .setThumbnailAccessory(
                    new ThumbnailBuilder()
                        .setDescription(interaction.user.username)
                        .setURL(interaction.user.displayAvatarURL({ size: 512, extension: 'png' }))
                );
            
            webhookContainer
                .addSectionComponents(webhookSection)
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# **Report ID:** \`${reportId}\` **Time:** \`${formattedDate}\` - \`${formattedTime}\``
                    )
                );
            
            await webhook.send({
                content: `## <:staff:1441410969262751754> Bug Report!\n\n**User:** \`${interaction.user.username}\`\n**Title:** ${title}\n**Description:** ${description}\n**Expected Behavior:** ${expected}\n\n-# **Report ID:** \`${reportId}\` **Time:** \`${formattedDate}\` - \`${formattedTime}\``,
                username: 'Nexus Bug Reports',
                avatarURL: client.user.displayAvatarURL()
            });
            
            // Send professional confirmation to user
            const container = new ContainerBuilder();
            
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `### ${emojis.success} Bug Report Submitted Successfully\n\n` +
                        `Thank you for helping us improve Nexus! Your bug report has been received and will be reviewed by our development team.\n\n` +
                        `**Report Details:**\n` +
                        `${emojis.dots} **Title:** ${title}\n` +
                        `${emojis.dots} **Report ID:** \`${reportId}\``
                    )
                )
                .setThumbnailAccessory(
                    new ThumbnailBuilder()
                        .setDescription('Bug Report')
                        .setURL(interaction.user.displayAvatarURL({ size: 256, extension: 'png' }))
                );
            
            container
                .addSectionComponents(section)
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# We appreciate your feedback and will investigate this issue as soon as possible.`
                    )
                );
            
            await interaction.editReply({
                components: [container],
                flags: require('discord.js').MessageFlags.IsPersistent | require('discord.js').MessageFlags.IsComponentsV2
            });
            
        } catch (error) {
            console.error('Bug report submission error:', error);
            try {
                const { ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
                const emojis = require('./emojis.json');
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **Submission Failed**\n\n` +
                            `An error occurred while submitting your bug report.`
                        )
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `-# Error: \`${error.message}\`\n` +
                            `-# Please try again later or contact support if the issue persists.`
                        )
                    );
                
                if (interaction.deferred) {
                    await interaction.editReply({
                        components: [container],
                        flags: require('discord.js').MessageFlags.IsPersistent | require('discord.js').MessageFlags.IsComponentsV2
                    });
                } else {
                    await interaction.reply({
                        components: [container],
                        flags: require('discord.js').MessageFlags.IsPersistent | require('discord.js').MessageFlags.IsComponentsV2 | require('discord.js').MessageFlags.Ephemeral
                    });
                }
            } catch (e) {
                console.error('Failed to send error message:', e);
            }
        }
        return;
    }

    if (interaction.isChatInputCommand()) {
        const command = client.commands.get(interaction.commandName);
        if (!command) {
            console.error(`Command not found: ${interaction.commandName}`);
            return;
        }

        // Check cooldown
        const cooldownKey = `${interaction.user.id}_${interaction.commandName}`;
        const now = Date.now();
        
        if (commandCooldowns.has(cooldownKey)) {
            const expirationTime = commandCooldowns.get(cooldownKey) + COMMAND_COOLDOWN;
            
            if (now < expirationTime) {
                const timeLeft = ((expirationTime - now) / 1000).toFixed(1);
                const { MessageFlags, ContainerBuilder, TextDisplayBuilder } = require('discord.js');
                const emojis = require('./emojis.json');
                
                const cooldownContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **Slow down!**\n\nPlease wait **${timeLeft}s** before using this command again.`
                        )
                    );
                
                return interaction.reply({ 
                    components: [cooldownContainer], 
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
                }).catch(() => {});
            }
        }
        
        // Set cooldown
        commandCooldowns.set(cooldownKey, now);
        setTimeout(() => commandCooldowns.delete(cooldownKey), COMMAND_COOLDOWN);

        try {
            await command.execute(interaction);
        } catch (error) {
            console.error(`Error executing ${interaction.commandName}:`, error);

            const { MessageFlags, ContainerBuilder, TextDisplayBuilder } = require('discord.js');
            const emojis = require('./emojis.json');
            
            const errorContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Command Error**\n\nAn error occurred while executing this command. Please try again later.`
                    )
                );
            
            const errorMessage = { 
                components: [errorContainer], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            };

            try {
                if (!interaction.replied && !interaction.deferred) {
                    await interaction.reply(errorMessage);
                } else if (interaction.deferred && !interaction.replied) {
                    await interaction.editReply(errorMessage);
                }
            } catch (replyError) {
                console.error('Error sending error response:', replyError);
            }
        }
    } else if (interaction.isAutocomplete()) {
        const command = client.commands.get(interaction.commandName);
        if (!command || !command.autocomplete) return;

        try {
            await command.autocomplete(interaction);
        } catch (error) {
            console.error(`Autocomplete error for ${interaction.commandName}:`, error);
        }
    }
});

// Prefix commands removed - Bot uses slash commands only

async function registerCommands() {
    const commands = [];

    for (const command of client.commands.values()) {
        commands.push(command.data.toJSON());
    }

    const rest = new REST({ version: '10' }).setToken(config.BOT_TOKEN);

    await rest.put(
        Routes.applicationCommands(config.CLIENT_ID),
        { body: commands }
    );
}

// Enhanced error handling to prevent crashes
client.on('error', (error) => {
    console.error(`${colors.RED}[Discord Error]${colors.RESET}`, error);
    // Don't crash, just log
});

client.on('warn', (warning) => {
    console.warn(`${colors.YELLOW}[Discord Warning]${colors.RESET}`, warning);
});

process.on('unhandledRejection', (error, promise) => {
    console.error(`${colors.RED}[Unhandled Rejection]${colors.RESET}`, error);
    console.error('Promise:', promise);
    
    // Log but don't crash
    logCrash(error, 'unhandledRejection');
});

process.on('uncaughtException', (error, origin) => {
    console.error(`${colors.RED}[Uncaught Exception]${colors.RESET}`, error);
    console.error('Origin:', origin);
    
    // Check if this is a recoverable LavaLink connection error
    const isLavalinkError = error?.code === 'ETIMEDOUT' || 
                           error?.code === 'ECONNREFUSED' || 
                           error?.code === 'ENOTFOUND' ||
                           error?.syscall === 'connect' ||
                           error?.message?.includes('LavaLink') ||
                           error?.message?.includes('Lavalink');
    
    if (isLavalinkError) {
        // Don't crash for LavaLink connection errors - they're recoverable
        printError(`LavaLink connection error: ${error.message}`);
        printInfo('Bot will continue running, reconnection will be attempted automatically');
        logCrash(error, origin);
        return;
    }
    
    // For other critical errors, crash the bot
    logCrash(error, origin);
    
    // Try to save all queues before crashing
    try {
        const { saveAllQueues } = require('./helpers/queuePersistence');
        saveAllQueues(client);
        printSuccess('Emergency queue save complete');
    } catch (e) {
        console.error('Failed to save queues:', e);
    }
    
    // Give time for logs to flush
    setTimeout(() => {
        process.exit(1);
    }, 1000);
});

// Graceful shutdown handler
async function gracefulShutdown(signal) {
    console.log();
    printWarn(`Received ${signal} — shutting down gracefully`);
    
    try {
        const { saveAllQueues } = require('./helpers/queuePersistence');
        saveAllQueues(client);
        printSuccess('Queues saved');
    } catch (e) { printError('Failed to save queues'); }
    
    try {
        const { stopHealthMonitoring } = require('./helpers/healthCheck');
        stopHealthMonitoring(client);
    } catch (e) {}
    
    try {
        if (client.poru && client.poru.players) {
            for (const player of client.poru.players.values()) {
                try { player.destroy(); } catch (e) {}
            }
            printSuccess('Players destroyed');
        }
    } catch (e) { printError('Failed to destroy players'); }
    
    try {
        client.destroy();
        printSuccess('Discord disconnected');
    } catch (e) { printError('Failed to disconnect from Discord'); }
    
    console.log();
    process.exit(0);
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

printLoading('Connecting to Discord');
client.login(config.BOT_TOKEN).catch((error) => {
    printError(`Failed to login: ${error.message}`);
    process.exit(1);
});
