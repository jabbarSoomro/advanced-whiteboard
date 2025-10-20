// client/src/components/ScreenshareView.jsx
import React, { useEffect, useRef } from 'react';

const ScreenshareView = ({ stream }) => {
    const videoRef = useRef(null);

    useEffect(() => {
        if (videoRef.current && stream) {
            videoRef.current.srcObject = stream;
        }
    }, [stream]);

    return (
        <div className="screenshare-view">
            <video ref={videoRef} autoPlay muted playsInline />
        </div>
    );
};

export default ScreenshareView;