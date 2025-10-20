// client/src/pages/Whiteboard.jsx
import React, { useEffect, useRef, useState, useContext } from 'react';
import { useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
// ✅ CORRECT IMPORT FOR FABRIC v6
import { Canvas, Rect, Circle, Line, IText, util } from 'fabric';

import { AuthContext } from '../context/AuthContext';
import Toolbar from '../components/Toolbar';
import ScreenshareView from '../components/ScreenshareView';
import Chat from '../components/Chat';
import UserCursor from '../components/UserCursor';

const SERVER_URL = 'http://localhost:5001';

const Whiteboard = () => {
    const { roomId } = useParams();
    const { user } = useContext(AuthContext);
    const canvasRef = useRef(null);
    const fabricRef = useRef(null);
    const socketRef = useRef(null);
    const peerConnections = useRef({});

    const [tool, setTool] = useState('pencil');
    const [color, setColor] = useState('#000000');
    const [lineWidth, setLineWidth] = useState(5);
    const [cursors, setCursors] = useState({});
    const [isSharing, setIsSharing] = useState(false);
    const [remoteStreams, setRemoteStreams] = useState({});

    // --- Main Setup Effect ---
    useEffect(() => {
        if (!canvasRef.current) {
            console.error('Canvas ref not found');
            return;
        }

        try {
            const canvas = new Canvas(canvasRef.current, {
                width: window.innerWidth,
                height: window.innerHeight,
                backgroundColor: '#f8f9fa',
            });
            fabricRef.current = canvas;

            const socket = io(SERVER_URL);
            socketRef.current = socket;
            socket.emit('joinRoom', { roomId, user });

            // --- Socket Listeners ---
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
            socket.on('cursorMove', ({ socketId, ...cursorData }) => {
                setCursors(prev => ({ ...prev, [socketId]: cursorData }));
            });

            // --- WebRTC Signaling Listener ---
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

            setupFabricListeners(canvas, socket);
            window.addEventListener('resize', handleResize);

            return () => {
                socket.disconnect();
                canvas.dispose();
                window.removeEventListener('resize', handleResize);
                Object.values(peerConnections.current).forEach(pc => pc.close());
            };
        } catch (error) {
            console.error('Error initializing Fabric canvas:', error);
        }
    }, [roomId, user]);

    // --- Tool/Brush Update Effect ---
    useEffect(() => {
        if (!fabricRef.current) return;

        const canvas = fabricRef.current;
        canvas.isDrawingMode = tool === 'pencil' || tool === 'eraser';

        // Check if freeDrawingBrush exists before accessing it
        if (canvas.isDrawingMode && canvas.freeDrawingBrush) {
            canvas.freeDrawingBrush.width = parseInt(lineWidth, 10);
            canvas.freeDrawingBrush.color = tool === 'eraser' ? canvas.backgroundColor : color;
        }
    }, [tool, color, lineWidth]);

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
                }
            });
        }
    };

    const setupFabricListeners = (canvas, socket) => {
        let isDown, origX, origY, shape;

        canvas.on('mouse:down', (o) => {
            isDown = true;
            const pointer = canvas.getPointer(o.e);
            origX = pointer.x;
            origY = pointer.y;

            if (tool === 'text' && !canvas.isDrawingMode) {
                const text = new IText('Type here', {
                    left: origX,
                    top: origY,
                    fill: color,
                    fontSize: 20
                });
                canvas.add(text);
                canvas.setActiveObject(text);
                text.enterEditing();
                text.on('editing:exited', () => {
                    socket.emit('drawing', { roomId, object: text.toObject() });
                });
                setTool('select');
            } else if (['rect', 'circle', 'line'].includes(tool)) {
                canvas.isDrawingMode = false;
                const commonOptions = {
                    left: origX,
                    top: origY,
                    fill: 'transparent',
                    stroke: color,
                    strokeWidth: lineWidth
                };

                switch (tool) {
                    case 'rect':
                        shape = new Rect({ ...commonOptions, width: 0, height: 0 });
                        break;
                    case 'circle':
                        shape = new Circle({ ...commonOptions, radius: 0 });
                        break;
                    case 'line':
                        shape = new Line([origX, origY, origX, origY], {
                            stroke: color,
                            strokeWidth: lineWidth
                        });
                        break;
                    default:
                        break;
                }
                if (shape) {
                    canvas.add(shape);
                }
            }
        });

        canvas.on('mouse:move', (o) => {
            const pointer = canvas.getPointer(o.e);
            socket.emit('cursorMove', { roomId, user, position: pointer });

            if (!isDown || !shape) return;

            switch (tool) {
                case 'rect':
                    const width = Math.abs(origX - pointer.x);
                    const height = Math.abs(origY - pointer.y);
                    shape.set({ width, height });
                    if (origX > pointer.x) shape.set({ left: pointer.x });
                    if (origY > pointer.y) shape.set({ top: pointer.y });
                    break;
                case 'circle':
                    const radius = Math.sqrt(Math.pow(origX - pointer.x, 2) + Math.pow(origY - pointer.y, 2)) / 2;
                    shape.set({ radius });
                    break;
                case 'line':
                    shape.set({ x2: pointer.x, y2: pointer.y });
                    break;
                default:
                    break;
            }
            canvas.renderAll();
        });

        canvas.on('mouse:up', () => {
            isDown = false;
            if (shape) {
                socket.emit('drawing', { roomId, object: shape.toObject() });
                shape = null;
            }
        });

        canvas.on('path:created', ({ path }) => {
            path.set({ stroke: color, strokeWidth: lineWidth });
            socket.emit('drawing', { roomId, object: path.toObject() });
        });

        canvas.on('mouse:wheel', (opt) => {
            const delta = opt.e.deltaY;
            let zoom = canvas.getZoom();
            zoom *= 0.999 ** delta;
            if (zoom > 20) zoom = 20;
            if (zoom < 0.01) zoom = 0.01;
            canvas.zoomToPoint({ x: opt.e.offsetX, y: opt.e.offsetY }, zoom);
            opt.e.preventDefault();
            opt.e.stopPropagation();
        });

        canvas.on('mouse:down', (opt) => {
            if (opt.e.altKey === true) {
                canvas.isDragging = true;
                canvas.selection = false;
                canvas.lastPosX = opt.e.clientX;
                canvas.lastPosY = opt.e.clientY;
            }
        });

        canvas.on('mouse:move', (opt) => {
            if (canvas.isDragging) {
                const vpt = canvas.viewportTransform;
                vpt[4] += opt.e.clientX - canvas.lastPosX;
                vpt[5] += opt.e.clientY - canvas.lastPosY;
                canvas.requestRenderAll();
                canvas.lastPosX = opt.e.clientX;
                canvas.lastPosY = opt.e.clientY;
            }
        });

        canvas.on('mouse:up', () => {
            if (canvas.isDragging) {
                canvas.setViewportTransform(canvas.viewportTransform);
                canvas.isDragging = false;
                canvas.selection = true;
            }
        });
    };

    const handleResize = () => {
        if (fabricRef.current) {
            fabricRef.current.setDimensions({
                width: window.innerWidth,
                height: window.innerHeight
            });
        }
    };

    const handleAction = (action) => {
        if (socketRef.current) {
            socketRef.current.emit(action, roomId);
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