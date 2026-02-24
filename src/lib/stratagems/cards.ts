/**
 * Stratagem Card Data Model
 *
 * Each card has an effect that modifies AI agent behavior when played.
 * Cards unlock based on student progress during the boss fight.
 */

export type CardEffect = 'hint' | 'analyze' | 'counter' | 'shield' | 'double_damage' | 'reveal';

export interface StratagemCard {
    id: string;
    name: string;
    icon: string;
    description: string;
    effect: CardEffect;
    /** Level threshold to unlock this card (0 = starts unlocked) */
    unlockAt: number;
    /** Number of turns before the card can be used again */
    cooldownTurns: number;
    /** System instruction injected into the AI prompt when this card is played */
    promptInjection: string;
}

/**
 * The full stratagem deck.
 * Cards are ordered by unlock threshold.
 */
export const STRATAGEM_DECK: StratagemCard[] = [
    {
        id: 'hint',
        name: 'Mājiena',
        icon: '💡',
        description: 'Sokrāts dod spēcīgāku mājienu',
        effect: 'hint',
        unlockAt: 0,
        cooldownTurns: 2,
        promptInjection:
            'STRATAGEM CARD PLAYED: "Hint". Give a stronger, more direct hint for this specific step. Be more helpful than usual — guide the student clearly toward the next concrete action they should take.',
    },
    {
        id: 'analyze',
        name: 'Analīze',
        icon: '🔍',
        description: 'Analizē Sofista apgalvojumu soli pa solim',
        effect: 'analyze',
        unlockAt: 0,
        cooldownTurns: 2,
        promptInjection:
            'STRATAGEM CARD PLAYED: "Analyze". Analyze the Sophist\'s last claim step by step, showing EXACTLY where the mathematical error is. Be methodical and thorough in breaking down each logical step.',
    },
    {
        id: 'counter',
        name: 'Pretuzbrukums',
        icon: '⚡',
        description: 'Papildu kaitējums par nākamo pareizo atbildi',
        effect: 'counter',
        unlockAt: 20,
        cooldownTurns: 3,
        promptInjection:
            'STRATAGEM CARD PLAYED: "Counter-Attack". The student is mounting a counter-attack! Challenge the Sophist more aggressively. If the student\'s reasoning is correct, deal extra damage. Respond with more intensity.',
    },
    {
        id: 'shield',
        name: 'Laika vairogs',
        icon: '🛡️',
        description: 'Platons izvērtē tavu pieeju detalizēti',
        effect: 'shield',
        unlockAt: 40,
        cooldownTurns: 3,
        promptInjection:
            'STRATAGEM CARD PLAYED: "Shield". Provide a detailed, encouraging evaluation of the student\'s current approach. Point out what they are doing RIGHT, identify any remaining gaps, and suggest the clearest next step.',
    },
    {
        id: 'double_damage',
        name: 'Dubultais sitiens',
        icon: '🎯',
        description: '2x kaitējums par pareizu atbildi',
        effect: 'double_damage',
        unlockAt: 60,
        cooldownTurns: 4,
        promptInjection:
            'STRATAGEM CARD PLAYED: "Double Strike". The stakes are doubled! Evaluate the student\'s answer with extra scrutiny — if correct, the damage to the Sophist boss is doubled.',
    },
    {
        id: 'reveal',
        name: 'Gudro ceļš',
        icon: '🌟',
        description: 'Atklāj alternatīvu risinājuma ceļu',
        effect: 'reveal',
        unlockAt: 80,
        cooldownTurns: 5,
        promptInjection:
            'STRATAGEM CARD PLAYED: "Wisdom Path". Reveal an entirely ALTERNATIVE approach to solve this problem. Show the student that mathematics offers multiple paths to the same truth. Be inspiring and insightful.',
    },
];

/**
 * Get the prompt injection string for a given card effect
 */
export function getCardPromptInjection(effect: CardEffect): string {
    const card = STRATAGEM_DECK.find((c) => c.effect === effect);
    return card?.promptInjection ?? '';
}
