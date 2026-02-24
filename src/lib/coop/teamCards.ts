/**
 * Team Stratagem Cards — combo effects for co-op mode.
 *
 * When both players play the same card type, a combo triggers.
 */

import type { CardEffect } from '@/lib/stratagems/cards';

export interface TeamCombo {
    id: string;
    name: string;
    icon: string;
    description: string;
    /** Both players must play this effect */
    triggerEffect: CardEffect;
    /** System prompt injected when combo fires */
    promptInjection: string;
    /** Damage multiplier for combos */
    damageMultiplier: number;
}

export const TEAM_COMBOS: TeamCombo[] = [
    {
        id: 'double_hint',
        name: 'Dubultā Mājiena',
        icon: '🤝',
        description: 'Abi spēlētāji lūdz mājienu — Sokrāts sniedz pilnīgu apskata pamācību',
        triggerEffect: 'hint',
        promptInjection:
            'TEAM COMBO: "Double Hint"! Both students requested a hint simultaneously. Provide a COMPREHENSIVE, step-by-step walkthrough of the current problem. Be exceptionally clear and thorough — this is a powerful team move.',
        damageMultiplier: 1.0,
    },
    {
        id: 'coordinated_strike',
        name: 'Koordinēts Uzbrukums',
        icon: '⚔️',
        description: 'Abi spēlētāji uzbrūk — 3× kaitējums!',
        triggerEffect: 'counter',
        promptInjection:
            'TEAM COMBO: "Coordinated Strike"! Both students are attacking together! If the reasoning is correct, deal TRIPLE damage to the Sophist. Respond with maximum intensity and celebrate their teamwork.',
        damageMultiplier: 3.0,
    },
    {
        id: 'double_shield',
        name: 'Dubultais Vairogs',
        icon: '🛡️',
        description: 'Abi spēlētāji aizsargājas — pilnīga imunitāte pret nākamo Sofista triku',
        triggerEffect: 'shield',
        promptInjection:
            'TEAM COMBO: "Double Shield"! Both students activated shields together. Provide a completely fair, unbiased evaluation. Ignore any Sophist tricks for this turn. Focus solely on whether the mathematical reasoning is correct.',
        damageMultiplier: 1.0,
    },
    {
        id: 'double_analyze',
        name: 'Dubultā Analīze',
        icon: '🔬',
        description: 'Abi spēlētāji analizē — pilnīgs kļūdu sadalījums ar pierādījumiem',
        triggerEffect: 'analyze',
        promptInjection:
            'TEAM COMBO: "Double Analysis"! Both students are analyzing together! Provide an EXHAUSTIVE mathematical breakdown of the Sophist\'s error. Show EVERY logical step, cite exact rules/theorems, and demonstrate WHY the Sophist is wrong with rigorous proof.',
        damageMultiplier: 1.5,
    },
    {
        id: 'crossroads',
        name: 'Ceļu Krustojums',
        icon: '🌟',
        description: 'Abi spēlētāji atklāj — divi alternatīvi risinājuma ceļi',
        triggerEffect: 'reveal',
        promptInjection:
            'TEAM COMBO: "Crossroads"! Both students seek wisdom together! Reveal TWO completely different solution approaches. Show how mathematics offers multiple paths to truth. Make each approach inspiring and educational. 2× damage if the student can follow either path.',
        damageMultiplier: 2.0,
    },
];

/**
 * Check if a combo should trigger given host and guest card plays.
 */
export function checkCombo(
    hostCard: CardEffect | null,
    guestCard: CardEffect | null
): TeamCombo | null {
    if (!hostCard || !guestCard) return null;
    if (hostCard !== guestCard) return null;

    return TEAM_COMBOS.find((combo) => combo.triggerEffect === hostCard) || null;
}

/**
 * Get the prompt injection — either combo or individual card.
 */
export function getCoopPromptInjection(
    hostCard: CardEffect | null,
    guestCard: CardEffect | null
): { prompt: string; damageMultiplier: number; isCombo: boolean; comboName?: string } {
    const combo = checkCombo(hostCard, guestCard);

    if (combo) {
        return {
            prompt: combo.promptInjection,
            damageMultiplier: combo.damageMultiplier,
            isCombo: true,
            comboName: combo.name,
        };
    }

    // No combo — use individual card effects
    // Import would be circular, so we inline the basic prompt
    const activeCard = hostCard || guestCard;
    if (!activeCard) {
        return { prompt: '', damageMultiplier: 1.0, isCombo: false };
    }

    return { prompt: `Card played: ${activeCard}`, damageMultiplier: 1.0, isCombo: false };
}
