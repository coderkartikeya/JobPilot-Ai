-- Interview practice, notifications and AI usage accounting.

create type public.interview_question_kind as enum ('technical', 'hr', 'behavioral', 'project', 'skill_gap', 'role_specific');
create type public.notification_kind as enum (
  'new_match', 'high_match', 'watched_company', 'follow_up', 'interview', 'job_closing', 'system'
);

create table public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete set null,
  mode text not null default 'practice' check (mode in ('practice', 'mock')),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'abandoned')),
  overall_score smallint check (overall_score between 0 and 100),
  summary text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index interview_sessions_user_idx on public.interview_sessions (user_id, created_at desc);
create index interview_sessions_job_idx on public.interview_sessions (job_id);

create table public.interview_questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  session_id uuid not null,
  position smallint not null,
  kind public.interview_question_kind not null,
  question text not null,
  suggested_answer text,
  user_answer text,
  score smallint check (score between 0 and 100),
  feedback jsonb,
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (session_id, user_id) references public.interview_sessions (id, user_id) on delete cascade,
  unique (session_id, position)
);
create index interview_questions_user_idx on public.interview_questions (user_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.notification_kind not null,
  title text not null,
  body text not null default '',
  link text check (link like '/%' and link not like '//%'),
  job_id uuid references public.jobs (id) on delete cascade,
  application_id uuid references public.applications (id) on delete cascade,
  -- Makes retried workflows idempotent: the same event can only notify once.
  dedupe_key text not null,
  read_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_unread_idx on public.notifications (user_id, created_at desc) where read_at is null;
create index notifications_job_idx on public.notifications (job_id);
create index notifications_application_idx on public.notifications (application_id);

create table public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  provider text not null,
  model text not null,
  feature text not null,
  status text not null check (status in ('ok', 'error', 'timeout', 'rate_limited', 'invalid_output', 'cached', 'fallback')),
  prompt_tokens integer,
  completion_tokens integer,
  latency_ms integer,
  error text,
  created_at timestamptz not null default now()
);
create index ai_usage_user_idx on public.ai_usage_logs (user_id, created_at desc);
