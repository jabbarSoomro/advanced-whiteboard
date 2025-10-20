// server/models/Whiteboard.js
module.exports = (sequelize, DataTypes) => {
    const Whiteboard = sequelize.define('Whiteboard', {
        roomId: {
            type: DataTypes.STRING,
            primaryKey: true,
            allowNull: false,
            unique: true,
        },
        drawingData: {
            type: DataTypes.JSON,
            defaultValue: [],
            allowNull: false,
        },
    });
    return Whiteboard;
};