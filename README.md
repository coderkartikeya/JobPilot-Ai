# JobPilot AI

A personal job search app. It collects openings from the job boards of companies you choose, scores
each one against your profile, and shows how it reached the score.

No paid AI service is needed. Scoring works without AI, and an open model can improve it.

> **Status:** in development, 3 of 7 phases done. See the [roadmap](#roadmap).

## What works today

- **Job collection:** reads public Greenhouse, Lever and Ashby boards every six hours, merges duplicates
  and closes jobs that have been taken down. You can also add a job by hand.
- **Search and filters:** by keyword, company, location, skills, work mode, job type, experience,
  salary and posting date. Save the jobs you like.
- **Match scores:** compares skills, experience, role, location and work preferences. You can change
  how much each part counts.
- **Explained results:** see which skills matched, which are missing, and how each part scored.
- **Accounts:** email sign-up, password reset, onboarding and an editable profile. Google sign-in is
  built but hasn't been tested with real credentials.

Scores describe how well a job fits your profile. They don't predict whether you'll be hired.

## Built with

| | |
|---|---|
| App | Next.js 16 (App Router), React 19, TypeScript |
| Interface | Tailwind CSS 4, shadcn/ui |
| Database, sign-in and files | Supabase (Postgres with Row Level Security and pgvector) |
| Background jobs | Inngest |
| AI (optional) | all-MiniLM-L6-v2 through Ollama or Hugging Face |
| Tests | Vitest, Playwright |

## Run it locally

You need Node 22 or later and Docker. Clone the repository, then run this in its folder:

```bash
npm install
npm run db:start             # the first run downloads the Supabase images
cp .env.example .env.local
npx supabase status          # copy PUBLISHABLE_KEY and SECRET_KEY into .env.local
npm run dev
```

In a second terminal, start the worker that syncs jobs:

```bash
npm run worker
```

1. Open http://localhost:3000 and sign up. **The first account becomes the owner** and manages the job sources.
2. Confirm your email at http://localhost:54324. Local emails are caught there and never sent.
3. Add companies under **Settings → Job sources** by pasting a Greenhouse, Lever or Ashby link.
   To start with 20 companies instead, run `npm run jobs:sync -- --starter`.

LinkedIn and Indeed aren't synced: they have no open job search API and don't allow scraping. Add
those jobs by hand.

### Optional: compare wording with AI

This helps match jobs that describe the same work in different words.

- **Ollama:** run `ollama pull all-minilm` (46 MB) and set `AI_PROVIDER=ollama` in `.env.local`.
- **Hugging Face:** set `AI_PROVIDER=huggingface` and `HF_TOKEN`. This option hasn't been tested with a
  real token yet.

Restart the app, then run `npm run jobs:match` to update every score.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the app |
| `npm run worker` | Run background jobs locally |
| `npm run jobs:sync` | Sync every enabled board once, then update scores |
| `npm run jobs:match` | Update every match score |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm test` | Unit tests |
| `npm run test:db` | Database and access tests. Needs local Supabase |
| `npm run test:e2e` | Browser tests in Chrome. Needs local Supabase and `npm run build` first |
| `npm run db:types` | Regenerate database types after a migration |
| `npm run db:reset` | Rebuild the local database. **Deletes all local data** |

## Deploy

The app is designed for Vercel, hosted Supabase and Inngest. It hasn't been deployed yet, so treat
these steps as untested.

1. **Create a Supabase project** and apply the schema:
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push --remote
   ```
2. **Import the repository in Vercel** and set these variables:

   | Variable | Value |
   |---|---|
   | `NEXT_PUBLIC_SITE_URL` | Your site's address, such as `https://example.vercel.app` |
   | `NEXT_PUBLIC_SUPABASE_URL` | From the Supabase project settings |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | From the Supabase project settings |
   | `SUPABASE_SECRET_KEY` | From the Supabase project settings. **Keep it private:** it bypasses access rules |

   Don't set `INNGEST_DEV`. Leave `AI_PROVIDER` empty or use `huggingface`, because Vercel can't reach
   Ollama on your computer.
3. **Set the sign-in addresses.** In Supabase, under **Authentication → URL Configuration**, set the
   site URL to your domain and add `https://<your-domain>/**` to the redirect URLs.
4. **Set up email.** Add custom SMTP in Supabase, since its built-in email service is only meant for
   testing. Under **Authentication → Email Templates**, paste the two files from `supabase/templates`.
   The default templates also work, but only in the browser that requested the email.
5. **Install Inngest** from the Vercel marketplace. It sets its own keys and starts the six-hourly sync.
6. **Sign up on the live site straight away,** because the first account becomes the owner. The hosted
   database starts empty, so add your job sources there.

### Google sign-in

The button appears once Google is enabled in Supabase.

1. In Google Cloud, create an OAuth client of type "Web application" with the redirect URI
   `https://<project-ref>.supabase.co/auth/v1/callback`.
2. Paste its ID and secret into **Supabase → Authentication → Providers → Google**.

## Privacy and security

- Row Level Security limits each account to its own profile, matches and saved jobs.
- Secret keys are only used on the server.
- The app never applies for you. You submit every application on the company's own site.

## Roadmap

| Phase | Scope | Status |
|---|---|---|
| 1 | Accounts, onboarding, settings | Done |
| 2 | Job collection and search | Done |
| 3 | Match scores and recommendations | Done |
| 4 | Resume upload, editing, tailoring, ATS analysis and export | Next |
| 5 | Application board, cover letters, reminders | Planned |
| 6 | Interview practice, skill gaps, company watchlist, notifications | Planned |
| 7 | Analytics, security and performance review, deployment | Planned |

## More documentation

- [Architecture](docs/ARCHITECTURE.md): how it's built and why
- [Requirements](docs/SPEC.md): what the remaining phases need to do
- [Handoff notes](docs/HANDOFF.md): current state and known traps
