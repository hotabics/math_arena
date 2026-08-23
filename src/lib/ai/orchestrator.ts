/**
 * AI Orchestrator
 * 
 * Routes user input through the multi-agent pipeline:
 * 1. User message → Plato (evaluation)
 * 2. Plato evaluation → decides Socrates or Sophist response
 * 3. Selected agent generates response
 * 4. (Optional) Stratagem card effects modify agent behavior
 */

import OpenAI from 'openai';
import { AgentType, getPromptForAgent, type GradeBand } from './prompts';
import { BossScenario } from './scenarios';
import { type CardEffect, getCardPromptInjection } from '../stratagems/cards';
import { validateSteps, type StepValidation } from '../sandbox/pyodide';

const MODEL = 'gpt-4o-mini';

export interface ChatMessage {
    role: 'user' | 'socrates' | 'sophist' | 'plato' | 'system';
    content: string;
    timestamp: number;
}

export interface PlatoStep {
    expression: string;
    expected?: string;
    isCorrect: boolean;
    explanation: string;
    /** Filled in by SymPy validation (ground truth) */
    sympyResult?: StepValidation;
}

export interface PlatoEvaluation {
    isCorrect: boolean;
    confidence: number;
    reasoning: string;
    steps: PlatoStep[];
    misconceptions: string[];
    progress: number;
    hint: string;
    bossHealthDamage: number;
}

export interface OrchestratorResponse {
    agentType: AgentType;
    message: string;
    platoEvaluation: PlatoEvaluation | null;
    bossHealthDamage: number;
}

/**
 * Combine the two SymPy readings of a Plato step.
 * Returns null when neither reading parsed (SymPy has no opinion).
 */
function sympyVerdict(diff: StepValidation, value: StepValidation): StepValidation | null {
    const parsed = (r: StepValidation) => !r.explanation.startsWith('Parse error') && r.explanation !== 'Sandbox execution error';
    if (parsed(diff) && diff.isCorrect) return diff;
    if (parsed(value) && value.isCorrect) return { ...value, explanation: 'Correct (value matches)' };
    if (parsed(diff) && parsed(value)) return { ...diff, isCorrect: false, explanation: `Neither reading is 0: ${diff.simplified}` };
    return null;
}

/**
 * Get a singleton OpenAI client
 */
function getClient(): OpenAI {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
        throw new Error('OPENAI_API_KEY is not set. Add it to your .env.local file.');
    }
    return new OpenAI({ apiKey });
}

/**
 * Call the OpenAI API with a system prompt and conversation history
 */
async function callOpenAI(
    systemPrompt: string,
    messages: ChatMessage[],
    temperature: number
): Promise<string> {
    const client = getClient();

    const openAIMessages: OpenAI.ChatCompletionMessageParam[] = [
        { role: 'system', content: systemPrompt },
        ...messages.map((msg) => ({
            role: (msg.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
            content: msg.content,
        })),
    ];

    const completion = await client.chat.completions.create({
        model: MODEL,
        messages: openAIMessages,
        temperature,
        max_tokens: 1024,
    });

    return completion.choices[0]?.message?.content ?? 'Nav atbildes.';
}

/**
 * Parse Plato's JSON evaluation from the raw response
 */
function parsePlatoEvaluation(raw: string): PlatoEvaluation {
    try {
        // Extract JSON from potential markdown code blocks
        const jsonMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, raw];
        const parsed = JSON.parse(jsonMatch[1]!.trim());
        return {
            isCorrect: parsed.isCorrect ?? false,
            confidence: parsed.confidence ?? 0.5,
            reasoning: parsed.reasoning ?? '',
            steps: (parsed.steps ?? []).map((s: Record<string, unknown>) => ({
                expression: String(s.expression ?? ''),
                expected: s.expected ? String(s.expected) : undefined,
                isCorrect: Boolean(s.isCorrect ?? false),
                explanation: String(s.explanation ?? ''),
            })),
            misconceptions: parsed.misconceptions ?? [],
            progress: parsed.progress ?? 0,
            hint: parsed.hint ?? '',
            bossHealthDamage: parsed.bossHealthDamage ?? 0,
        };
    } catch {
        // Fallback if Plato's response is not valid JSON
        return {
            isCorrect: false,
            confidence: 0.5,
            reasoning: 'Evaluation could not be parsed.',
            steps: [],
            misconceptions: [],
            progress: 0,
            hint: '',
            bossHealthDamage: 0,
        };
    }
}

/**
 * Main orchestration function
 * 
 * Flow:
 * 1. Send conversation to Plato for evaluation
 * 2. Based on evaluation + current agent mode, call Socrates or Sophist
 * 3. Return combined response
 */
export async function orchestrate(
    messages: ChatMessage[],
    scenario: BossScenario,
    currentAgent: AgentType,
    isBossFightActive: boolean,
    cardEffect?: CardEffect,
    studentContext?: string,
    options: { gradeBand?: GradeBand; mentorOnly?: boolean } = {}
): Promise<OrchestratorResponse> {
    const promptOptions = { gradeBand: options.gradeBand ?? (scenario.grade <= 8 ? 'basic' : 'secondary') };
    const scenarioContext = `
CURRENT PROBLEM: ${scenario.problemText}
CORRECT ANSWER: ${scenario.correctAnswer}
SOPHIST'S TRAP: ${scenario.sophistTrap}
TOPIC: ${scenario.topic}
GRADE: ${scenario.grade}
HINTS AVAILABLE: ${scenario.hints.join(' | ')}
${studentContext ? `\n${studentContext}` : ''}
`;

    // Step 1: Evaluate with Plato
    let platoEvaluation: PlatoEvaluation | null = null;

    if (messages.length > 1 || options.mentorOnly) {
        try {
            const platoPrompt = getPromptForAgent('plato', scenarioContext);
            const platoRaw = await callOpenAI(platoPrompt.systemPrompt, messages, platoPrompt.temperature);
            platoEvaluation = parsePlatoEvaluation(platoRaw);

            // Step 1b: SymPy ground-truth validation for each step.
            // Plato is inconsistent about `expected`: sometimes "difference that
            // should be 0", sometimes the plain value. We test both readings and
            // only override the AI verdict when SymPy can PROVE one of them.
            if (platoEvaluation.steps.length > 0) {
                try {
                    const withExpected = platoEvaluation.steps.filter((s) => s.expected);
                    if (withExpected.length > 0) {
                        const asDifference = withExpected.map((s) => ({ expression: s.expected!, expected: '0' }));
                        const asValue = withExpected.map((s) => ({ expression: `(${s.expression}) - (${s.expected})`, expected: '0' }));
                        const [diffResults, valueResults] = await Promise.all([validateSteps(asDifference), validateSteps(asValue)]);

                        platoEvaluation.steps = platoEvaluation.steps.map((step) => {
                            const idx = withExpected.indexOf(step);
                            if (idx < 0) return step;
                            const verdict = sympyVerdict(diffResults[idx], valueResults[idx]);
                            if (verdict === null) return { ...step, sympyResult: diffResults[idx] };
                            const changed = verdict.isCorrect !== step.isCorrect;
                            return {
                                ...step,
                                sympyResult: verdict,
                                isCorrect: verdict.isCorrect,
                                explanation: changed ? `${step.explanation} [SymPy: ${verdict.explanation}]` : step.explanation,
                            };
                        });

                        const allCorrect = platoEvaluation.steps.every((s) => s.isCorrect);
                        platoEvaluation.isCorrect = allCorrect;
                    }
                } catch (sympyError) {
                    console.error('SymPy validation failed (non-fatal):', sympyError);
                }
            }
        } catch (error) {
            console.error('Plato evaluation failed:', error);
        }
    }

    // Step 2: Determine which agent responds
    let respondingAgent: AgentType = currentAgent;

    if (options.mentorOnly) {
        respondingAgent = 'socrates';
    } else if (isBossFightActive) {
        // In boss fight mode, toggle between Sophist and Socrates
        // Sophist speaks when boss is "attacking", Socrates when mentoring
        if (platoEvaluation && platoEvaluation.isCorrect) {
            respondingAgent = 'socrates'; // Reward correct answers with encouragement
        } else if (currentAgent === 'sophist') {
            respondingAgent = 'sophist'; // Keep the boss talking
        } else {
            respondingAgent = 'socrates'; // Default to Socratic mentoring
        }
    }

    // Step 3: Generate response from selected agent
    const agentPrompt = getPromptForAgent(respondingAgent, scenarioContext, promptOptions);

    // Add Plato's hint and step results to the context if available
    let enrichedMessages = [...messages];
    if (platoEvaluation && respondingAgent === 'socrates') {
        const stepSummary = platoEvaluation.steps.length > 0
            ? `\nStep-by-step analysis:\n${platoEvaluation.steps.map((s, i) => `  ${i + 1}. ${s.expression}: ${s.isCorrect ? '✓' : '✗'} — ${s.explanation}`).join('\n')}`
            : '';

        enrichedMessages = [
            ...messages,
            {
                role: 'system' as const,
                content: `[INTERNAL — from Plato]: Student progress: ${platoEvaluation.progress}%.${platoEvaluation.hint ? ` Hint to weave in: ${platoEvaluation.hint}` : ''}${stepSummary}`,
                timestamp: Date.now(),
            },
        ];
    }

    // Step 4: Inject stratagem card effect if active
    let finalSystemPrompt = agentPrompt.systemPrompt;
    if (cardEffect) {
        const cardInjection = getCardPromptInjection(cardEffect);
        if (cardInjection) {
            finalSystemPrompt += `\n\n--- STRATAGEM CARD ACTIVE ---\n${cardInjection}`;
        }
    }

    const agentResponse = await callOpenAI(
        finalSystemPrompt,
        enrichedMessages,
        agentPrompt.temperature
    );

    // Apply double damage if the card effect is active
    let bossHealthDamage = platoEvaluation?.bossHealthDamage ?? 0;
    if (cardEffect === 'double_damage' && bossHealthDamage > 0) {
        bossHealthDamage *= 2;
    }

    return {
        agentType: respondingAgent,
        message: agentResponse,
        platoEvaluation,
        bossHealthDamage,
    };
}
