# Sokrāta Arēna → klases rīks 7.–8. klasei (Skola2030)

Izstrādes plāns: esošā risinājuma analīze, jaunās arhitektūras virziens un diagnostikas moduļa specifikācija, saglabājot stratagēmu (Sokrāts / Sofists / Platons + kārtis) pieeju.

---

## 1. Esošā risinājuma analīze

### 1.1 Kas jau ir un ko var pārizmantot tieši

| Modulis | Fails | Izmantojums 7.–8. klasē |
|---|---|---|
| Trīs aģentu orķestrators | `src/lib/ai/orchestrator.ts` | Pamats visam — Sokrāts (mentors), Sofists (boss), Platons (vērtētājs) |
| Platons + SymPy validācija | `orchestrator.ts:155-190`, `src/lib/sandbox/pyodide.ts` | Soļu pārbaude; SymPy pārraksta AI, ja nesakrīt → uzticams vērtējums |
| Skolēna modelis | `src/lib/ai/studentModel.ts`, tabula `student_models` | `misconceptions`, `topics_struggling` — **tieši tas, ko ražo diagnostika** |
| Stratagēmu kārtis | `src/lib/stratagems/cards.ts` | 6 kārtis ar `promptInjection`; mehānika paliek, mainās tikai atbloķēšanas loģika |
| Prasmju koks | `src/lib/progression/skillTreeData.ts`, `competency_standards` | DAG ar `prerequisites` + `requiredMastery` — diagnostikas radars kļūst par koka sākumstāvokli |
| Tāfele | `src/components/Whiteboard.tsx` | Jau ir Canvas "melnraksta tāfele" (undo, grid) — nevajag rakstīt jaunu |
| KaTeX | `src/components/MathRenderer.tsx` | Formulu renderēšana |
| Admin studija | `src/app/admin/page.tsx`, `contentGenerator.ts` | AI satura ģenerators — paplašināms ar parametrizētiem šabloniem |
| Co-op režīms | `src/lib/coop/*` | Pāru darbs klasē (reāllaika tāfele) |

### 1.2 Kas traucē (jālabo pirms 7.–8. klases)

1. **Klase ir "iecementēta" 9/12.** `schema.sql` — `CHECK (grade IN (9, 12))` tabulās `users`, `competency_standards`, `boss_levels`; TypeScript tips `9 | 12` 10 failos (`scenarios.ts`, `problemGenerator.ts`, `skillTreeData.ts`, `login/page.tsx`, `admin/page.tsx`, `api/problems`, `api/coop/chat`, `dailyChallenge.ts`, `contentGenerator.ts`, `skills/page.tsx`).
2. **Uzdevumi ir statisks teksts.** `boss_levels.problem_text` + `correct_answer` — ir kolonna `template_vars JSONB`, bet neviens to neizmanto. Bez parametrizācijas nav unikālu variantu, un kaimiņi noraksta.
3. **Nav skolotāja lomas un klases.** Nav `classes`, `class_members`, `assignments`. Nav iespējams redzēt "manas 7.a klases" rezultātus.
4. **`/api/admin` ir bez autorizācijas** — jebkurš var dzēst/ģenerēt uzdevumus. Klases kontekstā tas ir kritiski.
5. **Nav testu.** `10 617` rindas koda, 0 testu. Deterministiski uzdevumu ģeneratori un distraktori bez testiem ir bīstami (kļūdainas "pareizās atbildes" skolā = zaudēta uzticība).
6. **Sokrāta tonis ir "high-school"** (`prompts.ts`): "Latvian high-school students", kompetences kodi `M9.*`/`M12.*`. 7. klases skolēnam vajag īsākus teikumus, vairāk konkrētības, mazāk abstrakcijas.
7. **Viss iet caur LLM** — arī vienkārša atbilžu pārbaude. Diagnostikai tas ir slikti: lēni, nedeterministiski, maksā. Diagnostikai vajag tīru JS/SymPy pārbaudi bez LLM.
8. **Problem bank nav saistīts ar Skola2030 7.–8. klases SR** (sasniedzamajiem rezultātiem). Pašreizējie 12 competency kodi ir 9./12. klasei.

### 1.3 Dizaina princips jaunajam posmam

> **Diagnostika nav jauna lietotne. Diagnostika ir pirmais "boss fight" ar izslēgtu Sofistu.**
> Tā lieto to pašu uzdevumu dzinēju, to pašu Platonu un to pašu skolēna modeli — tikai bez mājieniem, bez LLM sarunas un ar mierīgu UI. Rezultāts (prasmju radars) ir tas, kas atbloķē stratagēmu koku un nosaka, kuru bosu skolēns satiek nākamajā stundā.

---

## 2. Mērķa modelis: trīs stundas režīmi

Klātienes stunda ar rīku notiek vienā no trim režīmiem, ko skolotājs ieslēdz klasei:

| Režīms | Kad | Sofists | Sokrāts | Platons | Kārtis | Laiks |
|---|---|---|---|---|---|---|
| **Diagnostika** | Tēmas sākumā / semestra sākumā | izslēgts | izslēgts | **tikai deterministiski** (JS/SymPy), bez LLM | nav | 20–25 min |
| **Jauna tēma (Apgūsti)** | Pēc skolotāja ievada klātienē | izslēgts | **ieslēgts**, soli pa solim, "vadītie" uzdevumi | LLM + SymPy | tikai *Mājiens*, *Gudro ceļš* | 15–20 min |
| **Treniņš / Arēna** | Prasmju nostiprināšana | **ieslēgts** (boss ar tipiskajām kļūdām) | ieslēgts | LLM + SymPy | visas | 10–15 min |

Stratagēmu pieeja saglabājas pilnībā: Sofists 7.–8. klasē ir "Nepareizais Kaimiņš", kurš apgalvo, ka `-5 - (-3) = -8` vai `1/2 + 1/3 = 2/5` — tieši tās kļūdas, ko diagnostika izmanto kā distraktorus. **Viens kļūdu katalogs baro gan diagnostiku, gan Sofistu.**

---

## 3. Arhitektūras izmaiņas

### 3.1 Datu modelis (migrācija `schema_v2.sql`)

```sql
-- 1. Klase kļūst par datiem, nevis CHECK
ALTER TABLE users DROP CONSTRAINT users_grade_check;
ALTER TABLE users ADD CONSTRAINT users_grade_check CHECK (grade BETWEEN 5 AND 12);
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'student'
  CHECK (role IN ('student','teacher','admin'));
-- tas pats competency_standards, boss_levels

-- 2. Skolotājs un klase
CREATE TABLE classes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  teacher_id UUID NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,            -- '7.a'
  grade SMALLINT NOT NULL,
  join_code TEXT UNIQUE NOT NULL -- 6 simboli, skolēns ievada stundā
);
CREATE TABLE class_members (class_id UUID, user_id UUID, PRIMARY KEY (class_id, user_id));

-- 3. Parametrizēti uzdevumu šabloni (aizstāj statisko problem_text)
CREATE TABLE problem_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT UNIQUE NOT NULL,          -- 'G7.NEG.SUB', 'G8.INEQ.NEGDIV'
  competency_code TEXT NOT NULL,      -- Skola2030 SR kods
  grade SMALLINT NOT NULL,
  block TEXT NOT NULL,                -- diagnostikas bloks A1..A5 / B1..B5
  generator_key TEXT NOT NULL,        -- atslēga uz JS ģeneratoru src/lib/generators/
  params JSONB NOT NULL,              -- diapazoni: {"A":[5,25],"B":[5,25]}
  difficulty SMALLINT NOT NULL,
  misconception_tags TEXT[] NOT NULL  -- kuras kļūdas šis uzdevums atklāj
);

-- 4. Stundas uzdevums (skolotājs piešķir klasei)
CREATE TABLE assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_id UUID REFERENCES classes(id),
  mode TEXT NOT NULL CHECK (mode IN ('diagnostic','learn','arena')),
  template_codes TEXT[] NOT NULL,
  opens_at TIMESTAMPTZ, closes_at TIMESTAMPTZ
);

-- 5. Diagnostikas sesija — nekad nedzēš, skolotājam vajag vēsturi
CREATE TABLE diagnostic_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_code TEXT UNIQUE NOT NULL,   -- 'TEST-7-A84F'
  seed INTEGER NOT NULL,               -- atkārtojamība: seed → tie paši skaitļi
  user_id UUID REFERENCES users(id),
  assignment_id UUID REFERENCES assignments(id),
  answers JSONB NOT NULL DEFAULT '[]', -- [{templateCode, params, chosen, correct, misconceptionTag, ms}]
  radar JSONB,                         -- {"A1":"green","A2":"yellow",...}
  total_ms INTEGER,
  started_at TIMESTAMPTZ DEFAULT NOW(), finished_at TIMESTAMPTZ
);
```

`diagnostic_sessions.radar` + `answers[].misconceptionTag` pēc testa tiek **ierakstīts `student_models.misconceptions` / `topics_struggling`** — esošais `updateModel()` saņem jaunu ieejas avotu, nevis tiek pārrakstīts.

### 3.2 Jauns slānis: deterministiskie ģeneratori (`src/lib/generators/`)

Viens fails uz bloku, kopīgs interfeiss:

```ts
// src/lib/generators/types.ts
export interface GeneratedProblem {
  templateCode: string;
  params: Record<string, number>;
  statementLatex: string;          // renderē MathRenderer
  correctAnswer: string;           // kanoniskā forma
  sympyCheck?: string;             // ja vajag simbolisku pārbaudi (Platons)
  distractors: Distractor[];       // tieši 3
  blockId: 'A1'|'A2'|'A3'|'A4'|'A5'|'B1'|'B2'|'B3'|'B4'|'B5';
}
export interface Distractor {
  value: string;
  misconceptionTag: string;        // 'neg_double_minus', 'frac_add_numerators'
  sophistLine: string;             // ko Sofists saka, aizstāvot šo kļūdu — pārizmanto Arēnā!
}
export type Generator = (rng: Rng) => GeneratedProblem;
```

`Rng` — seeded PRNG (mulberry32), seed = hash(session_code). Tas dod: (a) unikālus variantus katram, (b) **atkārtojamību** — skolotājs pēc koda var atvērt tieši tos pašus skaitļus, (c) testējamību.

Ģeneratoru saraksts (10 bloki × 2–3 šabloni = ~25 ģeneratori, katrs ar unit-testiem):

**7. klase (5.–6. kl. audits)**
- A1 `negIntSub` `-A - (-B)`, `negIntMulDiv`; distraktori: `-(A+B)`, `A+B`, `B-A` ar zīmes kļūdu
- A2 `fracAddUnlike` `A/B + C/D` (saucēji ≤12, rezultātu saīsina); distraktori: skaitītājs+skaitītājs/saucējs+saucējs, aizmirsts paplašinājums, nesaīsināts (tas nav kļūda — jāpieņem kā ekvivalents!)
- A3 `percentDiscount` (cena × (1 − p%)), `percentOfPath`; distraktori: p% nevis atlikums, dala ar 100 divreiz
- A4 `linEq` `Ax + B = C`; distraktori: `(C+B)/A`, `C−B` (aizmirsta dalīšana), `A/(C−B)`
- A5 `rectPerimFromArea` (dots S un viena mala); distraktori: `2(S/a)`, `S/a + a`, laukums vietā perimetra

**8. klase (7. kl. audits)**
- B1 `expandCollect` `A(Bx − C) − Dx`; distraktori: iekavas atver tikai pirmajam, zīme pie C, saskaita nesavienojamos
- B2 `ineqNegDiv` `-Ax ≤ B`; distraktori: zīme neapgriezta (galvenā!), `x ≤ B/A`, `x ≥ −B/A`
- B3 `parallelLines` dots `y = kx + b`, jāizvēlas paralēlā; distraktori: tas pats `b`, `k` ar pretēju zīmi, `1/k`
- B4 `powerRules` `x^A · x^B / x^C`; distraktori: `A·B−C`, `A+B+C`, `(A+B)/C`
- B5 `triangleAngles` (vienādsānu, dots virsotnes leņķis); distraktori: `180−α` bez dalīšanas, `α`, `90−α`

Atbildes ekvivalence (2/4 = 1/2, 0.5 = 1/2) — caur esošo `validateExpression` SymPy vai vienkāršu racionālo skaitļu normalizāciju JS (ātrāk; SymPy tikai B-blokiem ar `x`).

### 3.3 Maršruti un lapas

```
src/app/
  join/page.tsx                 # skolēns ievada klases kodu + vārdu (bez e-pasta reģistrācijas!)
  diagnostic/[code]/page.tsx    # tests: progresa josla, tāfele, bez taimera
  diagnostic/[code]/result/     # radars, kļūdu skaidrojumi, Print/PDF
  learn/[templateCode]/page.tsx # "Apgūsti" režīms — Sokrāts vadītais uzdevums
  teacher/page.tsx              # klases panelis: radari visai klasei, kurš uz 🔴
  teacher/class/[id]/page.tsx   # piešķirt assignment, eksportēt CSV
  api/diagnostic/route.ts       # POST start (seed), PATCH answer, POST finish → radars
  api/teacher/route.ts          # klases CRUD, rezultāti (RLS: tikai savas klases)
```

**Autentifikācija klasei.** Pilna e-pasta reģistrācija 7. klasei stundā neder (10 min pazūd). Risinājums: skolotājs izveido klasi → `join_code`; skolēns `/join` ievada kodu + vārdu → Supabase **anonymous sign-in** + ieraksts `class_members`. Vēlāk vecāki/skolēns var "pielīmēt" e-pastu (Supabase `linkIdentity`). Nav paroļu, nav pazaudētu kontu.

### 3.4 AI promptu pielāgošana (nevis pārrakstīšana)

`prompts.ts` saņem `gradeBand: 'basic' | 'secondary'` parametru:

- Sokrāts `basic`: "Raksti 1–2 īsus teikumus. Viens jautājums vienā ziņā. Lieto konkrētus skaitļus no uzdevuma, nevis vispārīgus terminus. Ja skolēns 2 reizes pēc kārtas kļūdās vienā vietā, dod mini-piemēru ar citiem skaitļiem."
- Sofists `basic`: mazāk teatrālisma, vairāk "pārliecināta klasesbiedra" tonis; **obligāti** izmanto `Distractor.sophistLine` no ģeneratora, nevis izdomā kļūdu pats (LLM 7. kl. uzdevumos mēdz izdomāt nepareizas "pareizās" atbildes).
- Platons: nemainīts, bet `CORRECT ANSWER` kontekstā nāk no ģeneratora, nevis no DB teksta.

### 3.5 Kārtis 7.–8. klasē

Saglabā visas 6, maina `unlockAt` no globālā līmeņa uz **radara krāsu blokā**:
- 🟢 blokā → Arēnā atbloķētas visas kārtis;
- 🟡 → *Mājiens*, *Analīze*, *Vairogs*;
- 🔴 → tikai *Mājiens* + jauna kārts **"Paraugs"** (`effect: 'worked_example'`, Sokrāts parāda pilnībā atrisinātu *citu* uzdevumu ar tādiem pašiem soļiem). Tas ir pedagoģiski pamatots (worked-example effect) un nepārkāpj "nekad nedod atbildi" — atbilde tiek dota citam uzdevumam.

---

## 4. Izstrādes fāzes

| Fāze | Saturs | Ilgums | Rezultāts klasē |
|---|---|---|---|
| **0. Pamati** | Grade CHECK → diapazons; `role`; `/api/admin` auth (tikai `teacher`/`admin`); Vitest + pirmie testi; `Rng` | 1 ned. | — |
| **1. Ģeneratori** | 10 bloku ģeneratori + distraktori + testi (katram: atbilde pareiza, 3 distraktori atšķirīgi, neviens nesakrīt ar pareizo, parametri diapazonā — 1000 seed'i) | 2 ned. | — |
| **2. Diagnostika** | `/join`, `diagnostic/*`, API, radars, kļūdu skaidrojumi (skaitļu taisne SVG, kopsaucēja vizuālis), Print CSS | 2 ned. | **Pirmais tests klasē** (papīrs blakus kā rezerve) |
| **3. Skolotāja panelis** | Klases radars (heatmap: skolēni × bloki), CSV eksports, assignment | 1 ned. | Skolotājs redz, ar ko strādāt klātienē |
| **4. "Apgūsti" režīms** | Sokrāts `basic` tonis, vadītie uzdevumi no tiem pašiem ģeneratoriem, kārts *Paraugs* | 2 ned. | Jaunas tēmas apguve ar rīku |
| **5. Arēna 7.–8. kl.** | Sofists lieto `sophistLine`; kārtis pēc radara; 7.–8. kl. prasmju koks (`M7.*`, `M8.*` SR kodi) | 2 ned. | Treniņš + gamifikācija |
| **6. Atkārtotā diagnostika** | Tas pats tests pēc 6 ned. ar citu seed → radara delta ("pieaugums"), ko rāda skolēnam un skolotājam | 1 ned. | Pierādāms progress |

Fāzes 1–2 ir MVP, ar ko var iet klasē. Fāzes 4–5 ir tas, kas saglabā "Arēnas" identitāti.

### 4.1 Riski

- **LLM uz 7. kl. uzdevumiem kļūdās** → tāpēc diagnostika ir bez LLM, un Sofists saņem kļūdu no ģeneratora. Platons vienmēr ar SymPy.
- **Klases Wi-Fi / 25 skolēni vienlaikus** → diagnostika ģenerējas klientā no seed, serverim tikai 3 zvani (start/answer/finish). Atbildes glabā arī `localStorage` ar atjaunošanu pēc koda.
- **Datu aizsardzība (nepilngadīgie)** → bez e-pasta, tikai vārds + klases kods; `diagnostic_sessions` RLS: skolēns redz savu, skolotājs — savas klases. Vārdu glabā tikai `display_name`.
- **Trauksme** → bez taimera UI (laiks tiek fiksēts fonā `total_ms`), neitrāla valoda rezultātos ("jātrenējas", nevis "nepareizi"), radars nav rādīts citiem skolēniem (nav leaderboard diagnostikai).

---

## 5. Pilnveidotais diagnostikas prompts

Oriģinālais prompts prasīja **atsevišķu, vienpakalpojuma lietotni** ("Single-Page Web lietotne… HTML5 + Vanilla JS") ar savu ievadi (vārds, uzvārds), savu sesiju un savu rezultātu loģiku. Tas sabrucinātu esošo ideju trīs veidos: (1) dublētu uzdevumu dzinēju, (2) rezultāts nenonāktu `student_models` → Sokrāts un kārtis par to neko nezina, (3) vēlreiz "9 | 12" tipa strupceļš — cita lietotne citai klasei.

Zemāk — pārstrādātā versija, ko var dot Claude Code / citam aģentam kā Fāzes 1–2 uzdevumu. Galvenās izmaiņas iezīmētas ar `[IZM.]`.

```markdown
# Uzdevums: Diagnostikas modulis Sokrāta Arēnā (7. un 8. klase, Skola2030)

Tu strādā esošā Next.js 16 + Supabase + TypeScript repozitorijā `math_arena`
(Sokrāta Arēna). NEVEIDO jaunu lietotni. [IZM.] Pievieno diagnostikas moduli,
kas pārizmanto esošos moduļus:
- `src/components/MathRenderer.tsx` (KaTeX) — formulas
- `src/components/Whiteboard.tsx` — melnraksta tāfele (lieto bez Realtime props)
- `src/lib/sandbox/pyodide.ts` → `validateExpression` — atbilžu ekvivalence,
  kad atbildē ir mainīgais
- `src/lib/ai/studentModel.ts` → `updateModel` — rezultāts JĀIERAKSTA
  `student_models.misconceptions` un `topics_struggling`
- Tailwind 4, framer-motion — tie jau ir projektā

Pirms sāc: izlasi `docs/PLAN-7-8-KLASE.md` §3.1–3.3 un ievēro tur doto
datu modeli un maršrutus. Nemaini esošo boss-fight, co-op, achievements kodu.

## 0. Ierobežojumi (kritiski)
- [IZM.] Diagnostikā NAV OpenAI izsaukumu. Pareizās atbildes un distraktorus
  rēķina tīrs TypeScript (`src/lib/generators/`). LLM neuzticamība 7. kl.
  aritmētikā ir pierādīta — tas nav pieļaujams vērtēšanā.
- Katrs ģenerators ir tīra funkcija `(rng: Rng) => GeneratedProblem`, kur `Rng`
  ir seeded PRNG (mulberry32). Viens un tas pats seed → tie paši skaitļi.
- Katram ģeneratoram Vitest tests, kas 1000 seed'os pārbauda: pareizā atbilde
  atbilst neatkarīgam aprēķinam; tieši 3 distraktori; visi 4 varianti
  savstarpēji atšķirīgi; parametri diapazonā; nav dalīšanas ar 0; daļas
  saīsinātas.
- Nekādu `any`. Nekādu mutāciju (jauni objekti, nevis `push` uz koplietotu).
- Faili ≤ 400 rindām; viens bloks = viens fails.

## 1. Identifikācija un unikālā versija
- [IZM.] Skolēns neievada vārdu/uzvārdu kā brīvu tekstu katrā testā. Viņš ienāk
  ar klases kodu (`/join`: klases kods + vārds → Supabase anonymous sign-in,
  ieraksts `class_members`). Turpmāk vārds nāk no `users.display_name`.
- Uzsākot testu, serveris (`POST /api/diagnostic`) izveido `diagnostic_sessions`
  ierakstu: `session_code` formātā `TEST-{klase}-{4 hex}` (piem. `TEST-7-A84F`),
  `seed = hash(session_code)`. Klients ģenerē visus uzdevumus no seed lokāli.
- Blakussēdētājiem atšķiras skaitļi, bet templateCode secība un grūtība ir
  identiska (ģeneratoru saraksts ir fiksēts per klase; tikai `rng` atšķiras).

## 2. Struktūra — 5 bloki, katrā 2–3 parametrizēti uzdevumi
(tāda pati kā oriģinālā promptā — A1..A5 7. klasei, B1..B5 8. klasei; pilns
šablonu un distraktoru saraksts: `docs/PLAN-7-8-KLASE.md` §3.2)

[IZM.] Katram distraktoram obligāts lauks `misconceptionTag` (stabils slug,
piem. `neg_double_minus`, `frac_add_numerators`, `ineq_sign_not_flipped`) un
`sophistLine` (1 teikums latviski, kā "pārliecināts klasesbiedrs" aizstāv šo
kļūdu). `sophistLine` tiks lietots Arēnā kā Sofista replika — tas ir tilts
starp diagnostiku un stratagēmu spēli.

## 3. UI / UX
- Maršruts `src/app/diagnostic/[code]/page.tsx`. Pasteļtoņi, noapaļoti stūri,
  mierīgs fons — bet lieto esošās Tailwind krāsu mainīgās no `globals.css`,
  nevis jaunu paleti. [IZM.]
- Bez redzama taimera. `performance.now()` fonā; katram jautājumam `ms`.
- Progresa josla "Jautājums X no Y".
- Poga "Tāfele" atver esošo `Whiteboard` sānu panelī (mobilajā — pilnekrāns).
- Atbildes: 4 pogas (1 pareizā + 3 distraktori, nejauša secība no rng).
  Atbildi var mainīt līdz "Tālāk". Atpakaļ nevar (vienkāršāk, mazāk trauksmes).
- Atbildes pēc katra jautājuma `PATCH /api/diagnostic` UN `localStorage`
  (atslēga `diag:{session_code}`); pārlādējot lapu — turpina no tās pašas vietas.

## 4. Rezultāts un diagnostika
`POST /api/diagnostic/finish` aprēķina un saglabā `radar`:
- bloks 🟢 ja ≥ 80 % pareizi, 🟡 ja 40–79 %, 🔴 ja < 40 %.
- Kļūdu cēloņi: katrs nepareizais `chosen` ir konkrēts `misconceptionTag` →
  grupē pēc taga, rāda biežāko katrā blokā.
- Skaidrojumi: `src/lib/diagnostics/explanations.tsx` — mape
  `misconceptionTag → React komponente`. Obligāti vismaz:
  `neg_*` → SVG skaitļu taisne ar animētu bultu (framer-motion);
  `frac_*` → divu taisnstūru vizuālis ar kopsaucēju;
  `ineq_sign_not_flipped` → piemērs ar konkrētiem skaitļiem, kas parāda,
  kāpēc zīme apgriežas.
  Pārējiem — 2–3 teikumi teksta + pareizi atrisināts piemērs ar citiem skaitļiem.
- [IZM.] Pēc finish: `updateModel(userId, …)` ar `misconceptions` = visi tagi,
  `topics_struggling` = 🔴 un 🟡 bloku competency kodi. Tas atbloķē kārtis
  Arēnā pēc `docs/PLAN-7-8-KLASE.md` §3.5.
- Rezultātu lapa `diagnostic/[code]/result/page.tsx`: radars (5 krāsaini
  bloki vai SVG radar chart), kļūdu skaidrojumi, "Mans mikro-mērķis" (viens
  teikums no mapes `misconceptionTag → mērķis`, piem. "Nākamajā sarunā ar
  skolotāju: kāpēc −(−3) ir +3").
- Poga "Drukāt / PDF" → `window.print()` ar `@media print` stilu:
  vārds, klase, session_code, datums, radars, kļūdu analīze, mikro-mērķis.
  Bez ārējām PDF bibliotēkām.

## 5. Skolotāja minimums (šajā uzdevumā)
- `src/app/teacher/page.tsx`: tabula skolēni × bloki ar 🟢🟡🔴, klikšķis uz
  šūnas → tā skolēna rezultāts. CSV eksports. Tikai `users.role = 'teacher'`.
- RLS: `diagnostic_sessions` — skolēns lasa savu; skolotājs lasa
  savu klašu dalībnieku sesijas.

## 6. Definition of Done
- `npm run build` un `npm run lint` bez kļūdām; `npx vitest run` zaļš.
- Manuāls scenārijs: skolotājs izveido klasi → 2 skolēni ar vienu kodu →
  abiem atšķirīgi skaitļi → pabeidz → skolotāja tabulā redz abus → viens
  skolēns atver Arēnu un redz, ka kārtis atbloķētas atbilstoši radaram.
```

---

## 6. Fāze 0 — paveikts (2026-08-23)

- [x] `schema_v2.sql` — grade diapazons 5–12, `users.role`, `classes`, `class_members`, `problem_templates`, `assignments`, `diagnostic_sessions`, RLS, `M7.*`/`M8.*` kompetenču seed. **Jāpalaiž Supabase SQL editorā pēc `schema.sql`.**
- [x] `src/lib/auth/requireRole.ts` + `/api/admin` tagad prasa `teacher`/`admin` lomu.
- [x] Vitest (`npm test`, `npm run test:coverage`), `src/lib/generators/rng.ts` (mulberry32 + FNV-1a `hashSeed`).
- [x] `src/lib/generators/types.ts` (`GeneratedProblem`, `Distractor` ar `misconceptionTag` + `sophistLine`), `testUtils.ts` (kopīgie invarianti 1000 seed'os), reģistrs `index.ts`.
- [x] Pirmais ģenerators `a1NegativeIntegers.ts` (`G7.NEG.SUB`) — paraugs pārējiem.
- [x] `src/lib/grade.ts` — `Grade = 7 | 8 | 9 | 12`; `9 | 12` aizstāts 10 failos; login/admin selektori no `GRADES`.


## 7. Fāze 1 — paveikts (2026-08-23)

- [x] 10 ģeneratori (viens šablons katrā blokā A1–A5, B1–B5), katrs ar 3–4 kļūdu kandidātiem (`misconceptionTag` + `sophistLine`) un 1000 seed'u testiem (`grade7.test.ts`, `grade8.test.ts`).
- [x] Kopīgie palīgi: `distractors.ts` (`pickDistinct`, `numericSlipFallback`), `rational.ts` (precīza daļu aritmētika, `fmtLinear`).
- [x] `registry.ts` (`GENERATORS`, `getGenerator`) un `blueprint.ts` — `buildDiagnostic(grade, sessionCode)` dod 10 jautājumus (2 uz bloku), fiksētā secībā, ar seed-sajauktiem atbilžu variantiem; tīra funkcija.
- [x] Pārklājums `src/lib/generators`: 95 % rindu.

Pedagoģiski lēmumi, kas jāzina skolotājam:
- A3: **50 % atlaide izņemta** — tad "atlaides summa" = "jaunā cena" un kļūdu nevar diagnosticēt.
- Kandidātiem ir prioritāte: pirmais vienmēr ir bloka *galvenā* kļūda (piem. `ineq_sign_not_flipped`, `frac_add_numerators_and_denominators`), testi garantē, ka tā vienmēr ir starp variantiem.
- Atbildes ir kanoniskas virknes (saīsinātas daļas, `x \geq -3`, `3x - 5`) — salīdzināšana pēc `===`, SymPy vajadzīgs tikai "Apgūsti"/Arēnas brīvajām atbildēm.

Atlikušais no §3.2 ieceres: otrs šablons katrā blokā (piem. `negIntMulDiv`, `percentOfPath`) — pievienot, kad pirmais klases tests parādīs, kur vajag vairāk variācijas.

Nākamais: Fāze 2 — `/join`, `diagnostic/[code]`, API, radars, skaidrojumi, Print.

## 8. Fāze 2 — paveikts (2026-08-23), produkcijā https://arena.scrim42.com

- [x] `/join` — klases kods + vārds → Supabase anonīmā pieteikšanās → `join_class()` (SECURITY DEFINER, `schema_v2.sql` §9). **Supabase Auth → Providers → Anonymous sign-ins jāieslēdz.**
- [x] `/api/diagnostic` — `start` (kods `TEST-{7|8}-XXXX`, seed), `PATCH` autosave, `finish` → radars + ieraksts `student_models` (`misconceptions`, `topics_struggling`, `topics_mastered`).
- [x] `/diagnostic` sākuma ekrāns, `/diagnostic/[code]` tests (progresa josla, bez taimera, tāfele, localStorage atjaunošana), `/diagnostic/[code]/result` (radars 🟢🟡🔴, kļūdu skaidrojumi: skaitļu taisne / daļu joslas / nevienādības pārbaude, mikro-mērķis, druka).
- [x] `src/lib/diagnostics/` — `radar.ts` (tīrs vērtējums, testi), `blocks.ts`, `microGoals.ts` (37 tagi), `useDiagnosticRun.ts`.
- [x] Galvenajā lapā ikona 🎯 → `/diagnostic`.

### Datubāze (atrisināts 2026-08-23)
MathArena dzīvo Supabase projektā **OpenSchool** (`bsyinlfejuysatolqtli`) atsevišķā Postgres shēmā **`arena`** — OpenSchool `public` tabulas (`users`, `participants`, `messages`…) nav aiztiktas. `schema.sql` + `schema_v2.sql` palaisti; PostgREST eksponē `arena` (`pgrst.db_schemas`); klienti lieto `db: { schema: 'arena' }` (`src/lib/supabase/schema.ts`), Realtime abonementi — `schema: 'arena'`.
Vercel un `.env.local` norāda uz OpenSchool. Atlikušais manuālais solis: **Supabase Dashboard → Authentication → Sign In / Providers → Anonymous sign-ins → ON** (bez tā `/join` atbild "anonīmā pieteikšanās nav ieslēgta").

## 9. Fāze 3 — paveikts (2026-08-23), produkcijā

- [x] `/teacher` — klases izveide (nosaukums + klase → 5 zīmju kods bez 0/O/1/I), pievienošanās slēgšana/atvēršana, skolēnu skaits.
- [x] `/teacher/class/[id]` — tabula skolēni × bloki (🟢🟡🔴 no pēdējās pabeigtās diagnostikas), minūtes, mikro-mērķis katram; bloku kopsavilkums (cik 🔴, biežākā kļūda klasē); klikšķis uz vārda → skolēna rezultātu lapa; **CSV eksports** (`;` atdalītājs, BOM — atveras Excel latviski).
- [x] `/api/teacher` (GET klases / GET ?classId / POST create_class, toggle_class) aiz `requireRole(['teacher','admin'])`.
- [x] `src/lib/teacher/` — `joinCode.ts`, `export.ts` (tīrs CSV, testi).
- [x] Galvenajā lapā ikona 👩‍🏫 (tikai `role` teacher/admin).

DB-līmeņa e2e tests (skolotājs → klase → skolēns `join_class` → diagnostika → skolotājs redz, anonīms neredz) atklāja un izlaboja:
- **RLS rekursija** `classes` ↔ `class_members` → SECURITY DEFINER palīgi `my_class_ids()`, `my_taught_class_ids()`.
- **Lomas pašpiešķiršana** — vecā "update own profile" politika ļāva skolēnam uzlikt sev `teacher`. Tagad trigeris `guard_role_change` ļauj mainīt `role` tikai service_role. (Abi labojumi iekļauti `schema_v2.sql` beigās un palaisti.)

**Kā piešķirt skolotāja lomu** (vienīgais veids — apzināti): `UPDATE arena.users SET role='teacher' WHERE display_name='…';` caur `supabase db query --linked` vai Dashboard SQL editoru.

## 10. Fāze 4 — paveikts (2026-08-23), produkcijā

- [x] `/learn` — tēmu izvēle pēc pēdējā radara (🔴 vispirms), `/learn/[blockId]` — viens ģenerēts uzdevums, Sokrāts (tikai mentors, Sofists izslēgts), kārtis *Mājiens*, *Paraugs*, *Gudro ceļš*; "Atrisināti" skaitītājs, "Nākamais uzdevums" = jauns seed.
- [x] `prompts.ts` — `gradeBand: 'basic' | 'secondary'`; 7.–8. klasei Sokrāts raksta 1–3 īsus teikumus, vienu jautājumu, ar uzdevuma skaitļiem, nosauc soli. Automātiski `basic`, ja `scenario.grade ≤ 8` — tātad arī Arēnā 7.–8. kl. bosiem.
- [x] Jauna kārts **Paraugs** (`worked_example`): Sokrāts pilnībā atrisina *citu* tāda paša tipa uzdevumu — "nekad nedod atbildi" paliek spēkā skolēna uzdevumam. `CARDS_BY_RADAR` (🟢 visas / 🟡 4 / 🔴 Mājiens + Paraugs) un `useStratagemDeck({ allowedIds })` — gatavs Fāzei 5.
- [x] `/api/chat` — `mode: 'learn', learn: { blockId, seed }`: serveris pats pārbūvē uzdevumu no seed (klients nevar viltot atbildi); `learnSolved` = deterministiska pārbaude `answerCheck.ts` (pēdējais skaitlis / daļa / `x ≥ -3` / `2x - 3`) VAI Platons. Kāršu pieprasījumi neraksta `student_models`.
- [x] Platons vērtē jau pirmo ziņu mentora režīmā.

### Izlabota esoša Arēnas kļūda
Platons `expected` laukā mēdz rakstīt vērtību (`-1`), nevis starpību; orkestrators to sūtīja SymPy kā "jābūt 0" → **pareizas atbildes tika pārrakstītas uz nepareizām** (pārbaudīts: `-25 − (−24) = −1` → `isCorrect: false`). Tagad SymPy testē abas interpretācijas un pārraksta AI tikai, ja var pierādīt; parsēšanas kļūda → AI vērdikts paliek.

### ⚠️ OpenAI atslēga
`OPENAI_API_KEY` gan `.env.local`, gan Vercel produkcijā ir **nederīga** (401) — Arēna/Apgūsti produkcijā nestrādās, kamēr nav jaunas atslēgas (`vercel env add OPENAI_API_KEY production`). Lokālais tests veikts ar pagaidu derīgu atslēgu (nav saglabāta).

## 11. Fāze 5 — paveikts (2026-08-23), produkcijā

- [x] `/arena` (bosu izvēle pa blokiem, rāda radara krāsu un pieejamās kārtis) un `/arena/[blockId]` — boss fight uz **ģenerēta** uzdevuma: Sofists aizstāv ģeneratora pirmo distraktoru (`sophistLine`), nevis izdomā kļūdu. Kārtis pēc radara: 🟢 visas 6 / 🟡 Mājiens, Analīze, Vairogs, Gudro ceļš / 🔴 Mājiens + Paraugs. Uzvara → "Nākamais boss" (jauns seed) + ieraksts `skill_unlocks` (`POST /api/skills`).
- [x] `/api/chat` `mode: 'arena_generated'` — serveris pārbūvē uzdevumu no seed; deterministiska atbildes pārbaude: pareiza gala atbilde = vismaz 34 bojājums (3 trāpījumi = uzvara), Platona "nepareizi" = 0. Dzīvais tests: piekrišana Sofistam → 0; "zīme apgriežas: x ≤ −5" → 34.
- [x] Sofists `basic` tonis (pārliecināts klasesbiedrs, 1–2 teikumi, tieši TRAP apgalvojums) — automātiski, ja `grade ≤ 8`.
- [x] `ChatInterface` — `requestExtras` (scenārijs, `userId`). **Blakusatradums:** galvenā Arēna nekad nesūtīja `userId` → XP un skolēna modelis tur nekad neatjauninājās; tagad sūta.
- [x] Prasmju koks 7.–8. klasei `MATH_SKILL_TREE_BASIC` (M7.* → M8.* → vārti uz M9.A.1), `/api/skills?band=basic`, lapa izvēlas pēc `profile.grade`.
- [x] Galvenajā lapā 7.–8. kl. skolēnam banneris uz `/arena` (noklusētais boss ir 12. kl. logaritmi).

### ⚠️ OpenAI atslēga
Iedotā atslēga `sk-proj-…NGwA` pēc OpenAI atbildes ir **nederīga** (`invalid_api_key` arī uz chat completion). Uzlikta `.env.local` un Vercel production, kā prasīts, bet Arēna/Apgūsti/bosi produkcijā atbildēs ar kļūdu, kamēr nav derīgas atslēgas. Lokālie testi veikti ar pagaidu derīgu atslēgu (nav saglabāta).

## 12. Fāze 6 — paveikts (2026-08-23), produkcijā

- [x] `src/lib/diagnostics/delta.ts` — `radarDelta`, `trendOf` (🔴<🟡<🟢), `summarizeDelta`; testi.
- [x] `/api/diagnostic?history=1` (pēdējās 20 pabeigtās), `GET ?code=` tagad atgriež `previous` (iepriekšējā tās pašas klases pabeigtā sesija).
- [x] Rezultātu lapa — sadaļa "Salīdzinājums ar <datums>": katram blokam 🔴→🟢 ↑ / ↓ / =, teksts "Pieaugums N tēmās / Kritums — pārrunā ar skolotāju". Iet arī uz druku.
- [x] `/diagnostic` sākums — iepriekšējo radaru saraksts (ar saitēm), dienas kopš pēdējā, ieteikums ~6 nedēļas; poga "Atkārtot diagnostiku".
- [x] Skolotāja tabula — ↑/↓ pie šūnas pret iepriekšējo reizi (tooltip ar iepriekšējo krāsu); API dod `previousRadar`.

### ⚠️ OpenAI atslēga (joprojām)
Arī otrā iedotā atslēga (`…laIA`, 164 zīmes — formāts pareizs) OpenAI atbild `invalid_api_key`. Produkcijā nav uzlikta. Derīga ir `whiterabbit/.env` atslēga (tas pats konts) — vajag atļauju to lietot, vai jaunu atslēgu no platform.openai.com → API keys (pārliecinies, ka projekts ir tas, kam ir billing).
