import { NextRequest, NextResponse } from 'next/server';
import { validateExpression, validateSteps } from '@/lib/sandbox/pyodide';

/**
 * POST /api/math/validate
 *
 * Validates mathematical expressions using SymPy via Pyodide.
 *
 * Body:
 *   { expression: string, expected: string }
 *   OR
 *   { steps: [{ expression: string, expected?: string }] }
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();

        // Step validation mode
        if (body.steps && Array.isArray(body.steps)) {
            const results = await validateSteps(body.steps);
            return NextResponse.json({ stepResults: results });
        }

        // Single expression mode
        const { expression, expected } = body;

        if (!expression || !expected) {
            return NextResponse.json(
                { error: 'Both "expression" and "expected" fields are required.' },
                { status: 400 }
            );
        }

        const result = await validateExpression(expression, expected);
        return NextResponse.json(result);
    } catch (error) {
        console.error('Math validation error:', error);
        return NextResponse.json(
            { error: 'Validation failed. SymPy sandbox may be unavailable.' },
            { status: 500 }
        );
    }
}
