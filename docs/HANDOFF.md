# Handoff: state after phase 4 (2026-12-31)

## State

| | |
|---|---|
| Tests | 180 unit, 32 database, 9 browser. All passing |
| Data | 3,998 open jobs from 20 boards; one user, who is the owner in `app_admins` |
| Git | Committed on `main` |
| Hosted | Live on Vercel with a hosted Supabase project. Pushing to `main` deploys. New migrations need `npx supabase db push --remote` first |
| Untested | Google sign-in, and embeddings and text through Hugging Face. Both need the owner's credentials |

Local Supabase runs in Docker (`npm run db:start` if stopped). Emails appear at http://localhost:54324.
`.env.local` has the Supabase keys, `INNGEST_DEV=1` and `AI_PROVIDER=ollama`. `npm run worker` starts the Inngest worker.

Ollama 0.35 is installed with `qwen2.5:7b`, `llama3.1`, `qwen3:8b`, `llava`, `nomic-embed-text` and
`all-minilm`, which matching uses.
`qwen2.5:3b`, the default for text, is **not** pulled, so `.env.local` sets `OLLAMA_MODEL=qwen2.5:7b`.
Hugging Face doesn't serve it either; `google/gemma-3-12b-it` is the default there.

## Where things are

| Need | File |
|---|---|
| Sync pipeline | `src/services/jobs/ingestion/sync-source.ts` |
| Skill extraction and aliases | `src/services/jobs/normalization/skills.ts`, table `skills` |
| Required or preferred sections | `splitSections` in `normalization/text.ts` |
| Search and filters | `src/services/jobs/discovery/` |
| Job cards and job page | `src/components/jobs/`, `src/app/dashboard/jobs/[id]/page.tsx` |
| Profile form, shared by onboarding and settings | `src/components/profile/profile-sections.tsx` |
| Scoring rules | `src/services/matching/score.ts`, `parts.ts`, `role.ts` |
| Bulk scoring and embedding | `src/services/matching/refresh.ts` |
| Embedding providers | `src/services/ai/embeddings.ts` |
| Text models, limits and logging | `src/services/ai/text.ts`, `generate.ts` |
| Resume parsing, tailoring, checks, ATS, export | `src/services/resume/` |
| Resume UI | `src/components/resume/` |
| Match UI | `src/components/matching/` |
| Inngest functions | `src/inngest/functions.ts` |
| Test helpers | `tests/local-stack.ts`, `tests/profile-fixture.ts`, `tests/resume-fixture.ts` |

## Phase 5: application management (next)

Already in the database: `applications` (with `board_order` and `resume_version_id`), `application_events`
(written by a trigger; users can't forge it) and `cover_letters`. The jobs page still lacks its "Applied" list.

- For cover letters, reuse `generateObject` in `services/ai/generate.ts` and check the result with
  `findUnsupported`, passing `resumeText(resume)` as the source.
- Offer the job's tailored resume when an application is created: `resume_versions` has `job_id`.

## Known limits of resumes

- The parser reads common English layouts. Unusual ones need fixing by hand in the editor, which shows the
  text that was read. Scans aren't supported: there is no OCR.
- Word files: text in page headers, footers and text boxes isn't read.
- PDF export has no glyphs for Chinese, Japanese, Korean, Arabic or emoji. The editor says so.
- Uploads are limited to 4 MB, because Vercel refuses request bodies over 4.5 MB.
- `qwen2.5:7b` takes about 11 seconds. Many of its rewrites are refused, mostly for good reason.

## Known limits of matching

- 1,746 of 3,998 open jobs list no skill in the taxonomy, so they have no score. More skills in the
  `skills` table would help most.
- `role.ts` knows about 20 fields of work, mostly tech company roles. Titles outside them depend on embeddings.
- The similarity scale (0.2 to 0.55) was measured for all-MiniLM-L6-v2. Another model needs new numbers.
- `alert_threshold` has no setting on the page: nothing uses it until notifications in phase 6.

## Prepared for later phases

- **Phase 6:** `interview_sessions`, `interview_questions`, `user_company_watchlist`, and
  `notifications` with a `dedupe_key` so retries don't notify twice.
- **Phase 7:** `application_events` lets analytics count interviews that ended in rejection.
  A Content Security Policy is not set yet.

## Traps already hit

- **`supabase db push` targets the local database** in this CLI version. Add `--remote`.
- **`pdfkit` must stay in `serverExternalPackages`,** and the fonts in `outputFileTracingIncludes`.
- **Browser tests name a text model that isn't installed,** so tailoring there covers the path without AI.
- **Jobs can be deleted during a bulk write.** One missing job fails the whole batch, as `23503` for the
  background client and `42501` for a user. Write through `saveForJobs`.
- **Don't add another index starting with `user_id` to `job_matches`.** With stale statistics Postgres used
  one for single-job lookups and was over 200 times slower.
- **Don't run lint and browser tests together.** Playwright deletes `test-results` while ESLint reads it.
- **Next 16 differs from older versions.** Middleware is `src/proxy.ts`. Cache Components is on, so
  request data must be read inside `<Suspense>`. Docs are in `node_modules/next/dist/docs/app`.
- **`await io()` in `lib/supabase/server.ts` is needed.** Without it the auth client reads the clock
  during prefetch and the server logs errors.
- **Hidden pages stay in the DOM** after navigation. In browser tests, wait for the URL before clicking.
- **Forms validate on submit, not on blur.** Errors appearing on blur moved the button being clicked.
  `TagInput` delays drawing a new tag for the same reason.
- **`from "cn"`** in `components/ui` is shadcn's official package, not a mistake.
- **`overrides` in `package.json`** pin patched `domutils` and `zod`. Don't accept
  `npm audit fix --force`: it downgrades packages to very old versions.
- **Changing parsing rules:** raise `NORMALIZER_VERSION` in `normalization/normalize.ts`.
- **Scripts that import server code** need `tsx --conditions=react-server --env-file=.env.local`.
- **Database tests share the owner's database.** Create rows with a unique tag and delete them after.
- **The Supabase CLI** suggests an experimental stack that replaces `config.jsonc`. It was not adopted.
