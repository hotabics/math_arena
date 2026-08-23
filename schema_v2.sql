-- ============================================================
-- Sokrāta Arēna — schema v2 migration (7.–8. klase klases rīks)
-- Run AFTER schema.sql in the Supabase SQL editor. Idempotent.
-- See docs/PLAN-7-8-KLASE.md §3.1
-- ============================================================

-- 1. Grade becomes a range, not a 9/12 enum ------------------
ALTER TABLE arena.users DROP CONSTRAINT IF EXISTS users_grade_check;
ALTER TABLE arena.users ADD CONSTRAINT users_grade_check CHECK (grade BETWEEN 5 AND 12);

ALTER TABLE arena.competency_standards DROP CONSTRAINT IF EXISTS competency_standards_grade_check;
ALTER TABLE arena.competency_standards ADD CONSTRAINT competency_standards_grade_check CHECK (grade BETWEEN 5 AND 12);

ALTER TABLE arena.boss_levels DROP CONSTRAINT IF EXISTS boss_levels_grade_check;
ALTER TABLE arena.boss_levels ADD CONSTRAINT boss_levels_grade_check CHECK (grade BETWEEN 5 AND 12);

-- 2. Roles ---------------------------------------------------
ALTER TABLE arena.users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student';
ALTER TABLE arena.users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE arena.users ADD CONSTRAINT users_role_check CHECK (role IN ('student', 'teacher', 'admin'));

-- Helper: current app user id from auth.uid()
CREATE OR REPLACE FUNCTION arena.current_user_id() RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT id FROM arena.users WHERE auth_id = auth.uid()
$$;

-- 3. Teacher + class -----------------------------------------
CREATE TABLE IF NOT EXISTS arena.classes (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  teacher_id  UUID NOT NULL REFERENCES arena.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,                                  -- '7.a'
  grade       SMALLINT NOT NULL CHECK (grade BETWEEN 5 AND 12),
  join_code   TEXT NOT NULL UNIQUE,                           -- 6 chars, typed by students
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_classes_teacher ON arena.classes(teacher_id);

CREATE TABLE IF NOT EXISTS arena.class_members (
  class_id   UUID NOT NULL REFERENCES arena.classes(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES arena.users(id) ON DELETE CASCADE,
  joined_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (class_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_class_members_user ON arena.class_members(user_id);

-- 4. Parametrised problem templates --------------------------
CREATE TABLE IF NOT EXISTS arena.problem_templates (
  id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code               TEXT NOT NULL UNIQUE,          -- 'G7.NEG.SUB'
  competency_code    TEXT NOT NULL,                 -- Skola2030 SR code
  grade              SMALLINT NOT NULL CHECK (grade BETWEEN 5 AND 12),
  block              TEXT NOT NULL,                 -- 'A1'..'A5', 'B1'..'B5'
  generator_key      TEXT NOT NULL,                 -- key into src/lib/generators registry
  params             JSONB NOT NULL DEFAULT '{}'::JSONB,
  difficulty         SMALLINT NOT NULL DEFAULT 2 CHECK (difficulty BETWEEN 1 AND 5),
  misconception_tags TEXT[] NOT NULL DEFAULT '{}',
  is_active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_problem_templates_grade_block ON arena.problem_templates(grade, block);

-- 5. Assignments (teacher → class) ---------------------------
CREATE TABLE IF NOT EXISTS arena.assignments (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_id       UUID NOT NULL REFERENCES arena.classes(id) ON DELETE CASCADE,
  mode           TEXT NOT NULL CHECK (mode IN ('diagnostic', 'learn', 'arena')),
  title          TEXT NOT NULL DEFAULT '',
  template_codes TEXT[] NOT NULL DEFAULT '{}',
  opens_at       TIMESTAMPTZ,
  closes_at      TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_assignments_class ON arena.assignments(class_id);

-- 6. Diagnostic sessions (never deleted — teacher history) ---
CREATE TABLE IF NOT EXISTS arena.diagnostic_sessions (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_code   TEXT NOT NULL UNIQUE,              -- 'TEST-7-A84F'
  seed           INTEGER NOT NULL,
  user_id        UUID NOT NULL REFERENCES arena.users(id) ON DELETE CASCADE,
  assignment_id  UUID REFERENCES arena.assignments(id) ON DELETE SET NULL,
  grade          SMALLINT NOT NULL CHECK (grade BETWEEN 5 AND 12),
  answers        JSONB NOT NULL DEFAULT '[]'::JSONB, -- [{templateCode, params, chosen, correct, misconceptionTag, ms}]
  radar          JSONB,                              -- {"A1":"green", ...}
  total_ms       INTEGER,
  started_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_diag_user ON arena.diagnostic_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_diag_assignment ON arena.diagnostic_sessions(assignment_id);

-- 7. RLS -----------------------------------------------------
ALTER TABLE arena.classes             ENABLE ROW LEVEL SECURITY;
ALTER TABLE arena.class_members       ENABLE ROW LEVEL SECURITY;
ALTER TABLE arena.problem_templates   ENABLE ROW LEVEL SECURITY;
ALTER TABLE arena.assignments         ENABLE ROW LEVEL SECURITY;
ALTER TABLE arena.diagnostic_sessions ENABLE ROW LEVEL SECURITY;

-- classes: teacher manages own; members can read theirs
DROP POLICY IF EXISTS "classes_teacher_all" ON arena.classes;
CREATE POLICY "classes_teacher_all" ON arena.classes
  FOR ALL USING (teacher_id = arena.current_user_id());
DROP POLICY IF EXISTS "classes_member_read" ON arena.classes;
CREATE POLICY "classes_member_read" ON arena.classes
  FOR SELECT USING (id IN (SELECT class_id FROM arena.class_members WHERE user_id = arena.current_user_id()));

-- class_members: student joins self; teacher reads own classes
DROP POLICY IF EXISTS "members_self_insert" ON arena.class_members;
CREATE POLICY "members_self_insert" ON arena.class_members
  FOR INSERT WITH CHECK (user_id = arena.current_user_id());
DROP POLICY IF EXISTS "members_self_read" ON arena.class_members;
CREATE POLICY "members_self_read" ON arena.class_members
  FOR SELECT USING (user_id = arena.current_user_id());
DROP POLICY IF EXISTS "members_teacher_read" ON arena.class_members;
CREATE POLICY "members_teacher_read" ON arena.class_members
  FOR SELECT USING (class_id IN (SELECT id FROM arena.classes WHERE teacher_id = arena.current_user_id()));

-- problem_templates: everyone authenticated reads; teacher/admin writes
DROP POLICY IF EXISTS "templates_read" ON arena.problem_templates;
CREATE POLICY "templates_read" ON arena.problem_templates
  FOR SELECT USING (auth.uid() IS NOT NULL);
DROP POLICY IF EXISTS "templates_write" ON arena.problem_templates;
CREATE POLICY "templates_write" ON arena.problem_templates
  FOR ALL USING (EXISTS (SELECT 1 FROM arena.users WHERE auth_id = auth.uid() AND role IN ('teacher', 'admin')));

-- assignments: teacher of the class manages; members read
DROP POLICY IF EXISTS "assignments_teacher_all" ON arena.assignments;
CREATE POLICY "assignments_teacher_all" ON arena.assignments
  FOR ALL USING (class_id IN (SELECT id FROM arena.classes WHERE teacher_id = arena.current_user_id()));
DROP POLICY IF EXISTS "assignments_member_read" ON arena.assignments;
CREATE POLICY "assignments_member_read" ON arena.assignments
  FOR SELECT USING (class_id IN (SELECT class_id FROM arena.class_members WHERE user_id = arena.current_user_id()));

-- diagnostic_sessions: student owns; teacher reads sessions of own class members
DROP POLICY IF EXISTS "diag_student_all" ON arena.diagnostic_sessions;
CREATE POLICY "diag_student_all" ON arena.diagnostic_sessions
  FOR ALL USING (user_id = arena.current_user_id());
DROP POLICY IF EXISTS "diag_teacher_read" ON arena.diagnostic_sessions;
CREATE POLICY "diag_teacher_read" ON arena.diagnostic_sessions
  FOR SELECT USING (user_id IN (
    SELECT cm.user_id FROM arena.class_members cm
    JOIN arena.classes c ON c.id = cm.class_id
    WHERE c.teacher_id = arena.current_user_id()
  ));

-- 8. Seed: Skola2030 7.–8. klase competency codes -------------
INSERT INTO arena.competency_standards (code, name, description, grade, domain) VALUES
  ('M7.NT.1', 'Racionālie skaitļi', 'Darbības ar negatīviem un racionāliem skaitļiem', 7, 'number_theory'),
  ('M7.NT.2', 'Parastās daļas', 'Saskaita, atņem daļas ar dažādiem saucējiem', 7, 'number_theory'),
  ('M7.NT.3', 'Procenti', 'Procenti un daļa no skaitļa reālās situācijās', 7, 'number_theory'),
  ('M7.A.1',  'Lineāri vienādojumi', 'Risina vienādojumus formā ax + b = c', 7, 'algebra'),
  ('M7.G.1',  'Laukums un perimetrs', 'Taisnstūra laukums un perimetrs', 7, 'geometry'),
  ('M8.A.1',  'Algebriskie pārveidojumi', 'Iekavu atvēršana, līdzīgo locekļu savilkšana', 8, 'algebra'),
  ('M8.A.2',  'Lineārās nevienādības', 'Nevienādības, dalīšana ar negatīvu skaitli', 8, 'algebra'),
  ('M8.A.3',  'Lineārā funkcija', 'y = kx + b, paralēlas taisnes', 8, 'algebra'),
  ('M8.A.4',  'Pakāpju īpašības', 'Reizināšana un dalīšana ar vienādām bāzēm', 8, 'algebra'),
  ('M8.G.1',  'Trijstūra leņķi', 'Leņķu summa, vienādsānu trijstūris', 8, 'geometry')
ON CONFLICT (code) DO NOTHING;

-- 9. join_class(code) — lets a student join by code without reading `classes`
CREATE OR REPLACE FUNCTION arena.join_class(p_code TEXT)
RETURNS TABLE (class_id UUID, class_name TEXT, class_grade SMALLINT)
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_user UUID := arena.current_user_id();
  v_class arena.classes%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT * INTO v_class FROM arena.classes WHERE join_code = upper(p_code) AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'class not found'; END IF;
  INSERT INTO arena.class_members (class_id, user_id) VALUES (v_class.id, v_user) ON CONFLICT DO NOTHING;
  UPDATE arena.users SET grade = v_class.grade WHERE id = v_user;
  RETURN QUERY SELECT v_class.id, v_class.name, v_class.grade;
END $$;

-- student_models: allow the owner to upsert (diagnostics writes it)
DROP POLICY IF EXISTS "student_models_owner_all" ON arena.student_models;
CREATE POLICY "student_models_owner_all" ON arena.student_models
  FOR ALL USING (user_id = arena.current_user_id()) WITH CHECK (user_id = arena.current_user_id());

GRANT ALL ON ALL TABLES IN SCHEMA arena TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA arena TO anon, authenticated, service_role;
NOTIFY pgrst, 'reload config';
-- schema_v2 hotfix (2026-08-23): RLS recursion + role self-promotion
-- Idempotent; run after schema_v2.sql.

-- 1. Nobody but service_role may change `role`
REVOKE UPDATE (role) ON arena.users FROM anon, authenticated;

-- 2. Helpers that bypass RLS (break classes <-> class_members recursion)
CREATE OR REPLACE FUNCTION arena.my_class_ids() RETURNS SETOF UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = arena AS $$
  SELECT class_id FROM arena.class_members WHERE user_id = arena.current_user_id()
$$;
CREATE OR REPLACE FUNCTION arena.my_taught_class_ids() RETURNS SETOF UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = arena AS $$
  SELECT id FROM arena.classes WHERE teacher_id = arena.current_user_id()
$$;

DROP POLICY IF EXISTS "classes_member_read" ON arena.classes;
CREATE POLICY "classes_member_read" ON arena.classes
  FOR SELECT USING (id IN (SELECT arena.my_class_ids()));

DROP POLICY IF EXISTS "members_teacher_read" ON arena.class_members;
CREATE POLICY "members_teacher_read" ON arena.class_members
  FOR SELECT USING (class_id IN (SELECT arena.my_taught_class_ids()));

DROP POLICY IF EXISTS "assignments_teacher_all" ON arena.assignments;
CREATE POLICY "assignments_teacher_all" ON arena.assignments
  FOR ALL USING (class_id IN (SELECT arena.my_taught_class_ids()));
DROP POLICY IF EXISTS "assignments_member_read" ON arena.assignments;
CREATE POLICY "assignments_member_read" ON arena.assignments
  FOR SELECT USING (class_id IN (SELECT arena.my_class_ids()));

DROP POLICY IF EXISTS "diag_teacher_read" ON arena.diagnostic_sessions;
CREATE POLICY "diag_teacher_read" ON arena.diagnostic_sessions
  FOR SELECT USING (user_id IN (
    SELECT cm.user_id FROM arena.class_members cm WHERE cm.class_id IN (SELECT arena.my_taught_class_ids())
  ));

-- teachers need to read their students' profiles (names)
DROP POLICY IF EXISTS "users_teacher_read_students" ON arena.users;
CREATE POLICY "users_teacher_read_students" ON arena.users
  FOR SELECT USING (id IN (
    SELECT cm.user_id FROM arena.class_members cm WHERE cm.class_id IN (SELECT arena.my_taught_class_ids())
  ));

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA arena TO anon, authenticated, service_role;
NOTIFY pgrst, 'reload config';

-- 3. Trigger guard: role may only change via service_role (column REVOKE is
--    overridden by the table-level GRANT, so enforce in a trigger instead)
CREATE OR REPLACE FUNCTION arena.guard_role_change() RETURNS TRIGGER
LANGUAGE plpgsql AS $$  -- NOT security definer: current_user must be the API role
DECLARE
  jwt_role TEXT := coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '');
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND jwt_role <> 'service_role'
     AND current_user IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'role can only be changed by an administrator';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_role_change ON arena.users;
CREATE TRIGGER guard_role_change BEFORE UPDATE ON arena.users
  FOR EACH ROW EXECUTE FUNCTION arena.guard_role_change();
