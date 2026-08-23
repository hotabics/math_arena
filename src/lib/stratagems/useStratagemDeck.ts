'use client';

import { useState, useCallback } from 'react';
import { STRATAGEM_DECK, type CardEffect } from './cards';

export interface DeckCardState {
    id: string;
    unlocked: boolean;
    cooldownRemaining: number;
    timesPlayed: number;
}

export interface UseStratagemDeckReturn {
    /** Current state of all cards in the deck */
    cards: DeckCardState[];
    /** Play a card by ID — returns the card effect or null if not playable */
    playCard: (id: string) => CardEffect | null;
    /** Decrement all cooldowns by 1 (call after each AI exchange) */
    tickCooldowns: () => void;
    /** Unlock cards based on the current progress percentage */
    unlockByProgress: (progress: number) => void;
    /** Check if a specific card is playable right now */
    isPlayable: (id: string) => boolean;
    /** The last played card effect (cleared after consumption) */
    activeEffect: CardEffect | null;
    /** Clear the active effect after the API consumes it */
    consumeEffect: () => void;
}

export interface DeckOptions {
    /** Restrict the deck to these card ids, all unlocked (learn mode / radar gating). */
    allowedIds?: readonly string[];
}

export function useStratagemDeck(options: DeckOptions = {}): UseStratagemDeckReturn {
    const { allowedIds } = options;
    const [cardStates, setCardStates] = useState<DeckCardState[]>(
        STRATAGEM_DECK
            .filter((card) => !allowedIds || allowedIds.includes(card.id))
            .map((card) => ({
                id: card.id,
                unlocked: allowedIds ? true : card.unlockAt === 0,
                cooldownRemaining: 0,
                timesPlayed: 0,
            }))
    );

    const [activeEffect, setActiveEffect] = useState<CardEffect | null>(null);

    const isPlayable = useCallback(
        (id: string): boolean => {
            const state = cardStates.find((c) => c.id === id);
            return !!state && state.unlocked && state.cooldownRemaining === 0;
        },
        [cardStates]
    );

    const playCard = useCallback(
        (id: string): CardEffect | null => {
            const cardDef = STRATAGEM_DECK.find((c) => c.id === id);
            if (!cardDef) return null;

            const state = cardStates.find((c) => c.id === id);
            if (!state || !state.unlocked || state.cooldownRemaining > 0) return null;

            setCardStates((prev) =>
                prev.map((c) =>
                    c.id === id
                        ? {
                            ...c,
                            cooldownRemaining: cardDef.cooldownTurns,
                            timesPlayed: c.timesPlayed + 1,
                        }
                        : c
                )
            );

            setActiveEffect(cardDef.effect);
            return cardDef.effect;
        },
        [cardStates]
    );

    const tickCooldowns = useCallback(() => {
        setCardStates((prev) =>
            prev.map((c) => ({
                ...c,
                cooldownRemaining: Math.max(0, c.cooldownRemaining - 1),
            }))
        );
    }, []);

    const unlockByProgress = useCallback((progress: number) => {
        setCardStates((prev) =>
            prev.map((c) => {
                const cardDef = STRATAGEM_DECK.find((d) => d.id === c.id);
                if (!cardDef) return c;
                if (c.unlocked) return c;
                if (progress >= cardDef.unlockAt) {
                    return { ...c, unlocked: true };
                }
                return c;
            })
        );
    }, []);

    const consumeEffect = useCallback(() => {
        setActiveEffect(null);
    }, []);

    return {
        cards: cardStates,
        playCard,
        tickCooldowns,
        unlockByProgress,
        isPlayable,
        activeEffect,
        consumeEffect,
    };
}
