// client/src/components/UserCursor.jsx
import React from 'react';

const UserCursor = ({ cursor }) => {
    if (!cursor || !cursor.position) return null;

    const cursorStyle = {
        position: 'absolute',
        left: `${cursor.position.x}px`,
        top: `${cursor.position.y}px`,
        transform: 'translate(-50%, -50%)',
        zIndex: 1000,
        pointerEvents: 'none',
    };

    const nameStyle = {
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        color: 'white',
        padding: '2px 6px',
        borderRadius: '4px',
        fontSize: '12px',
        whiteSpace: 'nowrap',
    };

    return (
        <div style={cursorStyle}>
            <span style={{ color: cursor.color || '#007bff', fontSize: '24px' }}>▲</span>
            <span style={nameStyle}>{cursor.username}</span>
        </div>
    );
};

export default UserCursor;