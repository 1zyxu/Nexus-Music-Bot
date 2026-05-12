const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const { hexToDecimal } = require('../helpers/colorHelper');
const { formatDuration, createProgressBar } = require('../helpers/musicHelpers');
const emojis = require('../emojis.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('nowplaying')
        .setDescription('Show the currently playing song'),

    async execute(interaction) {
        const { client, member, guild } = interaction;
        
        if (!member.voice.channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} You need to be in a voice channel!`));
            return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const player = client.poru.players.get(guild.id);
        
        if (!player || !player.currentTrack) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`${emojis.error} No music is currently playing!`));
            return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const track = player.currentTrack;
        
        // Get source emoji
        const getSourceEmoji = () => {
            const uri = track.info.uri || '';
            if (uri.includes('spotify.com')) return emojis.spotify;
            if (uri.includes('youtube.com') || uri.includes('youtu.be')) return emojis.youtube;
            if (uri.includes('soundcloud.com')) return emojis.soundcloud;
            if (uri.includes('apple.com')) return emojis.apple;
            return emojis.musicNote;
        };
        
        const sourceEmoji = getSourceEmoji();
        const requesterName = track.info.requester?.username || track.info.requester?.tag || 'Unknown';
        const autoplayStatus = player.autoplayEnabled ? 'On' : 'Off';
        
        const container = new ContainerBuilder();
        
        // Header with source emoji
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`### ${sourceEmoji} Now Playing`)
        );
        
        // Main section with title, author, and thumbnail
        const mainSection = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**[${track.info.title}](${track.info.uri})** by **${track.info.author}**`
                )
            );
        
        // Add thumbnail if available
        const artworkUrl = track.info.artworkUrl || track.info.image;
        if (artworkUrl) {
            try {
                mainSection.setThumbnailAccessory(
                    new ThumbnailBuilder()
                        .setDescription(track.info.title || 'Track')
                        .setURL(artworkUrl)
                );
            } catch (e) {
                console.error('Failed to add thumbnail:', e);
            }
        }
        
        container.addSectionComponents(mainSection);
        
        // Info line 1: Duration and Requester
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `-# Duration: \`${formatDuration(track.info.length)}\` • requested by: \`${requesterName}\``
            )
        );
        
        // Info line 2: Volume, Queue, Autoplay
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `-# Volume: \`${player.volume || 100}%\` • Queue: \`${player.queue.length}\` songs • Autoplay: \`${autoplayStatus}\``
            )
        );

        return interaction.reply({ components: [container], flags: MessageFlags.IsPersistent | MessageFlags.IsComponentsV2 });
    },
};

