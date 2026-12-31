-- Saves the whole profile form atomically. Security invoker: RLS still applies.
-- Input is validated by Zod in the server action and by table constraints here.
create function public.save_profile(payload jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  update public.profiles set
    full_name = payload ->> 'fullName',
    contact_email = payload ->> 'contactEmail',
    phone = nullif(payload ->> 'phone', ''),
    job_title = payload ->> 'jobTitle',
    years_experience = (payload ->> 'yearsExperience')::numeric,
    notice_period_days = (payload ->> 'noticePeriodDays')::integer,
    onboarded_at = coalesce(onboarded_at, now())
  where id = uid;
  if not found then
    raise exception 'profile missing' using errcode = 'P0002';
  end if;

  update public.user_preferences set
    job_titles = array(select jsonb_array_elements_text(payload -> 'jobTitles')),
    locations = array(select jsonb_array_elements_text(payload -> 'locations')),
    industries = array(select jsonb_array_elements_text(payload -> 'industries')),
    work_modes = array(select jsonb_array_elements_text(payload -> 'workModes'))::public.work_mode[],
    employment_types = array(select jsonb_array_elements_text(payload -> 'employmentTypes'))::public.employment_type[],
    salary_min = (payload ->> 'salaryMin')::integer,
    salary_currency = payload ->> 'salaryCurrency'
  where user_id = uid;

  delete from public.education where user_id = uid;
  insert into public.education (user_id, institution, degree, field_of_study, graduation_year, position)
  select uid, e ->> 'institution', e ->> 'degree', nullif(e ->> 'fieldOfStudy', ''),
         (e ->> 'graduationYear')::smallint, ord - 1
  from jsonb_array_elements(payload -> 'education') with ordinality as x(e, ord);

  -- Keep unchanged skills so their ids and timestamps survive an edit.
  delete from public.user_skills us where us.user_id = uid
    and not exists (
      select 1 from jsonb_array_elements_text(payload -> 'skills') s
      where public.normalize_skill(s) = us.normalized_name);
  insert into public.user_skills (user_id, name)
  select uid, btrim(s) from jsonb_array_elements_text(payload -> 'skills') s
  on conflict (user_id, normalized_name) do nothing;
end $$;
revoke execute on function public.save_profile(jsonb) from public, anon;
grant execute on function public.save_profile(jsonb) to authenticated;
