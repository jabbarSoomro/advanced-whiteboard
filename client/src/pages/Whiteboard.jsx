// client/src/pages/Whiteboard.jsx
import React, { useEffect, useRef, useState, useContext } from 'react';
import { useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import { Canvas, Rect, Circle, Line, IText, PencilBrush, util } from 'fabric';

import { AuthContext } from '../context/AuthContext';
import Toolbar from '../components/Toolbar';
import ScreenshareView from '../components/ScreenshareView';
import Chat from '../components/Chat';
import UserCursor from '../components/UserCursor';

const SERVER_URL = 'http://localhost:5001';
const BACKGROUND_COLOR = '#f8f9fa';

const Whiteboard = () => {
    const { roomId } = useParams();
    const { user } = useContext(AuthContext);
    const canvasRef = useRef(null);
    const fabricRef = useRef(null);
    const socketRef = useRef(null);
    const peerConnections = useRef({});

    // Refs to track current state for event handlers
    const toolRef = useRef('pencil');
    const colorRef = useRef('#000000');
    const lineWidthRef = useRef(5);

    // Shape drawing refs
    const isDrawing = useRef(false);
    const origX = useRef(0);
    const origY = useRef(0);
    const activeShape = useRef(null);

    const [tool, setTool] = useState('pencil');
    const [color, setColor] = useState('#000000');
    const [lineWidth, setLineWidth] = useState(5);
    const [cursors, setCursors] = useState({});
    const [isSharing, setIsSharing] = useState(false);
    const [remoteStreams, setRemoteStreams] = useState({});

    // Debug tool changes
    useEffect(() => {
        console.log('🔧 TOOL CHANGED TO:', tool);
        console.log('🎨 COLOR:', color);
        console.log('📏 LINE WIDTH:', lineWidth);

        // Update refs so event handlers can access current values
        toolRef.current = tool;
        colorRef.current = color;
        lineWidthRef.current = lineWidth;
    }, [tool, color, lineWidth]);

    // --- Main Setup Effect ---
    useEffect(() => {
        if (!canvasRef.current) {
            console.error('❌ Canvas ref not found');
            return;
        }

        console.log('✅ Initializing Fabric Canvas...');

        try {
            const canvas = new Canvas(canvasRef.current, {
                width: window.innerWidth,
                height: window.innerHeight,
                backgroundColor: BACKGROUND_COLOR,
                isDrawingMode: false, // Start with drawing mode off
                selection: false
            });

            canvas.freeDrawingBrush = new PencilBrush(canvas);
            canvas.freeDrawingBrush.width = 5;
            canvas.freeDrawingBrush.color = '#000000';

            fabricRef.current = canvas;
            console.log('✅ Canvas initialized:', canvas);

            const socket = io(SERVER_URL);
            socketRef.current = socket;
            socket.emit('joinRoom', { roomId, user });

            socket.on('roomState', ({ users, drawingHistory }) => {
                loadCanvas(drawingHistory);
            });

            socket.on('userJoined', (newUser) => {
                console.log(`${newUser.username} joined`);
            });

            socket.on('userLeft', (socketId) => {
                setCursors(prev => {
                    const newCursors = { ...prev };
                    delete newCursors[socketId];
                    return newCursors;
                });
                if (peerConnections.current[socketId]) {
                    peerConnections.current[socketId].close();
                    delete peerConnections.current[socketId];
                }
                setRemoteStreams(prev => {
                    const newStreams = {...prev};
                    delete newStreams[socketId];
                    return newStreams;
                });
            });

            socket.on('drawing', (object) => addObjectToCanvas(object));
            socket.on('boardStateUpdate', (history) => loadCanvas(history));
            socket.on('boardCleared', () => {
                if (fabricRef.current) {
                    fabricRef.current.clear();
                    fabricRef.current.backgroundColor = BACKGROUND_COLOR;
                    fabricRef.current.renderAll();
                    console.log('🧹 Canvas cleared from server broadcast');
                }
            });
            socket.on('cursorMove', ({ socketId, ...cursorData }) => {
                setCursors(prev => ({ ...prev, [socketId]: cursorData }));
            });

            socket.on('webrtc-signal', async ({ from, signal }) => {
                let pc = peerConnections.current[from];
                if (!pc) {
                    pc = createPeerConnection(from);
                    peerConnections.current[from] = pc;
                }
                if (signal.sdp) {
                    await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
                    if (signal.sdp.type === 'offer') {
                        const answer = await pc.createAnswer();
                        await pc.setLocalDescription(answer);
                        socket.emit('webrtc-signal', { to: from, signal: { sdp: pc.localDescription } });
                    }
                } else if (signal.candidate) {
                    try {
                        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
                    } catch (e) {
                        console.error('Error adding received ICE candidate', e);
                    }
                }
            });

            // Setup event listeners
            setupCanvasEvents(canvas, socket);

            // Setup keyboard listener for delete
            window.addEventListener('keydown', handleKeyDown);
            window.addEventListener('resize', handleResize);

            return () => {
                socket.disconnect();
                canvas.dispose();
                window.removeEventListener('keydown', handleKeyDown);
                window.removeEventListener('resize', handleResize);
                Object.values(peerConnections.current).forEach(pc => pc.close());
            };
        } catch (error) {
            console.error('❌ Error initializing Fabric canvas:', error);
        }
    }, [roomId, user]);

    // --- Tool Configuration Effect ---
    useEffect(() => {
        const canvas = fabricRef.current;
        if (!canvas) return;

        console.log('⚙️ Configuring canvas for tool:', tool);

        // Clear any active drawing
        if (activeShape.current) {
            canvas.remove(activeShape.current);
            activeShape.current = null;
        }
        isDrawing.current = false;

        // Deselect objects
        canvas.discardActiveObject();

        if (tool === 'pencil') {
            canvas.isDrawingMode = true;
            canvas.selection = false;
            if (canvas.freeDrawingBrush) {
                canvas.freeDrawingBrush.width = parseInt(lineWidth, 10);
                canvas.freeDrawingBrush.color = color;
            }
            console.log('✏️ Pencil mode activated');
        } else if (tool === 'eraser') {
            canvas.isDrawingMode = true;
            canvas.selection = false;
            if (canvas.freeDrawingBrush) {
                canvas.freeDrawingBrush.width = parseInt(lineWidth, 10) * 2;
                canvas.freeDrawingBrush.color = BACKGROUND_COLOR;
            }
            console.log('🧼 Eraser mode activated');
        } else if (tool === 'select') {
            canvas.isDrawingMode = false;
            canvas.selection = true;
            canvas.forEachObject(obj => {
                obj.selectable = true;
                obj.evented = true;
            });
            console.log('↖️ Select mode activated');
        } else {
            // Shape and text tools
            canvas.isDrawingMode = false;
            canvas.selection = false;
            canvas.forEachObject(obj => {
                obj.selectable = false;
                obj.evented = false;
            });
            console.log(`🎨 Shape tool activated: ${tool}`);
        }

        canvas.renderAll();
    }, [tool, color, lineWidth]);

    const setupCanvasEvents = (canvas, socket) => {
        console.log('🔌 Setting up canvas event listeners');

        // MOUSE DOWN
        canvas.on('mouse:down', function(o) {
            const currentTool = toolRef.current;
            const currentColor = colorRef.current;
            const currentLineWidth = lineWidthRef.current;
            const evt = o.e;
            console.log('🖱️ MOUSE DOWN - Tool:', currentTool, 'isDrawingMode:', canvas.isDrawingMode);

            // Alt key panning
            if (evt.altKey) {
                canvas.isDragging = true;
                canvas.lastPosX = evt.clientX;
                canvas.lastPosY = evt.clientY;
                return;
            }

            // Skip if in drawing mode (pencil/eraser)
            if (canvas.isDrawingMode) {
                console.log('✏️ Drawing mode active, skipping manual shape creation');
                return;
            }

            // Skip if in select mode
            if (currentTool === 'select') {
                console.log('↖️ Select mode active');
                return;
            }

            const pointer = canvas.getPointer(evt);
            console.log('📍 Pointer position:', pointer);

            // TEXT TOOL
            if (currentTool === 'text') {
                console.log('📝 Creating text object');
                const text = new IText('Type here', {
                    left: pointer.x,
                    top: pointer.y,
                    fill: currentColor,
                    fontSize: 20,
                    fontFamily: 'Arial'
                });
                canvas.add(text);
                canvas.setActiveObject(text);
                text.enterEditing();
                text.on('editing:exited', function() {
                    socket.emit('drawing', { roomId, object: text.toObject() });
                });
                canvas.renderAll();
                return;
            }

            // SHAPE TOOLS (rect, circle, line)
            if (['rect', 'circle', 'line'].includes(currentTool)) {
                isDrawing.current = true;
                origX.current = pointer.x;
                origY.current = pointer.y;

                console.log(`🎨 Starting ${currentTool} at (${pointer.x}, ${pointer.y})`);

                let shape = null;

                if (currentTool === 'rect') {
                    shape = new Rect({
                        left: pointer.x,
                        top: pointer.y,
                        width: 0,
                        height: 0,
                        fill: 'transparent',
                        stroke: currentColor,
                        strokeWidth: parseInt(currentLineWidth, 10),
                        selectable: false,
                        evented: false
                    });
                    console.log('📦 Rectangle created:', shape);
                } else if (currentTool === 'circle') {
                    shape = new Circle({
                        left: pointer.x,
                        top: pointer.y,
                        radius: 0,
                        fill: 'transparent',
                        stroke: currentColor,
                        strokeWidth: parseInt(currentLineWidth, 10),
                        originX: 'left',
                        originY: 'top',
                        selectable: false,
                        evented: false
                    });
                    console.log('⭕ Circle created:', shape);
                } else if (currentTool === 'line') {
                    shape = new Line([pointer.x, pointer.y, pointer.x, pointer.y], {
                        stroke: currentColor,
                        strokeWidth: parseInt(currentLineWidth, 10),
                        selectable: false,
                        evented: false
                    });
                    console.log('📏 Line created:', shape);
                }

                if (shape) {
                    activeShape.current = shape;
                    canvas.add(shape);
                    console.log('✅ Shape added to canvas, total objects:', canvas.getObjects().length);
                    canvas.renderAll();
                }
            }
        });

        // MOUSE MOVE
        canvas.on('mouse:move', function(o) {
            const currentTool = toolRef.current;
            const evt = o.e;
            const pointer = canvas.getPointer(evt);

            // Emit cursor
            if (socket) {
                socket.emit('cursorMove', { roomId, user, position: pointer });
            }

            // Panning
            if (canvas.isDragging) {
                const vpt = canvas.viewportTransform;
                vpt[4] += evt.clientX - canvas.lastPosX;
                vpt[5] += evt.clientY - canvas.lastPosY;
                canvas.requestRenderAll();
                canvas.lastPosX = evt.clientX;
                canvas.lastPosY = evt.clientY;
                return;
            }

            // Update shape
            if (isDrawing.current && activeShape.current) {
                const shape = activeShape.current;

                if (currentTool === 'rect') {
                    const w = pointer.x - origX.current;
                    const h = pointer.y - origY.current;
                    shape.set({
                        left: w > 0 ? origX.current : pointer.x,
                        top: h > 0 ? origY.current : pointer.y,
                        width: Math.abs(w),
                        height: Math.abs(h)
                    });
                } else if (currentTool === 'circle') {
                    const radius = Math.sqrt(
                        Math.pow(pointer.x - origX.current, 2) +
                        Math.pow(pointer.y - origY.current, 2)
                    );
                    shape.set({ radius: radius });
                } else if (currentTool === 'line') {
                    shape.set({ x2: pointer.x, y2: pointer.y });
                }

                canvas.renderAll();
            }
        });

        // MOUSE UP
        canvas.on('mouse:up', function() {
            const currentTool = toolRef.current;
            console.log('🖱️ MOUSE UP - isDrawing:', isDrawing.current, 'activeShape:', !!activeShape.current);

            // Panning end
            if (canvas.isDragging) {
                canvas.isDragging = false;
                return;
            }

            // Finalize shape
            if (isDrawing.current && activeShape.current) {
                const shape = activeShape.current;
                console.log(`✅ Finalizing ${currentTool}:`, shape.toObject());

                shape.set({
                    selectable: true,
                    evented: true
                });

                socket.emit('drawing', { roomId, object: shape.toObject() });
                console.log('📤 Shape emitted to server');

                activeShape.current = null;
                isDrawing.current = false;
                canvas.renderAll();
            }
        });

        // PATH CREATED (pencil/eraser)
        canvas.on('path:created', function(e) {
            console.log('✏️ Path created');
            socket.emit('drawing', { roomId, object: e.path.toObject() });
        });

        // MOUSE WHEEL (zoom)
        canvas.on('mouse:wheel', function(opt) {
            const delta = opt.e.deltaY;
            let zoom = canvas.getZoom();
            zoom *= 0.999 ** delta;
            if (zoom > 20) zoom = 20;
            if (zoom < 0.01) zoom = 0.01;
            canvas.zoomToPoint({ x: opt.e.offsetX, y: opt.e.offsetY }, zoom);
            opt.e.preventDefault();
            opt.e.stopPropagation();
        });

        console.log('✅ Canvas event listeners set up complete');
    };

    const loadCanvas = (history) => {
        if (fabricRef.current && history) {
            fabricRef.current.loadFromJSON({ objects: history }, () => {
                fabricRef.current.renderAll();
            });
        }
    };

    const addObjectToCanvas = (objData) => {
        if (fabricRef.current && objData) {
            util.enlivenObjects([objData]).then(([obj]) => {
                if (obj) {
                    fabricRef.current.add(obj);
                    fabricRef.current.renderAll();
                }
            });
        }
    };

    const handleResize = () => {
        if (fabricRef.current) {
            fabricRef.current.setDimensions({
                width: window.innerWidth,
                height: window.innerHeight
            });
        }
    };

    const handleKeyDown = (e) => {
        const canvas = fabricRef.current;
        if (!canvas) return;

        // Delete or Backspace key
        if ((e.key === 'Delete' || e.key === 'Backspace') && toolRef.current === 'select') {
            const activeObjects = canvas.getActiveObjects();
            if (activeObjects.length > 0) {
                activeObjects.forEach(obj => {
                    canvas.remove(obj);
                });
                canvas.discardActiveObject();
                canvas.renderAll();

                // Emit board state update
                if (socketRef.current) {
                    const objects = canvas.getObjects().map(obj => obj.toObject());
                    socketRef.current.emit('boardStateUpdate', { roomId, objects });
                }

                console.log('🗑️ Deleted selected objects');
                e.preventDefault();
            }
        }
    };

    const handleAction = (action) => {
        if (action === 'clearBoard') {
            // Clear locally
            if (fabricRef.current) {
                fabricRef.current.clear();
                fabricRef.current.backgroundColor = BACKGROUND_COLOR;
                fabricRef.current.renderAll();
                console.log('🧹 Canvas cleared locally');
            }
            // Emit to server
            if (socketRef.current) {
                socketRef.current.emit('clearBoard', roomId);
            }
        } else {
            // For undo/redo
            if (socketRef.current) {
                socketRef.current.emit(action, roomId);
            }
        }
    };

    const createPeerConnection = (targetSocketId) => {
        const pc = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
        });

        pc.onicecandidate = (event) => {
            if (event.candidate && socketRef.current) {
                socketRef.current.emit('webrtc-signal', {
                    to: targetSocketId,
                    signal: { candidate: event.candidate }
                });
            }
        };

        pc.ontrack = (event) => {
            setRemoteStreams(prev => ({
                ...prev,
                [targetSocketId]: event.streams[0]
            }));
        };

        return pc;
    };

    const toggleScreenshare = async () => {
        if (isSharing) {
            isSharing.getTracks().forEach(track => track.stop());
            setIsSharing(false);
            setRemoteStreams(prev => {
                const newStreams = {...prev};
                delete newStreams['local'];
                return newStreams;
            });
        } else {
            try {
                const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
                setIsSharing(stream);
                setRemoteStreams(prev => ({...prev, 'local': stream}));

                const otherUserSocketIds = Object.keys(cursors).filter(id => id !== socketRef.current.id);

                for (const socketId of otherUserSocketIds) {
                    const pc = createPeerConnection(socketId);
                    stream.getTracks().forEach(track => pc.addTrack(track, stream));
                    peerConnections.current[socketId] = pc;

                    const offer = await pc.createOffer();
                    await pc.setLocalDescription(offer);

                    if (socketRef.current) {
                        socketRef.current.emit('webrtc-signal', {
                            to: socketId,
                            signal: { sdp: pc.localDescription }
                        });
                    }
                }
            } catch (err) {
                console.error("Error sharing screen:", err);
            }
        }
    };

    return (
        <div className="whiteboard-page">
            <Toolbar
                tool={tool}
                setTool={setTool}
                color={color}
                setColor={setColor}
                lineWidth={lineWidth}
                setLineWidth={setLineWidth}
                undo={() => handleAction('undo')}
                redo={() => handleAction('redo')}
                clearCanvas={() => handleAction('clearBoard')}
                toggleScreenshare={toggleScreenshare}
                isSharing={!!isSharing}
            />
            <div style={{
                position: 'fixed',
                top: '70px',
                left: '10px',
                background: 'rgba(0,0,0,0.8)',
                color: 'white',
                padding: '10px',
                borderRadius: '5px',
                fontSize: '12px',
                zIndex: 1000
            }}>
                <div>Current Tool: <strong>{tool}</strong></div>
                <div>Color: <strong>{color}</strong></div>
                <div>Width: <strong>{lineWidth}</strong></div>
            </div>
            {Object.values(cursors).map(c => c && c.id && (
                <UserCursor key={c.id} cursor={c} />
            ))}
            <canvas ref={canvasRef} />
            <div className="stream-views">
                {Object.entries(remoteStreams).map(([id, stream]) => (
                    <ScreenshareView
                        key={id}
                        stream={stream}
                        isLocal={id === 'local'}
                    />
                ))}
            </div>
            {socketRef.current && user && (
                <Chat
                    socket={socketRef.current}
                    roomId={roomId}
                    user={user}
                />
            )}
        </div>
    );
};

export default Whiteboard;