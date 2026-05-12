/**
 * Unified spam detection system for buttons and slash commands
 * Tracks user actions across both interfaces and applies cooldowns
 */

const userActionHistory = new Map();
const userCooldowns = new Map();

const SPAM_THRESHOLD = 3; // 3 actions within time window = spam
const SPAM_WINDOW = 3000; // 3 seconds window
const SPAM_COOLDOWN = 6000; // 6 seconds cooldown for spammers
const NORMAL_COOLDOWN = 1000; // 1 second for normal users

/**
 * Check if user is spamming and apply appropriate cooldown
 * @param {string} userId - Discord user ID
 * @param {string} action - Action type (pause, resume, skip, etc.)
 * @param {Object} player - Music player instance
 * @returns {Object} { allowed: boolean, timeLeft: number, isSpammer: boolean }
 */
function checkSpam(userId, action, player) {
    const now = Date.now();
    const cooldownKey = `${userId}_${action}`;
    
    // Check if user is currently on cooldown
    if (userCooldowns.has(cooldownKey)) {
        const cooldownEnd = userCooldowns.get(cooldownKey);
        if (now < cooldownEnd) {
            const timeLeft = ((cooldownEnd - now) / 1000).toFixed(1);
            const isSpammer = (cooldownEnd - now) > NORMAL_COOLDOWN;
            return { allowed: false, timeLeft, isSpammer };
        } else {
            userCooldowns.delete(cooldownKey);
        }
    }
    
    // Track action history for spam detection
    if (!userActionHistory.has(userId)) {
        userActionHistory.set(userId, []);
    }
    
    const history = userActionHistory.get(userId);
    
    // Clean old actions outside the spam window
    const recentActions = history.filter(timestamp => now - timestamp < SPAM_WINDOW);
    
    // Add current action
    recentActions.push(now);
    userActionHistory.set(userId, recentActions);
    
    // Check if user is spamming
    const isSpamming = recentActions.length >= SPAM_THRESHOLD;
    
    // Apply appropriate cooldown
    const cooldownDuration = isSpamming ? SPAM_COOLDOWN : NORMAL_COOLDOWN;
    const cooldownEnd = now + cooldownDuration;
    userCooldowns.set(cooldownKey, cooldownEnd);
    
    // Clean up cooldown after it expires
    setTimeout(() => {
        userCooldowns.delete(cooldownKey);
    }, cooldownDuration);
    
    // If spamming detected, also set a global cooldown for this user
    if (isSpamming) {
        // Mark user as spammer in player data
        if (player) {
            if (!player._spammers) player._spammers = new Set();
            player._spammers.add(userId);
            
            // Remove from spammer list after cooldown
            setTimeout(() => {
                if (player._spammers) {
                    player._spammers.delete(userId);
                }
            }, SPAM_COOLDOWN);
        }
        
        console.log(`\x1b[33m[Spam Detection]\x1b[0m User ${userId} detected spamming ${action} - 6s cooldown applied`);
    }
    
    return { 
        allowed: true, 
        timeLeft: 0, 
        isSpammer: isSpamming,
        cooldownDuration: cooldownDuration / 1000
    };
}

/**
 * Check if user is currently marked as spammer
 * @param {string} userId - Discord user ID
 * @param {Object} player - Music player instance
 * @returns {boolean}
 */
function isUserSpammer(userId, player) {
    if (!player || !player._spammers) return false;
    return player._spammers.has(userId);
}

/**
 * Clear spam history for a user (useful for cleanup)
 * @param {string} userId - Discord user ID
 */
function clearUserHistory(userId) {
    userActionHistory.delete(userId);
    // Clear all cooldowns for this user
    for (const [key] of userCooldowns) {
        if (key.startsWith(userId)) {
            userCooldowns.delete(key);
        }
    }
}

/**
 * Get spam statistics for debugging
 * @returns {Object}
 */
function getSpamStats() {
    return {
        trackedUsers: userActionHistory.size,
        activeCooldowns: userCooldowns.size,
        spamThreshold: SPAM_THRESHOLD,
        spamWindow: SPAM_WINDOW,
        spamCooldown: SPAM_COOLDOWN,
        normalCooldown: NORMAL_COOLDOWN
    };
}

module.exports = {
    checkSpam,
    isUserSpammer,
    clearUserHistory,
    getSpamStats,
    SPAM_THRESHOLD,
    SPAM_WINDOW,
    SPAM_COOLDOWN,
    NORMAL_COOLDOWN
};
