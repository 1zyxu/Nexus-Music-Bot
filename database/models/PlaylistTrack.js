const { DataTypes } = require('sequelize');
const sequelize = require('../sequelize');

const PlaylistTrack = sequelize.define('PlaylistTrack', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    playlistId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'playlist_id',
        references: {
            model: 'playlists',
            key: 'id'
        },
        onDelete: 'CASCADE'
    },
    identifier: {
        type: DataTypes.STRING,
        allowNull: false
    },
    title: {
        type: DataTypes.STRING,
        allowNull: false
    },
    author: {
        type: DataTypes.STRING,
        allowNull: true
    },
    length: {
        type: DataTypes.BIGINT,
        allowNull: true
    },
    uri: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    position: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    }
}, {
    tableName: 'playlist_tracks',
    timestamps: true,
    indexes: [
        {
            fields: ['playlist_id']
        },
        {
            fields: ['playlist_id', 'position']
        }
    ]
});

module.exports = PlaylistTrack;
