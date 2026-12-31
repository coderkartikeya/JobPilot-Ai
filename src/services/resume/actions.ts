"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { detailsSchema, MAX_FILE_MB, resumeSchema, templateSchema, type ResumeContent, type Template } from "@/lib/validation/resume";
import { getTextProvider } from "../ai/text";
import { parseExperience } from "../jobs/normalization/details";
import { extractSkills } from "../jobs/normalization/skills";
import { splitSections } from "../jobs/normalization/text";
import { requestMatchRefresh } from "../matching/queue";
import { getProfile } from "../profile/profile-service";
import { analyzeAts, type AtsReport } from "./ats";
import { parseResume } from "./parse";
import { draftFromProfile, getMaster, getResumeFile, getTargetJob, getVersion, loadTaxonomy } from "./queries";
import { FileError, readResumeFile } from "./read-file";
import { tailorResume } from "./rewrite";
import { hashOf, saveVersion } from "./save";
import { TAILOR_VERSION } from "./tailor";

type Failure = { ok: false; message: string };
const fail = (message: string): Failure => ({ ok: false, message });
const EMPTY_DETAILS = detailsSchema.parse({});
const STUDIO = "/dashboard/resume";

async function masterChanged(userId: string) {
  await requestMatchRefresh(userId);
  revalidatePath("/dashboard", "layout");
}

export type UploadState = { message?: string };

export async function uploadResumeAction(_: UploadState, formData: FormData): Promise<UploadState> {
  const user = await requireUser();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { message: "Choose a PDF or Word file first." };
  if (file.size > MAX_FILE_MB * 1024 * 1024) return { message: `This file is over ${MAX_FILE_MB} MB. Export a smaller one and try again.` };

  let read;
  try {
    read = await readResumeFile(new Uint8Array(await file.arrayBuffer()));
  } catch (error) {
    if (error instanceof FileError) return { message: error.message };
    console.error("Reading a resume failed", error);
    return { message: "This file couldn't be read. Try exporting it again, or use the other format." };
  }

  const db = await createClient();
  const [previous, master] = [await getResumeFile(), await getMaster()];
  const path = `${user.id}/${crypto.randomUUID()}.${read.type === "application/pdf" ? "pdf" : "docx"}`;
  const stored = await db.storage.from("resumes").upload(path, file, { contentType: read.type });
  if (stored.error) {
    console.error("Storing a resume failed", stored.error);
    return { message: "The file was not saved. Please try again." };
  }
  try {
    const { content, notes } = parseResume(read.text, read.links);
    await saveVersion(db, await loadTaxonomy(db), {
      content, template: master?.template ?? "classic", source: "parsed", details: { ...EMPTY_DETAILS, notes },
      file: { path, name: file.name.slice(0, 200), type: read.type, text: read.text, issues: read.issues },
    });
  } catch (error) {
    console.error("Saving an uploaded resume failed", error);
    await db.storage.from("resumes").remove([path]);
    return { message: "Your resume was not saved. Please try again." };
  }
  // The form says the old file is replaced. Its text stays in the version history.
  if (previous?.storage_path) await db.storage.from("resumes").remove([previous.storage_path]);
  await masterChanged(user.id);
  redirect(STUDIO);
}

export async function startFromProfileAction(): Promise<Failure | void> {
  const user = await requireUser();
  if (await getMaster()) redirect(STUDIO);
  try {
    const db = await createClient();
    await saveVersion(db, await loadTaxonomy(db), { content: await draftFromProfile(), template: "classic", source: "manual", details: EMPTY_DETAILS });
  } catch (error) {
    console.error("Starting a resume failed", error);
    return fail("Your resume was not created. Please try again.");
  }
  await masterChanged(user.id);
  redirect(STUDIO);
}

/** Saves an edit as a new version of the same kind: a master, or a copy for the same job. `restore` saves even without edits. */
export async function saveResumeAction(baseId: string, content: ResumeContent, template: Template, restore = false): Promise<Failure | { ok: true; id: string; changed: boolean }> {
  const user = await requireUser();
  const parsed = z.object({ content: resumeSchema, template: templateSchema }).safeParse({ content, template });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form and try again");
  const base = await getVersion(baseId);
  if (!base) return fail("This version no longer exists. Reload the page.");
  if (!restore && hashOf(parsed.data.content) === hashOf(base.content) && base.template === parsed.data.template) return { ok: true, id: base.id, changed: false };
  try {
    const db = await createClient();
    const id = await saveVersion(db, await loadTaxonomy(db), {
      ...parsed.data, source: "manual",
      // Notes about reading the file are dealt with once the person has edited it.
      details: base.tailored ? base.details : EMPTY_DETAILS,
      ...(base.tailored && { tailored: { jobId: base.job_id, label: base.label ?? "Tailored resume", sourceKey: base.source_key } }),
    });
    if (base.tailored) revalidatePath(STUDIO, "layout");
    else await masterChanged(user.id);
    return { ok: true, id, changed: true };
  } catch (error) {
    console.error("Saving a resume failed", error);
    return fail("Your changes were not saved. Please try again.");
  }
}

/** `fresh` ignores an earlier result for the same resume and job. */
export async function tailorResumeAction(jobId: string, fresh = false): Promise<Failure | { ok: true; id: string }> {
  const user = await requireUser();
  const [master, job, { values: profile }] = await Promise.all([getMaster(), getTargetJob(jobId), getProfile()]);
  if (!job) return fail("This job is no longer available.");
  if (!master) return fail("Add your resume in Resume Studio first.");
  try {
    const db = await createClient();
    const provider = getTextProvider();
    const sourceKey = hashOf(TAILOR_VERSION, master.content_hash, master.template, job.content_hash, provider?.model ?? null);
    if (!fresh) {
      // Also finds copies the person has edited since, because those keep the key.
      const earlier = await db.from("resume_versions").select("id").eq("user_id", user.id).eq("job_id", job.id).eq("source_key", sourceKey)
        .order("version", { ascending: false }).limit(1).maybeSingle();
      if (earlier.data) return { ok: true, id: earlier.data.id };
    }
    const taxonomy = await loadTaxonomy(db);
    const { content, details } = await tailorResume(db, provider, master.content, job, taxonomy, profile.skills);
    // Without the model's answer, the next try should ask again rather than reuse this.
    const complete = !provider || details.method === "ai";
    const id = await saveVersion(db, taxonomy, {
      content, details, template: master.template, source: details.method === "ai" ? "ai_tailored" : "rule_tailored",
      tailored: { jobId: job.id, label: `${job.title}, ${job.company}`.slice(0, 300), sourceKey: complete ? sourceKey : null },
    });
    revalidatePath(STUDIO, "layout");
    return { ok: true, id };
  } catch (error) {
    console.error("Tailoring a resume failed", error);
    return fail("Your resume was not tailored. Please try again.");
  }
}

export async function deleteVersionAction(id: string): Promise<Failure | void> {
  const user = await requireUser();
  const db = await createClient();
  const { error } = await db.from("resume_versions").delete().eq("id", z.uuid().parse(id)).eq("user_id", user.id).eq("tailored", true);
  if (error) return fail("This copy was not deleted. Please try again.");
  revalidatePath(STUDIO, "layout");
  redirect(STUDIO);
}

/** Removes the resume, its file and every version. */
export async function deleteResumeAction(): Promise<Failure | void> {
  const user = await requireUser();
  const db = await createClient();
  const file = await getResumeFile();
  if (file?.storage_path) {
    const removed = await db.storage.from("resumes").remove([file.storage_path]);
    if (removed.error) return fail("Your file was not deleted, so nothing was removed. Please try again.");
  }
  const { error } = await db.from("resumes").delete().eq("user_id", user.id).eq("is_master", true);
  if (error) return fail("Your resume was not deleted. Please try again.");
  await masterChanged(user.id);
  redirect(STUDIO);
}

const atsInput = z.object({
  versionId: z.uuid(), jobId: z.union([z.uuid(), z.literal("")]),
  title: z.string().trim().max(300, "Use a shorter job title"), description: z.string().trim().max(50_000, "This description is too long"),
}).refine((value) => value.jobId || value.description.length >= 100, "Choose a job, or paste a description of at least 100 characters")
  .refine((value) => value.jobId || value.title, "Enter the job title");
export type AtsInput = z.input<typeof atsInput>;

export async function analyzeAtsAction(input: AtsInput): Promise<Failure | { ok: true; report: AtsReport; job: string }> {
  await requireUser();
  const parsed = atsInput.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]!.message);
  const { versionId, jobId, title, description } = parsed.data;
  try {
    const db = await createClient();
    const [version, file, taxonomy, saved] = await Promise.all([getVersion(versionId), getResumeFile(), loadTaxonomy(db), jobId ? getTargetJob(jobId) : null]);
    if (!version) return fail("This version no longer exists. Reload the page.");
    if (jobId && !saved) return fail("This job is no longer available.");
    const lines = splitSections(description.replace(/^\s*[-*●▪◦·]\s+/gm, "• "));
    const skills = extractSkills(title, lines, taxonomy.matchers);
    const job = saved ?? {
      title, company: "", description: lines.map((line) => line.text).join("\n"), required_skills: skills.required, preferred_skills: skills.preferred,
      experience_min_years: parseExperience(lines).experience_min_years,
    };
    // Layout problems belong to the uploaded file, which a tailored copy no longer is.
    return { ok: true, report: analyzeAts(version.content, job, taxonomy, version.tailored ? [] : (file?.file_issues ?? [])), job: [job.title, job.company].filter(Boolean).join(", ") };
  } catch (error) {
    console.error("ATS analysis failed", error);
    return fail("The analysis didn't finish. Please try again.");
  }
}
