const { SlashCommandBuilder, ContainerBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, MessageFlags, SeparatorBuilder } = require('discord.js');
const { accent, title, text, clock } = require('../helpers/playerView');

async function show(source, slash) {
    const player = source.client.poru.players.get(source.guild.id);
    const owner = (source.user || source.author).id;
    const sameRoom = member => member.voice.channelId && member.voice.channelId === player?.voiceChannel;
    if (!player || !sameRoom(source.member)) return source.reply({
        content: player ? 'Join my voice channel to manage the queue.' : 'The queue is empty. Join a voice channel and try /play.',
        ...(slash && {flags: MessageFlags.Ephemeral})
    });
    let page = 0, visible;
    const size = 6;
    function render(active = true) {
        const queue = player.queue;
        const pages = Math.max(1, Math.ceil(queue.length / size));
        page = Math.min(pages - 1, Math.max(0, page));
        const start = page * size;
        visible = Array.from(queue).slice(start, start + size);
        const total = queue.reduce((sum,t) => sum + (t.info.length || 0), 0);
        const card = new ContainerBuilder().setAccentColor(accent)
            .addTextDisplayComponents(text(`-# NEXUS   /   QUEUE     •     ${page+1} of ${pages}\n## ${queue.length} upcoming   ·   ${clock(total)}\n` +
                (player.currentTrack ? '**Playing**   ' + title(player.currentTrack.info) : 'Waiting for playback')))
            .addSeparatorComponents(new SeparatorBuilder())
            .addTextDisplayComponents(text(visible.map(({info},i) =>
                `\`${String(start+i+1).padStart(2,'0')}\`   ${title(info)}   ·   ${info.isStream ? 'Live' : clock(info.length)}`
            ).join('\n') || 'Use **/play** to add the next track.'));
        if (active && visible.length) {
            card.addActionRowComponents(new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder().setCustomId('jump').setPlaceholder('Play a track next')
                    .addOptions(visible.map((t,i) => ({label: Array.from((start+i+1)+'. '+t.info.title).slice(0,85).join(''), value: String(i)})))));
        }
        if (active) card.addActionRowComponents(new ActionRowBuilder().addComponents(
            ...['Previous','Next','Clear','Close'].map((name,i) => new ButtonBuilder().setCustomId(name).setLabel(name)
                .setDisabled([page===0,page===pages-1,!queue.length,false][i])
                .setStyle(i===2 ? ButtonStyle.Danger : ButtonStyle.Secondary))));
        return {components:[card],flags:MessageFlags.IsComponentsV2};
    }
    const message = slash ? (await source.reply({...render(), withResponse:true})).resource.message : await source.reply(render());
    const collector = message.createMessageComponentCollector({time:180000});
    collector.on('collect', async i => {
        const deny = content => i.reply({content, flags:MessageFlags.Ephemeral});
        if (i.user.id !== owner) return deny('Use /queue to open your own controls.');
        if (i.customId === 'Close') {
            collector.stop('close');
            await i.deferUpdate();
            return message.delete().catch(() => {});
        }
        if (!sameRoom(i.member) || source.client.poru.players.get(source.guild.id) !== player)
            return deny('Join the active voice channel and reopen /queue.');
        const action = {Clear: 'clear', jump: 'skipto'}[i.customId] || 'queue';
        const denied = require('../helpers/permissionChecker').denial(i, action);
        if (denied) return deny(denied);
        if (i.customId === 'Clear') player.queue.clear();
        if (i.customId === 'Previous') page--;
        if (i.customId === 'Next') page++;
        if (i.customId === 'jump') {
            const index = player.queue.indexOf(visible[Number(i.values[0])]);
            if (index < 0) return deny('That song has left the queue. Reopen /queue.');
            player.queue.unshift(...player.queue.splice(index,1));
            await player.skip();
            page = 0;
        }
        await i.update(render());
        await player.refreshPlayer?.();
    });
    collector.on('end', (_,reason) => {
        if (reason === 'time') message.edit(render(false)).catch(() => {});
    });
}
module.exports = {
    data: new SlashCommandBuilder().setName('queue').setDescription('Browse the queue, jump to a song or clear upcoming tracks'),
    execute: interaction => show(interaction,true),
    executePrefix: message => show(message,false)
};
