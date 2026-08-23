/** Step hints per block for "Apgūsti" mode — Socrates weaves these in. */
import type { BlockId } from '@/lib/generators';

export const BLOCK_HINTS: Readonly<Record<BlockId, readonly string[]>> = {
    A1: ['Atņemt negatīvu skaitli = pieskaitīt pozitīvu.', 'Uzzīmē skaitļu taisni un sāc no pirmā skaitļa.', 'Uz kuru pusi ej, ja pieskaiti?'],
    A2: ['Vai saucēji ir vienādi? Ja nē — meklē kopsaucēju.', 'Paplašinot saucēju, tikpat reižu paplašini skaitītāju.', 'Beigās pārbaudi, vai daļu var saīsināt.'],
    A3: ['1 % no skaitļa = skaitlis : 100.', 'Vispirms atrodi atlaides summu eiro.', 'Cena ar atlaidi = cena − atlaide.'],
    A4: ['Pārnes brīvo locekli uz otru pusi — zīme mainās.', 'Tagad x ir reizināts ar skaitli. Kā to "noņemt"?', 'Ievieto atrasto x atpakaļ un pārbaudi.'],
    A5: ['Laukums = a · b. Kura mala nav zināma?', 'Otra mala = laukums : zināmā mala.', 'Perimetrs = visas 4 malas kopā.'],
    B1: ['Reizinātājs pirms iekavām reizina KATRU locekli iekavās.', 'Plus reiz mīnus — kāda zīme?', 'Savelc x-locekļus atsevišķi, skaitļus atsevišķi.'],
    B2: ['Pie x ir mīnuss — ar ko jādala abas puses?', 'Dalot ar negatīvu skaitli, nevienādības zīme apgriežas.', 'Pārbaudi ar x = 0: vai der sākotnējai nevienādībai?'],
    B3: ['Paralēlām taisnēm ir vienāds slīpuma koeficients k.', 'b tikai pabīda taisni augšup/lejup.', 'Kurā variantā k sakrīt, bet b atšķiras?'],
    B4: ['x³ · x² = x·x·x · x·x — cik reizinātāju?', 'Reizinot — kāpinātājus saskaita, dalot — atņem.', 'Pieraksti izvērsti, ja šaubies.'],
    B5: ['Trijstūra leņķu summa ir 180°.', 'Vienādsānu trijstūrī pamata leņķi ir vienādi.', 'Atlikušo daļu no 180° dali uz diviem.'],
};
