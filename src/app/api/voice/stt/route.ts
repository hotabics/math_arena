import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

/**
 * POST /api/voice/stt
 *
 * Accepts multipart/form-data with an "audio" file field.
 * Returns { text: string } with the Whisper transcription.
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

        const formData = await request.formData();
        const audioFile = formData.get('audio');

        if (!audioFile || !(audioFile instanceof File)) {
            return NextResponse.json(
                { error: 'Audio file is required. Send as multipart/form-data with field name "audio".' },
                { status: 400 }
            );
        }

        const client = new OpenAI({ apiKey });
        const model = process.env.OPENAI_STT_MODEL ?? 'whisper-1';

        const transcription = await client.audio.transcriptions.create({
            model,
            file: audioFile,
            language: 'lv', // Latvian
            response_format: 'json',
        });

        return NextResponse.json({ text: transcription.text });
    } catch (error) {
        console.error('STT API error:', error);
        const message = error instanceof Error ? error.message : 'STT processing failed.';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
