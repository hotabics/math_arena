'use client';

/**
 * Client state for one diagnostic run: items from the seed, answers,
 * timing, localStorage resume, autosave.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildDiagnostic, type DiagnosticItem } from '@/lib/generators';
import { parseGradeFromCode, type DiagnosticAnswer } from './radar';

const storageKey = (code: string) => `diag:${code}`;

function loadLocal(code: string): DiagnosticAnswer[] {
    try {
        const raw = localStorage.getItem(storageKey(code));
        return raw ? (JSON.parse(raw) as DiagnosticAnswer[]) : [];
    } catch {
        return [];
    }
}

function saveLocal(code: string, answers: DiagnosticAnswer[]) {
    try {
        localStorage.setItem(storageKey(code), JSON.stringify(answers));
    } catch {
        /* private mode etc. — server autosave still runs */
    }
}

export interface DiagnosticRun {
    grade: 7 | 8 | null;
    items: DiagnosticItem[];
    current: DiagnosticItem | null;
    answers: DiagnosticAnswer[];
    selected: string | null;
    select: (value: string) => void;
    next: () => Promise<void>;
    isLast: boolean;
    isFinished: boolean;
    finishing: boolean;
    error: string | null;
}

export function useDiagnosticRun(code: string, onFinished: () => void): DiagnosticRun {
    const grade = useMemo(() => parseGradeFromCode(code), [code]);
    const items = useMemo(() => (grade ? buildDiagnostic(grade, code) : []), [grade, code]);

    const [answers, setAnswers] = useState<DiagnosticAnswer[]>([]);
    const [selected, setSelected] = useState<string | null>(null);
    const [finishing, setFinishing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const startedAt = useRef<number>(0);

    // Resume: local first, then server.
    useEffect(() => {
        const local = loadLocal(code);
        setAnswers(local);
        fetch(`/api/diagnostic?code=${encodeURIComponent(code)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((s) => {
                if (s?.finished_at) onFinished();
                else if (Array.isArray(s?.answers) && s.answers.length > local.length) setAnswers(s.answers);
            })
            .catch(() => { /* offline — continue locally */ });
    }, [code, onFinished]);

    const current = items[answers.length] ?? null;
    useEffect(() => {
        startedAt.current = performance.now();
        setSelected(null);
    }, [current?.index]);

    const next = useCallback(async () => {
        if (!current || selected === null) return;
        const distractor = current.distractors.find((d) => d.value === selected) ?? null;
        const answer: DiagnosticAnswer = {
            index: current.index,
            templateCode: current.templateCode,
            blockId: current.blockId,
            params: current.params,
            chosen: selected,
            correct: current.correctAnswer,
            isCorrect: selected === current.correctAnswer,
            misconceptionTag: distractor?.misconceptionTag ?? null,
            ms: Math.round(performance.now() - startedAt.current),
        };
        const nextAnswers = [...answers, answer];
        setAnswers(nextAnswers);
        saveLocal(code, nextAnswers);

        const isLast = nextAnswers.length >= items.length;
        setError(null);
        try {
            if (isLast) {
                setFinishing(true);
                const res = await fetch('/api/diagnostic', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'finish', code, answers: nextAnswers }),
                });
                if (!res.ok) throw new Error('finish failed');
                onFinished();
            } else {
                void fetch('/api/diagnostic', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ code, answers: nextAnswers }),
                });
            }
        } catch {
            setError('Neizdevās saglabāt. Pārbaudi internetu un mēģini vēlreiz.');
            setAnswers(answers);
        } finally {
            setFinishing(false);
        }
    }, [answers, code, current, items.length, onFinished, selected]);

    return {
        grade,
        items,
        current,
        answers,
        selected,
        select: setSelected,
        next,
        isLast: answers.length === items.length - 1,
        isFinished: items.length > 0 && answers.length >= items.length,
        finishing,
        error,
    };
}
