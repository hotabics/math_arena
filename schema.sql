-- ============================================================
-- MathArena lives in its own Postgres schema `arena` so it can share a
-- Supabase project (OpenSchool, ref bsyinlfejuysatolqtli) without touching
-- that project's `public` tables. Clients use `db: { schema: 'arena' }`.
-- ============================================================
CREATE SCHEMA IF NOT EXISTS arena;
GRANT USAGE ON SCHEMA arena TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA arena GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA arena GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA arena GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;

-- ============================================================
-- Sokrāta Arēna: Matemātikas Stratagēmas
-- Supabase PostgreSQL Schema
-- ============================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- -----------------------------------------------------------
-- USERS
-- Extends Supabase auth.users with app-specific profile data
-- -----------------------------------------------------------
CREATE TABLE arena.users (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_id       UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name  TEXT NOT NULL DEFAULT 'Skolēns',
  grade         SMALLINT NOT NULL CHECK (grade IN (9, 12)),
  xp            INTEGER NOT NULL DEFAULT 0,
  level         INTEGER NOT NULL DEFAULT 1,
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_auth_id ON arena.users(auth_id);

-- -----------------------------------------------------------
-- COMPETENCY STANDARDS (Skola2030)
-- Maps to Latvian national curriculum standards
-- -----------------------------------------------------------
CREATE TABLE arena.competency_standards (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code        TEXT NOT NULL UNIQUE,   -- e.g. 'M9.A.1', 'M12.AN.3'
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  grade       SMALLINT NOT NULL CHECK (grade IN (9, 12)),
  domain      TEXT NOT NULL CHECK (domain IN ('algebra', 'geometry', 'analysis', 'statistics', 'number_theory')),
  prerequisites TEXT[] NOT NULL DEFAULT '{}',  -- codes of prerequisite competencies
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_competency_grade ON arena.competency_standards(grade);
CREATE INDEX idx_competency_domain ON arena.competency_standards(domain);

-- -----------------------------------------------------------
-- SKILL UNLOCKS
-- Per-user mastery of competency nodes
-- -----------------------------------------------------------
CREATE TABLE arena.skill_unlocks (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES arena.users(id) ON DELETE CASCADE,
  competency_code TEXT NOT NULL,
  mastery         SMALLINT NOT NULL DEFAULT 0 CHECK (mastery BETWEEN 0 AND 100),
  boss_victories  INTEGER NOT NULL DEFAULT 0,
  total_attempts  INTEGER NOT NULL DEFAULT 0,
  unlocked_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, competency_code)
);

CREATE INDEX idx_skill_unlocks_user ON arena.skill_unlocks(user_id);

-- -----------------------------------------------------------
-- BOSS LEVELS
-- Defines boss fight scenarios with a Sophist opponent.
-- Each level has a math problem the student must solve while
-- the Sophist tries to mislead them.
-- -----------------------------------------------------------
CREATE TABLE arena.boss_levels (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title           TEXT NOT NULL,
  description     TEXT NOT NULL,
  grade           SMALLINT NOT NULL CHECK (grade IN (9, 12)),
  topic           TEXT NOT NULL,
  difficulty      SMALLINT NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
  problem_text    TEXT NOT NULL,
  correct_answer  TEXT NOT NULL,
  sophist_trap    TEXT,
  hints           JSONB DEFAULT '[]'::JSONB,
  xp_reward       INTEGER NOT NULL DEFAULT 100,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  competency_id   UUID REFERENCES arena.competency_standards(id),
  template_vars   JSONB NOT NULL DEFAULT '{}'::JSONB,
  sympy_answer    TEXT,
  boss_max_health INTEGER NOT NULL DEFAULT 100,
  boss_name       TEXT NOT NULL DEFAULT 'Sofists',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_boss_levels_grade ON arena.boss_levels(grade);
CREATE INDEX idx_boss_levels_topic ON arena.boss_levels(topic);
CREATE INDEX idx_boss_levels_difficulty ON arena.boss_levels(difficulty);
CREATE INDEX idx_boss_levels_competency ON arena.boss_levels(competency_id);

-- -----------------------------------------------------------
-- CHAT SESSIONS
-- -----------------------------------------------------------
CREATE TABLE arena.chat_sessions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES arena.users(id) ON DELETE CASCADE,
  boss_level_id   UUID REFERENCES arena.boss_levels(id),
  title           TEXT NOT NULL DEFAULT 'Jauna sesija',
  agent_type      TEXT NOT NULL DEFAULT 'socrates' CHECK (agent_type IN ('socrates', 'sophist', 'plato')),
  messages        JSONB NOT NULL DEFAULT '[]'::JSONB,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'abandoned')),
  score           INTEGER DEFAULT 0,
  boss_health     INTEGER NOT NULL DEFAULT 100,
  progress        INTEGER NOT NULL DEFAULT 0,
  card_states     JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_sessions_user ON arena.chat_sessions(user_id);
CREATE INDEX idx_chat_sessions_status ON arena.chat_sessions(status);

ALTER PUBLICATION supabase_realtime ADD TABLE arena.chat_sessions;

-- -----------------------------------------------------------
-- CO-OP ROOMS
-- Real-time collaborative boss fights for two players
-- -----------------------------------------------------------
CREATE TABLE arena.coop_rooms (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_code       TEXT NOT NULL UNIQUE,         -- 6-char join code
  host_id         UUID NOT NULL REFERENCES arena.users(id) ON DELETE CASCADE,
  guest_id        UUID REFERENCES arena.users(id) ON DELETE SET NULL,
  boss_level_id   UUID NOT NULL REFERENCES arena.boss_levels(id),
  status          TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'completed', 'abandoned')),
  boss_health     INTEGER NOT NULL DEFAULT 150,
  boss_max_health INTEGER NOT NULL DEFAULT 150,
  messages        JSONB NOT NULL DEFAULT '[]'::JSONB,
  whiteboard_data JSONB NOT NULL DEFAULT '[]'::JSONB,
  host_card       TEXT,                          -- card effect pending from host
  guest_card      TEXT,                          -- card effect pending from guest
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_coop_rooms_code ON arena.coop_rooms(room_code);
CREATE INDEX idx_coop_rooms_status ON arena.coop_rooms(status);
CREATE INDEX idx_coop_rooms_host ON arena.coop_rooms(host_id);

ALTER PUBLICATION supabase_realtime ADD TABLE arena.coop_rooms;

-- -----------------------------------------------------------
-- STUDENT MODELS (Phase 3.3)
-- Long-term learning state per student
-- -----------------------------------------------------------
CREATE TABLE arena.student_models (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID NOT NULL UNIQUE REFERENCES arena.users(id) ON DELETE CASCADE,
  misconceptions      JSONB NOT NULL DEFAULT '[]'::JSONB,
  strengths           JSONB NOT NULL DEFAULT '[]'::JSONB,
  difficulty_level    SMALLINT NOT NULL DEFAULT 2 CHECK (difficulty_level BETWEEN 1 AND 5),
  total_sessions      INTEGER NOT NULL DEFAULT 0,
  correct_streak      INTEGER NOT NULL DEFAULT 0,
  best_streak         INTEGER NOT NULL DEFAULT 0,
  topics_mastered     JSONB NOT NULL DEFAULT '[]'::JSONB,
  topics_struggling   JSONB NOT NULL DEFAULT '[]'::JSONB,
  personality_profile JSONB NOT NULL DEFAULT '{"questioning_depth": "medium", "encouragement_level": "high"}'::JSONB,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_student_models_user ON arena.student_models(user_id);

-- -----------------------------------------------------------
-- DAILY CHALLENGES
-- One challenge per day, picked from boss_levels
-- -----------------------------------------------------------
CREATE TABLE arena.daily_challenges (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  challenge_date DATE NOT NULL UNIQUE,
  boss_level_id UUID NOT NULL REFERENCES arena.boss_levels(id),
  bonus_xp      INTEGER NOT NULL DEFAULT 100,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_daily_challenges_date ON arena.daily_challenges(challenge_date);

-- Tracks which users completed which daily challenges
CREATE TABLE arena.daily_challenge_completions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES arena.users(id) ON DELETE CASCADE,
  challenge_id    UUID NOT NULL REFERENCES arena.daily_challenges(id) ON DELETE CASCADE,
  completed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  xp_awarded      INTEGER NOT NULL DEFAULT 0,
  UNIQUE(user_id, challenge_id)
);

CREATE INDEX idx_daily_completions_user ON arena.daily_challenge_completions(user_id);

-- Leaderboard index for fast XP ranking
CREATE INDEX idx_users_xp ON arena.users(xp DESC);
CREATE INDEX idx_users_grade_xp ON arena.users(grade, xp DESC);

-- -----------------------------------------------------------
-- SEED: Competency Standards (Skola2030)
-- -----------------------------------------------------------
INSERT INTO arena.competency_standards (code, name, description, grade, domain) VALUES
  ('M9.A.1', 'Algebriskie izteikumi', 'Vienkāršo algebriskos izteikumus, izmantojot formulas', 9, 'algebra'),
  ('M9.A.2', 'Lineāri vienādojumi', 'Risina lineārus vienādojumus un nevienādības', 9, 'algebra'),
  ('M9.A.3', 'Kvadrātvienādojumi', 'Risina kvadrātvienādojumus, Vjeta teorēma', 9, 'algebra'),
  ('M9.G.1', 'Trīsstūri un četrstūri', 'Aprēķina laukumus, perimetrus, leņķus', 9, 'geometry'),
  ('M9.G.2', 'Pitagora teorēma', 'Lieto Pitagora teorēmu taisnleņķa trīsstūrī', 9, 'geometry'),
  ('M9.NT.1', 'Skaitļu dalāmība', 'LKD, MKD, pirmskaitļi', 9, 'number_theory'),
  ('M12.A.1', 'Logaritmi', 'Logaritmu īpašības un vienādojumi', 12, 'algebra'),
  ('M12.A.2', 'Eksponenciālfunkcijas', 'Eksponenciālie vienādojumi un nevienādības', 12, 'algebra'),
  ('M12.AN.1', 'Atvasinājumi', 'Funkciju atvasinājumi un to lietojumi', 12, 'analysis'),
  ('M12.AN.2', 'Integrāļi', 'Noteiktie un nenoteiktie integrāļi', 12, 'analysis'),
  ('M12.G.1', 'Trigonometrija', 'Trigonometriskās funkcijas un identitātes', 12, 'geometry'),
  ('M12.S.1', 'Varbūtība un statistika', 'Varbūtības pamati, kombinatorika', 12, 'statistics');

-- -----------------------------------------------------------
-- SEED: Boss Fight Problems
-- -----------------------------------------------------------
INSERT INTO arena.boss_levels (title, description, grade, topic, difficulty, problem_text, correct_answer, sophist_trap, hints, xp_reward, sympy_answer, boss_name, competency_id) VALUES

-- Grade 12: Logarithms (original)
('Logaritmu Labirints',
 'Sofists apgalvo, ka viņš var pierādīt, ka log₂(8) = 2. Atmasko viņa kļūdu!',
 12, 'Logaritmi un eksponenciālās funkcijas', 2,
 'Sofists apgalvo: "log₂(8) = 2, jo 2² = 8." Vai viņam ir taisnība? Pamato savu atbildi.',
 'log₂(8) = 3, jo 2³ = 8',
 'log₂(8) = 2, jo 2² = 8',
 '["Atceries: logₐ(b) = c nozīmē, ka aᶜ = b", "Pamēģini aprēķināt 2² un 2³", "Kurš skaitlis — 2² vai 2³ — ir vienāds ar 8?"]'::JSONB,
 150, 'log(8,2) - 3', 'Sofists Logaritmiskais',
 (SELECT id FROM arena.competency_standards WHERE code = 'M12.A.1')),

-- Grade 12: Logarithm properties
('Logaritmu Likumi',
 'Sofists apgalvo, ka log(a·b) = log(a) · log(b). Pierādi, ka viņš kļūdās!',
 12, 'Logaritmi un eksponenciālās funkcijas', 3,
 'Sofists apgalvo: "$\log(a \cdot b) = \log(a) \cdot \log(b)$". Vai šis apgalvojums ir pareizs? Parādi pretpiemēru!',
 'log(a·b) = log(a) + log(b), nevis log(a)·log(b)',
 'log(a·b) = log(a) · log(b)',
 '["Pamēģini ar konkrētiem skaitļiem: a=10, b=10", "Kas ir log(100)?", "Vai log(10)·log(10) = log(100)?"]'::JSONB,
 200, 'log(10*10) - (log(10) + log(10))', 'Sofists Reizinātājs',
 (SELECT id FROM arena.competency_standards WHERE code = 'M12.A.1')),

-- Grade 12: Derivatives
('Atvasinājumu Arēna',
 'Sofists apgalvo, ka (x²)'' = x · 2. Vai tiešām?',
 12, 'Atvasinājumi', 2,
 'Sofists saka: "Funkcijas $f(x) = x^2$ atvasinājums ir $f''(x) = x \cdot 2 = 2x$. Es vienkārši pārcēlu eksponentu!" Vai viņa pamatojums ir pareizs?',
 'Rezultāts ir pareizs (2x), bet pamatojums ir nepareizs. Jālieto atvasināšanas formula: (xⁿ)'' = n·xⁿ⁻¹',
 '(x²)'' = x·2, jo eksponentu vienkārši pārceļam',
 '["Atceries formulu: (xⁿ)'' = n·xⁿ⁻¹", "Kas notiek ar eksponentu atvasinot?", "Vai viņa metode strādās ar x³?"]'::JSONB,
 150, 'diff(x**2, x) - 2*x', 'Sofists Atvasinātājs',
 (SELECT id FROM arena.competency_standards WHERE code = 'M12.AN.1')),

-- Grade 12: Trigonometry
('Trigonometriskā Slazds',
 'Sofists apgalvo, ka sin(α+β) = sin(α) + sin(β). Atmasko kļūdu!',
 12, 'Trigonometrija', 3,
 'Sofists apgalvo: "$\sin(\alpha + \beta) = \sin\alpha + \sin\beta$". Vai šī formula ir pareiza?',
 'sin(α+β) = sin(α)cos(β) + cos(α)sin(β)',
 'sin(α+β) = sin(α) + sin(β)',
 '["Pamēģini ar α=β=90°", "Kas ir sin(180°)?", "Vai sin(90°)+sin(90°) = sin(180°)?"]'::JSONB,
 200, 'sin(pi/2 + pi/2) - (sin(pi/2) + sin(pi/2))', 'Sofists Trigonometrists',
 (SELECT id FROM arena.competency_standards WHERE code = 'M12.G.1')),

-- Grade 12: Integrals
('Integrāļu Izaicinājums',
 'Sofists apgalvo, ka ∫x dx = x². Atrodi kļūdu!',
 12, 'Integrāļi', 2,
 'Sofists apgalvo: "$\int x\, dx = x^2$". Vai viņam ir taisnība?',
 '∫x dx = x²/2 + C',
 '∫x dx = x²',
 '["Atceries formulu: ∫xⁿ dx = xⁿ⁺¹/(n+1) + C", "Kas notiek, ja atvasini x²?", "Vai (x²)'' = x?"]'::JSONB,
 175, 'integrate(x, x) - x**2/2', 'Sofists Integrētājs',
 (SELECT id FROM arena.competency_standards WHERE code = 'M12.AN.2')),

-- Grade 12: Probability
('Varbūtības Vilks',
 'Sofists apgalvo, ka P(A vai B) = P(A) + P(B) vienmēr. Vai tiešām?',
 12, 'Varbūtība', 3,
 'Sofists apgalvo: "$P(A \cup B) = P(A) + P(B)$" vienmēr un visiem notikumiem. Vai viņam ir taisnība?',
 'P(A∪B) = P(A) + P(B) - P(A∩B). Formula P(A)+P(B) strādā tikai nesavienojamiem notikumiem.',
 'P(A∪B) = P(A) + P(B) vienmēr',
 '["Padomā par diviem notikumiem, kas var notikt vienlaicīgi", "Ja P(A)=0.5, P(B)=0.5, P(A∩B)=0.2, cik ir P(A∪B)?", "Kāpēc jāatņem P(A∩B)?"]'::JSONB,
 200, NULL, 'Sofists Varbūtnieks',
 (SELECT id FROM arena.competency_standards WHERE code = 'M12.S.1')),

-- Grade 9: Quadratic equations
('Kvadrātvienādojumu Kauja',
 'Sofists domā, ka x²=9 risinājums ir tikai x=3. Pierādi pretējo!',
 9, 'Kvadrātvienādojumi', 1,
 'Sofists saka: "Ja $x^2 = 9$, tad $x = 3$." Vai viņš ir atradis visus risinājumus?',
 'x² = 9 ir divi risinājumi: x = 3 un x = -3',
 'x² = 9, tātad x = 3',
 '["Kas notiek, ja ieliec x = -3 vienādojumā?", "Cik risinājumi var būt kvadrātvienādojumam?", "Vai (-3)² = 9?"]'::JSONB,
 100, 'solve(x**2 - 9, x)', 'Sofists Kvadrātiskais',
 (SELECT id FROM arena.competency_standards WHERE code = 'M9.A.3')),

-- Grade 9: Pythagorean theorem
('Pitagora Pretinieks',
 'Sofists apgalvo, ka taisnleņķa trīsstūrī ar katetēm 3 un 4, hipotenūza ir 5. Bet viņa pamatojums ir aplams!',
 9, 'Pitagora teorēma', 2,
 'Sofists saka: "Taisnleņķa trīsstūrī ar katetēm 3 un 4 hipotenūza ir $3+4-2=5$." Vai viņa metode ir pareiza?',
 'Pareizā metode: c = √(a²+b²) = √(9+16) = √25 = 5. Rezultāts sakrīt, bet metode ir aplama.',
 'Hipotenūza = a + b - 2',
 '["Kāda ir Pitagora teorēmas formula?", "Aprēķini 3²+4²", "Vai viņa formula strādās ar katetēm 5 un 12?"]'::JSONB,
 125, 'sqrt(3**2 + 4**2) - 5', 'Sofists Ģeometrists',
 (SELECT id FROM arena.competency_standards WHERE code = 'M9.G.2')),

-- Grade 9: Linear equations
('Lineārā Lamatās',
 'Sofists risina vienādojumu un "pazaudē" risinājumu. Atrodi viņa kļūdu!',
 9, 'Lineāri vienādojumi', 1,
 'Sofists risina: "$2x + 6 = 4x - 2$". Viņš saka: "Pārnesu: $6+2 = 4x + 2x$, tātad $8 = 6x$, $x = 8/6 = 4/3$." Kur ir kļūda?',
 'Pareizi: 2x-4x = -2-6, tātad -2x = -8, x = 4',
 'x = 4/3',
 '["Kad pārnes locekļus, kas notiek ar zīmi?", "2x - 4x = ?", "-2 - 6 = ?"]'::JSONB,
 100, 'solve(2*x + 6 - (4*x - 2), x)[0] - 4', 'Sofists Lineārais',
 (SELECT id FROM arena.competency_standards WHERE code = 'M9.A.2')),

-- Grade 9: Algebraic expressions
('Algebriskā Apjukums',
 'Sofists vienkāršo izteiksmi un pieļauj klasisko kļūdu. Atrodi to!',
 9, 'Algebriskie izteikumi', 2,
 'Sofists vienkāršo: "$(a+b)^2 = a^2 + b^2$". Vai viņam ir taisnība?',
 '(a+b)² = a² + 2ab + b², nevis a² + b²',
 '(a+b)² = a² + b²',
 '["Atver iekavas: (a+b)(a+b)", "Kas notiek reizinot a ar b?", "Pamēģini ar a=1, b=1: vai (1+1)² = 1² + 1²?"]'::JSONB,
 125, 'expand((a+b)**2) - (a**2 + 2*a*b + b**2)', 'Sofists Algebrists',
 (SELECT id FROM arena.competency_standards WHERE code = 'M9.A.1')),

-- Grade 9: Number theory
('Dalāmības Dēmons',
 'Sofists apgalvo, ka katrs pāra skaitlis dalās ar 4. Pierādi pretējo!',
 9, 'Skaitļu dalāmība', 1,
 'Sofists apgalvo: "Katrs pāra skaitlis dalās ar 4." Vai viņam ir taisnība? Atrodi pretpiemēru!',
 'Nē — piemēram, 6 ir pāra skaitlis, bet 6/4 = 1.5, tātad nedalās ar 4',
 'Visi pāra skaitļi dalās ar 4',
 '["Kas ir pāra skaitlis?", "Vai 2 dalās ar 4?", "Vai 6 dalās ar 4?"]'::JSONB,
 75, NULL, 'Sofists Dalītājs',
 (SELECT id FROM arena.competency_standards WHERE code = 'M9.NT.1')),

-- Grade 12: Exponential equations
('Eksponenciālais Eksāmens',
 'Sofists risina eksponenciālu vienādojumu un pieļauj kļūdu logaritmēšanā.',
 12, 'Eksponenciālfunkcijas', 3,
 'Sofists risina: "$2^x = 32$". Viņš saka: "$x = 32/2 = 16$." Vai viņam ir taisnība?',
 '2^x = 32, tātad x = log₂(32) = 5, jo 2⁵ = 32',
 'x = 32/2 = 16',
 '["Ko nozīmē 2^x = 32?", "Kāds ir log₂(32)?", "Aprēķini 2⁵"]'::JSONB,
 175, 'log(32, 2) - 5', 'Sofists Eksponents',
 (SELECT id FROM arena.competency_standards WHERE code = 'M12.A.2'));

-- -----------------------------------------------------------
-- ROW LEVEL SECURITY
-- -----------------------------------------------------------
ALTER TABLE arena.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE arena.chat_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE arena.boss_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE arena.competency_standards ENABLE ROW LEVEL SECURITY;
ALTER TABLE arena.student_models ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON arena.users FOR SELECT USING (auth.uid() = auth_id);

CREATE POLICY "Users can update own profile"
  ON arena.users FOR UPDATE USING (auth.uid() = auth_id);

CREATE POLICY "Users can insert own profile"
  ON arena.users FOR INSERT WITH CHECK (auth.uid() = auth_id);

CREATE POLICY "Users can view own sessions"
  ON arena.chat_sessions FOR SELECT
  USING (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Users can create sessions"
  ON arena.chat_sessions FOR INSERT
  WITH CHECK (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Users can update own sessions"
  ON arena.chat_sessions FOR UPDATE
  USING (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Users can delete own sessions"
  ON arena.chat_sessions FOR DELETE
  USING (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Boss levels are public"
  ON arena.boss_levels FOR SELECT USING (TRUE);

CREATE POLICY "Competency standards are public"
  ON arena.competency_standards FOR SELECT USING (TRUE);

CREATE POLICY "Users can view own student model"
  ON arena.student_models FOR SELECT
  USING (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Users can create own student model"
  ON arena.student_models FOR INSERT
  WITH CHECK (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Users can update own student model"
  ON arena.student_models FOR UPDATE
  USING (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

ALTER TABLE arena.daily_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE arena.daily_challenge_completions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Daily challenges are public"
  ON arena.daily_challenges FOR SELECT USING (TRUE);

CREATE POLICY "Users can view own completions"
  ON arena.daily_challenge_completions FOR SELECT
  USING (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Users can insert own completions"
  ON arena.daily_challenge_completions FOR INSERT
  WITH CHECK (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

-- Leaderboard: users can see other users' display_name, xp, level, grade
CREATE POLICY "Users can view leaderboard"
  ON arena.users FOR SELECT USING (TRUE);

ALTER TABLE arena.skill_unlocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own skills"
  ON arena.skill_unlocks FOR SELECT
  USING (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Users can insert own skills"
  ON arena.skill_unlocks FOR INSERT
  WITH CHECK (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Users can update own skills"
  ON arena.skill_unlocks FOR UPDATE
  USING (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

ALTER TABLE arena.coop_rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their coop rooms"
  ON arena.coop_rooms FOR SELECT
  USING (
    host_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid())
    OR guest_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid())
    OR status = 'waiting'
  );

CREATE POLICY "Users can create coop rooms"
  ON arena.coop_rooms FOR INSERT
  WITH CHECK (host_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Participants can update coop rooms"
  ON arena.coop_rooms FOR UPDATE
  USING (
    host_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid())
    OR guest_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid())
  );

-- -----------------------------------------------------------
-- ACHIEVEMENTS (Badges)
-- Tracks which badges each user has earned
-- -----------------------------------------------------------
CREATE TABLE arena.achievements (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES arena.users(id) ON DELETE CASCADE,
  badge_id    TEXT NOT NULL,
  earned_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, badge_id)
);

CREATE INDEX idx_achievements_user ON arena.achievements(user_id);

ALTER TABLE arena.achievements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own achievements"
  ON arena.achievements FOR SELECT
  USING (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Users can insert own achievements"
  ON arena.achievements FOR INSERT
  WITH CHECK (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

-- -----------------------------------------------------------
-- USER COSMETICS
-- Tracks unlocked and equipped cosmetic items
-- -----------------------------------------------------------
CREATE TABLE arena.user_cosmetics (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES arena.users(id) ON DELETE CASCADE,
  cosmetic_id TEXT NOT NULL,
  equipped    BOOLEAN NOT NULL DEFAULT FALSE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, cosmetic_id)
);

CREATE INDEX idx_user_cosmetics_user ON arena.user_cosmetics(user_id);

ALTER TABLE arena.user_cosmetics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own cosmetics"
  ON arena.user_cosmetics FOR SELECT
  USING (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Users can insert own cosmetics"
  ON arena.user_cosmetics FOR INSERT
  WITH CHECK (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

CREATE POLICY "Users can update own cosmetics"
  ON arena.user_cosmetics FOR UPDATE
  USING (user_id IN (SELECT id FROM arena.users WHERE auth_id = auth.uid()));

-- -----------------------------------------------------------
-- AUTO-CREATE PROFILE ON SIGNUP
-- -----------------------------------------------------------
CREATE OR REPLACE FUNCTION arena.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO arena.users (auth_id, display_name, grade)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name', 'Skolēns'),
    COALESCE((NEW.raw_user_meta_data->>'grade')::SMALLINT, 9)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION arena.handle_new_user();


-- Expose `arena` through PostgREST (same as Dashboard → API → Exposed schemas)
ALTER ROLE authenticator SET pgrst.db_schemas = 'public, graphql_public, arena';
NOTIFY pgrst, 'reload config';
GRANT ALL ON ALL TABLES IN SCHEMA arena TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA arena TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA arena TO anon, authenticated, service_role;
