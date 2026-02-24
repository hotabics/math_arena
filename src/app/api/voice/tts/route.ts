import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

type TTSVoice = 'alloy' | 'echo' | 'fable' | 'onyx' | 'nova' | 'shimmer';

/**
 * POST /api/voice/tts
 *
 * Accepts JSON { text: string, voice?: string }
 * Returns audio/mpeg stream for direct browser playback.
 */
export async function POST(request: NextRequest) {
    try {
        const apiKey = process.env.OPENAI_API_KEY;
        if (!apiKey) {
            return NextResponse.json(
                { error: 'OPENAI_API_KEY is not configured.' },
                { status: 500 }
            );
        }

        const body = await request.json();
        const { text, voice } = body;

        if (!text || typeof text !== 'string' || text.trim().length === 0) {
            return NextResponse.json(
                { error: 'Text is required for TTS synthesis.' },
                { status: 400 }
            );
        }

        // Cap text length to avoid excessive API costs
        const maxChars = 4096;
        const truncatedText = text.length > maxChars ? text.slice(0, maxChars) : text;

        const client = new OpenAI({ apiKey });
        const model = process.env.OPENAI_TTS_MODEL ?? 'tts-1';
        const selectedVoice: TTSVoice =
            (voice as TTSVoice) ??
            (process.env.OPENAI_TTS_VOICE as TTSVoice) ??
            'nova';

        const response = await client.audio.speech.create({
            model,
            voice: selectedVoice,
            input: truncatedText,
            response_format: 'mp3',
        });

        // Stream the audio back to the client
        const audioBuffer = Buffer.from(await response.arrayBuffer());

        return new NextResponse(audioBuffer, {
            status: 200,
            headers: {
                'Content-Type': 'audio/mpeg',
                'Content-Length': audioBuffer.length.toString(),
                'Cache-Control': 'no-cache',
            },
        });
    } catch (error) {
        console.error('TTS API error:', error);
        const message = error instanceof Error ? error.message : 'TTS synthesis failed.';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
