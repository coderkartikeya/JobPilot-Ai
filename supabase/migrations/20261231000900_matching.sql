-- Phase 3: match scores, what they were computed from, and similarity search.

-- Null means the posting or the profile didn't give enough to score. The row is still kept,
-- so the job isn't recalculated each time and the page can say why there is no number.
alter table public.job_matches alter column match_score drop not null;
alter table public.job_matches
  -- Scored well, right kind of role, and nothing stated conflicts with the preferences.
  add column recommended boolean not null default false;
create index job_matches_recommended_idx on public.job_matches (user_id, match_score desc) where recommended;

-- One row per user: which version of the profile the scores reflect, and whether a run is going.
create table public.match_state (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null default 'running' check (status in ('running', 'ready', 'failed')),
  profile_hash text,
  scored_count integer not null default 0,
  unscored_count integer not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.match_state enable row level security;
grant select, insert, update, delete on public.match_state to authenticated;
create policy "own rows" on public.match_state for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create trigger set_updated_at before update on public.match_state
  for each row execute function public.set_updated_at();

-- A computed column, so the job search can sort by the signed-in user's score. It has no
-- "set search_path" because it runs once per job and that adds overhead; every name is qualified.
create function public.match_score(job public.jobs) returns smallint
language sql stable security invoker as $$
  select m.match_score from public.job_matches m where m.job_id = job.id and m.user_id = (select auth.uid())
$$;
revoke execute on function public.match_score(public.jobs) from public, anon;
grant execute on function public.match_score(public.jobs) to authenticated, service_role;

-- Cosine similarity between a profile vector and stored job vectors. Definer because
-- job_embeddings has no grants; it returns only a number, and only for jobs the caller may see.
create function public.job_similarities(p_model text, p_embedding extensions.vector, p_job_ids uuid[])
returns table (job_id uuid, similarity double precision)
language sql stable security definer set search_path = '' as $$
  select e.job_id, 1 - (e.embedding operator(extensions.<=>) p_embedding)
  from public.job_embeddings e join public.jobs j on j.id = e.job_id
  where e.model = p_model and e.job_id = any (p_job_ids) and e.content_hash = j.content_hash
    and (j.created_by is null or j.created_by = (select auth.uid()) or (select auth.role()) = 'service_role')
$$;
revoke execute on function public.job_similarities(text, extensions.vector, uuid[]) from public, anon;
grant execute on function public.job_similarities(text, extensions.vector, uuid[]) to authenticated, service_role;

-- Open jobs whose vector is missing or was made from an older version of the text.
create function public.jobs_missing_embeddings(p_model text, p_limit integer)
returns table (id uuid, title text, description text, content_hash text)
language sql stable security invoker set search_path = '' as $$
  select j.id, j.title, j.description, j.content_hash
  from public.jobs j left join public.job_embeddings e on e.job_id = j.id and e.model = p_model
  where j.status <> 'expired' and j.duplicate_of is null
    and (e.job_id is null or e.content_hash <> j.content_hash)
  order by j.id limit p_limit
$$;
revoke execute on function public.jobs_missing_embeddings(text, integer) from public, anon, authenticated;
grant execute on function public.jobs_missing_embeddings(text, integer) to service_role;
