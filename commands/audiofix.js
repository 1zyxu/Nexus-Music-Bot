const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const { customFilter } = require('poru');
const emojis = require('../emojis.json');
const { HIFI_EQ, HEADPHONE_SURROUND_EQ } = require('../helpers/audioConstants');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('audiofix')
        .setDescription('Fix audio and apply HiFi headphone surround enhancement'),
    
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
            if (!(player.filters instanceof customFilter)) {
                player.filters = new customFilter(player);
            }

            // 1. Clear all existing filters for clean slate
            if (typeof player.filters.clearFilters === 'function') {
                await player.filters.clearFilters();
            }

            // 2. Apply HiFi Headphone Surround EQ — extended highs, tight bass, wide stereo
            if (typeof player.filters.setEqualizer === 'function') {
                player.filters.setEqualizer(HEADPHONE_SURROUND_EQ);
            }

            // 3. Reset timescale — normal speed/pitch
            if (typeof player.filters.setTimescale === 'function') {
                player.filters.setTimescale({ speed: 1.0, pitch: 1.0, rate: 1.0 });
            }

            // 4. Apply headphone-optimized stereo with natural cross-feed
            if (typeof player.filters.setChannelMix === 'function') {
                player.filters.setChannelMix({
                    leftToLeft:   1.0,
                    leftToRight:  0.05,
                    rightToLeft:  0.05,
                    rightToRight: 1.0,
                });
            }

            // 5. Push all filter changes to Lavalink
            if (typeof player.filters.updateFilters === 'function') {
                await player.filters.updateFilters();
            }

            // 6. Update tracked state
            player._audioMode = 'hifi';
            player._surroundProfile = 'headphone';
            player._voiceMod = 'none';
            player._activeFilters = {};

            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `${emojis.success} **HiFi Audio Enhanced!**\n\n` +
                        `${emojis.dots} Headphone Surround EQ applied (25Hz – 16kHz optimized)\n` +
                        `${emojis.dots} Natural cross-feed stereo — immersive 3D imaging\n` +
                        `${emojis.dots} Extended high-frequency response (4kHz – 16kHz boost)\n` +
                        `${emojis.dots} Deep sub-bass extension (25Hz – 63Hz body)\n` +
                        `${emojis.dots} Volume: \`${player.volume}%\`\n\n` +
                        `-# Best experienced with headphones for full surround effect.\n` +
                        `-# Use \`/audiosettings\` for more audio profiles and voice mods.`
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
                        `${emojis.error} **Failed to apply audio enhancement**\n\n` +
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
