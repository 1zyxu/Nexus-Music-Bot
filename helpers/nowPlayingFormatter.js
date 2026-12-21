// Shared rendering entry point for integrations that import the old module.
const { playerView, trackAdded, playlistAdded } = require('./playerView');
module.exports = { playerView, trackAdded, playlistAdded };
