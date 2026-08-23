import { NextRequest, NextResponse } from 'next/server';
import { orchestrate, ChatMessage } from '@/lib/ai/orchestrator';
import { getDefaultScenario, type BossScenario } from '@/lib/ai/scenarios';
import { buildLearnScenario } from '@/lib/learn/buildLearnScenario';
import { isAnswerInMessage } from '@/lib/learn/answerCheck';
import type { BlockId } from '@/lib/generators';
import { AgentType } from '@/lib/ai/prompts';
import type { CardEffect } from '@/lib/stratagems/cards';
import { getOrCreateModel, updateModel, getStudentContext } from '@/lib/ai/studentModel';
import { calculateXpGain, awardXp } from '@/lib/progression/xpEngine';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const {
            message,
            messages = [],
            agentType = 'socrates' as AgentType,
            isBossFightActive: isBossFightActiveRaw = true,
            cardEffect = null as CardEffect | null,
            userId,
            bossHealth = 100,
            isDailyChallenge = false,
            mode = 'arena' as 'arena' | 'learn' | 'arena_generated',
            learn = null as { blockId: BlockId; seed: string } | null,
        } = body;

        if (!message || typeof message !== 'string') {
            return NextResponse.json(
                { error: 'Message is required.' },
                { status: 400 }
            );
        }

        const chatMessages: ChatMessage[] = [
            ...messages.map((m: { role: string; content: string; timestamp?: number }) => ({
                role: m.role as ChatMessage['role'],
                content: m.content,
                timestamp: m.timestamp ?? Date.now(),
            })),
            {
                role: 'user' as const,
                content: message,
                timestamp: Date.now(),
            },
        ];

        const hasGenerated = !!learn && typeof learn.seed === 'string' && /^[AB][1-5]$/.test(String(learn.blockId));
        const isLearn = mode === 'learn' && hasGenerated;
        const isGeneratedArena = mode === 'arena_generated' && hasGenerated;
        const scenario: BossScenario = hasGenerated && (isLearn || isGeneratedArena)
            ? buildLearnScenario(learn!.blockId, learn!.seed).scenario
            : getDefaultScenario();

        // Get student context for adaptive behavior
        let studentContextStr: string | undefined;
        let studentStreak = 0;
        if (userId) {
            try {
                const model = await getOrCreateModel(userId);
                studentContextStr = getStudentContext(model);
                studentStreak = model.correct_streak;
            } catch {
                // Non-fatal
            }
        }

        const isBossFightActive = isLearn ? false : isBossFightActiveRaw;
        const result = await orchestrate(
            chatMessages,
            scenario,
            agentType,
            isBossFightActive,
            cardEffect ?? undefined,
            studentContextStr,
            isLearn ? { gradeBand: 'basic', mentorOnly: true } : {}
        );

        const answerMatches = hasGenerated && isAnswerInMessage(message, scenario.correctAnswer);
        const learnSolved = isLearn
            ? answerMatches || (result.platoEvaluation?.isCorrect === true && (result.platoEvaluation?.progress ?? 0) >= 90)
            : null;
        // Generated boss fights: a deterministically correct final answer always lands a solid hit,
        // even when Plato is shy — and a wrong one never does.
        if (isGeneratedArena && !cardEffect) {
            if (answerMatches) result.bossHealthDamage = Math.max(result.bossHealthDamage, 34);
            else if (result.platoEvaluation && !result.platoEvaluation.isCorrect) result.bossHealthDamage = 0;
        }

        // Update student model (async, non-blocking). Skip card requests — they are not the student's reasoning.
        if (userId && result.platoEvaluation && !cardEffect) {
            updateModel(userId, result.platoEvaluation, scenario.topic).catch((e) =>
                console.error('Failed to update student model:', e)
            );
        }

        // Award XP
        let xpResult = null;
        if (userId && result.platoEvaluation) {
            const bossDefeated = bossHealth - result.bossHealthDamage <= 0;
            const { xp, multiplier, breakdown } = calculateXpGain(
                result.platoEvaluation.isCorrect,
                studentStreak,
                bossDefeated,
                isDailyChallenge
            );

            if (xp > 0) {
                const award = await awardXp(userId, xp);
                xpResult = {
                    xpGained: xp,
                    multiplier,
                    breakdown,
                    newXp: award.newXp,
                    newLevel: award.newLevel,
                    leveledUp: award.leveledUp,
                    levelName: award.levelName,
                };
            }
        }

        return NextResponse.json({
            agentType: result.agentType,
            message: result.message,
            platoEvaluation: result.platoEvaluation,
            bossHealthDamage: result.bossHealthDamage,
            xp: xpResult,
            learnSolved,
        });
    } catch (error) {
        console.error('Chat API error:', error);
        const errorMessage = error instanceof Error ? error.message : 'Internal server error';
        return NextResponse.json(
            { error: errorMessage },
            { status: 500 }
        );
    }
}
