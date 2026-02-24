'use client';

import { useState, useRef, useCallback, useEffect } from 'react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UseVoiceChatOptions {
    /** RMS threshold below which we consider silence (0–1). Default 0.01. */
    silenceThreshold?: number;
    /** How many ms of continuous silence before auto-stop. Default 1500 ms. */
    silenceDurationMs?: number;
    /** Preferred MIME for MediaRecorder. */
    mimeType?: string;
}

export interface UseVoiceChatReturn {
    /** Microphone is capturing. */
    isListening: boolean;
    /** Audio is being sent to STT. */
    isTranscribing: boolean;
    /** TTS audio is playing. */
    isSpeaking: boolean;
    /** Whether the browser supports voice features. */
    isSupported: boolean;
    /** Whether mic permission was denied. */
    permissionDenied: boolean;
    /** Last transcribed text from STT. */
    transcript: string | null;
    /** Recording duration in seconds. */
    recordingDuration: number;
    /** Current RMS level (0–1) for visualisation. */
    audioLevel: number;

    /** Begin listening with VAD-based auto-stop. */
    startListening: () => Promise<void>;
    /** Manually stop listening. */
    stopListening: () => void;
    /** Send text to TTS and play it. */
    playTTS: (text: string) => Promise<void>;
    /** Cancel any in-progress TTS playback. */
    cancelPlayback: () => void;
    /** Reset transcript to null. */
    clearTranscript: () => void;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useVoiceChat(options: UseVoiceChatOptions = {}): UseVoiceChatReturn {
    const {
        silenceThreshold = 0.01,
        silenceDurationMs = 1500,
        mimeType: preferredMime,
    } = options;

    // ---- state ----
    const [isListening, setIsListening] = useState(false);
    const [isTranscribing, setIsTranscribing] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [permissionDenied, setPermissionDenied] = useState(false);
    const [transcript, setTranscript] = useState<string | null>(null);
    const [recordingDuration, setRecordingDuration] = useState(0);
    const [audioLevel, setAudioLevel] = useState(0);

    // ---- refs ----
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const chunksRef = useRef<Blob[]>([]);
    const streamRef = useRef<MediaStream | null>(null);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const vadFrameRef = useRef<number | null>(null);
    const silenceStartRef = useRef<number | null>(null);
    const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
    const ttsUrlRef = useRef<string | null>(null);

    // ---- derived ----
    const isSupported =
        typeof window !== 'undefined' &&
        !!navigator.mediaDevices?.getUserMedia &&
        typeof MediaRecorder !== 'undefined';

    // ---- cleanup ----
    const cleanup = useCallback(() => {
        if (vadFrameRef.current !== null) {
            cancelAnimationFrame(vadFrameRef.current);
            vadFrameRef.current = null;
        }
        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
        if (audioContextRef.current) {
            audioContextRef.current.close().catch(() => { });
            audioContextRef.current = null;
        }
        analyserRef.current = null;
        silenceStartRef.current = null;
        setAudioLevel(0);
    }, []);

    useEffect(() => {
        return () => {
            cleanup();
            cancelPlayback();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // ---- STT request ----
    const transcribe = useCallback(async (blob: Blob) => {
        setIsTranscribing(true);
        try {
            const formData = new FormData();
            formData.append('audio', blob, 'recording.webm');

            const res = await fetch('/api/voice/stt', {
                method: 'POST',
                body: formData,
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error ?? 'STT request failed.');
            }

            const data = await res.json();
            if (data.text && data.text.trim().length > 0) {
                setTranscript(data.text.trim());
            }
        } catch (err) {
            console.error('STT error:', err);
        } finally {
            setIsTranscribing(false);
        }
    }, []);

    // ---- VAD loop ----
    const startVADLoop = useCallback(() => {
        const analyser = analyserRef.current;
        if (!analyser) return;

        const dataArray = new Float32Array(analyser.fftSize);

        const tick = () => {
            analyser.getFloatTimeDomainData(dataArray);

            // Compute RMS
            let sumSq = 0;
            for (let i = 0; i < dataArray.length; i++) {
                sumSq += dataArray[i] * dataArray[i];
            }
            const rms = Math.sqrt(sumSq / dataArray.length);
            setAudioLevel(Math.min(1, rms * 5)); // scale for UI

            if (rms < silenceThreshold) {
                if (silenceStartRef.current === null) {
                    silenceStartRef.current = Date.now();
                } else if (Date.now() - silenceStartRef.current >= silenceDurationMs) {
                    // Silence exceeded threshold → auto-stop
                    stopListeningInternal();
                    return;
                }
            } else {
                silenceStartRef.current = null;
            }

            vadFrameRef.current = requestAnimationFrame(tick);
        };

        vadFrameRef.current = requestAnimationFrame(tick);
    }, [silenceThreshold, silenceDurationMs]);

    // ---- stop (internal — called from VAD or manual) ----
    const stopListeningInternal = useCallback(() => {
        const recorder = mediaRecorderRef.current;
        if (recorder && recorder.state !== 'inactive') {
            recorder.stop();
        }
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setIsListening(false);
        cleanup();
    }, [cleanup]);

    // ---- public: startListening ----
    const startListening = useCallback(async () => {
        if (!isSupported) return;
        setPermissionDenied(false);
        setTranscript(null);

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            // Set up AudioContext + AnalyserNode for VAD
            const audioCtx = new AudioContext();
            const source = audioCtx.createMediaStreamSource(stream);
            const analyser = audioCtx.createAnalyser();
            analyser.fftSize = 2048;
            source.connect(analyser);
            audioContextRef.current = audioCtx;
            analyserRef.current = analyser;

            // Determine MIME type
            const mime =
                preferredMime ??
                (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
                    ? 'audio/webm;codecs=opus'
                    : MediaRecorder.isTypeSupported('audio/webm')
                        ? 'audio/webm'
                        : 'audio/mp4');

            const recorder = new MediaRecorder(stream, { mimeType: mime });
            mediaRecorderRef.current = recorder;
            chunksRef.current = [];

            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunksRef.current.push(e.data);
            };

            recorder.onstop = () => {
                const blob = new Blob(chunksRef.current, { type: mime });
                if (blob.size > 0) {
                    transcribe(blob);
                }
            };

            recorder.start(250); // collect data every 250ms for smoother VAD
            setIsListening(true);
            setRecordingDuration(0);
            silenceStartRef.current = null;

            // Duration timer
            timerRef.current = setInterval(() => {
                setRecordingDuration((prev) => prev + 1);
            }, 1000);

            // Start VAD loop
            startVADLoop();
        } catch {
            setPermissionDenied(true);
        }
    }, [isSupported, preferredMime, transcribe, startVADLoop]);

    // ---- public: stopListening (manual) ----
    const stopListening = useCallback(() => {
        stopListeningInternal();
    }, [stopListeningInternal]);

    // ---- public: playTTS ----
    const playTTS = useCallback(async (text: string) => {
        cancelPlayback();
        setIsSpeaking(true);

        try {
            const res = await fetch('/api/voice/tts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text }),
            });

            if (!res.ok) {
                throw new Error('TTS request failed.');
            }

            const arrayBuf = await res.arrayBuffer();
            const blob = new Blob([arrayBuf], { type: 'audio/mpeg' });
            const url = URL.createObjectURL(blob);
            ttsUrlRef.current = url;

            const audio = new Audio(url);
            ttsAudioRef.current = audio;

            audio.onended = () => {
                setIsSpeaking(false);
                URL.revokeObjectURL(url);
                ttsUrlRef.current = null;
            };

            audio.onerror = () => {
                setIsSpeaking(false);
                URL.revokeObjectURL(url);
                ttsUrlRef.current = null;
            };

            await audio.play();
        } catch (err) {
            console.error('TTS playback error:', err);
            setIsSpeaking(false);
        }
    }, []);

    // ---- public: cancelPlayback ----
    const cancelPlayback = useCallback(() => {
        if (ttsAudioRef.current) {
            ttsAudioRef.current.pause();
            ttsAudioRef.current.currentTime = 0;
            ttsAudioRef.current = null;
        }
        if (ttsUrlRef.current) {
            URL.revokeObjectURL(ttsUrlRef.current);
            ttsUrlRef.current = null;
        }
        setIsSpeaking(false);
    }, []);

    // ---- public: clearTranscript ----
    const clearTranscript = useCallback(() => {
        setTranscript(null);
    }, []);

    return {
        isListening,
        isTranscribing,
        isSpeaking,
        isSupported,
        permissionDenied,
        transcript,
        recordingDuration,
        audioLevel,
        startListening,
        stopListening,
        playTTS,
        cancelPlayback,
        clearTranscript,
    };
}
