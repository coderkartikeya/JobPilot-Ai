-- Resume studio. Versions are append-only from the app: every save adds one.

alter table public.resumes add column file_issues text[] not null default '{}';

alter table public.resume_versions
  -- Kept when the job is deleted, unlike job_id, so a tailored copy never becomes the master.
  add column tailored boolean not null default false,
  -- Taxonomy skills found anywhere in the resume, and in its projects. Read by matching.
  add column skills text[] not null default '{}',
  add column project_skills text[] not null default '{}',
  -- What parsing or tailoring did: notes, changes and questions for the user.
  add column details jsonb not null default '{}' check (jsonb_typeof(details) = 'object'),
  -- Hash of the master, job and model a tailored version came from. Same key, same result.
  add column source_key text;

-- Saves a version of the caller's master resume, creating the master on first use.
-- Security invoker: RLS still applies. The row lock keeps version numbers unique.
create function public.save_resume_version(payload jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  rid uuid;
  vid uuid;
  file jsonb := nullif(payload -> 'file', 'null'::jsonb);
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  insert into public.resumes (user_id, title, is_master) values (uid, 'Master resume', true)
  on conflict (user_id) where is_master do nothing;
  select id into rid from public.resumes where user_id = uid and is_master for update;

  if file is not null then
    update public.resumes set
      storage_path = file ->> 'path',
      original_filename = file ->> 'name',
      mime_type = file ->> 'type',
      raw_text = file ->> 'text',
      file_issues = array(select jsonb_array_elements_text(file -> 'issues'))
    where id = rid;
  end if;

  insert into public.resume_versions
    (user_id, resume_id, job_id, version, label, template, content, source, content_hash, tailored, skills, project_skills, details, source_key)
  values (
    uid, rid, (payload ->> 'jobId')::uuid,
    (select coalesce(max(version), 0) + 1 from public.resume_versions where resume_id = rid),
    payload ->> 'label', payload ->> 'template', payload -> 'content', payload ->> 'source', payload ->> 'hash',
    (payload ->> 'tailored')::boolean,
    array(select jsonb_array_elements_text(payload -> 'skills')),
    array(select jsonb_array_elements_text(payload -> 'projectSkills')),
    payload -> 'details', payload ->> 'sourceKey'
  ) returning id into vid;
  return vid;
end $$;
revoke execute on function public.save_resume_version(jsonb) from public, anon;
grant execute on function public.save_resume_version(jsonb) to authenticated;

-- Definer: users can read their usage but have no insert grant. Only ever logs for the caller.
create function public.log_ai_usage(
  p_provider text, p_model text, p_feature text, p_status text,
  p_prompt_tokens integer, p_completion_tokens integer, p_latency_ms integer, p_error text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  insert into public.ai_usage_logs (user_id, provider, model, feature, status, prompt_tokens, completion_tokens, latency_ms, error)
  values ((select auth.uid()), left(p_provider, 50), left(p_model, 200), left(p_feature, 50), p_status,
          p_prompt_tokens, p_completion_tokens, p_latency_ms, left(p_error, 500));
end $$;
revoke execute on function public.log_ai_usage(text, text, text, text, integer, integer, integer, text) from public, anon;
grant execute on function public.log_ai_usage(text, text, text, text, integer, integer, integer, text) to authenticated;
