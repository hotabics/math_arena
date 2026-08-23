/**
 * misconceptionTag → one-sentence micro-goal for the next mentor conversation.
 */
const GOALS: Readonly<Record<string, string>> = {
    neg_double_minus: 'Kāpēc −(−3) ir +3: izspēlēt uz skaitļu taisnes ar 3 piemēriem.',
    neg_two_minus_makes_plus_everywhere: 'Atšķirt "mīnus mīnus" iekavās no pirmā skaitļa zīmes.',
    neg_sign_dropped_on_result: 'Pēc katra aprēķina pajautāt: "Kura zīme rezultātam?"',
    neg_result_sign_flipped: 'Pārbaudīt rezultātu, ejot pa skaitļu taisni no sākuma skaitļa.',
    frac_add_numerators_and_denominators: 'Kāpēc 1/2 + 1/3 nav 2/5: parādīt ar zīmējumu, ka 2/5 < 1/2.',
    frac_common_denominator_numerators_not_expanded: 'Paplašinot saucēju, paplašināt arī skaitītāju — 3 piemēri ar pārbaudi.',
    frac_multiplied_instead_of_added: 'Atšķirt daļu saskaitīšanu no reizināšanas — divi blakus piemēri.',
    frac_took_larger_denominator: 'Kas ir mazākais kopsaucējs un kā to atrast (6 un 4 → 12).',
    pct_discount_amount_as_final_price: 'Atlaide ≠ cena ar atlaidi: divi soļi — aprēķināt atlaidi, atņemt.',
    pct_subtracted_percent_as_euros: '20 % no 80 nav 20 eiro: procents vienmēr ir "no kaut kā".',
    pct_added_instead_of_subtracted: 'Atlaide samazina cenu — izlasīt uzdevumu un pajautāt "vairāk vai mazāk?".',
    lineq_forgot_to_divide: 'Pēdējais solis vienādojumā: dalīt ar koeficientu pie x. Pārbaudīt, ievietojot.',
    lineq_moved_term_without_sign_change: 'Pārnesot locekli uz otru pusi, mainās zīme — 3 piemēri ar pārbaudi.',
    lineq_result_sign_flipped: 'Vienmēr ievietot atrasto x atpakaļ vienādojumā.',
    perim_forgot_double: 'Taisnstūrim ir 4 malas — P = 2(a + b), uzzīmēt un saskaitīt visas.',
    perim_only_unknown_sides: 'Perimetrs ir VISU malu summa, arī doto.',
    perim_confused_with_area: 'Laukums (cm²) mēra "cik iekšā", perimetrs (cm) — "cik apkārt".',
    perim_used_area_as_side: 'Vispirms atrast otru malu: b = S : a, tikai tad perimetru.',
    expand_only_first_term: 'Reizinātājs pirms iekavām reizina KATRU locekli iekavās.',
    expand_sign_error: 'Plus reiz mīnus ir mīnus — pārbaudīt zīmi pie katra reizinājuma.',
    collect_unlike_terms: 'x-locekļus drīkst saskaitīt tikai ar x-locekļiem.',
    collect_sign_error: 'Savelkot līdzīgos locekļus, ņemt līdzi zīmi pirms katra.',
    ineq_sign_not_flipped: 'Dalot vai reizinot ar negatīvu skaitli, nevienādības zīme apgriežas. Pārbaudīt ar x = 0.',
    ineq_lost_negative: 'Zīme apgriežas, bet skaitlis saglabā savu zīmi: −12 : (−3)… nē, 12 : (−3) = −4.',
    ineq_ignored_negative_entirely: 'Mīnuss pie x ir reizinātājs −1 — ar to jādala.',
    parallel_opposite_slope: 'Paralēlām taisnēm ir VIENĀDS k; pretēja zīme dod krustošanos.',
    parallel_same_intercept: 'b ir krustpunkts ar y asi; paralēlas nosaka k, nevis b.',
    parallel_opposite_slope_other_intercept: 'Uzzīmēt abas taisnes — vai tās krustojas?',
    pow_multiplied_exponents: 'x³ · x² = x·x·x·x·x = x⁵ — reizinot, kāpinātājus saskaita.',
    pow_added_all_exponents: 'Dalot pakāpes, kāpinātājus atņem.',
    pow_ignored_division: 'Dalīšana ar x^c nozīmē kāpinātājam atņemt c.',
    pow_divided_exponents: 'Pakāpju dalīšana ≠ kāpinātāju dalīšana — pierakstīt izvērsti.',
    tri_forgot_to_halve: 'Vienādsānu trijstūrī ir DIVI vienādi pamata leņķi — (180 − α) : 2.',
    tri_base_equals_apex: 'Vienādi ir tikai pamata leņķi, ne visi trīs.',
    tri_angle_sum_wrong: 'Trijstūra leņķu summa vienmēr ir 180°.',
    tri_assumed_right_angle: 'Taisnleņķa trijstūris ir īpašs gadījums, ne noteikums.',
    arithmetic_slip: 'Lēnāk: pierakstīt starpsoļus, nevis rēķināt galvā.',
};

export function microGoalFor(tag: string | null): string {
    if (!tag) return 'Turpināt trenēties Arēnā — pamati ir droši.';
    return GOALS[tag] ?? 'Pārrunāt šo uzdevumu ar skolotāju soli pa solim.';
}
