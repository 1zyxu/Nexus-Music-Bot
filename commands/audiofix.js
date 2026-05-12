const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('audiofix')
        .setDescription('Fix audio quality issues and reset to clean sound'),
    
    async execute(interaction) {
        const { member, guild } = interaction;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }

        const player = interaction.client.poru.players.get(guild.id);
        if (!player) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`${emojis.error} No active player found!`)
                );
            return interaction.reply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
            });
        }

        await interaction.deferReply();

        try {
            // Clear all filters
            if (player.filters && typeof player.filters.clearFilters === 'function') {
                await player.filters.clearFilters();
            }
            
            // Apply FLAT EQ — zero gain, zero clipping
            if (player.filters && typeof player.filters.setEqualizer === 'function') {
                player.filters.setEqualizer(Array.from({ length: 15 }, (_, i) => ({ band: i, gain: 0.00 })));
            }

            // Reset timescale to normal
            if (player.filters && typeof player.filters.setTimescale === 'function') {
                player.filters.setTimescale({ speed: 1.0, pitch: 1.0, rate: 1.0 });
            }
            
            if (player.filters && typeof player.filters.updateFilters === 'function') {
                await player.filters.updateFilters();
            }
            
            // Reset volume to safe level
            if (player.volume > 100) player.setVolume(100);
            
            // Clear active filters tracking
            player._activeFilters = {};
            
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.success} **Audio Fixed!**\n\n` +
                        `${emojis.dots} All filters cleared\n` +
                        `${emojis.dots} EQ reset to flat (no clipping)\n` +
                        `${emojis.dots} Timescale normalized\n` +
                        `${emojis.dots} Volume: \`${player.volume}%\`\n\n` +
                        `-# Clean, uncompressed audio restored.`
                    )
                )
                .addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `### ${emojis.connection} Want even higher quality?\n\n` +
                        `The bot already streams at maximum Lavalink quality. For **extra stereo clarity on your end**, patch your Discord client:\n\n` +
                        `${emojis.dots} **Windows** — LOOF-sys Voice Patcher\n` +
                        `${emojis.dots} **Windows / macOS / Linux** — ProdHallow Stereo Patcher\n` +
                        `${emojis.dots} **Vencord mod** — Stereo Plugin\n` +
                        `${emojis.dots} **macOS Swift App** — DiscordStereoPatcher\n\n` +
                        `-# These are client-side patches. Each listener installs on their own machine.`
                    )
                );
            
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        } catch (error) {
            console.error('Audio fix error:', error);
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.error} **Failed to fix audio**\n\n` +
                        `-# Error: ${error.message}`
                    )
                );
            return interaction.editReply({ 
                components: [container], 
                flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 
            });
        }
    },
};
