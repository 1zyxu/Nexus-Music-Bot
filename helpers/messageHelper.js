const { ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
const emojis = require('../emojis.json');

/**
 * Create professional error messages
 */
function createErrorMessage(title, description) {
    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `${emojis.error} **${title}**\n\n${description}`
            )
        );
}

/**
 * Create professional success messages
 */
function createSuccessMessage(title, description, footer = null) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `${emojis.success} **${title}**\n\n${description}`
            )
        );
    
    if (footer) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# ${footer}`)
            );
    }
    
    return container;
}

/**
 * Common error messages
 */
const commonErrors = {
    notInVoiceChannel: () => createErrorMessage(
        'Voice Channel Required',
        'You need to be in a voice channel to use this command.'
    ),
    
    noMusicPlaying: () => createErrorMessage(
        'No Music Playing',
        'There is no music currently playing.'
    ),
    
    differentVoiceChannel: () => createErrorMessage(
        'Wrong Voice Channel',
        'You must be in the same voice channel as the bot.'
    ),
    
    noPermission: () => createErrorMessage(
        'Permission Denied',
        'Only the requester, admins, or server managers can control the music.'
    ),
    
    underMaintenance: () => createErrorMessage(
        'Under Maintenance',
        'This command is currently under maintenance and will be available soon.'
    )
};

module.exports = {
    createErrorMessage,
    createSuccessMessage,
    commonErrors
};
