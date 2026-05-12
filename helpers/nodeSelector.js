/**
 * Automatic Node Selection System
 * Selects best Lavalink node based on ping and switches automatically
 */

const axios = require('axios');

class NodeSelector {
    constructor(client) {
        this.client = client;
        this.nodePings = new Map();
        this.pingCheckInterval = null;
        this.switchingInProgress = false;
    }

    /**
     * Start automatic node monitoring
     */
    start() {
        console.log('\x1b[36m[Node Selector]\x1b[0m Starting automatic node monitoring...');
        
        // Check ping immediately
        this.checkAllNodePings();
        
        // Check every 30 seconds
        this.pingCheckInterval = setInterval(() => {
            this.checkAllNodePings();
        }, 30000);
    }

    /**
     * Stop monitoring
     */
    stop() {
        if (this.pingCheckInterval) {
            clearInterval(this.pingCheckInterval);
            this.pingCheckInterval = null;
        }
    }

    /**
     * Check ping for all nodes
     */
    async checkAllNodePings() {
        if (!this.client.poru || !this.client.poru.nodes) return;

        const nodes = Array.from(this.client.poru.nodes.values());
        
        for (const node of nodes) {
            try {
                const ping = await this.measureNodePing(node);
                this.nodePings.set(node.name, {
                    ping,
                    timestamp: Date.now(),
                    isConnected: node.isConnected
                });
            } catch (error) {
                this.nodePings.set(node.name, {
                    ping: 9999,
                    timestamp: Date.now(),
                    isConnected: false,
                    error: error.message
                });
            }
        }

        // Auto-switch to best node if needed
        await this.autoSwitchToBestNode();
    }

    /**
     * Measure ping to a specific node
     */
    async measureNodePing(node) {
        const start = Date.now();
        
        try {
            const protocol = node.secure ? 'https' : 'http';
            const url = `${protocol}://${node.host}:${node.port}/version`;
            
            await axios.get(url, {
                headers: {
                    'Authorization': node.password
                },
                timeout: 5000
            });
            
            return Date.now() - start;
        } catch (error) {
            // If node is unreachable, return high ping
            return 9999;
        }
    }

    /**
     * Get best available node
     */
    getBestNode() {
        if (!this.client.poru || !this.client.poru.nodes) return null;

        const nodes = Array.from(this.client.poru.nodes.values());
        let bestNode = null;
        let lowestPing = Infinity;

        for (const node of nodes) {
            const pingData = this.nodePings.get(node.name);
            
            // Only consider connected nodes
            if (!node.isConnected) continue;
            
            if (pingData && pingData.ping < lowestPing) {
                lowestPing = pingData.ping;
                bestNode = node;
            }
        }

        return bestNode;
    }

    /**
     * Get current active node
     */
    getCurrentNode() {
        if (!this.client.poru || !this.client.poru.nodes) return null;

        const nodes = Array.from(this.client.poru.nodes.values());
        return nodes.find(node => node.isConnected) || null;
    }

    /**
     * Auto-switch to best node if current node is not optimal
     */
    async autoSwitchToBestNode() {
        if (this.switchingInProgress) return;

        const currentNode = this.getCurrentNode();
        const bestNode = this.getBestNode();

        if (!currentNode || !bestNode) return;
        if (currentNode.name === bestNode.name) return;

        const currentPing = this.nodePings.get(currentNode.name)?.ping || 9999;
        const bestPing = this.nodePings.get(bestNode.name)?.ping || 9999;

        // Only switch if best node is significantly better (50ms+ difference)
        if (bestPing < currentPing - 50) {
            console.log(`\x1b[33m[Node Selector]\x1b[0m Switching from ${currentNode.name} (${currentPing}ms) to ${bestNode.name} (${bestPing}ms)`);
            await this.switchToNode(bestNode);
        }
    }

    /**
     * Switch all players to a different node
     */
    async switchToNode(targetNode) {
        if (this.switchingInProgress) {
            console.log('\x1b[33m[Node Selector]\x1b[0m Node switch already in progress, skipping...');
            return;
        }

        this.switchingInProgress = true;

        try {
            if (!this.client.poru || !this.client.poru.players) {
                this.switchingInProgress = false;
                return;
            }

            const players = Array.from(this.client.poru.players.values());
            
            if (players.length === 0) {
                console.log('\x1b[36m[Node Selector]\x1b[0m No active players to switch');
                this.switchingInProgress = false;
                return;
            }

            console.log(`\x1b[36m[Node Selector]\x1b[0m Switching ${players.length} player(s) to ${targetNode.name}...`);

            for (const player of players) {
                try {
                    // Save current state
                    const currentTrack = player.currentTrack;
                    const position = player.position || 0;
                    const isPaused = player.isPaused;
                    const volume = player.volume;
                    const queue = [...player.queue];

                    // Switch node
                    player.node = targetNode;

                    // Restore state
                    if (currentTrack) {
                        player.play(currentTrack);
                        if (position > 0) {
                            player.seekTo(position);
                        }
                        if (isPaused) {
                            player.pause(true);
                        }
                    }

                    player.setVolume(volume);

                } catch (error) {
                    console.error(`\x1b[31m[Node Selector]\x1b[0m Failed to switch player ${player.guildId}:`, error.message);
                }
            }

            console.log(`\x1b[32m[Node Selector]\x1b[0m Successfully switched to ${targetNode.name}`);

        } catch (error) {
            console.error('\x1b[31m[Node Selector]\x1b[0m Node switch error:', error);
        } finally {
            this.switchingInProgress = false;
        }
    }

    /**
     * Get node statistics
     */
    getNodeStats() {
        const stats = [];
        
        if (!this.client.poru || !this.client.poru.nodes) return stats;

        const nodes = Array.from(this.client.poru.nodes.values());
        
        for (const node of nodes) {
            const pingData = this.nodePings.get(node.name);
            stats.push({
                name: node.name,
                host: node.host,
                port: node.port,
                connected: node.isConnected,
                ping: pingData?.ping || 'N/A',
                lastCheck: pingData?.timestamp || null
            });
        }

        return stats.sort((a, b) => {
            if (typeof a.ping === 'number' && typeof b.ping === 'number') {
                return a.ping - b.ping;
            }
            return 0;
        });
    }

    /**
     * Force switch to specific node by name
     */
    async forceSwitchToNode(nodeName) {
        if (!this.client.poru || !this.client.poru.nodes) {
            throw new Error('Poru not initialized');
        }

        const targetNode = Array.from(this.client.poru.nodes.values())
            .find(n => n.name === nodeName);

        if (!targetNode) {
            throw new Error(`Node "${nodeName}" not found`);
        }

        if (!targetNode.isConnected) {
            throw new Error(`Node "${nodeName}" is not connected`);
        }

        await this.switchToNode(targetNode);
        return targetNode;
    }
}

module.exports = { NodeSelector };
