const { Sequelize } = require('sequelize');
const path = require('path');

// Initialize Sequelize with SQLite
const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: path.join(__dirname, 'nexus.db'),
    logging: false,
    timezone: global.nexus?.db?.timezone || '+00:00'
});

module.exports = sequelize;
