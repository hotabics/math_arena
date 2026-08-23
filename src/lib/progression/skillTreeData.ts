/**
 * Skill Tree Data — defines the DAG layout for Math and Stratagem skill trees.
 *
 * Each node has an x,y position for the SVG graph, prerequisite codes,
 * and metadata for rendering.
 */

import type { Grade } from '@/lib/grade';

export type SkillDomain = 'algebra' | 'geometry' | 'analysis' | 'statistics' | 'number_theory';

export interface SkillNode {
    code: string;
    name: string;
    description: string;
    icon: string;
    domain: SkillDomain;
    grade: Grade;
    /** SVG x position (0-600) */
    x: number;
    /** SVG y position (0-500) */
    y: number;
    /** Codes of prerequisite nodes */
    prerequisites: string[];
    /** Mastery % needed in each prerequisite to unlock (default 60) */
    requiredMastery: number;
}

export interface StratagemSkillNode {
    cardId: string;
    name: string;
    icon: string;
    description: string;
    /** Level needed to unlock */
    unlockLevel: number;
    /** SVG x position */
    x: number;
    /** SVG y position */
    y: number;
    /** Previous card that must be unlocked first */
    prerequisiteCardId: string | null;
}

// ─── Math Skill Tree ─────────────────────────────────────────
export const MATH_SKILL_TREE: SkillNode[] = [
    // Algebra branch (left column)
    {
        code: 'M9.A.1', name: 'Algebriskie izteikumi', description: 'Vienkāršo algebriskos izteikumus',
        icon: '📐', domain: 'algebra', grade: 9, x: 100, y: 60, prerequisites: [], requiredMastery: 0,
    },
    {
        code: 'M9.A.2', name: 'Lineāri vienādojumi', description: 'Risina lineārus vienādojumus',
        icon: '📏', domain: 'algebra', grade: 9, x: 100, y: 140, prerequisites: ['M9.A.1'], requiredMastery: 60,
    },
    {
        code: 'M9.A.3', name: 'Kvadrātvienādojumi', description: 'Kvadrātvienādojumi, Vjeta teorēma',
        icon: '📊', domain: 'algebra', grade: 9, x: 100, y: 220, prerequisites: ['M9.A.2'], requiredMastery: 60,
    },
    {
        code: 'M12.A.1', name: 'Logaritmi', description: 'Logaritmu īpašības un vienādojumi',
        icon: '🔢', domain: 'algebra', grade: 12, x: 100, y: 320, prerequisites: ['M9.A.3'], requiredMastery: 60,
    },
    {
        code: 'M12.A.2', name: 'Eksponenciālfunkcijas', description: 'Eksponenciālie vienādojumi',
        icon: '📈', domain: 'algebra', grade: 12, x: 100, y: 400, prerequisites: ['M12.A.1'], requiredMastery: 60,
    },

    // Geometry branch (center-left)
    {
        code: 'M9.G.1', name: 'Trīsstūri un četrstūri', description: 'Laukumi, perimetri, leņķi',
        icon: '📐', domain: 'geometry', grade: 9, x: 260, y: 60, prerequisites: [], requiredMastery: 0,
    },
    {
        code: 'M9.G.2', name: 'Pitagora teorēma', description: 'Taisnleņķa trīsstūris',
        icon: '📏', domain: 'geometry', grade: 9, x: 260, y: 160, prerequisites: ['M9.G.1'], requiredMastery: 60,
    },
    {
        code: 'M12.G.1', name: 'Trigonometrija', description: 'Trigonometriskās funkcijas',
        icon: '🌀', domain: 'geometry', grade: 12, x: 260, y: 280, prerequisites: ['M9.G.2'], requiredMastery: 60,
    },

    // Analysis branch (center-right)
    {
        code: 'M12.AN.1', name: 'Atvasinājumi', description: 'Funkciju atvasinājumi',
        icon: '∫', domain: 'analysis', grade: 12, x: 420, y: 200, prerequisites: ['M12.A.1'], requiredMastery: 60,
    },
    {
        code: 'M12.AN.2', name: 'Integrāļi', description: 'Noteiktie un nenoteiktie integrāļi',
        icon: '∑', domain: 'analysis', grade: 12, x: 420, y: 320, prerequisites: ['M12.AN.1'], requiredMastery: 60,
    },

    // Statistics (right)
    {
        code: 'M12.S.1', name: 'Varbūtība un statistika', description: 'Varbūtības pamati, kombinatorika',
        icon: '🎲', domain: 'statistics', grade: 12, x: 540, y: 140, prerequisites: [], requiredMastery: 0,
    },

    // Number theory (right-bottom)
    {
        code: 'M9.NT.1', name: 'Skaitļu dalāmība', description: 'LKD, MKD, pirmskaitļi',
        icon: '🔑', domain: 'number_theory', grade: 9, x: 540, y: 300, prerequisites: [], requiredMastery: 0,
    },
];

// ─── Math Skill Tree · 7.–8. klase (basic band) ───────────────
// Mirrors the diagnostic blocks A1–A5 (7. kl.) and B1–B5 (8. kl.).
export const MATH_SKILL_TREE_BASIC: SkillNode[] = [
    // 7. klase (top row)
    { code: 'M7.NT.1', name: 'Negatīvie skaitļi', description: 'Darbības ar racionāliem un negatīviem skaitļiem', icon: '➖', domain: 'number_theory', grade: 7, x: 80, y: 70, prerequisites: [], requiredMastery: 0 },
    { code: 'M7.NT.2', name: 'Parastās daļas', description: 'Daļas ar dažādiem saucējiem', icon: '🍕', domain: 'number_theory', grade: 7, x: 200, y: 70, prerequisites: [], requiredMastery: 0 },
    { code: 'M7.NT.3', name: 'Procenti', description: 'Procenti reālās situācijās', icon: '🏷️', domain: 'number_theory', grade: 7, x: 320, y: 70, prerequisites: ['M7.NT.2'], requiredMastery: 60 },
    { code: 'M7.A.1', name: 'Lineārs vienādojums', description: 'ax + b = c', icon: '⚖️', domain: 'algebra', grade: 7, x: 440, y: 70, prerequisites: ['M7.NT.1'], requiredMastery: 60 },
    { code: 'M7.G.1', name: 'Laukums un perimetrs', description: 'Taisnstūris', icon: '📐', domain: 'geometry', grade: 7, x: 560, y: 70, prerequisites: [], requiredMastery: 0 },
    // 8. klase (middle row)
    { code: 'M8.A.1', name: 'Iekavu atvēršana', description: 'Iekavas un līdzīgie locekļi', icon: '🧩', domain: 'algebra', grade: 8, x: 140, y: 220, prerequisites: ['M7.NT.1', 'M7.A.1'], requiredMastery: 60 },
    { code: 'M8.A.2', name: 'Nevienādības', description: 'Dalīšana ar negatīvu skaitli', icon: '↔️', domain: 'algebra', grade: 8, x: 290, y: 220, prerequisites: ['M7.A.1'], requiredMastery: 60 },
    { code: 'M8.A.3', name: 'Lineārā funkcija', description: 'y = kx + b, paralēlas taisnes', icon: '📈', domain: 'algebra', grade: 8, x: 440, y: 220, prerequisites: ['M7.A.1'], requiredMastery: 60 },
    { code: 'M8.A.4', name: 'Pakāpes', description: 'Reizināšana un dalīšana', icon: '🔢', domain: 'algebra', grade: 8, x: 80, y: 360, prerequisites: ['M8.A.1'], requiredMastery: 60 },
    { code: 'M8.G.1', name: 'Trijstūra leņķi', description: 'Leņķu summa, vienādsānu', icon: '🔺', domain: 'geometry', grade: 8, x: 560, y: 220, prerequisites: ['M7.G.1'], requiredMastery: 60 },
    // Bridge to 9. klase
    { code: 'M9.A.1', name: 'Algebriskie izteikumi', description: '9. klase — nākamais līmenis', icon: '🚪', domain: 'algebra', grade: 9, x: 290, y: 380, prerequisites: ['M8.A.1', 'M8.A.2', 'M8.A.4'], requiredMastery: 60 },
];

export type SkillBand = 'basic' | 'secondary';

export function mathTreeForBand(band: SkillBand): SkillNode[] {
    return band === 'basic' ? MATH_SKILL_TREE_BASIC : MATH_SKILL_TREE;
}

// ─── Stratagem Skill Tree ────────────────────────────────────
export const STRATAGEM_SKILL_TREE: StratagemSkillNode[] = [
    {
        cardId: 'hint', name: 'Mājiena', icon: '💡', description: 'Sokrāts dod mājienu',
        unlockLevel: 1, x: 100, y: 60, prerequisiteCardId: null,
    },
    {
        cardId: 'analyze', name: 'Analīze', icon: '🔍', description: 'Analizē Sofista apgalvojumu',
        unlockLevel: 1, x: 300, y: 60, prerequisiteCardId: null,
    },
    {
        cardId: 'counter', name: 'Pretuzbrukums', icon: '⚡', description: 'Papildu kaitējums',
        unlockLevel: 3, x: 200, y: 150, prerequisiteCardId: 'hint',
    },
    {
        cardId: 'shield', name: 'Laika vairogs', icon: '🛡️', description: 'Detalizēts Platona vērtējums',
        unlockLevel: 6, x: 200, y: 250, prerequisiteCardId: 'counter',
    },
    {
        cardId: 'double_damage', name: 'Dubultais sitiens', icon: '🎯', description: '2x kaitējums',
        unlockLevel: 10, x: 100, y: 350, prerequisiteCardId: 'shield',
    },
    {
        cardId: 'reveal', name: 'Gudro ceļš', icon: '🌟', description: 'Alternatīvs risinājums',
        unlockLevel: 15, x: 300, y: 350, prerequisiteCardId: 'shield',
    },
];

// ─── Domain colors ───────────────────────────────────────────
export const DOMAIN_COLORS: Record<SkillDomain, { fill: string; stroke: string; glow: string; label: string }> = {
    algebra: { fill: '#4f46e5', stroke: '#6366f1', glow: 'rgba(99,102,241,0.3)', label: 'Algebra' },
    geometry: { fill: '#0891b2', stroke: '#06b6d4', glow: 'rgba(6,182,212,0.3)', label: 'Ģeometrija' },
    analysis: { fill: '#9333ea', stroke: '#a855f7', glow: 'rgba(168,85,247,0.3)', label: 'Analīze' },
    statistics: { fill: '#059669', stroke: '#10b981', glow: 'rgba(16,185,129,0.3)', label: 'Statistika' },
    number_theory: { fill: '#d97706', stroke: '#f59e0b', glow: 'rgba(245,158,11,0.3)', label: 'Skaitļu teorija' },
};
