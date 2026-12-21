const { setTimeout: delay } = require('node:timers/promises');

async function readyNode(poru, timeout = 15000) {
    const deadline = Date.now() + timeout;
    do {
        const node = [...poru.nodes.values()].find(n => n.isConnected && n.sessionId);
        if (node) return node;
        await delay(100);
    } while (Date.now() < deadline);
    throw new Error('Lavalink session did not become ready');
}

async function restore(player, snapshot) {
    await player.setVolume(snapshot.volume ?? 100);
    player.setLoop(snapshot.loop || 'NONE');
    player.autoplayEnabled = !!snapshot.autoplayEnabled;
    const entries = [snapshot.currentTrack, ...(snapshot.queue || [])];
    let resume = false;
    for (const item of entries) {
        if (!item?.uri) continue;
        try {
            const result = await player.poru.resolve({query:item.uri, requester:item.requester});
            let track = result?.tracks?.[0];
            if (track && process.env.NEXUS_AUDIO_KEY)
                track = await require('./labelAudio').labelAudio(track, player.node);
            if (!track) continue;
            player.queue.add(track);
            if (item === snapshot.currentTrack) resume = true;
        } catch (error) {
            console.warn('[Queue] Could not restore a track', error.message);
        }
    }
    if (!player.queue.length) return false;
    await player.play();
    const offset = snapshot.currentTrack?.position;
    if (resume && offset > 0 && offset < player.currentTrack?.info.length && player.currentTrack.info.isSeekable)
        await player.seekTo(offset);
    if (snapshot.isPaused) await player.pause(true);
    return true;
}

function failureMessage(track, event) {
    const source = track?.info?.sourceName;
    const reason = event?.exception?.message || '';
    if (event?.type === 'TrackStuckEvent') return 'The audio stream stopped responding. Try another track.';
    if (source === 'youtube' && /login|sign in|clients failed/i.test(reason))
        return 'YouTube could not stream this result. Try another video or a different source.';
    return 'This track could not be played. Try another link or search term.';
}

module.exports = { readyNode, restore, failureMessage };
