'use client';

import { motion } from 'framer-motion';

interface VoiceInputProps {
    /** Whether the mic is currently recording. */
    isListening: boolean;
    /** Whether audio is being transcribed by STT. */
    isTranscribing: boolean;
    /** Whether TTS audio is currently playing. */
    isSpeaking: boolean;
    /** Current mic RMS level (0–1) for visualisation. */
    audioLevel: number;
    /** Recording duration in seconds. */
    recordingDuration: number;
    /** Whether mic permission was denied. */
    permissionDenied: boolean;
    /** Whether TTS auto-play is enabled. */
    ttsEnabled: boolean;
    /** Toggle callback for TTS auto-play. */
    onToggleTTS: () => void;
    /** Start listening callback. */
    onStartListening: () => void;
    /** Stop listening callback. */
    onStopListening: () => void;
    /** Cancel TTS playback. */
    onCancelPlayback: () => void;
}

export default function VoiceInput({
    isListening,
    isTranscribing,
    isSpeaking,
    audioLevel,
    recordingDuration,
    permissionDenied,
    ttsEnabled,
    onToggleTTS,
    onStartListening,
    onStopListening,
    onCancelPlayback,
}: VoiceInputProps) {
    const formatDuration = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const handleMicClick = () => {
        if (isListening) {
            onStopListening();
        } else {
            onStartListening();
        }
    };

    return (
        <div className="flex items-center gap-2">
            {/* TTS speaker toggle */}
            <button
                onClick={isSpeaking ? onCancelPlayback : onToggleTTS}
                className={`h-9 w-9 rounded-full flex items-center justify-center transition-all duration-200 ${isSpeaking
                        ? 'bg-indigo-500/20 border border-indigo-500 text-indigo-400'
                        : ttsEnabled
                            ? 'bg-zinc-800 border border-zinc-600 text-zinc-300 hover:border-zinc-400'
                            : 'bg-zinc-800/50 border border-zinc-700/50 text-zinc-600 hover:border-zinc-600'
                    }`}
                title={
                    isSpeaking
                        ? 'Apturēt atskaņošanu'
                        : ttsEnabled
                            ? 'Izslēgt balss atbildes'
                            : 'Ieslēgt balss atbildes'
                }
            >
                {isSpeaking ? (
                    /* Speaker with animated waves */
                    <motion.svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        animate={{ scale: [1, 1.1, 1] }}
                        transition={{ duration: 0.6, repeat: Infinity }}
                    >
                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                        <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                    </motion.svg>
                ) : ttsEnabled ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    </svg>
                ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                        <line x1="23" y1="9" x2="17" y2="15" />
                        <line x1="17" y1="9" x2="23" y2="15" />
                    </svg>
                )}
            </button>

            {/* Main mic button */}
            <button
                onClick={handleMicClick}
                disabled={isTranscribing}
                className={`relative h-11 w-11 rounded-full flex items-center justify-center transition-all duration-300 ${isTranscribing
                        ? 'bg-amber-500/20 border-2 border-amber-500 text-amber-400 cursor-wait'
                        : isListening
                            ? 'bg-red-500/20 border-2 border-red-500 text-red-400'
                            : 'bg-zinc-800 border border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'
                    }`}
                title={
                    isTranscribing
                        ? 'Transkribē...'
                        : isListening
                            ? 'Apturēt ierakstu'
                            : 'Sākt balss ierakstu'
                }
            >
                {/* Animated pulse ring while recording */}
                {isListening && (
                    <>
                        <motion.div
                            className="absolute inset-0 rounded-full border-2 border-red-500/50"
                            animate={{ scale: [1, 1.4 + audioLevel * 0.6, 1], opacity: [0.6, 0, 0.6] }}
                            transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                        />
                        <motion.div
                            className="absolute inset-0 rounded-full border border-red-400/30"
                            animate={{ scale: [1, 1.8 + audioLevel * 0.8, 1], opacity: [0.4, 0, 0.4] }}
                            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut', delay: 0.2 }}
                        />
                    </>
                )}

                {/* Transcribing spinner */}
                {isTranscribing && (
                    <motion.div
                        className="absolute inset-0 rounded-full border-2 border-transparent border-t-amber-400"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 0.8, repeat: Infinity, ease: 'linear' }}
                    />
                )}

                {isTranscribing ? (
                    /* Spinner dots */
                    <div className="flex gap-0.5">
                        {[0, 1, 2].map((dot) => (
                            <motion.div
                                key={dot}
                                className="w-1.5 h-1.5 bg-amber-400 rounded-full"
                                animate={{ opacity: [0.3, 1, 0.3] }}
                                transition={{ duration: 0.9, repeat: Infinity, delay: dot * 0.15 }}
                            />
                        ))}
                    </div>
                ) : isListening ? (
                    /* Stop icon */
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                        <rect x="6" y="6" width="12" height="12" rx="2" />
                    </svg>
                ) : (
                    /* Mic icon */
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                        <line x1="12" y1="19" x2="12" y2="22" />
                    </svg>
                )}
            </button>

            {/* Recording indicator */}
            {isListening && (
                <motion.div
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center gap-2"
                >
                    <motion.div
                        className="w-2 h-2 rounded-full bg-red-500"
                        animate={{ opacity: [1, 0.3, 1] }}
                        transition={{ duration: 0.8, repeat: Infinity }}
                    />
                    <span className="text-xs text-red-400 font-mono tabular-nums">
                        {formatDuration(recordingDuration)}
                    </span>
                    {/* Audio level bar */}
                    <div className="w-12 h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                        <motion.div
                            className="h-full bg-red-500 rounded-full"
                            animate={{ width: `${Math.max(5, audioLevel * 100)}%` }}
                            transition={{ duration: 0.1 }}
                        />
                    </div>
                </motion.div>
            )}

            {/* Transcribing label */}
            {isTranscribing && (
                <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-xs text-amber-400"
                >
                    Transkribē...
                </motion.span>
            )}

            {/* Permission denied message */}
            {permissionDenied && (
                <span className="text-xs text-amber-400">
                    Mikrofona atļauja noraidīta
                </span>
            )}
        </div>
    );
}
