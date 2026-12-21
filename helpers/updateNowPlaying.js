// Preserve the original message and its button collector across queue changes.
async function recreateNowPlayingMessage(player) {
    await player?.refreshPlayer?.();
}
module.exports = { recreateNowPlayingMessage, updateNowPlayingQueue: recreateNowPlayingMessage };
