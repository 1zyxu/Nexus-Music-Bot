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
function playerView(player, track = player.currentTrack) {
    const info = track.info;
    const live = info.isStream || !info.length;
    const elapsed = Math.min(info.length || 0, Math.max(0, player.position || 0));
    const step = live ? 0 : Math.round(15 * elapsed / info.length);
    const progress = live ? '●  LIVE' : clock(elapsed) + '  ' + '━'.repeat(step) + '●' + '─'.repeat(15-step) + '  ' + clock(info.length);
    const card = new ContainerBuilder().setAccentColor(player.isPaused ? 0xf5af52 : accent);
    const body = text(`-# NEXUS   /   ${player.isPaused ? 'PAUSED' : 'NOW PLAYING'}\n### ${title(info)}\n${clean(info.author)}\n\n${progress}`);
    const image = info.artworkUrl || track.pluginInfo?.artworkUrl || info.thumbnail ||
        (info.sourceName === 'youtube' && info.identifier && 'https://i.ytimg.com/vi/' + info.identifier + '/hqdefault.jpg');
    if (image && image.length < 1024 && /^https:\/\/[^\s]+$/.test(image) && URL.canParse(image)) {
        card.addSectionComponents(new SectionBuilder().addTextDisplayComponents(body)
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(image).setDescription('Cover art')));
    } else card.addTextDisplayComponents(body);
    const next = player.queue[0]?.info;
    return card.addSeparatorComponents(new SeparatorBuilder()).addTextDisplayComponents(
        text(`**Up next**   ${next ? clean(next.title, 55) : 'Use \`/play\` to add a track'}\n-# ${player.queue.length} queued   •   ${player.volume ?? 100}% volume   •   Autoplay ${player.autoplayEnabled ? 'on' : 'off'}   •   Requested by ${clean(info.requester?.username || track.requester?.username || 'Nexus', 32)}`));
}
module.exports = { playerView, title, clean, accent, text, clock };
