# Twigora

Twigora is a live beta AI study workspace for students, free for students: https://twigora.vercel.app

Built with React + Vite, Groq LLM APIs, Supabase, and Vercel.

## Features

- Sub-chat branches: open a doubt in its own thread without losing the main lesson.
- Project notes: Projects/files the AI remembers, with context per subject.
- Roadmaps/quizzes: Roadmap mode (1 -> 1.1 -> 1.1.1 folder lessons + exercises), custom daily checklist, Dashboard/streak, and quiz.
- Design: dark olive-gold/lime, leaf logo, background image. System labels English; AI replies in the user's language; user names never translated.

## Architecture

- **Frontend:** Vite + React (ported `src/App.tsx` from the Muse Space) on Vercel.
- **Auth + DB:** Supabase Auth (email/password) + Postgres. Every table has `user_id`; RLS policies + server-side JWT verification = per-user isolation.
- **API:** one Vercel serverless function `api/actions.ts` dispatching the same actions as before (getState, sendMessage, openSubChat, createRoadmap...).
- **AI:** Groq LLM APIs via server env `GROQ_API_KEY` (model `openai/gpt-oss-120b`) or Gemini. App-managed keys are configured only in server environment variables and never returned to the browser. Optional personal keys are stored server-side; production-grade encryption at rest is not included. Without a key, replies are clearly labelled Demo.
- **Cover images:** beta shows gradient/icon covers (no image-gen API wired); `image_url` columns exist for later.

## Existing installations

Apply `supabase/migrations/20261220_ai_settings_server_only.sql` to revoke browser-role access to `ai_settings` before deploying this version. New installations using `supabase/schema.sql` already include the server-only policy.

## Local dev

```bash
npm install
cp .env.example .env.local   # fill VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
npm run dev
```

For full-stack local (API + AI): `vercel dev` with the server env vars set.

## 22 Dec update: study-system rebuild

Rebuilt the product around four principles: every study surface reachable in two clicks, AI answers grounded in the student's own material, a deterministic revision engine (no LLM in scheduling), and a workspace that stays fast with hundreds of chats.

- **Navigation:** global search (Cmd/Ctrl+K) across chats, notes, projects, roadmaps, quizzes, files, and flashcards. Sidebar project switcher, drag-reorder projects, pinned chats, recent chats, and a collapsible AI dock on every screen.
- **Study:** project notes with AI summaries and per-note chat, file parsing (PDF/DOCX/TXT/MD/images with size limits), AI-generated quizzes with answer checking, flashcards with SM-2 scheduling, and an activity heatmap.
- **AI:** per-message actions (regenerate, continue, explain simpler, make notes, make flashcards, make quiz), answer-length control, and study modes (explain, exam, revision, interview, quick revision).
- **Reliability:** per-user rate limits and global daily caps so the free beta stays within LLM API limits, usage logging, and a single-request bootstrap that loads the whole workspace at sign-in.

## License

MIT - see [LICENSE](LICENSE).
