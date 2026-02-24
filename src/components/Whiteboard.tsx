'use client';

/**
 * Whiteboard — shared drawing canvas for co-op mode.
 *
 * Features: pen/eraser/colors, undo, broadcast clear, grid overlay.
 * Strokes are broadcast via Supabase Realtime.
 */

import { useRef, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { WhiteboardStroke } from '@/lib/coop/useCoopRoom';

interface WhiteboardProps {
    playerColor: string;
    userId: string;
    onStroke: (stroke: WhiteboardStroke) => void;
    onClear?: () => void;
    incomingStroke: WhiteboardStroke | null;
    remoteClear?: boolean;
}

const COLORS = ['#6366f1', '#f43f5e', '#10b981', '#f59e0b', '#8b5cf6'];
const WIDTHS = [2, 4, 6];

export default function Whiteboard({ playerColor, userId, onStroke, onClear, incomingStroke, remoteClear }: WhiteboardProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
    const [color, setColor] = useState(playerColor);
    const [width, setWidth] = useState(3);
    const [showGrid, setShowGrid] = useState(true);
    const isDrawingRef = useRef(false);
    const currentStrokeRef = useRef<{ x: number; y: number }[]>([]);
    const strokeHistoryRef = useRef<WhiteboardStroke[]>([]);

    // Get canvas context
    const getCtx = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        return canvas.getContext('2d');
    }, []);

    // Draw grid overlay
    const drawGrid = useCallback(() => {
        const ctx = getCtx();
        const canvas = canvasRef.current;
        if (!ctx || !canvas || !showGrid) return;

        ctx.save();
        ctx.strokeStyle = 'rgba(63, 63, 70, 0.3)';
        ctx.lineWidth = 0.5;
        const step = 20;

        for (let x = 0; x <= canvas.width; x += step) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
            ctx.stroke();
        }
        for (let y = 0; y <= canvas.height; y += step) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }
        ctx.restore();
    }, [getCtx, showGrid]);

    // Redraw all strokes from history
    const redrawAll = useCallback(() => {
        const ctx = getCtx();
        const canvas = canvasRef.current;
        if (!ctx || !canvas) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawGrid();

        for (const stroke of strokeHistoryRef.current) {
            if (stroke.points.length < 2) continue;
            ctx.beginPath();
            ctx.strokeStyle = stroke.color;
            ctx.lineWidth = stroke.width;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
            for (let i = 1; i < stroke.points.length; i++) {
                ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
            }
            ctx.stroke();
        }
    }, [getCtx, drawGrid]);

    // Draw a stroke on the canvas
    const drawStroke = useCallback((stroke: WhiteboardStroke) => {
        const ctx = getCtx();
        if (!ctx || stroke.points.length < 2) return;

        ctx.beginPath();
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = stroke.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
            ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        ctx.stroke();
    }, [getCtx]);

    // Handle incoming strokes from partner
    useEffect(() => {
        if (incomingStroke && incomingStroke.userId !== userId) {
            strokeHistoryRef.current.push(incomingStroke);
            drawStroke(incomingStroke);
        }
    }, [incomingStroke, userId, drawStroke]);

    // Handle remote clear
    useEffect(() => {
        if (remoteClear) {
            strokeHistoryRef.current = [];
            redrawAll();
        }
    }, [remoteClear, redrawAll]);

    // Canvas size
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = canvas.offsetWidth;
        canvas.height = canvas.offsetHeight;
        drawGrid();
    }, [isOpen, drawGrid]);

    const getPos = (e: React.MouseEvent | React.TouchEvent) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();

        if ('touches' in e) {
            return {
                x: e.touches[0].clientX - rect.left,
                y: e.touches[0].clientY - rect.top,
            };
        }
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
        };
    };

    const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
        isDrawingRef.current = true;
        const pos = getPos(e);
        currentStrokeRef.current = [pos];

        const ctx = getCtx();
        if (!ctx) return;
        ctx.beginPath();
        ctx.strokeStyle = tool === 'eraser' ? '#18181b' : color;
        ctx.lineWidth = tool === 'eraser' ? 20 : width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.moveTo(pos.x, pos.y);
    };

    const draw = (e: React.MouseEvent | React.TouchEvent) => {
        if (!isDrawingRef.current) return;
        const pos = getPos(e);
        currentStrokeRef.current.push(pos);

        const ctx = getCtx();
        if (!ctx) return;
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
    };

    const endDrawing = () => {
        if (!isDrawingRef.current) return;
        isDrawingRef.current = false;

        if (currentStrokeRef.current.length > 1) {
            const stroke: WhiteboardStroke = {
                points: currentStrokeRef.current,
                color: tool === 'eraser' ? '#18181b' : color,
                width: tool === 'eraser' ? 20 : width,
                userId,
            };
            strokeHistoryRef.current.push(stroke);
            onStroke(stroke);
        }
        currentStrokeRef.current = [];
    };

    const handleUndo = () => {
        if (strokeHistoryRef.current.length === 0) return;
        // Remove last stroke drawn by this user
        for (let i = strokeHistoryRef.current.length - 1; i >= 0; i--) {
            if (strokeHistoryRef.current[i].userId === userId) {
                strokeHistoryRef.current.splice(i, 1);
                break;
            }
        }
        redrawAll();
    };

    const clearCanvas = () => {
        strokeHistoryRef.current = [];
        redrawAll();
        onClear?.();
    };

    return (
        <div className="relative">
            {/* Toggle button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`px-3 py-2 rounded-xl text-sm font-medium transition-all flex items-center gap-2 ${isOpen
                    ? 'bg-indigo-600 text-white'
                    : 'bg-zinc-800/50 text-zinc-400 hover:text-zinc-200 border border-zinc-700/50'
                    }`}
            >
                ✏️ {isOpen ? 'Aizvērt tāfeli' : 'Tāfele'}
            </button>

            {/* Whiteboard panel */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-3 overflow-hidden"
                    >
                        <div className="bg-zinc-900/80 backdrop-blur-xl border border-zinc-800/50 rounded-2xl p-3">
                            {/* Toolbar */}
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                                <button
                                    onClick={() => setTool('pen')}
                                    className={`px-2 py-1 rounded-lg text-xs ${tool === 'pen' ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-400'}`}
                                >
                                    ✏️ Zīmulis
                                </button>
                                <button
                                    onClick={() => setTool('eraser')}
                                    className={`px-2 py-1 rounded-lg text-xs ${tool === 'eraser' ? 'bg-indigo-600 text-white' : 'bg-zinc-800 text-zinc-400'}`}
                                >
                                    🧹 Dzēšgumija
                                </button>

                                <div className="w-px h-5 bg-zinc-700 mx-1" />

                                {COLORS.map((c) => (
                                    <button
                                        key={c}
                                        onClick={() => { setColor(c); setTool('pen'); }}
                                        className={`w-5 h-5 rounded-full border-2 transition-transform ${color === c && tool === 'pen' ? 'border-white scale-110' : 'border-zinc-600'
                                            }`}
                                        style={{ backgroundColor: c }}
                                    />
                                ))}

                                <div className="w-px h-5 bg-zinc-700 mx-1" />

                                {WIDTHS.map((w) => (
                                    <button
                                        key={w}
                                        onClick={() => setWidth(w)}
                                        className={`w-6 h-6 rounded-lg flex items-center justify-center ${width === w ? 'bg-zinc-700' : 'bg-zinc-800'
                                            }`}
                                    >
                                        <div
                                            className="rounded-full bg-zinc-300"
                                            style={{ width: w + 2, height: w + 2 }}
                                        />
                                    </button>
                                ))}

                                <div className="w-px h-5 bg-zinc-700 mx-1" />

                                <button
                                    onClick={() => setShowGrid(!showGrid)}
                                    className={`px-2 py-1 rounded-lg text-xs ${showGrid ? 'bg-zinc-700 text-zinc-200' : 'bg-zinc-800 text-zinc-500'}`}
                                    title="Režģis"
                                >
                                    #
                                </button>

                                <button
                                    onClick={handleUndo}
                                    className="px-2 py-1 rounded-lg text-xs bg-zinc-800 text-zinc-400 hover:text-zinc-200 transition-colors"
                                    title="Atsaukt"
                                >
                                    ↩️
                                </button>

                                <button
                                    onClick={clearCanvas}
                                    className="ml-auto px-2 py-1 rounded-lg text-xs bg-zinc-800 text-zinc-400 hover:text-red-400 transition-colors"
                                >
                                    🗑️ Tīrīt
                                </button>
                            </div>

                            {/* Canvas */}
                            <canvas
                                ref={canvasRef}
                                className="w-full h-[300px] bg-zinc-950 rounded-xl cursor-crosshair touch-none"
                                onMouseDown={startDrawing}
                                onMouseMove={draw}
                                onMouseUp={endDrawing}
                                onMouseLeave={endDrawing}
                                onTouchStart={startDrawing}
                                onTouchMove={draw}
                                onTouchEnd={endDrawing}
                            />
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
