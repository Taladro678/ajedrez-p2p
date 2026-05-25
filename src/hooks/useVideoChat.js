import { useState, useEffect, useRef, useCallback } from 'react';

export function useVideoChat(conn, isConnected, callType) {
    const [localStream, setLocalStream] = useState(null);
    const [remoteStream, setRemoteStream] = useState(null);
    const [isVideoEnabled, setIsVideoEnabled] = useState(true);
    const [isAudioEnabled, setIsAudioEnabled] = useState(true);
    const [videoError, setVideoError] = useState(null);
    const [isInitializing, setIsInitializing] = useState(false);
    const callRef = useRef(null);

    const [isFrontCamera, setIsFrontCamera] = useState(true);

    // Initialize media (camera and microphone)
    const initializeMedia = useCallback(async (isFront = true) => {
        if (isInitializing) return;

        setIsInitializing(true);
        setVideoError(null);

        try {
            // Stop existing tracks if re-initializing for camera flip
            if (localStream) {
                localStream.getTracks().forEach(track => track.stop());
            }

            const constraints = {
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            };

            // Only request video if it is explicitly a video call
            if (callType === 'video') {
                constraints.video = {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    facingMode: isFront ? 'user' : 'environment'
                };
            } else {
                constraints.video = false;
            }

            const stream = await navigator.mediaDevices.getUserMedia(constraints);

            setLocalStream(stream);
            setIsInitializing(false);

            // If there's an active call, replace the tracks
            if (callRef.current && callRef.current.peerConnection) {
                const senders = callRef.current.peerConnection.getSenders();
                const videoTrack = stream.getVideoTracks()[0];
                const audioTrack = stream.getAudioTracks()[0];

                if (videoTrack) {
                    const videoSender = senders.find(s => s.track && s.track.kind === 'video');
                    if (videoSender) videoSender.replaceTrack(videoTrack);
                }
                if (audioTrack) {
                    const audioSender = senders.find(s => s.track && s.track.kind === 'audio');
                    if (audioSender) audioSender.replaceTrack(audioTrack);
                }
            }

            return stream;
        } catch (error) {
            console.error('Error accessing media devices:', error);
            setVideoError(error.name === 'NotAllowedError'
                ? 'Permisos de cámara/micrófono denegados'
                : 'No se pudo acceder a la cámara/micrófono');
            setIsInitializing(false);
            return null;
        }
    }, [isInitializing, localStream, callType]);

    const toggleCamera = useCallback(() => {
        const nextFront = !isFrontCamera;
        setIsFrontCamera(nextFront);
        initializeMedia(nextFront);
    }, [isFrontCamera, initializeMedia]);

    // Toggle video track
    const toggleVideo = useCallback(() => {
        if (localStream) {
            const videoTrack = localStream.getVideoTracks()[0];
            if (videoTrack) {
                videoTrack.enabled = !videoTrack.enabled;
                setIsVideoEnabled(videoTrack.enabled);
            }
        }
    }, [localStream]);

    // Toggle audio track
    const toggleAudio = useCallback(() => {
        if (localStream) {
            const audioTrack = localStream.getAudioTracks()[0];
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled;
                setIsAudioEnabled(audioTrack.enabled);
            }
        }
    }, [localStream]);

    // Cleanup streams
    const cleanup = useCallback(() => {
        if (localStream) {
            localStream.getTracks().forEach(track => track.stop());
            setLocalStream(null);
        }
        if (remoteStream) {
            remoteStream.getTracks().forEach(track => track.stop());
            setRemoteStream(null);
        }
        if (callRef.current) {
            callRef.current.close();
            callRef.current = null;
        }
    }, [localStream, remoteStream]);

    // Initialize media when connected
    useEffect(() => {
        if (isConnected && !localStream) {
            initializeMedia();
        }
    }, [isConnected, localStream, initializeMedia]);

    // Handle incoming and outgoing calls via PeerJS
    useEffect(() => {
        if (!conn || !localStream || !conn.peer) return;

        const remotePeerId = conn.peer;

        // Make a call with local stream
        if (window.peerInstance && window.peerInstance.call) {
            const call = window.peerInstance.call(remotePeerId, localStream);
            callRef.current = call;

            call.on('stream', (stream) => {
                console.log('Received remote stream');
                setRemoteStream(stream);
            });

            call.on('close', () => {
                console.log('Call closed');
                setRemoteStream(null);
            });

            call.on('error', (err) => {
                console.error('Call error:', err);
            });
        }

        // Answer incoming calls
        if (window.peerInstance && window.peerInstance.on) {
            const handleIncomingCall = (call) => {
                console.log('Answering incoming call');
                call.answer(localStream);
                callRef.current = call;

                call.on('stream', (stream) => {
                    console.log('Received remote stream from incoming call');
                    setRemoteStream(stream);
                });

                call.on('close', () => {
                    console.log('Incoming call closed');
                    setRemoteStream(null);
                });
            };

            window.peerInstance.on('call', handleIncomingCall);

            return () => {
                if (window.peerInstance && window.peerInstance.off) {
                    window.peerInstance.off('call', handleIncomingCall);
                }
            };
        }
    }, [conn, localStream]);

    // Cleanup on unmount or disconnect
    useEffect(() => {
        return () => {
            cleanup();
        };
    }, [cleanup]);

    return {
        localStream,
        remoteStream,
        isVideoEnabled,
        isAudioEnabled,
        videoError,
        isInitializing,
        toggleVideo,
        toggleAudio,
        toggleCamera,
        initializeMedia,
        cleanup
    };
}
