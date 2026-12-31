-- Foundation: extensions, enums, helpers, profiles, preferences, education, skills.

create extension if not exists vector with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create type public.work_mode as enum ('remote', 'hybrid', 'onsite');
create type public.employment_type as enum ('full_time', 'part_time', 'contract', 'internship', 'temporary');

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- One canonical form for skill names. Every comparison goes through this.
create function public.normalize_skill(value text) returns text
language sql immutable parallel safe set search_path = '' as $$
  select lower(regexp_replace(btrim(value), '\s+', ' ', 'g'))
$$;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  contact_email text not null default '' check (char_length(contact_email) <= 254),
  phone text check (char_length(phone) <= 32),
  job_title text not null default '' check (char_length(job_title) <= 120),
  years_experience numeric(4, 1) not null default 0 check (years_experience between 0 and 60),
  notice_period_days integer check (notice_period_days between 0 and 365),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  job_titles text[] not null default '{}' check (cardinality(job_titles) <= 20),
  locations text[] not null default '{}' check (cardinality(locations) <= 20),
  industries text[] not null default '{}' check (cardinality(industries) <= 20),
  work_modes public.work_mode[] not null default '{}',
  employment_types public.employment_type[] not null default '{}',
  salary_min integer check (salary_min >= 0),
  salary_currency char(3) not null default 'USD' check (salary_currency ~ '^[A-Z]{3}$'),
  -- Matching configuration. Weights are percentages and must total 100.
  weight_skills smallint not null default 35 check (weight_skills between 0 and 100),
  weight_experience smallint not null default 20 check (weight_experience between 0 and 100),
  weight_responsibilities smallint not null default 20 check (weight_responsibilities between 0 and 100),
  weight_projects smallint not null default 15 check (weight_projects between 0 and 100),
  weight_location smallint not null default 10 check (weight_location between 0 and 100),
  alert_threshold smallint not null default 75 check (alert_threshold between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint weights_total_100 check (
    weight_skills + weight_experience + weight_responsibilities + weight_projects + weight_location = 100
  )
);

create table public.education (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  institution text not null check (char_length(institution) between 1 and 160),
  degree text not null check (char_length(degree) between 1 and 160),
  field_of_study text check (char_length(field_of_study) <= 160),
  graduation_year smallint check (graduation_year between 1950 and 2100),
  position smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index education_user_idx on public.education (user_id, position);

-- Shared taxonomy, used to recognise aliases ("k8s" = "Kubernetes").
create table public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text generated always as (public.normalize_skill(name)) stored unique,
  aliases text[] not null default '{}',
  category text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index skills_aliases_idx on public.skills using gin (aliases);

-- A user's skill keeps their own wording; skill_id links it to the taxonomy when known.
create table public.user_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  skill_id uuid references public.skills (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  normalized_name text generated always as (public.normalize_skill(name)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, normalized_name)
);
create index user_skills_skill_idx on public.user_skills (skill_id);

create function public.link_user_skill() returns trigger
language plpgsql set search_path = '' as $$
begin
  select s.id into new.skill_id from public.skills s
  where s.normalized_name = public.normalize_skill(new.name)
     or s.aliases @> array[public.normalize_skill(new.name)]
  order by (s.normalized_name = public.normalize_skill(new.name)) desc
  limit 1;
  return new;
end $$;
create trigger link_user_skill before insert or update of name on public.user_skills
  for each row execute function public.link_user_skill();

-- Every auth user gets a profile and default preferences.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, contact_email)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120),
    left(coalesce(new.email, ''), 254)
  );
  insert into public.user_preferences (user_id) values (new.id);
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
