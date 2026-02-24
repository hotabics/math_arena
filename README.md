# ⚔️ Sokrāta Arēna: Matemātikas Stratagēmas

A gamified, Socratic AI multi-agent platform to help Latvian 9th and 12th-grade students prepare for national math exams (Skola2030).

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16 (App Router), React, Tailwind CSS, Framer Motion |
| Backend/DB | Supabase (Auth + PostgreSQL + Realtime) |
| AI/LLM | OpenAI API (GPT-4o-mini) via Next.js API routes |
| Audio | Browser MediaRecorder API, OpenAI Whisper (STT), OpenAI TTS |

## Features

- 🏛️ **Multi-Agent AI** — Socrates (mentor), Sophist (boss), Plato (judge)
- ⚔️ **Boss Fights** — Defeat math bosses with critical thinking
- 🎴 **Stratagem Cards** — 36 unlockable ability cards
- 🌳 **Skill Trees** — Math & stratagem skill progression
- 🤝 **Co-op Mode** — Real-time collaborative problem solving
- 🏅 **Achievements** — 15 badges, 12 cosmetics, progress dashboard
- 🎙️ **Voice Interface** — Speak answers, hear AI responses
- 📅 **Daily Challenges** — New boss fight every day
- 🏆 **Leaderboard** — XP-based ranking with grade filters
- 🛡️ **Admin Studio** — AI-powered content generator, problem editor, daily scheduling

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:

```env
OPENAI_API_KEY=sk-your_openai_api_key
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
```

### 3. Set up the database

Run `schema.sql` against your Supabase project's SQL editor.

### 4. Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── admin/route.ts       # Admin content management API
│   │   ├── achievements/route.ts # Achievements & cosmetics API
│   │   ├── chat/route.ts        # AI chat endpoint
│   │   ├── coop/route.ts        # Co-op room management
│   │   ├── daily/route.ts       # Daily challenges API
│   │   ├── leaderboard/route.ts # Rankings API
│   │   ├── problems/route.ts    # Problem bank API
│   │   ├── skills/route.ts      # Skill tree API
│   │   └── voice/               # STT & TTS endpoints
│   ├── achievements/page.tsx    # Progress dashboard
│   ├── admin/page.tsx           # AI Content Studio (4-tab admin)
│   ├── coop/page.tsx            # Co-op mode
│   ├── leaderboard/page.tsx     # Rankings
│   ├── profile/page.tsx         # User profile
│   ├── skills/page.tsx          # Skill trees
│   └── page.tsx                 # Main arena page
├── components/
│   ├── AuthProvider.tsx         # Auth context
│   ├── BossFightLayout.tsx      # Boss HP bar + opponent
│   ├── ChatInterface.tsx        # Message list + input
│   ├── StratagemCards.tsx       # Card grid with effects
│   └── VoiceInput.tsx           # Mic recording
└── lib/
    ├── admin/
    │   └── contentGenerator.ts  # AI content generation engine
    ├── ai/
    │   ├── orchestrator.ts      # Multi-agent routing
    │   ├── prompts.ts           # Agent system prompts
    │   └── scenarios.ts         # Boss fight scenarios
    ├── achievements/            # Badges, cosmetics, engine
    ├── problems/                # Problem generator
    ├── progression/             # XP, levels, streaks
    ├── stratagems/              # Card definitions & effects
    └── supabase/                # DB client
```

## AI Agents

| Agent | Role | Behavior |
|-------|------|----------|
| 🏛️ **Sokrāts** | Mentor | Guides via Socratic questioning — never gives direct answers |
| 👹 **Sofists** | Boss | Presents convincing but wrong math solutions |
| ⚖️ **Platons** | Judge | Invisible evaluator — returns JSON scoring the student's logic |

## License

MIT

