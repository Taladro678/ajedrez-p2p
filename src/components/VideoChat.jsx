import { useState, useEffect, useRef } from 'react';
import './VideoChat.css';

export default function VideoChat({
    localStream,
    remoteStream,
    onToggleVideo,
    onToggleAudio,
    onToggleCamera,
    onClose,
    isVideoEnabled,
    isAudioEnabled,
    isMinimized = false,
    onToggleMinimize,
    callType = 'video', // 'video' or 'audio'
    opponentName = 'Oponente'
}) {
    const localVideoRef = useRef(null);
    const remoteVideoRef = useRef(null);

    // Set local video stream
    useEffect(() => {
        if (localVideoRef.current && localStream) {
            localVideoRef.current.srcObject = localStream;
        }
    }, [localStream]);

    // Set remote video stream
    useEffect(() => {
        if (remoteVideoRef.current && remoteStream) {
            remoteVideoRef.current.srcObject = remoteStream;
        }
    }, [remoteStream]);

    const [isLocalFloating, setIsLocalFloating] = useState(true);
    const [position, setPosition] = useState({ x: window.innerWidth - 140, y: 80 });
    const [isDragging, setIsDragging] = useState(false);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const dragRef = useRef(null);

    // Swap main view and PIP
    const toggleMainView = () => {
        setIsLocalFloating(!isLocalFloating);
    };

    const handleStart = (e) => {
        if (isMinimized) return;
        const clientX = e.clientX || e.touches[0].clientX;
        const clientY = e.clientY || e.touches[0].clientY;

        setIsDragging(true);
        const rect = dragRef.current.getBoundingClientRect();
        setDragOffset({
            x: clientX - rect.left,
            y: clientY - rect.top
        });
        e.stopPropagation();
    };

    const handleMove = (e) => {
        if (isDragging) {
            const clientX = e.clientX || e.touches[0].clientX;
            const clientY = e.clientY || e.touches[0].clientY;

            // Constrain within window
            const newX = Math.max(10, Math.min(window.innerWidth - 130, clientX - dragOffset.x));
            const newY = Math.max(10, Math.min(window.innerHeight - 130, clientY - dragOffset.y));

            setPosition({ x: newX, y: newY });
        }
    };

    const handleEnd = () => {
        setIsDragging(false);
    };

    useEffect(() => {
        const handleMouseMove = (e) => handleMove(e);
        const handleTouchMove = (e) => {
            if (isDragging) e.preventDefault();
            handleMove(e);
        };
        const handleUp = () => handleEnd();

        if (isDragging) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleUp);
            window.addEventListener('touchmove', handleTouchMove, { passive: false });
            window.addEventListener('touchend', handleUp);
        }

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleUp);
            window.removeEventListener('touchmove', handleTouchMove);
            window.removeEventListener('touchend', handleUp);
        };
    }, [isDragging, dragOffset]);

    if (isMinimized) {
        return (
            <div className="whatsapp-call-minimized" onClick={onToggleMinimize}>
                <div className="minimized-info">
                    <span className="pulse-dot"></span>
                    <span>Llamada con {opponentName}</span>
                </div>
                <div className="minimized-actions">
                    <button className="mini-hangup" onClick={(e) => { e.stopPropagation(); onClose(); }}>📞</button>
                </div>
            </div>
        );
    }

    const isVideoMode = callType === 'video';

    return (
        <div className={`whatsapp-call-overlay ${!isVideoMode ? 'audio-only' : ''}`}>
            {/* Background / Main View */}
            <div className="main-video-container" onClick={toggleMainView}>
                {isVideoMode ? (
                    remoteStream && isLocalFloating ? (
                        <video ref={remoteVideoRef} autoPlay playsInline className="full-video" />
                    ) : localStream && !isLocalFloating ? (
                        <video ref={localVideoRef} autoPlay playsInline muted className="full-video mirrored" />
                    ) : (
                        <div className="video-placeholder-main">
                            <div className="avatar-big">👤</div>
                            <h3>{opponentName}</h3>
                            <p>{remoteStream ? 'Video pausado' : 'Conectando...'}</p>
                        </div>
                    )
                ) : (
                    <div className="audio-call-ui">
                        <div className="avatar-container">
                            <div className="avatar-glow"></div>
                            <div className="avatar-big">👤</div>
                        </div>
                        <h3>{opponentName}</h3>
                        <p className="call-status">Llamada de voz...</p>
                    </div>
                )}
            </div>

            {/* Floating PIP View */}
            {isVideoMode && (
                <div
                    ref={dragRef}
                    className="pip-video-container"
                    style={{
                        left: position.x,
                        top: position.y,
                        cursor: isDragging ? 'grabbing' : 'grab'
                    }}
                    onMouseDown={handleStart}
                    onTouchStart={handleStart}
                >
                    {isLocalFloating ? (
                        localStream ? (
                            <video ref={localVideoRef} autoPlay playsInline muted className="pip-video mirrored" />
                        ) : (
                            <div className="pip-placeholder">📷</div>
                        )
                    ) : (
                        remoteStream ? (
                            <video ref={remoteVideoRef} autoPlay playsInline className="pip-video" />
                        ) : (
                            <div className="pip-placeholder">👤</div>
                        )
                    )}
                </div>
            )}

            {/* Top Bar */}
            <div className="call-top-bar">
                <button className="top-btn" onClick={onToggleMinimize} title="Minimizar">
                    <span className="icon-down">▼</span>
                </button>
                <div className="call-info-top">
                    <span className="lock-icon">🔒</span>
                    <span>Cifrado de extremo a extremo</span>
                </div>
            </div>

            {/* Bottom Controls */}
            <div className="call-bottom-controls">
                <div className="controls-glass">
                    <button
                        className={`action-btn ${!isAudioEnabled ? 'muted' : ''}`}
                        onClick={onToggleAudio}
                        title={isAudioEnabled ? 'Silenciar' : 'Activar'}
                    >
                        {isAudioEnabled ? '🎤' : '🔇'}
                    </button>

                    {isVideoMode && (
                        <button
                            className={`action-btn ${!isVideoEnabled ? 'camera-off' : ''}`}
                            onClick={onToggleVideo}
                            title={isVideoEnabled ? 'Apagar cámara' : 'Encender cámara'}
                        >
                            {isVideoEnabled ? '📹' : '📵'}
                        </button>
                    )}

                    {isVideoMode && (
                        <button
                            className="action-btn"
                            onClick={onToggleCamera}
                            title="Cambiar cámara"
                        >
                            🔄
                        </button>
                    )}

                    <button className="action-btn hangup" onClick={onClose} title="Colgar">
                        <span className="icon-hangup">📞</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
