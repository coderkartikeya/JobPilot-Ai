-- Shared job catalogue. Written only by the service role (background ingestion),
-- except manually submitted jobs, which are private to the user who added them.

create type public.job_source_kind as enum ('greenhouse', 'lever', 'ashby', 'manual', 'feed', 'linkedin', 'indeed');
create type public.job_status as enum ('active', 'possibly_closed', 'expired');
create type public.run_status as enum ('running', 'succeeded', 'partial', 'failed');

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  website_url text,
  careers_url text,
  logo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.job_sources (
  id uuid primary key default gen_random_uuid(),
  kind public.job_source_kind not null,
  -- Board token for ATS sources, feed URL for feeds.
  identifier text not null,
  name text not null,
  company_id uuid references public.companies (id) on delete set null,
  enabled boolean not null default true,
  -- Incremental-sync state (etag, cursor). Never credentials: those live in env vars.
  sync_state jsonb not null default '{}',
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kind, identifier)
);
create index job_sources_company_idx on public.job_sources (company_id);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.job_sources (id) on delete set null,
  company_id uuid references public.companies (id) on delete set null,
  -- null = shared with every authenticated user; set = private manual submission.
  created_by uuid references public.profiles (id) on delete cascade,
  source_name public.job_source_kind not null,
  external_job_id text not null,
  title text not null,
  company text not null,
  company_logo text,
  description text not null default '',
  location text,
  country text,
  employment_type public.employment_type,
  work_mode public.work_mode,
  experience_min_years numeric(4, 1),
  experience_max_years numeric(4, 1),
  experience_required text,
  required_skills text[] not null default '{}',
  preferred_skills text[] not null default '{}',
  salary_min numeric(14, 2),
  salary_max numeric(14, 2),
  salary_currency char(3),
  salary_period text check (salary_period in ('year', 'month', 'week', 'day', 'hour')),
  posted_at timestamptz,
  deadline timestamptz,
  application_url text not null check (application_url ~* '^https?://'),
  -- Same position across sources shares a key; content_hash detects edits.
  dedupe_key text not null,
  content_hash text not null,
  status public.job_status not null default 'active',
  first_seen_at timestamptz not null default now(),
  last_fetched_at timestamptz not null default now(),
  search tsvector generated always as (
    setweight(to_tsvector('english', title), 'A')
    || setweight(to_tsvector('simple', company), 'B')
    || setweight(to_tsvector('english', left(description, 100000)), 'D')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (salary_min is null or salary_max is null or salary_min <= salary_max),
  check ((source_name = 'manual') = (created_by is not null))
);
create unique index jobs_source_external_idx on public.jobs (source_id, external_job_id) where source_id is not null;
create unique index jobs_manual_url_idx on public.jobs (created_by, application_url) where created_by is not null;
create index jobs_dedupe_idx on public.jobs (dedupe_key);
create index jobs_active_posted_idx on public.jobs (posted_at desc nulls last) where status = 'active';
create index jobs_company_idx on public.jobs (company_id);
create index jobs_deadline_idx on public.jobs (deadline) where deadline is not null;
create index jobs_required_skills_idx on public.jobs using gin (required_skills);
create index jobs_search_idx on public.jobs using gin (search);
create index jobs_title_trgm_idx on public.jobs using gin (title extensions.gin_trgm_ops);

-- 384 dimensions: all-MiniLM-L6-v2 and bge-small-en-v1.5. The model name is part of
-- the key because vectors from different models are not comparable.
create table public.job_embeddings (
  job_id uuid not null references public.jobs (id) on delete cascade,
  model text not null,
  content_hash text not null,
  embedding extensions.vector(384) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (job_id, model)
);

create table public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.job_sources (id) on delete cascade,
  status public.run_status not null default 'running',
  fetched_count integer not null default 0,
  created_count integer not null default 0,
  updated_count integer not null default 0,
  expired_count integer not null default 0,
  rejected_count integer not null default 0,
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index ingestion_runs_source_idx on public.ingestion_runs (source_id, started_at desc);

create table public.user_company_watchlist (
  user_id uuid not null references public.profiles (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, company_id)
);
create index watchlist_company_idx on public.user_company_watchlist (company_id);

create table public.saved_jobs (
  user_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, job_id)
);
create index saved_jobs_job_idx on public.saved_jobs (job_id);
