-- Phase 2: who may manage sources, bulk upserts, expiry, cross-source duplicates.

-- Sources are shared, so only an administrator may change them. The first account to
-- register owns the installation. No grants: membership is read through is_admin().
create table public.app_admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
insert into public.app_admins (user_id) select id from public.profiles order by created_at limit 1;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_admins where user_id = (select auth.uid()))
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create function public.claim_first_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Serialise concurrent first sign-ups.
  perform pg_advisory_xact_lock(hashtext('public.app_admins'));
  if not exists (select 1 from public.app_admins) then
    insert into public.app_admins (user_id) values (new.id);
  end if;
  return null;
end $$;
revoke execute on function public.claim_first_admin() from public, anon, authenticated;
create trigger claim_first_admin after insert on public.profiles
  for each row execute function public.claim_first_admin();

-- Column grants keep sync bookkeeping out of reach of the browser session.
grant insert (kind, identifier, name, company_id), update (name, enabled) on public.job_sources to authenticated;
grant insert (name, slug, website_url, careers_url) on public.companies to authenticated;
create policy "admin adds sources" on public.job_sources for insert to authenticated with check ((select public.is_admin()));
create policy "admin edits sources" on public.job_sources for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin adds companies" on public.companies for insert to authenticated with check ((select public.is_admin()));

alter table public.jobs
  add column duplicate_of uuid references public.jobs (id) on delete set null,
  -- Comparable yearly figure; 52 weeks, 260 days, 2080 hours.
  add column salary_annual_max numeric(16, 2) generated always as (
    coalesce(salary_max, salary_min) * case salary_period
      when 'year' then 1 when 'month' then 12 when 'week' then 52 when 'day' then 260 when 'hour' then 2080 end
  ) stored;
create index jobs_duplicate_idx on public.jobs (duplicate_of) where duplicate_of is not null;
create index jobs_salary_idx on public.jobs (salary_currency, salary_annual_max desc nulls last);
create index jobs_last_fetched_idx on public.jobs (source_id, last_fetched_at);

-- Company used the 'simple' dictionary, which never matches an 'english' query for names
-- the stemmer changes, such as "Databricks".
drop index public.jobs_search_idx;
alter table public.jobs drop column search;
alter table public.jobs add column search tsvector generated always as (
  setweight(to_tsvector('english', title), 'A')
  || setweight(to_tsvector('english', company), 'B')
  || setweight(to_tsvector('english', left(description, 100000)), 'D')
) stored;
create index jobs_search_idx on public.jobs using gin (search);

-- Idempotent: running it twice with the same payload changes only last_fetched_at.
create function public.ingest_jobs(p_source_id uuid, p_jobs jsonb)
returns table (created_count integer, updated_count integer)
language plpgsql security invoker set search_path = '' as $$
declare total integer; changed integer;
begin
  drop table if exists pg_temp.incoming;
  create temp table incoming on commit drop as
    select * from jsonb_populate_recordset(null::public.jobs, p_jobs);

  -- Unchanged rows: just record that the posting was seen.
  update public.jobs j set last_fetched_at = clock_timestamp(), status = 'active'
  from pg_temp.incoming i
  where j.source_id = p_source_id and j.external_job_id = i.external_job_id and j.content_hash = i.content_hash;

  with up as (
    insert into public.jobs as j (
      source_id, company_id, source_name, external_job_id, title, company, company_logo, description,
      location, country, employment_type, work_mode, experience_min_years, experience_max_years,
      experience_required, required_skills, preferred_skills, salary_min, salary_max, salary_currency,
      salary_period, posted_at, deadline, application_url, dedupe_key, content_hash, last_fetched_at)
    select
      s.id, s.company_id, s.kind, i.external_job_id, i.title, i.company, i.company_logo, i.description,
      i.location, i.country, i.employment_type, i.work_mode, i.experience_min_years, i.experience_max_years,
      i.experience_required, i.required_skills, i.preferred_skills, i.salary_min, i.salary_max, i.salary_currency,
      i.salary_period, i.posted_at, i.deadline, i.application_url, i.dedupe_key, i.content_hash, clock_timestamp()
    from pg_temp.incoming i join public.job_sources s on s.id = p_source_id
    where not exists (
      select 1 from public.jobs e
      where e.source_id = p_source_id and e.external_job_id = i.external_job_id and e.content_hash = i.content_hash)
    on conflict (source_id, external_job_id) where source_id is not null do update set
      title = excluded.title, company = excluded.company, company_id = excluded.company_id,
      company_logo = excluded.company_logo, description = excluded.description, location = excluded.location,
      country = excluded.country, employment_type = excluded.employment_type, work_mode = excluded.work_mode,
      experience_min_years = excluded.experience_min_years, experience_max_years = excluded.experience_max_years,
      experience_required = excluded.experience_required, required_skills = excluded.required_skills,
      preferred_skills = excluded.preferred_skills, salary_min = excluded.salary_min, salary_max = excluded.salary_max,
      salary_currency = excluded.salary_currency, salary_period = excluded.salary_period,
      posted_at = excluded.posted_at, deadline = excluded.deadline, application_url = excluded.application_url,
      dedupe_key = excluded.dedupe_key, content_hash = excluded.content_hash,
      last_fetched_at = excluded.last_fetched_at, status = 'active'
    returning (xmax = 0) as inserted
  )
  select count(*) filter (where inserted), count(*) into changed, total from up;
  return query select changed, total - changed;
end $$;

-- Marks postings missing from a complete fetch: first "possibly closed", then, if still
-- missing next time, "expired". Then refreshes duplicate links for this source.
-- p_unchanged: the board answered "not modified", so everything live is still live.
create function public.finish_source_sync(p_source_id uuid, p_started_at timestamptz, p_unchanged boolean)
returns integer
language plpgsql security invoker set search_path = '' as $$
declare expired integer;
begin
  if p_unchanged then
    update public.jobs set last_fetched_at = clock_timestamp()
    where source_id = p_source_id and status = 'active';
  end if;

  with missing as (
    update public.jobs set status = case status when 'active' then 'possibly_closed' else 'expired' end::public.job_status
    where source_id = p_source_id and status <> 'expired' and last_fetched_at < p_started_at
    returning status
  )
  select count(*) filter (where status = 'expired') into expired from missing;

  -- The earliest live posting represents the group. Only other sources are duplicates:
  -- one board listing a title twice usually means two openings.
  with keys as (
    select distinct dedupe_key from public.jobs where source_id = p_source_id
  ), leaders as (
    select distinct on (j.dedupe_key) j.dedupe_key, j.id, j.source_id
    from public.jobs j join keys k using (dedupe_key)
    where j.created_by is null
    order by j.dedupe_key, (j.status = 'active') desc, j.first_seen_at, j.id
  )
  update public.jobs j
  set duplicate_of = case when j.source_id is distinct from l.source_id then l.id end
  from leaders l
  where j.dedupe_key = l.dedupe_key and j.created_by is null
    and j.duplicate_of is distinct from (case when j.source_id is distinct from l.source_id then l.id end);
  return expired;
end $$;

-- Daily housekeeping.
create function public.expire_stale_jobs() returns integer
language plpgsql security invoker set search_path = '' as $$
declare affected integer;
begin
  update public.ingestion_runs set status = 'failed', error = 'Interrupted', finished_at = now()
  where status = 'running' and started_at < now() - interval '1 hour';
  -- Sources that are off or failing: we can no longer vouch for these.
  update public.jobs set status = 'possibly_closed'
  where created_by is null and status = 'active' and last_fetched_at < now() - interval '7 days';
  update public.jobs set status = 'expired' where status <> 'expired' and deadline < now();
  get diagnostics affected = row_count;
  return affected;
end $$;

revoke execute on function public.ingest_jobs(uuid, jsonb), public.finish_source_sync(uuid, timestamptz, boolean),
  public.expire_stale_jobs() from public, anon, authenticated;
grant execute on function public.ingest_jobs(uuid, jsonb), public.finish_source_sync(uuid, timestamptz, boolean),
  public.expire_stale_jobs() to service_role;

-- Job counts per source, computed in the database (the API caps rows at 1000).
create view public.job_source_stats with (security_invoker = true) as
  select source_id, count(*) filter (where status = 'active') as active_jobs
  from public.jobs where source_id is not null group by source_id;
grant select on public.job_source_stats to authenticated, service_role;
