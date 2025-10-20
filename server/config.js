// server/config.js
require('dotenv').config(); // Loads environment variables from a .env file into process.env

module.exports = {
    // Database configuration for Sequelize
    db: {
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '', // Replace with your MySQL password
        database: process.env.DB_NAME || 'advanced_whiteboard_db',
        dialect: 'mysql',
    },

    // Server port configuration
    port: process.env.PORT || 5001,

    // JWT secret key for signing authentication tokens
    // It's crucial to set this in your .env file for production
    jwt_secret: process.env.JWT_SECRET || 'your-super-secret-key-that-should-be-changed',
};