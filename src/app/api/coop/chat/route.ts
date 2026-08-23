import { NextRequest, NextResponse } from 'next/server';
import type { Grade } from '@/lib/grade';
import { orchestrate, ChatMessage } from '@/lib/ai/orchestrator';
import { AgentType } from '@/lib/ai/prompts';
import { getCoopPromptInjection } from '@/lib/coop/teamCards';
import { COOP_XP_MULTIPLIER } from '@/lib/coop/coopEngine';
import { calculateXpGain, awardXp } from '@/lib/progression/xpEngine';
import type { CardEffect } from '@/lib/stratagems/cards';
import { createClient } from '@/lib/supabase/client';

/**
 * POST /api/coop/chat — Co-op chat with team combo support.
 *
 * Fetches actual boss level data from DB for the scenario.
 * Awards XP to BOTH host and guest on correct answers.
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const {
            message,
            messages = [],
            agentType = 'socrates' as AgentType,
            hostCard = null,
            guestCard = null,
            userId,
            hostId,
            guestId,
            bossHealth = 150,
            bossLevelId,
        } = body;

        if (!message) {
            return NextResponse.json({ error: 'Message required' }, { status: 400 });
        }

        const chatMessages: ChatMessage[] = [
            ...messages.map((m: { role: string; content: string; timestamp?: number }) => ({
                role: m.role as ChatMessage['role'],
                content: m.content,
                timestamp: m.timestamp ?? Date.now(),
            })),
            { role: 'user' as const, content: message, timestamp: Date.now() },
        ];

        // Check for team combo
        const { prompt: comboPrompt, damageMultiplier, isCombo, comboName } =
            getCoopPromptInjection(hostCard as CardEffect | null, guestCard as CardEffect | null);

        // Fetch actual boss level from DB
        let coopScenario;
        if (bossLevelId) {
            const supabase = createClient();
            const { data: boss } = await supabase
                .from('boss_levels')
                .select('*')
                .eq('id', bossLevelId)
                .single();

            if (boss) {
                coopScenario = {
                    id: boss.id,
                    title: boss.title,
                    description: boss.description,
                    grade: boss.grade as Grade,
                    topic: boss.topic,
                    difficulty: boss.difficulty,
                    problemText: boss.problem_text,
                    correctAnswer: boss.correct_answer,
                    sophistTrap: boss.sophist_trap ?? '',
                    hints: Array.isArray(boss.hints) ? boss.hints : [],
                    xpReward: boss.xp_reward,
                    bossMaxHealth: boss.boss_max_health,
                    bossName: boss.boss_name,
                };
            }
        }

        if (!coopScenario) {
            coopScenario = {
                id: 'coop',
                title: 'Co-op Boss Fight',
                description: 'Collaborative challenge',
                grade: 12 as const,
                topic: 'algebra',
                difficulty: 3,
                problemText: 'Co-op problem',
                correctAnswer: '',
                sophistTrap: '',
                hints: [],
                xpReward: 150,
                bossMaxHealth: 150,
                bossName: 'Sofists Duo',
            };
        }

        // Inject combo prompt as student context
        const studentContext = comboPrompt
            ? `[CO-OP MODE] Two students are collaborating. ${comboPrompt}`
            : '[CO-OP MODE] Two students are working together against a harder boss.';

        const result = await orchestrate(
            chatMessages,
            coopScenario,
            agentType,
            true,
            undefined,
            studentContext
        );

        // Apply damage multiplier from combo
        const adjustedDamage = Math.round(result.bossHealthDamage * damageMultiplier);

        // Award XP to BOTH players with co-op multiplier
        const xpResults: Record<string, unknown> = {};
        const playersToAward = [hostId, guestId].filter(Boolean);

        if (result.platoEvaluation) {
            const { xp } = calculateXpGain(
                result.platoEvaluation.isCorrect,
                0,
                bossHealth - adjustedDamage <= 0,
                false
            );

            if (xp > 0) {
                const coopXp = Math.round(xp * COOP_XP_MULTIPLIER);

                for (const pid of playersToAward) {
                    const award = await awardXp(pid, coopXp);
                    xpResults[pid] = {
                        xpGained: coopXp,
                        coopBonus: true,
                        newXp: award.newXp,
                        newLevel: award.newLevel,
                        leveledUp: award.leveledUp,
                        levelName: award.levelName,
                    };
                }
            }
        }

        // If submitting user not in xpResults, use the single-player fallback
        const xpResult = userId ? xpResults[userId] ?? null : null;

        return NextResponse.json({
            agentType: result.agentType,
            message: result.message,
            platoEvaluation: result.platoEvaluation,
            bossHealthDamage: adjustedDamage,
            xp: xpResult,
            xpAll: xpResults,
            combo: isCombo ? { name: comboName, damageMultiplier } : null,
        });
    } catch (error) {
        console.error('Co-op chat error:', error);
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
    }
}
