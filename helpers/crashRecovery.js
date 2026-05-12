/**
 * Crash Recovery System
 * Handles bot crashes and automatic recovery
 */

const fs = require('fs');
const path = require('path');

const CRASH_LOG_DIR = path.join(__dirname, '../data/crash-logs');
const CRASH_STATE_FILE = path.join(__dirname, '../data/crash-state.json');

// Ensure directories exist
if (!fs.existsSync(CRASH_LOG_DIR)) {
    fs.mkdirSync(CRASH_LOG_DIR, { recursive: true });
}

/**
 * Log crash information
 * @param {Error} error - The error that caused the crash
 * @param {string} origin - Where the error originated
 */
function logCrash(error, origin = 'unknown') {
    try {
        const timestamp = new Date().toISOString();
        const crashData = {
            timestamp,
            origin,
            error: {
                message: error?.message || 'Unknown error',
                stack: error?.stack || 'No stack trace',
                name: error?.name || 'Error'
            },
            process: {
                uptime: process.uptime(),
                memory: process.memoryUsage(),
                pid: process.pid
            }
        };

        // Save crash log
        const logFileName = `crash-${Date.now()}.json`;
        const logFilePath = path.join(CRASH_LOG_DIR, logFileName);
        fs.writeFileSync(logFilePath, JSON.stringify(crashData, null, 2));

        // Update crash state
        const crashState = {
            lastCrash: timestamp,
            crashCount: getCrashCount() + 1,
            lastError: error?.message || 'Unknown error'
        };
        fs.writeFileSync(CRASH_STATE_FILE, JSON.stringify(crashState, null, 2));

        console.error(`\x1b[31m[Crash Recovery]\x1b[0m Crash logged: ${logFileName}`);
    } catch (e) {
        console.error('Failed to log crash:', e);
    }
}

/**
 * Get crash count in the last hour
 * @returns {number} Number of crashes
 */
function getCrashCount() {
    try {
        if (!fs.existsSync(CRASH_STATE_FILE)) return 0;
        
        const data = fs.readFileSync(CRASH_STATE_FILE, 'utf8');
        const state = JSON.parse(data);
        
        const lastCrash = new Date(state.lastCrash);
        const now = new Date();
        const hourAgo = new Date(now - 60 * 60 * 1000);
        
        // Reset count if last crash was more than an hour ago
        if (lastCrash < hourAgo) {
            return 0;
        }
        
        return state.crashCount || 0;
    } catch (e) {
        return 0;
    }
}

/**
 * Check if bot should restart after crash
 * @returns {boolean} True if should restart
 */
function shouldRestart() {
    const crashCount = getCrashCount();
    
    // Don't restart if crashed more than 5 times in an hour
    if (crashCount >= 5) {
        console.error(`\x1b[31m[Crash Recovery]\x1b[0m Too many crashes (${crashCount}), not restarting`);
        return false;
    }
    
    return true;
}

/**
 * Clean up old crash logs (older than 7 days)
 */
function cleanupOldLogs() {
    try {
        if (!fs.existsSync(CRASH_LOG_DIR)) return;
        
        const files = fs.readdirSync(CRASH_LOG_DIR);
        const now = Date.now();
        const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
        let deletedCount = 0;
        
        for (const file of files) {
            const filePath = path.join(CRASH_LOG_DIR, file);
            const stats = fs.statSync(filePath);
            const age = now - stats.mtimeMs;
            
            if (age > maxAge) {
                fs.unlinkSync(filePath);
                deletedCount++;
            }
        }
        
        if (deletedCount > 0) {
            console.log(`\x1b[36m[Crash Recovery]\x1b[0m Cleaned up ${deletedCount} old crash log(s)`);
        }
    } catch (error) {
        console.error('Failed to cleanup old logs:', error);
    }
}

/**
 * Get last crash info
 * @returns {Object|null} Last crash data or null
 */
function getLastCrash() {
    try {
        if (!fs.existsSync(CRASH_STATE_FILE)) return null;
        
        const data = fs.readFileSync(CRASH_STATE_FILE, 'utf8');
        return JSON.parse(data);
    } catch (e) {
        return null;
    }
}

module.exports = {
    logCrash,
    getCrashCount,
    shouldRestart,
    cleanupOldLogs,
    getLastCrash
};
