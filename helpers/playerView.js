const { ContainerBuilder, SectionBuilder, ThumbnailBuilder, TextDisplayBuilder, SeparatorBuilder, escapeMarkdown } = require('discord.js');

const accent = 0x8376ff;
const text = content => new TextDisplayBuilder().setContent(content);
function clean(value, limit = 90) {
    return escapeMarkdown(Array.from(String(value || 'Unknown').replace(/\s+/g, ' ').trim())
        .slice(0, limit).join('')).replace(/@/g, '@\u200b').replace(/[<>]/g, '');
}
function clock(ms) {
    const seconds = Math.max(0, Math.floor(ms / 1000) || 0);
    const hours = Math.floor(seconds / 3600);
    const pad = n => String(n).padStart(2, '0');
    return (hours ? hours + ':' + pad(Math.floor(seconds / 60) % 60) : Math.floor(seconds / 60)) + ':' + pad(seconds % 60);
}
function title(info) {
    const label = clean(info.title);
    try {
        const url = new URL(info.uri);
        if (url.protocol === 'https:' && url.href.length <= 240)
            return '[' + label + '](' + url.href.replaceAll('(', '%28').replaceAll(')', '%29') + ')';
    } catch {}
    return label;
}
function duration(ms) {
    const parts = clock(ms).split(':').map(Number);
    const seconds = parts.pop();
    const minutes = parts.pop();
    return [parts.length && parts[0] + 'h', minutes + 'm', seconds + 's'].filter(Boolean).join(' ');
}

function cardWithArt(track, heading, color) {
    const info = track.info;
    const card = new ContainerBuilder();
    if (color) card.setAccentColor(color);
    const body = text(`## ${heading}\n**${title(info)}** by **${clean(info.author)}**`);
    const image = info.artworkUrl || track.pluginInfo?.artworkUrl || info.image || info.thumbnail ||
        (info.sourceName === 'youtube' && info.identifier && 'https://i.ytimg.com/vi/' + info.identifier + '/hqdefault.jpg');
    if (image && image.length < 1024 && /^https:\/\/[^\s]+$/.test(image) && URL.canParse(image)) {
        card.addSectionComponents(new SectionBuilder().addTextDisplayComponents(body)
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(image).setDescription('Cover art')));
    } else card.addTextDisplayComponents(body);
    return card;
}

function by(name) {
    return '`' + String(name || 'Nexus').replace(/[`\r\n]/g, '').slice(0, 40) + '`';
}

function trackAdded(track, position, requester) {
    const info = track.info;
    return cardWithArt(track, 'Track Added').addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(text(`-# Position: \`#${position}\` • Duration: \`${info.isStream ? 'Live' : clock(info.length)}\` • By: ${by(requester)}`));
}

function playlistAdded(count, name) {
    return new ContainerBuilder().setAccentColor(0xbfffa7).addTextDisplayComponents(
        text(`✓ Added **${count}** ${count === 1 ? 'track' : 'tracks'} from **${clean(name)}** to the queue.`));
}

function playerView(player, track = player.currentTrack) {
    const info = track.info;
    const live = info.isStream || !info.length;
    const elapsed = Math.min(info.length || 0, Math.max(0, player.position || 0));
    const step = live ? 0 : Math.round(18 * elapsed / info.length);
    const progress = live ? 'LIVE' : clock(elapsed) + '  ' + '━'.repeat(step) + '●' + '─'.repeat(18-step) + '  ' + clock(info.length);
    const queue = player.queue || [];
    const total = live || queue.some(t => t.info?.isStream) ? 'Live' :
        duration(queue.reduce((ms,t) => ms + (t.info?.length || 0), info.length));
    const requester = info.requester || track.requester;
    const source = info.sourceName === 'ncs' ? ' • [NCS](' + info.labelPage + ')' : '';
    return cardWithArt(track, player.isPaused ? 'Paused' : 'Now Playing')
        .addTextDisplayComponents(text(`-# Duration: \`${live ? 'Live' : duration(info.length)}\` • Requested by: ${by(requester?.username)}${source}`))
        .addSeparatorComponents(new SeparatorBuilder())
        .addTextDisplayComponents(
            text(`-# Volume: \`${player.volume ?? 100}%\` • Queue: \`${queue.length} ${queue.length === 1 ? 'song' : 'songs'}\` • Autoplay: \`${player.autoplayEnabled ? 'On' : 'Off'}\`\n-# Total duration: \`${total}\`\n${progress}`));
}
module.exports = { playerView, trackAdded, playlistAdded, title, clean, accent, text, clock };
