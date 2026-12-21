const { ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const config = require('../config');
const emojis = require('../emojis.json');

// Import all prefix command handlers
const playCommand = require('../prefixCommands/play');
const skipCommand = require('../prefixCommands/skip');
const stopCommand = require('../prefixCommands/stop');
const leaveCommand = require('../prefixCommands/leave');
const pauseCommand = require('../prefixCommands/pause');
const resumeCommand = require('../prefixCommands/resume');
const queueCommand = require('../prefixCommands/queue');
const nowplayingCommand = require('../prefixCommands/nowplaying');
const volumeCommand = require('../prefixCommands/volume');
const loopCommand = require('../prefixCommands/loop');
const shuffleCommand = require('../prefixCommands/shuffle');
const grabCommand = require('../prefixCommands/grab');
const skiptoCommand = require('../prefixCommands/skipto');
const eightdCommand = require('../prefixCommands/8d');
const bassboostCommand = require('../prefixCommands/bassboost');
const nightcoreCommand = require('../prefixCommands/nightcore');
const slowedCommand = require('../prefixCommands/slowed');
const tremoloCommand = require('../prefixCommands/tremolo');
const vibratoCommand = require('../prefixCommands/vibrato');
const vibrationCommand = require('../prefixCommands/vibration');
const resetfilterCommand = require('../prefixCommands/resetfilter');
const lyricsCommand = require('../prefixCommands/lyrics');

// Command name to handler mapping
const commandHandlers = {
    play: playCommand,
    skip: skipCommand,
    stop: stopCommand,
    leave: leaveCommand,
    pause: pauseCommand,
    resume: resumeCommand,
    queue: queueCommand,
    nowplaying: nowplayingCommand,
    volume: volumeCommand,
    loop: loopCommand,
    shuffle: shuffleCommand,
    grab: grabCommand,
    skipto: skiptoCommand,
    '8d': eightdCommand,
    bassboost: bassboostCommand,
    nightcore: nightcoreCommand,
    slowed: slowedCommand,
    tremolo: tremoloCommand,
    vibrato: vibratoCommand,
    vibration: vibrationCommand,
    resetfilter: resetfilterCommand,
    lyrics: lyricsCommand
};

// Load prefix command shortcuts from config.yml (via config.js)
let prefixConfig = {};
let prefixCommands = new Map();

try {
    const rawPrefixCommands = config.PREFIX_COMMANDS || {};

    // Build command map from config
    for (const [commandName, cmdConfig] of Object.entries(rawPrefixCommands)) {
        const handler = commandHandlers[commandName];
        if (handler && Array.isArray(cmdConfig.shortcuts)) {
            for (const shortcut of cmdConfig.shortcuts) {
                prefixCommands.set(shortcut.toLowerCase(), handler);
            }
        }
        prefixConfig[commandName] = cmdConfig;
    }

    console.log(`\x1b[36m✓\x1b[0m Prefix commands loaded \x1b[90m|\x1b[0m ${prefixCommands.size} shortcuts`);
} catch (error) {
    console.log(`\x1b[33m⚠\x1b[0m Prefix config failed \x1b[90m|\x1b[0m Using fallback`);
    // Fallback to hardcoded commands if config loading fails
    prefixCommands = new Map([
        ['p', playCommand], ['play', playCommand],
        ['s', skipCommand], ['skip', skipCommand],
        ['stop', stopCommand],
        ['leave', leaveCommand], ['dc', leaveCommand], ['disconnect', leaveCommand],
        ['pause', pauseCommand],
        ['resume', resumeCommand], ['unpause', resumeCommand],
        ['q', queueCommand], ['queue', queueCommand],
        ['np', nowplayingCommand], ['nowplaying', nowplayingCommand],
        ['vol', volumeCommand], ['volume', volumeCommand],
        ['loop', loopCommand], ['repeat', loopCommand],
        ['shuffle', shuffleCommand],
        ['grab', grabCommand], ['save', grabCommand],
        ['st', skiptoCommand], ['skipto', skiptoCommand]
    ]);
}

// Cooldown system for prefix commands
const cooldowns = new Map();
const COOLDOWN_DURATION = 5000; // 5 seconds

module.exports = {
    name: 'messageCreate',
    async execute(message) {
        if (message.author.bot) return;
        if (!message.guild) return;

        const { client } = message;

        if (message.type === 19) return;
        const mention = new RegExp(`^<@!?${client.user.id}>(?:\\s+|$)`);
        const input = message.content;
        const body = mention.test(input) ? input.replace(mention, '') :
            config.PREFIX && input.startsWith(config.PREFIX) ? input.slice(config.PREFIX.length) : null;
        if (body === null) return;
        const args = body.trim().split(/\s+/);
        const commandName = args.shift()?.toLowerCase();
        if (!commandName && !mention.test(input)) return;
        if (!commandName || commandName === 'help' || commandName === 'h') {
            return require('../commands/help').executePrefix(message);
        }

        const command = prefixCommands.get(commandName);

        if (!command) return;

        const denied = require('../helpers/permissionChecker').denial(message, command.name);
        if (denied) return message.reply(denied);

        // Cooldown check
        const cooldownKey = `${message.author.id}_${commandName}`;
        const now = Date.now();

        if (cooldowns.has(cooldownKey)) {
            const expirationTime = cooldowns.get(cooldownKey) + COOLDOWN_DURATION;

            if (now < expirationTime) {
                const timeLeft = ((expirationTime - now) / 1000).toFixed(1);
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `${emojis.error} **Slow down!**\n\n` +
                            `Please wait **${timeLeft}s** before using this command again.\n\n` +
                            `-# Don't spam commands!`
                        )
                    );

                // Delete the cooldown message after 3 seconds
                message.reply({
                    components: [container],
                    flags: MessageFlags.IsComponentsV2
                }).then(msg => {
                    setTimeout(() => {
                        msg.delete().catch(() => {});
                    }, 3000);
                }).catch(() => {});

                return;
            }
        }

        // Set cooldown
        cooldowns.set(cooldownKey, now);
        setTimeout(() => cooldowns.delete(cooldownKey), COOLDOWN_DURATION);

        try {
            await command.execute(message, args);
        } catch (error) {
            console.log(`\x1b[31m✗\x1b[0m Prefix command error \x1b[90m|\x1b[0m ${commandName}`);
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} An error occurred while executing that command!`)
                );
            message.reply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            }).catch(() => {});
        }
    },
};
