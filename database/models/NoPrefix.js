const { DataTypes } = require('sequelize');
const sequelize = require('../sequelize');

const NoPrefix = sequelize.define('NoPrefix', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    userId: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        field: 'user_id'
    },
    enabled: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    }
}, {
    tableName: 'no_prefix',
    timestamps: true,
    indexes: [
        {
            unique: true,
            fields: ['user_id']
        }
    ]
});

// Static method to check if user has no-prefix enabled
NoPrefix.isNoPrefixUser = async function(userId) {
    const record = await this.findOne({
        where: { userId, enabled: true }
    });
    return !!record;
};

module.exports = NoPrefix;
