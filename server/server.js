// server/server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { Whiteboard, ChatMessage } = require('./models');
const authRoutes = require('./routes/auth');
const config = require('./config');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"],
    },
});

const rooms = {}; // In-memory store for live data

// API to get historical board data
app.get('/api/board/:roomId', async (req, res) => {
    const { roomId } = req.params;
    const board = await Whiteboard.findByPk(roomId);
    res.json(board ? board.drawingData : []);
});

// API to get historical chat messages
app.get('/api/chat/:roomId', async (req, res) => {
    const { roomId } = req.params;
    const messages = await ChatMessage.findAll({ where: { roomId }, order: [['createdAt', 'ASC']] });
    res.json(messages);
});

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    socket.on('joinRoom', async ({ roomId, user }) => {
        socket.join(roomId);

        if (!rooms[roomId]) {
            rooms[roomId] = {
                users: {},
                drawingHistory: (await Whiteboard.findByPk(roomId))?.drawingData || [],
                redoStack: []
            };
        }
        rooms[roomId].users[socket.id] = { id: socket.id, ...user };

        socket.to(roomId).emit('userJoined', rooms[roomId].users[socket.id]);
        socket.emit('roomState', {
            users: rooms[roomId].users,
            drawingHistory: rooms[roomId].drawingHistory
        });
    });

    socket.on('drawing', (data) => {
        const { roomId, object } = data;
        if (rooms[roomId]) {
            rooms[roomId].drawingHistory.push(object);
            rooms[roomId].redoStack = []; // Clear redo stack on new drawing
            socket.to(roomId).emit('drawing', object);
        }
    });

    socket.on('undo', (roomId) => {
        if (rooms[roomId] && rooms[roomId].drawingHistory.length > 0) {
            const lastAction = rooms[roomId].drawingHistory.pop();
            rooms[roomId].redoStack.push(lastAction);
            io.to(roomId).emit('boardStateUpdate', rooms[roomId].drawingHistory);
        }
    });

    socket.on('redo', (roomId) => {
        if (rooms[roomId] && rooms[roomId].redoStack.length > 0) {
            const nextAction = rooms[roomId].redoStack.pop();
            rooms[roomId].drawingHistory.push(nextAction);
            io.to(roomId).emit('boardStateUpdate', rooms[roomId].drawingHistory);
        }
    });

    socket.on('cursorMove', (data) => {
        socket.to(data.roomId).emit('cursorMove', { ...data, socketId: socket.id });
    });

    socket.on('chatMessage', async (data) => {
        const { roomId, content, sender } = data;
        await ChatMessage.create({ roomId, content, sender });
        io.to(roomId).emit('newChatMessage', data);
    });

    socket.on('clearBoard', (roomId) => {
        if (rooms[roomId]) {
            rooms[roomId].drawingHistory = [];
            rooms[roomId].redoStack = [];
            io.to(roomId).emit('boardStateUpdate', []);
        }
    });

    // --- WebRTC Signaling ---
    socket.on('webrtc-signal', (data) => {
        io.to(data.to).emit('webrtc-signal', { ...data, from: socket.id });
    });

    socket.on('disconnect', async () => {
        console.log(`User disconnected: ${socket.id}`);
        for (const roomId in rooms) {
            if (rooms[roomId].users[socket.id]) {
                // Persist final board state on last user disconnect (or periodically)
                if (Object.keys(rooms[roomId].users).length === 1) {
                    await Whiteboard.upsert({
                        roomId,
                        drawingData: rooms[roomId].drawingHistory
                    });
                    delete rooms[roomId]; // Clean up memory
                } else {
                    delete rooms[roomId].users[socket.id];
                }
                io.to(roomId).emit('userLeft', socket.id);
                break;
            }
        }
    });
});

server.listen(config.port, () => {
    console.log(`🚀 Advanced Server running on http://localhost:${config.port}`);
});