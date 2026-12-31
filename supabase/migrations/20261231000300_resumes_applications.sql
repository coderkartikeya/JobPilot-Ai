-- Resumes, matches, cover letters and applications.
-- Cross-table links carry user_id in the foreign key, so one user's row can never
-- point at another user's row, even for code that bypasses RLS.

create type public.application_status as enum (
  'interested', 'saved', 'resume_prepared', 'applied', 'assessment', 'interview_scheduled',
  'interview_completed', 'offer_received', 'rejected', 'withdrawn'
);
create type public.cover_letter_kind as enum ('cover_letter', 'short_message', 'recruiter_outreach', 'linkedin_connection');

create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  is_master boolean not null default false,
  -- Path in the private "resumes" bucket; null for resumes typed in the editor.
  storage_path text,
  original_filename text,
  mime_type text,
  raw_text text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index resumes_user_idx on public.resumes (user_id);
create unique index resumes_one_master_idx on public.resumes (user_id) where is_master;

create table public.resume_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  resume_id uuid not null,
  job_id uuid references public.jobs (id) on delete set null,
  version integer not null check (version > 0),
  label text,
  template text not null default 'classic',
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  source text not null default 'manual' check (source in ('parsed', 'manual', 'ai_tailored', 'rule_tailored')),
  content_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (resume_id, user_id) references public.resumes (id, user_id) on delete cascade,
  unique (resume_id, version),
  unique (id, user_id)
);
create index resume_versions_user_idx on public.resume_versions (user_id);
create index resume_versions_job_idx on public.resume_versions (job_id);

create table public.resume_embeddings (
  resume_version_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  section text not null check (section in ('full', 'experience', 'projects')),
  model text not null,
  embedding extensions.vector(384) not null,
  created_at timestamptz not null default now(),
  primary key (resume_version_id, section, model),
  foreign key (resume_version_id, user_id) references public.resume_versions (id, user_id) on delete cascade
);
create index resume_embeddings_user_idx on public.resume_embeddings (user_id);

create table public.job_matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  resume_version_id uuid,
  match_score smallint not null check (match_score between 0 and 100),
  score_breakdown jsonb not null default '{}',
  matched_skills text[] not null default '{}',
  missing_skills text[] not null default '{}',
  result jsonb not null default '{}',
  -- 'deterministic' when no embedding model was available.
  method text not null check (method in ('deterministic', 'semantic')),
  -- Hash of resume + preferences + job + weights. A mismatch means recalculate.
  input_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (resume_version_id, user_id) references public.resume_versions (id, user_id)
    on delete set null (resume_version_id),
  unique (user_id, job_id)
);
create index job_matches_score_idx on public.job_matches (user_id, match_score desc);
create index job_matches_job_idx on public.job_matches (job_id);
create index job_matches_version_idx on public.job_matches (resume_version_id);

create table public.cover_letters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete set null,
  resume_version_id uuid,
  kind public.cover_letter_kind not null default 'cover_letter',
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (resume_version_id, user_id) references public.resume_versions (id, user_id)
    on delete set null (resume_version_id),
  unique (id, user_id)
);
create index cover_letters_user_idx on public.cover_letters (user_id, created_at desc);
create index cover_letters_job_idx on public.cover_letters (job_id);
create index cover_letters_version_idx on public.cover_letters (resume_version_id);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete set null,
  -- Copied from the job so history survives the listing being removed.
  company text not null check (char_length(company) between 1 and 200),
  position text not null check (char_length(position) between 1 and 300),
  job_url text,
  status public.application_status not null default 'interested',
  board_order double precision not null default 0,
  applied_at timestamptz,
  resume_version_id uuid,
  cover_letter_id uuid,
  recruiter_name text,
  recruiter_email text,
  recruiter_phone text,
  notes text not null default '',
  interview_dates timestamptz[] not null default '{}',
  follow_up_at timestamptz,
  offered_salary numeric(14, 2) check (offered_salary >= 0),
  offered_currency char(3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (resume_version_id, user_id) references public.resume_versions (id, user_id)
    on delete set null (resume_version_id),
  foreign key (cover_letter_id, user_id) references public.cover_letters (id, user_id)
    on delete set null (cover_letter_id),
  unique (id, user_id)
);
create unique index applications_user_job_idx on public.applications (user_id, job_id) where job_id is not null;
create index applications_board_idx on public.applications (user_id, status, board_order);
create index applications_job_idx on public.applications (job_id);
create index applications_version_idx on public.applications (resume_version_id);
create index applications_letter_idx on public.applications (cover_letter_id);
create index applications_follow_up_idx on public.applications (follow_up_at) where follow_up_at is not null;

-- Status history. Analytics needs to know an interview happened even after a rejection.
create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  application_id uuid not null,
  from_status public.application_status,
  to_status public.application_status not null,
  created_at timestamptz not null default now(),
  foreign key (application_id, user_id) references public.applications (id, user_id) on delete cascade
);
create index application_events_app_idx on public.application_events (application_id, created_at);
create index application_events_user_idx on public.application_events (user_id, created_at);

-- Definer: users can read history but have no insert grant, so it cannot be forged.
create function public.log_application_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.application_events (user_id, application_id, to_status)
    values (new.user_id, new.id, new.status);
  elsif new.status is distinct from old.status then
    insert into public.application_events (user_id, application_id, from_status, to_status)
    values (new.user_id, new.id, old.status, new.status);
  end if;
  return null;
end $$;
revoke execute on function public.log_application_status() from public, anon, authenticated;
create trigger log_application_status after insert or update of status on public.applications
  for each row execute function public.log_application_status();
