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
        
        // Check if bot is mentioned
        if (!message.mentions.users.has(client.user.id)) return;
        
        // Ignore reply messages (type 19)
        if (message.type === 19) return;
        
        const mentionRegex = new RegExp(`^<@!?${client.user.id}>\\s+`);
        
        // Check if message starts with mention (prefix command format)
        if (!mentionRegex.test(message.content)) {
            // Just mentioned without command - show welcome message
            const serverCount = client.guilds.cache.size;
            
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `# ${emojis.connected} __Nexus!__`
                    )
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `Hey, <@${message.author.id}>! Just use slash commands — try **[/play](https://discord.gg/SQC3APfHZd)** to start\n\n` +
                        `Type **[/help](https://discord.gg/SQC3APfHZd)** for the full command list`
                    )
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `-# Fully compatible with Discord ${emojis.automod} AutoMod • Crystal-clear music for **${serverCount}+** servers and growing fast ♪`
                    )
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true));
            
            return message.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }

        // Parse prefix command
        const args = message.content.replace(mentionRegex, '').trim().split(/\s+/);
        const commandName = args.shift()?.toLowerCase();

        if (!commandName) {
            // Mentioned with just space - show prefix help
            let helpText = `${emojis.music} **Prefix Commands Available**\n\n` +
                `Mention me followed by a command: \`@${client.user.username} <command>\`\n\n`;
            
            if (Object.keys(prefixConfig).length > 0) {
                const commandList = [];
                for (const [, config] of Object.entries(prefixConfig)) {
                    if (config.shortcuts && config.shortcuts.length > 0) {
                        commandList.push(`\`${config.shortcuts.join('/')}\``);
                    }
                }
                helpText += `**Available Commands:**\n${commandList.join(' • ')}\n\n`;
            } else {
                helpText += `**Music Commands:**\n` +
                    `\`p/play\` • \`s/skip\` • \`stop\` • \`leave/dc\` • \`pause\` • \`resume/unpause\`\n` +
                    `\`q/queue\` • \`np/nowplaying\` • \`vol/volume\` • \`loop/repeat\` • \`shuffle\` • \`grab/save\` • \`st/skipto\`\n\n`;
            }
            
            helpText += `-# You can also use slash commands with \`/\``;
            
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(helpText));
            return message.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }

        // Check for help command - return exact same response as /help
        if (commandName === 'help' || commandName === 'h') {
            const helpCommand = require('../commands/help');
            return helpCommand.executePrefix(message);
        }

        const command = prefixCommands.get(commandName);
        
        if (!command) return;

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
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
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
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            }).catch(() => {});
        }
    },
};
