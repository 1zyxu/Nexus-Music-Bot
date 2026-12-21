// Match official NCS releases by exact YouTube ID. Never accept a caller's URL
// as a file path or an audio download target.
const fs = require('node:fs/promises');
const path = require('node:path');
const { Track } = require('poru');
const directory = 'data/label-audio';
const pending = new Map();

function releaseSlug(info) {
    if (info?.sourceName !== 'youtube' || !/^[\w-]{11}$/.test(info.identifier)) return;
    if (!/\bNCS\b|NoCopyrightSounds/i.test(info.author + ' ' + info.title)) return;
    const name = info.title.split(/\s+[-–—]\s+/)[1]?.split(/[|[(]/)[0];
    const slug = name?.toLowerCase().replaceAll('&', 'and').replace(/[^a-z0-9]/g, '');
    if (slug && slug.length <= 64) return slug;
}

function verifiedRelease(html, slug, id) {
    if (!html.includes('href="https://www.youtube.com/watch?v=' + id + '"')) return;
    for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/g)) {
        const record = JSON.parse(match[1])['@graph']?.find(item => item['@type'] === 'MusicRecording');
        if (!record || record.url !== 'https://ncs.io/' + slug) continue;
        const url = new URL(record.audio.contentUrl);
        if (url.origin === 'https://audio.ncs.io' && !url.username && !url.password &&
            url.pathname.startsWith('/' + slug + '/') && /^\/[\w-]+\/original-[\w-]+\.mp3$/.test(url.pathname))
            return { url, title:record.name, author:record.byArtist.map(a => a.name).join(', '), page:record.url };
    }
}

async function read(url, limit, timeout) {
    const response = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(timeout)});
    if (!response.ok) throw new Error('Label HTTP ' + response.status);
    const chunks = [];
    let bytes = 0;
    for await (const chunk of response.body) {
        bytes += chunk.length;
        if (bytes > limit) throw new Error('Label response too large');
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

async function load(node, slug, id) {
    const html = await read('https://ncs.io/' + slug, 2_000_000, 5000);
    const release = verifiedRelease(html.toString(), slug, id);
    if (!release) return;
    const file = path.posix.join(directory, id + '.mp3');
    await fs.mkdir(directory, { recursive:true, mode:0o700 });
    const stat = await fs.stat(file).catch(() => null);
    if (!stat || Date.now() - stat.mtimeMs > 86400000) {
        const bytes = await read(release.url, 24000000, 25000);
        const tmp = file + '.part';
        await fs.writeFile(tmp, bytes, { mode:0o600 });
        await fs.rename(tmp, file);
    }
    const loaded = await node.rest.get('/v4/loadtracks?identifier=' + encodeURIComponent(file));
    if (loaded?.loadType !== 'track' || loaded.data.info.sourceName !== 'local') return;
    return { data:loaded.data, release };
}

async function labelAudio(track, node) {
    const info = track?.info;
    const slug = releaseSlug(info);
    if (!slug || !node) return track;
    const id = info.identifier;
    try {
        if (!pending.has(id)) pending.set(id, load(node,slug,id).finally(() => pending.delete(id)));
        const result = await pending.get(id);
        if (!result) return track;
        const replacement = new Track(result.data, info.requester);
        replacement.info = {...replacement.info, title:result.release.title, author:result.release.author,
            identifier:id, uri:info.uri, artworkUrl:info.artworkUrl, sourceName:'ncs', labelPage:result.release.page};
        return replacement;
    } catch (error) {
        console.warn('[NCS] Using original provider:', error.message);
        return track;
    }
}

async function cleanCache() {
    const entries = await fs.readdir(directory).catch(() => []);
    for (const name of entries) {
        if (!/^[\w-]{11}\.mp3(\.part)?$/.test(name)) continue;
        const file = path.join(directory,name);
        const stat = await fs.stat(file).catch(() => null);
        if (stat && Date.now() - stat.mtimeMs > 86400000) await fs.unlink(file).catch(() => {});
    }
}
module.exports = { releaseSlug, verifiedRelease, labelAudio, cleanCache };

function videoId(input) {
    try {
        const url = new URL(input);
        if (url.protocol !== 'https:' || url.searchParams.has('list')) return;
        const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) :
            ['www.youtube.com','youtube.com','music.youtube.com','m.youtube.com'].includes(url.hostname)
            && url.pathname === '/watch' && url.searchParams.get('v');
        if (typeof id === 'string' && /^[\w-]{11}$/.test(id)) return id;
    } catch {}
}

// A video may have public metadata even when the plugin can't load a track.
async function preferLabel(result, query, requester, poru) {
    if (!process.env.NEXUS_AUDIO_KEY || result?.loadType === 'playlist') return result;
    const node = [...poru.nodes.values()].find(n => n.isConnected && n.sessionId);
    if (!node) return result;
    const first = result?.tracks?.[0];
    if (first && ['search','track'].includes(result.loadType)) {
        result.tracks[0] = await labelAudio(first, node);
        return result;
    }
    const identifier = videoId(query);
    if (!identifier || first) return result;
    try {
        const uri = 'https://www.youtube.com/watch?v=' + identifier;
        const url = 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(uri);
        const meta = JSON.parse((await read(url, 65536, 5000)).toString());
        const candidate = {info:{identifier, uri, requester, sourceName:'youtube', title:meta.title,
            author:meta.author_name, artworkUrl:meta.thumbnail_url}};
        const track = await labelAudio(candidate, node);
        if (track !== candidate) return {loadType:'track', tracks:[track]};
    } catch {}
    return result;
}
module.exports.videoId = videoId;
module.exports.preferLabel = preferLabel;
