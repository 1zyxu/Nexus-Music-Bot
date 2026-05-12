const fs = require('fs');
const path = require('path');
const { getCustomKeywords, mergeKeywords } = require('./automodData');

let watcherInitialized = false;
let lastFileContent = '';

/**
 * Initialize the badwords.txt file watcher
 * @param {Client} client - Discord client instance
 */
function initBadwordsWatcher(client) {
    if (watcherInitialized) {
        console.log('\x1b[33m[Badwords Watcher]\x1b[0m Already initialized');
        return;
    }

    const badwordsPath = path.join(__dirname, '..', 'badwords.txt');

    // Check if file exists
    if (!fs.existsSync(badwordsPath)) {
        console.log('\x1b[31m[Badwords Watcher]\x1b[0m badwords.txt not found, watcher disabled');
        return;
    }

    // Read initial content
    try {
        lastFileContent = fs.readFileSync(badwordsPath, 'utf-8');
        console.log('\x1b[32m[Badwords Watcher]\x1b[0m Initialized successfully');
    } catch (error) {
        console.error('\x1b[31m[Badwords Watcher]\x1b[0m Failed to read initial content:', error.message);
        return;
    }

    // Watch for file changes
    fs.watch(badwordsPath, async (eventType, filename) => {
        if (eventType === 'change') {
            try {
                // Small delay to ensure file write is complete
                await new Promise(resolve => setTimeout(resolve, 500));

                const newContent = fs.readFileSync(badwordsPath, 'utf-8');

                // Check if content actually changed
                if (newContent === lastFileContent) {
                    return;
                }

                lastFileContent = newContent;
                const keywords = newContent.split('\n')
                    .map(w => w.trim())
                    .filter(w => w.length > 0 && !w.startsWith('#'));

                console.log(`\x1b[36m[Badwords Watcher]\x1b[0m File updated! Total words: ${keywords.length}`);

                // Update all servers with official badwords rules
                await updateAllServers(client, keywords);

            } catch (error) {
                console.error('\x1b[31m[Badwords Watcher]\x1b[0m Error processing file change:', error.message);
            }
        }
    });

    watcherInitialized = true;
}

/**
 * Update AutoMod rules in all servers that use the official badwords list
 * @param {Client} client - Discord client instance
 * @param {Array<string>} officialKeywords - Array of keywords from badwords.txt
 */
async function updateAllServers(client, officialKeywords) {
    let updatedCount = 0;
    let errorCount = 0;

    console.log(`\x1b[36m[Badwords Watcher]\x1b[0m Updating AutoMod rules in ${client.guilds.cache.size} servers...`);

    for (const [guildId, guild] of client.guilds.cache) {
        try {
            // Fetch all AutoMod rules for this guild
            const rules = await guild.autoModerationRules.fetch();

            // Find rules that match the official badwords list pattern
            const badwordsRule = rules.find(rule => 
                rule.name === 'Official Badwords List' || 
                rule.name.includes('Badwords') ||
                rule.name.includes('badwords')
            );

            if (badwordsRule) {
                // Get custom keywords for this guild
                const { customKeywords } = getCustomKeywords(guildId);
                
                // Merge official badwords with custom keywords
                const mergedKeywords = mergeKeywords(officialKeywords, customKeywords);

                // Update the rule with merged keywords
                await guild.autoModerationRules.edit(badwordsRule.id, {
                    triggerMetadata: { keywordFilter: mergedKeywords }
                });

                updatedCount++;
                const customCount = customKeywords.length;
                const totalCount = mergedKeywords.length;
                console.log(`\x1b[32m[Badwords Watcher]\x1b[0m Updated ${guild.name} (${totalCount} words: ${officialKeywords.length} official + ${customCount} custom)`);
            }

        } catch (error) {
            errorCount++;
            console.error(`\x1b[31m[Badwords Watcher]\x1b[0m Failed to update ${guild.name}:`, error.message);
        }
    }

    console.log(`\x1b[36m[Badwords Watcher]\x1b[0m Update complete! Updated: ${updatedCount} | Errors: ${errorCount}`);
}

/**
 * Manually trigger an update of all servers
 * @param {Client} client - Discord client instance
 */
async function manualUpdate(client) {
    const badwordsPath = path.join(__dirname, '..', 'badwords.txt');

    if (!fs.existsSync(badwordsPath)) {
        throw new Error('badwords.txt not found');
    }

    const content = fs.readFileSync(badwordsPath, 'utf-8');
    const keywords = content.split('\n')
        .map(w => w.trim())
        .filter(w => w.length > 0 && !w.startsWith('#'));

    await updateAllServers(client, keywords);
}

module.exports = {
    initBadwordsWatcher,
    manualUpdate
};
