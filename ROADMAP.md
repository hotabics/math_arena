# 🗺️ Sokrāta Arēna: Matemātikas Stratagēmas — Development Roadmap

## Phase 1: MVP ✅
> A functional vertical slice demonstrating core multi-agent interaction and basic gamification.

- ✅ **Chat Interface** — Text input with Socratic AI responses, placeholder voice button
- ✅ **Multi-Agent System** — Three AI personas (Socrates, Sophist, Plato) orchestrated via OpenAI API
- ✅ **Boss Fight Layout** — Sophist opponent with health/status bars and animated entrance
- ✅ **Stratagem Cards** — Visual placeholder grid
- ✅ **Database Schema** — `users`, `chat_sessions`, `boss_levels` tables (Supabase/PostgreSQL)
- ✅ **One Playable Scenario** — 12th-grade logarithm/algebra boss fight

---

## Phase 2: Voice, Auth & Stratagem Mechanics
> Target: Full interactive experience with real-time voice and user progression.

### 2.1 Voice User Interface (VUI) ✅
- ✅ **Speech-to-Text (STT):** OpenAI Whisper API for Latvian language support
- ✅ **Text-to-Speech (TTS):** OpenAI TTS API with voice playback
- ✅ **Voice Pipeline:** MediaRecorder frontend → STT API → orchestrator → TTS API → audio playback
- ✅ **Voice Activity Detection (VAD):** Auto-detect when the student starts/stops speaking

### 2.2 Supabase Auth Implementation ✅
- ✅ Email/password registration with school-grade selection (9th or 12th)
- ✅ Social auth (Google) button — requires Supabase Dashboard configuration
- ✅ Row-Level Security (RLS) policies for all tables
- ✅ User profile page with session history and statistics

### 2.3 Stratagem Drag-and-Drop Logic ✅
- ✅ Interactive stratagem card system — students "play" strategy cards during boss fights
- ✅ Drag-and-drop card mechanics using `@dnd-kit/core`
- ✅ Card effects modify AI behavior (e.g., "Hint" card triggers Socrates to give a stronger hint)
- ✅ Card acquisition tied to solving problems correctly (progress-based unlocking)

### 2.4 Session Persistence ✅
- ✅ Save/resume chat sessions via Supabase
- ✅ Real-time sync using Supabase Realtime for potential co-op features

---

## Phase 3: Advanced AI & Curriculum Integration
> Target: Production-quality AI validation and full Skola2030 alignment.

### 3.1 Python Code Sandbox for Plato ✅
- ✅ **Sandboxed Python Executor:** Pyodide/WASM sandbox via Node.js adapter with singleton pattern
- ✅ **Live Math Validation:** Plato uses SymPy to symbolically verify student math steps
- ✅ **LaTeX Rendering:** Render mathematical expressions in chat using KaTeX ($...$ and $$...$$)
- ✅ **Step-by-Step Grading:** Plato evaluates each algebraic step, not just the final answer

### 3.2 Skola2030 Database Population ✅
- ✅ **Curriculum Mapping:** 12 competency standards across algebra, geometry, analysis, statistics, number theory
- ✅ **Problem Bank:** 12 boss fight problems tagged by topic, difficulty, grade, and competency
- ✅ **Dynamic Problem Generation:** AI generates variations via `/api/problems` endpoint
- ✅ **Admin Panel:** `/admin` page with filters, active toggle, and variation generator

### 3.3 Enhanced Multi-Agent Orchestration ✅
- ✅ **Context Memory:** `student_models` table tracking misconceptions, strengths, mastery
- ✅ **Adaptive Difficulty:** Auto-scales 1-5 based on streaks and performance history
- ✅ **Agent Personality Tuning:** Questioning depth and encouragement adjust per student profile

---

## Phase 4: Advanced Gamification & Social Features
> Target: Fully gamified platform driving long-term engagement.

### 4.1 XP & Progression System ✅
- ✅ **Experience Points (XP):** 25 base XP per correct answer, streak multipliers (1.5×/2×/3×), 200 XP boss defeats
- ✅ **Level System:** 36 levels mirroring the 36 Stratagems with exponential XP curve
- ✅ **Leaderboards:** `/leaderboard` page with animated podium, grade filter tabs
- ✅ **Daily Challenges:** Auto-generated from problem bank, +100 bonus XP

### 4.2 Skill Trees ✅
- ✅ **Math Skill Tree:** Interactive SVG tree with 12 nodes across 5 domains (Algebra, Geometry, Analysis, Statistics, Number Theory)
- ✅ **Stratagem Skill Tree:** 6 cards unlock at level thresholds (Lv.1, 3, 6, 10, 15)
- ✅ **Prerequisite System:** DAG with mastery-gated unlocks (≥60% to progress)

### 4.3 Co-op Mode ✅
- ✅ **Pair Problem Solving:** Two students collaborate against a harder Sophist boss (×1.5 HP, ×1.25 XP)
- ✅ **Real-time Collaboration:** Shared whiteboard using Supabase Realtime + Canvas API (undo, grid, broadcast clear)
- ✅ **Team Stratagems:** 5 combo cards that require coordination between two players

### 4.4 Achievement System ✅
- ✅ **Badges:** 15 badges across 4 rarity tiers (common/rare/epic/legendary)
- ✅ **Unlockable Cosmetics:** 4 chat themes, 3 card art styles, 5 avatar gradients
- ✅ **Progress Dashboard:** `/achievements` page with badges grid, cosmetics gallery, stats overview

### 4.5 Admin Content Studio ✅
- ✅ **AI Generator:** Generate boss problems from scratch using GPT-4o-mini (topic/grade/difficulty)
- ✅ **Problem Editor:** Inline expand, edit modal, delete, toggle active/inactive
- ✅ **AI Improvement:** Refine existing problems with natural language instructions
- ✅ **Daily Challenges:** Assign boss fights to dates, random or manual selection
- ✅ **Content Stats:** Grade/difficulty distribution, topic heatmap, competency coverage gaps

---

## Phase 5: Production & Scale (Future)
> Beyond MVP scope — full production deployment.

- **Monitoring & Analytics:** Student performance analytics dashboard for teachers
- **Latvian Localization QA:** Full review of all AI prompts and UI text by native speakers
- **Accessibility:** Screen reader support, high-contrast mode, keyboard navigation
- **Mobile App:** React Native or PWA version for phone/tablet use
- **Infrastructure:** Edge caching, rate limiting, abuse prevention
- **Compliance:** GDPR, child data protection (COPPA-equivalent for EU)
