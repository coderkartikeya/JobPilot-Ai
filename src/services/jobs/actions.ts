"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { manualJobSchema } from "@/lib/validation/jobs";
import { analyzeJob } from "@/services/matching/analyze";
import { normalize } from "./normalization/normalize";
import { buildSkillMatchers } from "./normalization/skills";
import { normalizedJobSchema } from "./types";

export async function setJobSaved(jobId: string, saved: boolean): Promise<{ ok: boolean }> {
  const user = await requireUser();
  const id = z.uuid().parse(jobId);
  const db = await createClient();
  const { error } = saved
    ? await db.from("saved_jobs").upsert({ user_id: user.id, job_id: id }, { ignoreDuplicates: true })
    : await db.from("saved_jobs").delete().eq("user_id", user.id).eq("job_id", id);
  if (error) {
    console.error("Saving a job failed", error);
    return { ok: false };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

export type ManualJobState = {
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
};

export async function addManualJob(_: ManualJobState, formData: FormData): Promise<ManualJobState> {
  const user = await requireUser();
  const values = Object.fromEntries([...formData].filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  const parsed = manualJobSchema.safeParse(values);
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  const input = parsed.data;

  const db = await createClient();
  const existing = await db.from("jobs").select("id").eq("application_url", input.url).limit(1).maybeSingle();
  if (existing.data) redirect(`/dashboard/jobs/${existing.data.id}`);

  const taxonomy = await db.from("skills").select("name, aliases");
  if (taxonomy.error) return { message: "The job was not saved. Please try again.", values };
  const job = normalizedJobSchema.parse(
    normalize(
      {
        externalId: createHash("sha256").update(input.url).digest("hex"),
        title: input.title, html: "", text: input.description, location: input.location || null,
        workModeHint: input.workMode, employmentTypeHint: input.employmentType,
        postedAt: null, applicationUrl: input.url,
      },
      { company: input.company, matchers: buildSkillMatchers(taxonomy.data) },
    ),
  );
  const { data, error } = await db
    .from("jobs").insert({ ...job, employment_type: input.employmentType ?? job.employment_type, source_name: "manual", created_by: user.id })
    .select("id").single();
  if (error) {
    console.error("Adding a job failed", error);
    return { message: "The job was not saved. Please try again.", values };
  }
  // The job is saved either way; without a score its page offers to analyze it.
  await analyzeJob(db, user.id, data.id).catch((cause) => console.error("Scoring a new job failed", cause));
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/jobs/${data.id}`);
}

export async function deleteManualJob(jobId: string): Promise<void> {
  const user = await requireUser();
  const db = await createClient();
  const { error } = await db.from("jobs").delete().eq("id", z.uuid().parse(jobId)).eq("created_by", user.id);
  if (error) throw new Error("Could not delete this job", { cause: error });
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/jobs");
}
