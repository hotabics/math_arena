'use client';

import { useMemo } from 'react';
import katex from 'katex';

interface MathRendererProps {
    /** Text that may contain LaTeX delimiters ($...$ or $$...$$) */
    content: string;
    className?: string;
}

interface Segment {
    type: 'text' | 'inline-math' | 'display-math';
    content: string;
}

/**
 * Parse text into segments of plain text and LaTeX math.
 * Supports $...$ for inline and $$...$$ for display math.
 */
function parseSegments(text: string): Segment[] {
    const segments: Segment[] = [];
    // Match $$...$$ (display) first, then $...$ (inline)
    const regex = /\$\$([\s\S]*?)\$\$|\$((?!\$)(.*?)(?<!\$))\$/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
        // Add text before this match
        if (match.index > lastIndex) {
            segments.push({ type: 'text', content: text.slice(lastIndex, match.index) });
        }

        if (match[1] !== undefined) {
            // Display math: $$...$$
            segments.push({ type: 'display-math', content: match[1].trim() });
        } else if (match[2] !== undefined) {
            // Inline math: $...$
            segments.push({ type: 'inline-math', content: match[2].trim() });
        }

        lastIndex = match.index + match[0].length;
    }

    // Add remaining text
    if (lastIndex < text.length) {
        segments.push({ type: 'text', content: text.slice(lastIndex) });
    }

    return segments;
}

/**
 * Render a single LaTeX expression to HTML using KaTeX.
 */
function renderKatex(latex: string, displayMode: boolean): string {
    try {
        return katex.renderToString(latex, {
            displayMode,
            throwOnError: false,
            strict: false,
            trust: true,
        });
    } catch {
        return `<code class="text-red-400">${latex}</code>`;
    }
}

export default function MathRenderer({ content, className = '' }: MathRendererProps) {
    const renderedSegments = useMemo(() => {
        const segments = parseSegments(content);

        return segments.map((seg, i) => {
            if (seg.type === 'text') {
                return { key: i, html: null, text: seg.content };
            }

            const displayMode = seg.type === 'display-math';
            const html = renderKatex(seg.content, displayMode);
            return { key: i, html, text: null, displayMode };
        });
    }, [content]);

    return (
        <span className={className}>
            {renderedSegments.map((seg) => {
                if (seg.text !== null) {
                    return <span key={seg.key}>{seg.text}</span>;
                }
                if (seg.html) {
                    return (
                        <span
                            key={seg.key}
                            className={seg.displayMode ? 'block my-2 text-center' : 'inline'}
                            dangerouslySetInnerHTML={{ __html: seg.html }}
                        />
                    );
                }
                return null;
            })}
        </span>
    );
}
