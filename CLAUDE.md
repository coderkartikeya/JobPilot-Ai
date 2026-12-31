# JobPilot AI

Personal AI job search app. Next.js 16 (App Router), Supabase, Inngest, Tailwind 4, shadcn/ui (Radix).
Phases 1 to 4 of 7 are done. **Next: phase 5, application management.**

Read before starting a phase:
- `docs/HANDOFF.md`: current state, what is prepared for each phase, known traps
- `docs/SPEC.md`: the owner's requirements for the remaining phases
- `docs/ARCHITECTURE.md`: design rules and decisions already made

@AGENTS.md

## Never
- Never run `npm run db:reset` or delete rows you didn't create. The local database holds the owner's
  real account and about 4,000 synced jobs. Add a new migration and run `npx supabase migration up`.
- Never stop the process on port 3000. That is the owner's dev server. Tests use port 3210.
- Never call the Anthropic or OpenAI APIs from the app. AI means Ollama or Hugging Face, and every
  feature needs a path that works without AI.
- Never invent resume content: no skills, employers, metrics or achievements the user didn't supply.
- Never let AI text reach a resume without `findUnsupported` in `src/services/resume/verify.ts`.
- Never ship a button, page or integration that doesn't work, and never claim one works untested.

## Conventions
- Business logic goes in `src/services/<area>`, server actions in `actions.ts` files there, UI in
  `src/components/<area>`. Keep components small.
- Requests made for a user use `lib/supabase/server.ts`, so RLS applies. `lib/supabase/admin.ts`
  bypasses RLS and is only for background work.
- Every page and action calls `requireUser()`. Every input goes through Zod.
- New tables need RLS, explicit grants and an index on each foreign key. Tests check RLS and indexes.
- After a migration, run `npm run db:types`. Never edit `src/types/database.ts`.
- When a feature ships, set `available: true` in `src/config/navigation.ts` and `ready: true` in
  `src/components/landing/content.ts`.
- UI copy is plain and short. Missing data is left out, never guessed.

## Checks
These don't depend on each other, so run them at the same time:
`npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run test:db`, `npm run build`.
Then `npm run test:e2e`, which needs the build. All must pass before a phase is called done.
