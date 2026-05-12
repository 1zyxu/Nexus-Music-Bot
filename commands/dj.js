const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { getDJSettings, saveDJSettings, deleteDJSettings } = require('../helpers/djSettings');
const emojis = require('../emojis.json');

// List of restrictable commands
const RESTRICTABLE_COMMANDS = [
    'play', 'skip', 'stop', 'pause', 'resume', 'queue', 'nowplaying',
    'volume', 'shuffle', 'loop', 'autoplay', 'clear', 'remove', 'move',
    'skipto', 'back', 'previous', 'replay', 'seek', 'forward', 'backward',
    'disconnect', 'filter', 'bassboost', 'nightcore', '8d', 'slowed',
    'tremolo', 'vibrato', 'vibration', 'resetfilter'
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dj')
        .setDescription('Control who can use music commands with DJ mode')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand(subcommand =>
            subcommand
                .setName('setup')
                .setDescription('Choose a role that can control music (DJ role)')
                .addRoleOption(option =>
                    option
                        .setName('role')
                        .setDescription('The DJ role')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('restrict')
                .setDescription('Lock or unlock a command for DJ-only access')
                .addStringOption(option =>
                    option
                        .setName('command_name')
                        .setDescription('Command that you want to make DJ only')
                        .setRequired(true)
                        .setAutocomplete(true)
                )
                .addBooleanOption(option =>
                    option
                        .setName('restricted')
                        .setDescription('Do you want to make this command DJ only or not?')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('reset')
                .setDescription('Turn off DJ mode and remove all restrictions')
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('info')
                .setDescription('View current DJ settings and restricted commands')
        ),
    
    async autocomplete(interaction) {
        const focusedValue = interaction.options.getFocused().toLowerCase();
        const filtered = RESTRICTABLE_COMMANDS
            .filter(cmd => cmd.toLowerCase().includes(focusedValue))
            .slice(0, 25)
            .map(cmd => ({ name: cmd, value: cmd }));
        
        await interaction.respond(filtered.length > 0 ? filtered : RESTRICTABLE_COMMANDS.slice(0, 25).map(cmd => ({ name: cmd, value: cmd })));
    },
    
    async execute(interaction) {
        const { guild, options } = interaction;
        const subcommand = options.getSubcommand();
        
        if (subcommand === 'setup') {
            const role = options.getRole('role');
            
            const settings = getDJSettings(guild.id);
            settings.enabled = true;
            settings.roleId = role.id;
            
            if (saveDJSettings(guild.id, settings)) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.success} **DJ Mode Activated!**`)
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`**DJ Role:** ${role}\n\n${emojis.checkMark} Users with this role can control music\n${emojis.checkMark} Administrators always have DJ access\n\n**Next Steps:**\n${emojis.lightbulb} Use \`/dj restrict skip\` to lock the skip command\n${emojis.lightbulb} Use \`/dj info\` to view your settings`)
                    );
                
                await interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            } else {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.error} Failed to save DJ settings!`)
                    );
                
                await interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }
        }
        
        else if (subcommand === 'restrict') {
            const commandName = options.getString('command_name').toLowerCase();
            const shouldRestrict = options.getBoolean('restricted');
            
            const settings = getDJSettings(guild.id);
            
            if (!settings.enabled) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.error} DJ mode is not enabled! Use \`/dj setup\` first.`)
                    );
                
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }
            
            const isCurrentlyRestricted = settings.restrictedCommands.includes(commandName);
            
            // If trying to restrict but already restricted
            if (shouldRestrict && isCurrentlyRestricted) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.error} Command \`/${commandName}\` is already restricted!`)
                    );
                
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }
            
            // If trying to unrestrict but not restricted
            if (!shouldRestrict && !isCurrentlyRestricted) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.error} Command \`/${commandName}\` is not restricted!`)
                    );
                
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }
            
            // Apply the restriction change
            if (shouldRestrict) {
                settings.restrictedCommands.push(commandName);
            } else {
                settings.restrictedCommands = settings.restrictedCommands.filter(cmd => cmd !== commandName);
            }
            
            if (saveDJSettings(guild.id, settings)) {
                const message = shouldRestrict
                    ? `${emojis.success} **Command Locked!**\n\nOnly DJs and Administrators can now use \`/${commandName}\`\n\n${emojis.lightbulb} Use \`/dj restrict ${commandName} restricted:False\` to unlock it`
                    : `${emojis.success} **Command Unlocked!**\n\nEveryone can now use \`/${commandName}\``;
                
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(message)
                    );
                
                await interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            } else {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.error} Failed to save DJ settings!`)
                    );
                
                await interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }
        }
        
        else if (subcommand === 'reset') {
            if (deleteDJSettings(guild.id)) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.success} **DJ Mode Disabled!**\n\nAll restrictions have been removed. Everyone can now use all music commands!`)
                    );
                
                await interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            } else {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`${emojis.error} Failed to reset DJ settings!`)
                    );
                
                await interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                });
            }
        }
        
        else if (subcommand === 'info') {
            const settings = getDJSettings(guild.id);
            
            if (!settings.enabled) {
                const container = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## ${emojis.crown} DJ Mode Configuration\n\n**Status:** ${emojis.crossMark} Disabled\n\nDJ mode is not active. Everyone can use all music commands.\n\n**Want to enable it?**\n${emojis.lightbulb} Use \`/dj setup @YourDJRole\` to get started!`)
                    );
                
                return interaction.reply({
                    components: [container],
                    flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
                });
            }
            
            const role = guild.roles.cache.get(settings.roleId);
            const roleText = role ? role.toString() : 'Role not found';
            
            const restrictedList = settings.restrictedCommands.length > 0
                ? settings.restrictedCommands.map(cmd => `\`/${cmd}\``).join(', ')
                : 'None';
            
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ${emojis.crown} DJ Mode Configuration`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`**Status:** ${emojis.checkMark} Active\n**DJ Role:** ${roleText}\n**Locked Commands:** ${restrictedList}\n\n**How it works:**\n• Only DJs and Admins can use locked commands\n• Everyone else can use unlocked commands\n\n${emojis.lightbulb} Use \`/dj restrict [command]\` to lock more commands`)
                );
            
            await interaction.reply({
                components: [container],
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2
            });
        }
    },
};
