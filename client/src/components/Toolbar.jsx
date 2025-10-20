// client/src/components/Toolbar.jsx
import React from 'react';

const Toolbar = ({ tool, setTool, color, setColor, lineWidth, setLineWidth, clearCanvas, toggleScreenshare, isSharing }) => {
    return (
        <div className="toolbar">
            <div className="tool-group">
                <button
                    className={tool === 'select' ? 'active' : ''}
                    onClick={() => setTool('select')}
                    title="Select and move objects"
                >
                    ↖️ Select
                </button>
                <button
                    className={tool === 'pencil' ? 'active' : ''}
                    onClick={() => setTool('pencil')}
                    title="Draw freehand"
                >
                    ✏️ Pencil
                </button>
                <button
                    className={tool === 'eraser' ? 'active' : ''}
                    onClick={() => setTool('eraser')}
                    title="Erase drawing"
                >
                    🧼 Eraser
                </button>
            </div>

            <div className="tool-group">
                <button
                    className={tool === 'rect' ? 'active' : ''}
                    onClick={() => setTool('rect')}
                    title="Draw rectangle"
                >
                    ⬜ Rectangle
                </button>
                <button
                    className={tool === 'circle' ? 'active' : ''}
                    onClick={() => setTool('circle')}
                    title="Draw circle"
                >
                    ⭕ Circle
                </button>
                <button
                    className={tool === 'line' ? 'active' : ''}
                    onClick={() => setTool('line')}
                    title="Draw line"
                >
                    📏 Line
                </button>
                <button
                    className={tool === 'text' ? 'active' : ''}
                    onClick={() => setTool('text')}
                    title="Add text"
                >
                    🔤 Text
                </button>
            </div>

            <div className="tool-group">
                <label htmlFor="color">Color:</label>
                <input
                    type="color"
                    id="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                />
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
                <button
                    onClick={toggleScreenshare}
                    className={isSharing ? 'sharing' : ''}
                >
                    {isSharing ? '⏹️ Stop Sharing' : '🖥️ Share Screen'}
                </button>
            </div>
        </div>
    );
};

export default Toolbar;