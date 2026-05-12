const sequelize = require('../sequelize');

// Import models
const Favorite = require('./Favorite');
const Playlist = require('./Playlist');
const PlaylistTrack = require('./PlaylistTrack');
const NoPrefix = require('./NoPrefix');

// Define associations
Playlist.hasMany(PlaylistTrack, {
    foreignKey: 'playlistId',
    as: 'tracks',
    onDelete: 'CASCADE'
});

PlaylistTrack.belongsTo(Playlist, {
    foreignKey: 'playlistId',
    as: 'playlist'
});

// Sync database
sequelize.sync({ alter: false })
    .then(() => {
        // Database synced successfully
    })
    .catch((error) => {
        console.error('Database sync error:', error);
    });

// Export all models
module.exports = {
    sequelize,
    Favorite,
    Playlist,
    PlaylistTrack,
    NoPrefix
};
