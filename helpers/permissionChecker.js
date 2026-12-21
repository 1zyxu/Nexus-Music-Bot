const { PermissionFlagsBits } = require('discord.js');
const { isDJUser } = require('./djSettings');

/**
 * Check if user has permission to control music
 * Checks: DJ role, requester, admin, manage guild
 * @param {Object} interaction - Discord interaction or message
 * @param {Object} player - Music player instance
 * @returns {Object} { allowed: boolean, reason: string }
 */
function checkMusicPermission(interaction, player) {
    const member = interaction.member;
    const guildId = interaction.guild.id;
    const userId = interaction.user?.id || interaction.author?.id;

    // Check if user is administrator
    if (member.permissions.has(PermissionFlagsBits.Administrator)) {
        return { allowed: true, reason: 'Administrator' };
    }

    // Check if user has Manage Guild permission
    if (member.permissions.has(PermissionFlagsBits.ManageGuild)) {
        return { allowed: true, reason: 'Manage Guild' };
    }

    // Check DJ role
    if (!isDJUser(member, guildId)) {
        return { allowed: false, reason: 'DJ role required' };
    }

    // Check if user is the requester of current track
    if (player && player.currentTrack) {
        const requesterId = player.currentTrack.info.requester?.id;
        if (userId === requesterId) {
            return { allowed: true, reason: 'Track requester' };
        }
    }

    // User has DJ role or DJ mode is disabled
    return { allowed: true, reason: 'DJ role' };
}

/**
 * Check if user can use a specific command
 * @param {Object} interaction - Discord interaction or message
 * @param {string} commandName - Command name
 * @returns {Object} { allowed: boolean, reason: string }
 */
function checkCommandPermission(interaction, commandName) {
    const member = interaction.member;
    const guildId = interaction.guild.id;

    // Check if user is administrator (always allowed)
    if (member.permissions.has(PermissionFlagsBits.Administrator)) {
        return { allowed: true, reason: 'Administrator' };
    }

    // Check DJ role for restricted commands
    const { isCommandRestricted } = require('./djSettings');
    if (isCommandRestricted(commandName, guildId)) {
        if (!isDJUser(member, guildId)) {
            return { allowed: false, reason: 'DJ role required for this command' };
        }
    }

    return { allowed: true, reason: 'Allowed' };
}

/**
 * Check if command can be used in current channel
 * @param {string} commandName - Command name
 * @param {string} channelId - Channel ID
 * @param {string} guildId - Guild ID
 * @returns {Object} { allowed: boolean, reason: string }
 */
function checkChannelPermission(commandName, channelId, guildId) {
    const { isChannelAllowed } = require('./djSettings');

    if (!isChannelAllowed(commandName, channelId, guildId)) {
        return { allowed: false, reason: 'Command not allowed in this channel' };
    }

    return { allowed: true, reason: 'Allowed' };
}

module.exports = {
    checkMusicPermission,
    checkCommandPermission,
    checkChannelPermission
};

module.exports.denial = (source, name) => {
    const command = name === 'leave' ? 'disconnect' : name;
    const dj = checkCommandPermission(source, command);
    if (!dj.allowed) return dj.reason;
    const channel = checkChannelPermission(command, source.channelId, source.guild.id);
    return channel.allowed ? null : channel.reason;
};
