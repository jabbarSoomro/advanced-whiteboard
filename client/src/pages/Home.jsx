// client/src/pages/Home.jsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

function Home() {
    const [roomId, setRoomId] = useState('');
    const navigate = useNavigate();

    const createRoom = () => {
        const newRoomId = Math.random().toString(36).substring(2, 9);
        navigate(`/whiteboard/${newRoomId}`);
    };

    const joinRoom = (e) => {
        e.preventDefault();
        if (roomId.trim()) {
            navigate(`/whiteboard/${roomId}`);
        }
    };

    return (
        <div className="home-container">
            <h1>Collaborative Whiteboard</h1>
            <button onClick={createRoom} className="btn-create">Create New Whiteboard</button>
            <form onSubmit={joinRoom} className="join-form">
                <input
                    type="text"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    placeholder="Enter Room Code"
                />
                <button type="submit">Join</button>
            </form>
        </div>
    );
}

export default Home;