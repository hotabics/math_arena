/**
 * Pyodide Sandbox — Singleton SymPy Executor
 *
 * Lazy-loads Pyodide + SymPy once, then reuses for all validation calls.
 * Runs entirely server-side in Node.js via the `pyodide` npm package.
 */

import type { PyodideInterface } from 'pyodide';

let pyodideInstance: PyodideInterface | null = null;
let loadingPromise: Promise<PyodideInterface> | null = null;

/**
 * Get or create the Pyodide instance (lazy singleton).
 * First call takes ~3s + SymPy download; subsequent calls are instant.
 */
export async function getPyodide(): Promise<PyodideInterface> {
    if (pyodideInstance) return pyodideInstance;

    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
        const { loadPyodide } = await import('pyodide');
        const pyodide = await loadPyodide({
            // Pyodide will fetch packages from CDN by default
        });

        // Pre-load SymPy
        await pyodide.loadPackage('sympy');

        pyodideInstance = pyodide;
        return pyodide;
    })();

    return loadingPromise;
}

export interface StepValidation {
    expression: string;
    isCorrect: boolean;
    simplified: string;
    explanation: string;
}

/**
 * Validate a mathematical expression against an expected answer using SymPy.
 */
export async function validateExpression(
    expression: string,
    expected: string
): Promise<{ isEquivalent: boolean; simplifiedResult: string }> {
    const pyodide = await getPyodide();

    const code = `
import json
from sympy import *
from sympy.parsing.sympy_parser import parse_expr, standard_transformations, implicit_multiplication_application, convert_xor

transformations = standard_transformations + (implicit_multiplication_application, convert_xor)

try:
    expr = parse_expr(${JSON.stringify(expression)}, transformations=transformations)
    expected = parse_expr(${JSON.stringify(expected)}, transformations=transformations)
    is_equiv = simplify(expr - expected) == 0
    simplified = str(simplify(expr))
    json.dumps({"isEquivalent": is_equiv, "simplifiedResult": simplified})
except Exception as e:
    json.dumps({"isEquivalent": False, "simplifiedResult": str(e)})
`;

    try {
        const result = pyodide.runPython(code);
        return JSON.parse(result);
    } catch {
        return { isEquivalent: false, simplifiedResult: 'Validation error' };
    }
}

/**
 * Validate an array of algebraic steps.
 * Each step is checked for correctness against the expected progression.
 */
export async function validateSteps(
    steps: { expression: string; expected?: string }[]
): Promise<StepValidation[]> {
    const pyodide = await getPyodide();

    const stepsJson = JSON.stringify(steps);

    const code = `
import json
from sympy import *
from sympy.parsing.sympy_parser import parse_expr, standard_transformations, implicit_multiplication_application, convert_xor

transformations = standard_transformations + (implicit_multiplication_application, convert_xor)

steps = json.loads('''${stepsJson}''')
results = []

for step in steps:
    try:
        expr = parse_expr(step["expression"], transformations=transformations)
        simplified = str(simplify(expr))
        
        if step.get("expected"):
            expected = parse_expr(step["expected"], transformations=transformations)
            is_correct = simplify(expr - expected) == 0
            explanation = "Correct" if is_correct else f"Expected {step['expected']}, got {simplified}"
        else:
            is_correct = True
            explanation = "Expression parsed successfully"
        
        results.append({
            "expression": step["expression"],
            "isCorrect": bool(is_correct),
            "simplified": simplified,
            "explanation": explanation
        })
    except Exception as e:
        results.append({
            "expression": step["expression"],
            "isCorrect": False,
            "simplified": "",
            "explanation": f"Parse error: {str(e)}"
        })

json.dumps(results)
`;

    try {
        const result = pyodide.runPython(code);
        return JSON.parse(result);
    } catch {
        return steps.map((s) => ({
            expression: s.expression,
            isCorrect: false,
            simplified: '',
            explanation: 'Sandbox execution error',
        }));
    }
}
