-- Grants, Row Level Security and storage. Default is no access: every table gets RLS,
-- and roles receive only the privileges listed here.

revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;

  for t in
    select c.table_name from information_schema.columns c
    join pg_tables p on p.schemaname = 'public' and p.tablename = c.table_name
    where c.table_schema = 'public' and c.column_name = 'updated_at'
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;

  -- Fully user-owned tables without links to jobs.
  foreach t in array array[
    'user_preferences', 'education', 'user_skills', 'resumes', 'resume_embeddings',
    'interview_questions', 'user_company_watchlist'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Profiles are created by the signup trigger and removed with the auth user.
grant select, update on public.profiles to authenticated;
create policy "read own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Shared, read-only reference data.
grant select on public.skills, public.companies, public.job_sources, public.ingestion_runs to authenticated;
create policy "read skills" on public.skills for select to authenticated using (true);
create policy "read companies" on public.companies for select to authenticated using (true);
create policy "read sources" on public.job_sources for select to authenticated using (true);
create policy "read runs" on public.ingestion_runs for select to authenticated using (true);

-- Shared jobs are readable by all; manual jobs only by their owner.
grant select, insert, update, delete on public.jobs to authenticated;
create policy "read shared or own jobs" on public.jobs for select to authenticated
  using (created_by is null or created_by = (select auth.uid()));
create policy "add own manual jobs" on public.jobs for insert to authenticated
  with check (created_by = (select auth.uid()) and source_id is null);
create policy "edit own manual jobs" on public.jobs for update to authenticated
  using (created_by = (select auth.uid()))
  with check (created_by = (select auth.uid()) and source_id is null);
create policy "delete own manual jobs" on public.jobs for delete to authenticated
  using (created_by = (select auth.uid()));

-- Owned rows that link to a job. The subquery runs under the caller's RLS on jobs,
-- so linking to someone else's private job fails.
do $$
declare t text;
begin
  foreach t in array array[
    'saved_jobs', 'job_matches', 'resume_versions', 'cover_letters', 'applications', 'interview_sessions'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "own rows" on public.%1$I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (
           user_id = (select auth.uid())
           and (job_id is null or exists (select 1 from public.jobs j where j.id = %1$I.job_id))
         )', t);
  end loop;
end $$;

-- Written by the system, read by the owner.
grant select on public.application_events, public.ai_usage_logs, public.notifications to authenticated;
grant update (read_at), delete on public.notifications to authenticated;
create policy "read own events" on public.application_events for select to authenticated
  using (user_id = (select auth.uid()));
create policy "read own usage" on public.ai_usage_logs for select to authenticated
  using (user_id = (select auth.uid()));
create policy "read own notifications" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "mark own notifications" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own notifications" on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));
-- job_embeddings: RLS on, no grants. Service role only.

-- Private bucket; files live under "<user id>/...".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]);
create policy "own resume files" on storage.objects for all to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
