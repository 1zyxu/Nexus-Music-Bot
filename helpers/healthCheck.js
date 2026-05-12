/**
 * Health Check System
 * Monitors bot health and Lavalink connections
 */

/**
 * Check if Lavalink nodes are healthy
 * @param {Object} poru - Poru instance
 * @returns {Object} Health status
 */
function checkLavalinkHealth(poru) {
    if (!poru || !poru.nodes) {
        return {
            healthy: false,
            connectedNodes: 0,
            totalNodes: 0,
            nodes: []
        };
    }

    const nodes = Array.from(poru.nodes.values());
    const connectedNodes = nodes.filter(node => node.isConnected);

    return {
        healthy: connectedNodes.length > 0,
        connectedNodes: connectedNodes.length,
        totalNodes: nodes.length,
        nodes: nodes.map(node => ({
            name: node.name,
            connected: node.isConnected,
            stats: node.stats || null
        }))
    };
}

/**
 * Check if Discord client is healthy
 * @param {Object} client - Discord client
 * @returns {Object} Health status
 */
function checkDiscordHealth(client) {
    if (!client) {
        return {
            healthy: false,
            ready: false,
            ping: -1,
            guilds: 0
        };
    }

    return {
        healthy: client.isReady(),
        ready: client.isReady(),
        ping: client.ws.ping,
        guilds: client.guilds.cache.size,
        uptime: client.uptime
    };
}

/**
 * Check overall bot health
 * @param {Object} client - Discord client with poru
 * @returns {Object} Complete health status
 */
function checkBotHealth(client) {
    const discord = checkDiscordHealth(client);
    const lavalink = checkLavalinkHealth(client.poru);

    return {
        healthy: discord.healthy && lavalink.healthy,
        timestamp: new Date().toISOString(),
        discord,
        lavalink,
        memory: process.memoryUsage(),
        uptime: process.uptime()
    };
}

/**
 * Start health monitoring
 * @param {Object} client - Discord client
 * @param {number} interval - Check interval in ms (default: 60000 = 1 minute)
 */
function startHealthMonitoring(client, interval = 60000) {
    const healthCheckInterval = setInterval(() => {
        const health = checkBotHealth(client);
        
        if (!health.healthy) {
            console.warn(`\x1b[33m[Health Check]\x1b[0m Bot unhealthy - Discord: ${health.discord.healthy}, Lavalink: ${health.lavalink.healthy}`);
            
            // Try to reconnect Lavalink if needed
            if (!health.lavalink.healthy && client.poru) {
                console.log(`\x1b[36m[Health Check]\x1b[0m Attempting to reconnect Lavalink nodes...`);
                health.lavalink.nodes.forEach(node => {
                    if (!node.connected) {
                        const poruNode = Array.from(client.poru.nodes.values()).find(n => n.name === node.name);
                        if (poruNode) {
                            poruNode.connect().catch(err => {
                                console.error(`Failed to reconnect ${node.name}:`, err.message);
                            });
                        }
                    }
                });
            }
        }
    }, interval);

    // Store interval for cleanup
    client._healthCheckInterval = healthCheckInterval;
    
    console.log(`\x1b[36m[Health Check]\x1b[0m Monitoring started (interval: ${interval/1000}s)`);
}

/**
 * Stop health monitoring
 * @param {Object} client - Discord client
 */
function stopHealthMonitoring(client) {
    if (client._healthCheckInterval) {
        clearInterval(client._healthCheckInterval);
        client._healthCheckInterval = null;
        console.log(`\x1b[36m[Health Check]\x1b[0m Monitoring stopped`);
    }
}

module.exports = {
    checkLavalinkHealth,
    checkDiscordHealth,
    checkBotHealth,
    startHealthMonitoring,
    stopHealthMonitoring
};
