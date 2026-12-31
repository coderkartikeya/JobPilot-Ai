import "server-only";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { citySpellings, countryCode } from "../normalization/location";
import { PAGE_SIZE, type JobFilters } from "./filters";
import { toTsQuery } from "./search-query";

export const CARD_COLUMNS =
  "id, title, company, company_logo, location, country, employment_type, work_mode, experience_min_years, required_skills, salary_min, salary_max, salary_currency, salary_period, posted_at, deadline, first_seen_at, last_fetched_at, status, source_name, application_url, created_by" as const;
const DAY = 86_400_000;

/** Text going into a PostgREST filter string: drop wildcards, then quote. */
const like = (value: string) => `"%${value.replace(/[%_*\\"]/g, " ").trim()}%"`;
const contains = (skill: string) => `"{\\"${skill.replace(/["\\{}]/g, "")}\\"}"`;

type Client = Awaited<ReturnType<typeof createClient>>;

/** Maps what the person typed ("k8s") to taxonomy names ("Kubernetes"). */
async function canonicalSkills(db: Client, typed: string[]): Promise<string[]> {
  if (typed.length === 0) return [];
  const { data, error } = await db.from("skills").select("name, aliases");
  if (error) throw new Error("Could not load skills", { cause: error });
  return typed.map((item) => {
    const key = item.toLowerCase();
    return data.find((skill) => skill.name.toLowerCase() === key || skill.aliases.includes(key))?.name ?? item;
  });
}

export async function searchJobs(filters: JobFilters) {
  await requireUser();
  const db = await createClient();
  const skills = await canonicalSkills(db, filters.skills);
  const now = Date.now();
  const orUnstated = (column: string, condition: string) =>
    filters.strict ? condition : `${column}.is.null,${condition}`;

  let query = db
    .from("jobs")
    .select(`${CARD_COLUMNS}, saved_jobs(job_id), job_matches(match_score)`, { count: "exact" })
    .is("duplicate_of", null)
    .neq("status", "expired");

  const words = toTsQuery(filters.q, filters.titles);
  if (words) query = query.textSearch("search", words, { config: "english" });
  if (filters.company) query = query.or(`company.ilike.${like(filters.company)}`);
  if (filters.location) {
    const code = countryCode(filters.location);
    const conditions = citySpellings(filters.location).map((name) => `location.ilike.${like(name)}`);
    // Short codes such as "IN" would match inside other words.
    query = query.or((code ? [`country.eq.${code}`, ...(filters.location.length > 3 ? conditions : [])] : conditions).join(","));
  }
  for (const skill of skills) {
    query = query.or(`required_skills.cs.${contains(skill)},preferred_skills.cs.${contains(skill)}`);
  }
  if (filters.work.length) query = query.or(orUnstated("work_mode", `work_mode.in.(${filters.work.join(",")})`));
  if (filters.type.length) query = query.or(orUnstated("employment_type", `employment_type.in.(${filters.type.join(",")})`));
  if (filters.years !== null) query = query.or(orUnstated("experience_min_years", `experience_min_years.lte.${filters.years}`));
  if (filters.salary !== null && filters.currency) {
    query = query.or(
      orUnstated("salary_annual_max", `and(salary_currency.eq.${filters.currency},salary_annual_max.gte.${filters.salary})`),
    );
  }
  if (filters.source) query = query.eq("source_name", filters.source);

  const days = filters.view === "latest" ? Math.min(filters.days ?? 7, 7) : filters.days;
  if (days) query = query.gte("posted_at", new Date(now - days * DAY).toISOString());

  if (filters.view === "closing") {
    query = query.gte("deadline", new Date(now).toISOString()).lte("deadline", new Date(now + 14 * DAY).toISOString())
      .order("deadline");
  }
  if (filters.sort === "salary" && filters.currency) {
    // Amounts in different currencies can't be ranked against each other.
    query = query.eq("salary_currency", filters.currency).not("salary_annual_max", "is", null)
      .order("salary_annual_max", { ascending: false });
  }
  // A computed column: the signed-in user's own score. Unscored jobs go last.
  if (filters.sort === "match") query = query.order("match_score", { ascending: false, nullsFirst: false });
  const from = (filters.page - 1) * PAGE_SIZE;
  const { data, count, error } = await query
    .order("posted_at", { ascending: false, nullsFirst: false }).order("id")
    .range(from, from + PAGE_SIZE - 1);
  // PGRST103: the requested page is past the end.
  if (error && error.code !== "PGRST103") throw new Error("Could not search jobs", { cause: error });
  return { jobs: data ?? [], total: count ?? 0, now };
}
export type JobCardData = Awaited<ReturnType<typeof searchJobs>>["jobs"][number];

export async function listSavedJobs() {
  const user = await requireUser();
  const db = await createClient();
  const { data, error } = await db
    .from("saved_jobs").select(`created_at, jobs(${CARD_COLUMNS}, job_matches(match_score))`)
    .eq("user_id", user.id).order("created_at", { ascending: false }).limit(500);
  if (error) throw new Error("Could not load saved jobs", { cause: error });
  return {
    jobs: data.flatMap(({ jobs: job }): JobCardData[] => (job ? [{ ...job, saved_jobs: [{ job_id: job.id }] }] : [])),
    now: Date.now(),
  };
}

export async function getJob(id: string) {
  const user = await requireUser();
  const db = await createClient();
  const { data, error } = await db
    .from("jobs")
    .select(`${CARD_COLUMNS}, description, experience_required, preferred_skills, duplicate_of, saved_jobs(job_id), job_matches(match_score)`)
    .eq("id", id).maybeSingle();
  if (error) throw new Error("Could not load this job", { cause: error });
  if (!data) return null;
  const copies = await db
    .from("jobs").select("id, source_name, application_url")
    .eq("duplicate_of", data.duplicate_of ?? data.id).neq("id", data.id).neq("status", "expired");
  if (copies.error) throw new Error("Could not load this job", { cause: copies.error });
  return { job: data, alsoOn: copies.data, isMine: data.created_by === user.id, now: Date.now() };
}

export async function countActiveJobs(): Promise<number> {
  const db = await createClient();
  const { count, error } = await db
    .from("jobs").select("id", { count: "exact", head: true }).eq("status", "active").is("duplicate_of", null);
  if (error) throw new Error("Could not count jobs", { cause: error });
  return count ?? 0;
}
