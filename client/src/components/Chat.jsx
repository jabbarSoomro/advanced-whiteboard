// client/src/components/Chat.jsx

import React, { useState, useEffect, useRef } from 'react';

const Chat = ({ socket, roomId, user }) => {
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const messagesEndRef = useRef(null);

    useEffect(() => {
        // ADD THIS GUARD CLAUSE
        if (!socket) return; // Don't do anything if the socket isn't ready yet

        // Fetch historical messages
        fetch(`http://localhost:5001/api/chat/${roomId}`)
            .then(res => res.json())
            .then(data => setMessages(data));

        const messageListener = (message) => {
            setMessages((prevMessages) => [...prevMessages, message]);
        };
        socket.on('newChatMessage', messageListener);

        // The return function will also be protected by the guard clause
        return () => socket.off('newChatMessage', messageListener);
    }, [socket, roomId]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSendMessage = (e) => {
        e.preventDefault();
        if (newMessage.trim()) {
            const messageData = {
                roomId,
                content: newMessage,
                sender: user.username,
            };
            socket.emit('chatMessage', messageData);
            setNewMessage('');
        }
    };

    return (
        <div className="chat-container">
            <div className="chat-messages">
                {messages.map((msg, index) => (
                    <div key={index} className={`chat-message ${msg.sender === user.username ? 'own' : ''}`}>
                        <strong>{msg.sender}:</strong> {msg.content}
                    </div>
                ))}
                <div ref={messagesEndRef} />
            </div>
            <form onSubmit={handleSendMessage} className="chat-input-form">
                <input
                    type="text"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Type a message..."
                />
                <button type="submit">Send</button>
            </form>
        </div>
    );
};

export default Chat;