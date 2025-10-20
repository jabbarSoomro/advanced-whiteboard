// server/models/ChatMessage.js
module.exports = (sequelize, DataTypes) => {
    const ChatMessage = sequelize.define('ChatMessage', {
        roomId: {
            type: DataTypes.STRING,
            allowNull: false,
        },
        content: {
            type: DataTypes.TEXT,
            allowNull: false,
        },
        sender: {
            type: DataTypes.STRING, // Store username
            allowNull: false,
        },
    });
    return ChatMessage;
};