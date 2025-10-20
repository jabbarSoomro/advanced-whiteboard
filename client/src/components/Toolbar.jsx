// client/src/components/Toolbar.jsx
import React from 'react';

const Toolbar = ({ tool, setTool, color, setColor, lineWidth, setLineWidth, clearCanvas, toggleScreenshare, isSharing }) => {
    return (
        <div className="toolbar">
            <div className="tool-group">
                <button className={tool === 'pencil' ? 'active' : ''} onClick={() => setTool('pencil')}>✏️ Pencil</button>
                <button className={tool === 'eraser' ? 'active' : ''} onClick={() => setTool('eraser')}>🧼 Eraser</button>
            </div>

            <div className="tool-group">
                <label htmlFor="color">Color:</label>
                <input type="color" id="color" value={color} onChange={(e) => setColor(e.target.value)} />
            </div>

            <div className="tool-group">
                <label htmlFor="width">Width:</label>
                <input
                    type="range"
                    id="width"
                    min="1"
                    max="20"
                    value={lineWidth}
                    onChange={(e) => setLineWidth(parseInt(e.target.value, 10))}
                />
                <span>{lineWidth}</span>
            </div>

            <div className="tool-group actions">
                <button onClick={clearCanvas}>🗑️ Clear All</button>
                <button onClick={toggleScreenshare} className={isSharing ? 'sharing' : ''}>
                    {isSharing ? '⏹️ Stop Sharing' : '🖥️ Share Screen'}
                </button>
            </div>
        </div>
    );
};

export default Toolbar;