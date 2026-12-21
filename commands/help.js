const { SlashCommandBuilder, ContainerBuilder, ActionRowBuilder, StringSelectMenuBuilder, MessageFlags, SeparatorBuilder } = require('discord.js');
const { accent, text } = require('../helpers/playerView');

const categories = {
    Playback: /^(play|pause|resume|skip|skipto|back|previous|forward|rewind|backward|seek|replay|stop|volume|loop|autoplay|nowplaying)$/,
    Queue: /^(queue|move|shuffle|clear|remove)$/,
    Library: /^(playlist|favorite|lyrics|spotify|grab)/,
    Sound: /^(8d|audio|bass|chipmunk|deep|filter|nightcore|resetfilter|slowed|tremolo|vaporwave|vibrato)/,
    Server: /.*/
};
function guide(client, section = 'Start here', active = true) {
    const groups = Object.fromEntries(Object.keys(categories).map(name => [name, []]));
    for (const {data} of client.commands.values()) {
        const key = Object.keys(categories).find(name => categories[name].test(data.name));
        groups[key].push(`**/${data.name}**   ${data.description}`);
    }
    const card = new ContainerBuilder().setAccentColor(accent)
        .addTextDisplayComponents(text(`-# NEXUS   /   COMMAND GUIDE\n## ${section}`))
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(text(groups[section]?.sort().join('\n') ||
            'Join a voice channel, then type **/play** and enter a song title or YouTube link.\n\n**/nowplaying**   See the track and progress\n**/queue**   Browse upcoming songs\n**/favoriteadd**   Save a song for later\n**/disconnect**   End the session'));
    if (active) card.addActionRowComponents(new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder().setCustomId('nexus_guide').setPlaceholder('Explore commands')
            .addOptions(['Start here', ...Object.keys(groups)].map(name => ({
                label: name, value: name, default: section === name
            })))));
    return { components: [card], flags: MessageFlags.IsComponentsV2 };
}
async function open(source, slash) {
    const payload = guide(source.client);
    const message = slash ? (await source.reply({...payload, flags: payload.flags | MessageFlags.Ephemeral, withResponse:true})).resource.message
        : await source.reply(payload);
    const owner = (source.user || source.author).id;
    let section;
    const collector = message.createMessageComponentCollector({ time: 180000 });
    collector.on('collect', async i => {
        if (owner !== i.user.id) return i.reply({ content: 'Open your own guide with /help.', flags: MessageFlags.Ephemeral });
        section = i.values[0];
        await i.update(guide(source.client, section));
    });
    collector.on('end', () => (slash ? source.editReply(guide(source.client, section, false)) :
        message.edit(guide(source.client, section, false))).catch(() => {}));
}
module.exports = {
    data: new SlashCommandBuilder().setName('help').setDescription('Explore playback, playlists, audio effects and server commands'),
    execute: interaction => open(interaction, true),
    executePrefix: message => open(message, false),
    guide
};
