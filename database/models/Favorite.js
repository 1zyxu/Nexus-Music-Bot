const { DataTypes } = require('sequelize');
const sequelize = require('../sequelize');

const Favorite = sequelize.define('Favorite', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    userId: {
        type: DataTypes.STRING,
        allowNull: false,
        field: 'user_id'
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
    }
}, {
    tableName: 'favorites',
    timestamps: true,
    indexes: [
        {
            fields: ['user_id']
        },
        {
            unique: true,
            fields: ['user_id', 'identifier']
        }
    ]
});

module.exports = Favorite;
