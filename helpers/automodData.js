const fs = require('fs');
const path = require('path');

const dataDir = path.join(__dirname, '..', 'data', 'automod');

// Ensure data directory exists
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

/**
 * Save custom keywords for a guild
 * @param {string} guildId - Guild ID
 * @param {Array<string>} customKeywords - Custom keywords added by user
 * @param {string} ruleName - Name of the rule
 */
function saveCustomKeywords(guildId, customKeywords, ruleName) {
    const filePath = path.join(dataDir, `${guildId}.json`);
    
    let data = {};
    if (fs.existsSync(filePath)) {
        try {
            data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        } catch (error) {
            console.error(`[AutoMod Data] Failed to read ${guildId}.json:`, error.message);
            data = {};
        }
    }

    // Store custom keywords with timestamp
    data.customKeywords = customKeywords;
    data.ruleName = ruleName;
    data.lastUpdated = new Date().toISOString();
    data.usingOfficialBadwords = ruleName === 'Official Badwords List';

    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (error) {
        console.error(`[AutoMod Data] Failed to save ${guildId}.json:`, error.message);
    }
}

/**
 * Get custom keywords for a guild
 * @param {string} guildId - Guild ID
 * @returns {Object} - { customKeywords: [], ruleName: '', usingOfficialBadwords: false }
 */
function getCustomKeywords(guildId) {
    const filePath = path.join(dataDir, `${guildId}.json`);
    
    if (!fs.existsSync(filePath)) {
        return { customKeywords: [], ruleName: '', usingOfficialBadwords: false };
    }

    try {
        const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        return {
            customKeywords: data.customKeywords || [],
            ruleName: data.ruleName || '',
            usingOfficialBadwords: data.usingOfficialBadwords || false
        };
    } catch (error) {
        console.error(`[AutoMod Data] Failed to read ${guildId}.json:`, error.message);
        return { customKeywords: [], ruleName: '', usingOfficialBadwords: false };
    }
}

/**
 * Merge official badwords with custom keywords
 * @param {Array<string>} officialBadwords - Words from badwords.txt
 * @param {Array<string>} customKeywords - Custom words added by user
 * @returns {Array<string>} - Merged and deduplicated array
 */
function mergeKeywords(officialBadwords, customKeywords) {
    const merged = new Set([...officialBadwords, ...customKeywords]);
    return Array.from(merged);
}

/**
 * Delete custom keywords for a guild
 * @param {string} guildId - Guild ID
 */
function deleteCustomKeywords(guildId) {
    const filePath = path.join(dataDir, `${guildId}.json`);
    
    if (fs.existsSync(filePath)) {
        try {
            fs.unlinkSync(filePath);
        } catch (error) {
            console.error(`[AutoMod Data] Failed to delete ${guildId}.json:`, error.message);
        }
    }
}

/**
 * Get all guilds with custom keywords
 * @returns {Array<string>} - Array of guild IDs
 */
function getAllGuildsWithData() {
    if (!fs.existsSync(dataDir)) {
        return [];
    }

    try {
        const files = fs.readdirSync(dataDir);
        return files
            .filter(file => file.endsWith('.json'))
            .map(file => file.replace('.json', ''));
    } catch (error) {
        console.error('[AutoMod Data] Failed to read data directory:', error.message);
        return [];
    }
}

module.exports = {
    saveCustomKeywords,
    getCustomKeywords,
    mergeKeywords,
    deleteCustomKeywords,
    getAllGuildsWithData
};
