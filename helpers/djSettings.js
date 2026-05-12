const fs = require('fs');
const path = require('path');

const DJ_SETTINGS_DIR = path.join(__dirname, '../data/dj');
const COMMAND_RESTRICTIONS_DIR = path.join(__dirname, '../data/restrictions');

// Ensure directories exist
if (!fs.existsSync(DJ_SETTINGS_DIR)) {
    fs.mkdirSync(DJ_SETTINGS_DIR, { recursive: true });
}

if (!fs.existsSync(COMMAND_RESTRICTIONS_DIR)) {
    fs.mkdirSync(COMMAND_RESTRICTIONS_DIR, { recursive: true });
}

function getDJSettings(guildId) {
    const filePath = path.join(DJ_SETTINGS_DIR, `${guildId}.json`);
    
    if (!fs.existsSync(filePath)) {
        return {
            enabled: false,
            roleId: null,
            restrictedCommands: []
        };
    }
    
    try {
        const data = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error(`\x1b[31m[DJ Settings]\x1b[0m Error reading settings for guild ${guildId}:`, error.message);
        return {
            enabled: false,
            roleId: null,
            restrictedCommands: []
        };
    }
}

function saveDJSettings(guildId, settings) {
    const filePath = path.join(DJ_SETTINGS_DIR, `${guildId}.json`);
    
    try {
        fs.writeFileSync(filePath, JSON.stringify(settings, null, 2));
        return true;
    } catch (error) {
        console.error(`\x1b[31m[DJ Settings]\x1b[0m Error saving settings for guild ${guildId}:`, error.message);
        return false;
    }
}

function deleteDJSettings(guildId) {
    const filePath = path.join(DJ_SETTINGS_DIR, `${guildId}.json`);
    
    try {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        return true;
    } catch (error) {
        console.error(`\x1b[31m[DJ Settings]\x1b[0m Error deleting settings for guild ${guildId}:`, error.message);
        return false;
    }
}

function getCommandRestrictions(guildId) {
    const filePath = path.join(COMMAND_RESTRICTIONS_DIR, `${guildId}.json`);
    
    if (!fs.existsSync(filePath)) {
        return {};
    }
    
    try {
        const data = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error(`\x1b[31m[DJ Settings]\x1b[0m Error reading command restrictions for guild ${guildId}:`, error.message);
        return {};
    }
}

function saveCommandRestrictions(guildId, restrictions) {
    const filePath = path.join(COMMAND_RESTRICTIONS_DIR, `${guildId}.json`);
    
    try {
        fs.writeFileSync(filePath, JSON.stringify(restrictions, null, 2));
        return true;
    } catch (error) {
        console.error(`\x1b[31m[DJ Settings]\x1b[0m Error saving command restrictions for guild ${guildId}:`, error.message);
        return false;
    }
}

function isDJUser(member, guildId) {
    const settings = getDJSettings(guildId);
    
    if (!settings.enabled) {
        return true; // DJ mode disabled, everyone can use commands
    }
    
    // Check if user has administrator permission
    if (member.permissions.has('Administrator')) {
        return true;
    }
    
    // Check if user has the DJ role
    if (settings.roleId && member.roles.cache.has(settings.roleId)) {
        return true;
    }
    
    return false;
}

function isCommandRestricted(commandName, guildId) {
    const settings = getDJSettings(guildId);
    return settings.restrictedCommands.includes(commandName);
}

function isChannelAllowed(commandName, channelId, guildId) {
    const restrictions = getCommandRestrictions(guildId);
    
    if (!restrictions[commandName]) {
        return true; // No restriction for this command
    }
    
    return restrictions[commandName].includes(channelId);
}

module.exports = {
    getDJSettings,
    saveDJSettings,
    deleteDJSettings,
    getCommandRestrictions,
    saveCommandRestrictions,
    isDJUser,
    isCommandRestricted,
    isChannelAllowed
};
