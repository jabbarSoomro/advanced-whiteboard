// server/models/index.js
const { Sequelize, DataTypes } = require('sequelize');
const config = require('../config');

const sequelize = new Sequelize(
    config.db.database,
    config.db.user,
    config.db.password, {
        host: config.db.host,
        dialect: 'mysql',
    }
);

const db = {};
db.Sequelize = Sequelize;
db.sequelize = sequelize;

db.User = require('./User')(sequelize, DataTypes);
db.Whiteboard = require('./Whiteboard')(sequelize, DataTypes);
db.ChatMessage = require('./ChatMessage')(sequelize, DataTypes);

// Associations (Optional but good practice)
// db.User.hasMany(db.ChatMessage);
// db.ChatMessage.belongsTo(db.User);

// Use alter: true in dev to sync schema changes without dropping data
sequelize.sync({ alter: true });

module.exports = db;