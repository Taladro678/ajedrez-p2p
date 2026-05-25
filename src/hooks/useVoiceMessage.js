// Hook personalizado para mensajes de voz
import { useState, useRef } from 'react';

export function useVoiceMessage() {
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const mediaRecorderRef = useRef(null);
    const audioChunksRef = useRef([]);
    const timerRef = useRef(null);

    const startRecording = async () => {
        if (isRecording) return false;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);

            mediaRecorderRef.current = mediaRecorder;
            audioChunksRef.current = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    audioChunksRef.current.push(e.data);
                }
            };

            mediaRecorder.start();
            setIsRecording(true);
            setRecordingTime(0);

            // Timer
            if (timerRef.current) clearInterval(timerRef.current);
            timerRef.current = setInterval(() => {
                setRecordingTime(t => t + 1);
            }, 1000);

            return true;
        } catch (err) {
            console.error('Error accessing microphone:', err);
            // Don't alert here to avoid multiple alerts if click is fast
            setIsRecording(false);
            return false;
        }
    };

    const stopRecording = () => {
        return new Promise((resolve) => {
            // Wait a bit if it was just started to ensure mediaRecorder is ready
            const attemptStop = (retries = 5) => {
                if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') {
                    if (retries > 0 && isRecording) {
                        setTimeout(() => attemptStop(retries - 1), 100);
                        return;
                    }
                    clearInterval(timerRef.current);
                    setIsRecording(false);
                    setRecordingTime(0);
                    resolve(null);
                    return;
                }

                mediaRecorderRef.current.onstop = () => {
                    const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });

                    // Stop all tracks
                    if (mediaRecorderRef.current && mediaRecorderRef.current.stream) {
                        mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
                    }

                    clearInterval(timerRef.current);
                    setIsRecording(false);
                    setRecordingTime(0);

                    resolve(audioBlob);
                };

                try {
                    mediaRecorderRef.current.stop();
                } catch (e) {
                    console.error("Error stopping MediaRecorder:", e);
                    clearInterval(timerRef.current);
                    setIsRecording(false);
                    resolve(null);
                }
            };

            attemptStop();
        });
    };

    const cancelRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            if (mediaRecorderRef.current.stream) {
                mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
            }
            clearInterval(timerRef.current);
            setIsRecording(false);
            setRecordingTime(0);
        }
    };

    return {
        isRecording,
        recordingTime,
        startRecording,
        stopRecording,
        cancelRecording
    };
}
