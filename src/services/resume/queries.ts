import "server-only";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { detailsSchema, EMPTY_RESUME, resumeSchema, type ResumeContent, type VersionDetails } from "@/lib/validation/resume";
import { getProfile } from "../profile/profile-service";
import { buildTaxonomy } from "./facts";

const COLUMNS = "id, version, label, template, source, content, content_hash, tailored, details, source_key, job_id, created_at, jobs(id, title, company)" as const;
type Db = Awaited<ReturnType<typeof createClient>>;

export async function loadTaxonomy(db: Db) {
  const { data, error } = await db.from("skills").select("name, aliases");
  if (error) throw new Error("Could not load skills", { cause: error });
  return buildTaxonomy(data);
}

type Row = NonNullable<Awaited<ReturnType<typeof readVersion>>>;
async function readVersion(db: Db, userId: string, id: string | null) {
  const query = db.from("resume_versions").select(COLUMNS).eq("user_id", userId);
  const { data, error } = await (id ? query.eq("id", id) : query.eq("tailored", false).order("version", { ascending: false }).limit(1)).maybeSingle();
  if (error) throw new Error("Could not load your resume", { cause: error });
  return data;
}

export type ResumeVersion = Omit<Row, "content" | "details"> & { content: ResumeContent; details: VersionDetails };
function toVersion(row: Row): ResumeVersion {
  return { ...row, content: resumeSchema.parse(row.content), details: detailsSchema.parse(row.details) };
}

/** The latest master version, or null before a resume has been added. */
export async function getMaster(): Promise<ResumeVersion | null> {
  const user = await requireUser();
  const row = await readVersion(await createClient(), user.id, null);
  return row && toVersion(row);
}

export async function getVersion(id: string): Promise<ResumeVersion | null> {
  const user = await requireUser();
  if (!z.uuid().safeParse(id).success) return null;
  const row = await readVersion(await createClient(), user.id, id);
  return row && toVersion(row);
}

const HISTORY = 50;
export async function listVersions() {
  const user = await requireUser();
  const db = await createClient();
  const list = (tailored: boolean) => db
    .from("resume_versions").select("id, version, label, source, tailored, job_id, created_at")
    .eq("user_id", user.id).eq("tailored", tailored).order("version", { ascending: false }).limit(HISTORY);
  const [master, tailored] = await Promise.all([list(false), list(true)]);
  if (master.error || tailored.error) throw new Error("Could not load your versions", { cause: master.error ?? tailored.error });
  return { master: master.data, tailored: tailored.data, now: Date.now() };
}
export type VersionSummary = Awaited<ReturnType<typeof listVersions>>["master"][number];

export async function getResumeFile() {
  const user = await requireUser();
  const db = await createClient();
  const { data, error } = await db
    .from("resumes").select("original_filename, storage_path, raw_text, file_issues").eq("user_id", user.id).eq("is_master", true).maybeSingle();
  if (error) throw new Error("Could not load your resume file", { cause: error });
  return data;
}

/** A first draft from what the profile already holds. */
export async function draftFromProfile(): Promise<ResumeContent> {
  const { values } = await getProfile();
  return {
    ...EMPTY_RESUME,
    contact: { ...EMPTY_RESUME.contact, name: values.fullName, email: values.contactEmail, phone: values.phone },
    headline: values.jobTitle,
    education: values.education.map((item) => ({
      degree: [item.degree, item.fieldOfStudy].filter(Boolean).join(", "), institution: item.institution, start: "", end: item.graduationYear, details: [],
    })),
    skills: values.skills,
  };
}

const JOB_COLUMNS = "id, title, company, description, required_skills, preferred_skills, experience_min_years, content_hash" as const;
export async function getTargetJob(id: string) {
  await requireUser();
  if (!z.uuid().safeParse(id).success) return null;
  const { data, error } = await (await createClient()).from("jobs").select(JOB_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error("Could not load this job", { cause: error });
  return data;
}

/** Jobs worth offering in the ATS form: saved ones first, then the best matches. */
export async function listJobChoices(): Promise<{ id: string; label: string }[]> {
  const user = await requireUser();
  const db = await createClient();
  const [saved, best] = await Promise.all([
    db.from("saved_jobs").select("jobs(id, title, company)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
    db.from("job_matches").select("jobs!inner(id, title, company, status)").eq("user_id", user.id).eq("recommended", true)
      .neq("jobs.status", "expired").order("match_score", { ascending: false }).limit(20),
  ]);
  if (saved.error || best.error) throw new Error("Could not load your jobs", { cause: saved.error ?? best.error });
  const jobs = [...saved.data, ...best.data].flatMap(({ jobs: job }) => (job ? [[job.id, `${job.title}, ${job.company}`] as const] : []));
  return [...new Map(jobs)].map(([id, label]) => ({ id, label }));
}
