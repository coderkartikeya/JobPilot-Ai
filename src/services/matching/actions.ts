"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { weightsSchema, type WeightValues } from "@/lib/validation/matching";
import { analyzeJob } from "./analyze";
import { requestMatchRefresh } from "./queue";
import type { MatchReport } from "./types";

type Result = { ok: true } | { ok: false; message: string };

export async function analyzeJobAction(jobId: string): Promise<{ ok: true; report: MatchReport } | { ok: false; message: string }> {
  const user = await requireUser();
  const id = z.uuid().safeParse(jobId);
  if (!id.success) return { ok: false, message: "That job doesn't exist." };
  try {
    const report = await analyzeJob(await createClient(), user.id, id.data);
    if (!report) return { ok: false, message: "That job doesn't exist any more." };
    revalidatePath("/dashboard", "layout");
    return { ok: true, report };
  } catch (error) {
    console.error("Analyzing a job failed", error);
    return { ok: false, message: "The analysis didn't finish. Please try again." };
  }
}

export async function refreshMatchesAction(): Promise<Result> {
  const user = await requireUser();
  if (!(await requestMatchRefresh(user.id))) return { ok: false, message: "Scoring didn't start. Please try again." };
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

export async function saveWeightsAction(values: WeightValues): Promise<Result> {
  const user = await requireUser();
  const parsed = weightsSchema.safeParse(values);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the numbers and try again" };
  const w = parsed.data;
  const { error } = await (await createClient()).from("user_preferences").update({
    weight_skills: w.skills, weight_experience: w.experience, weight_responsibilities: w.responsibilities,
    weight_projects: w.projects, weight_location: w.location,
  }).eq("user_id", user.id);
  if (error) {
    console.error("Saving weights failed", error);
    return { ok: false, message: "Your weights were not saved. Please try again." };
  }
  await requestMatchRefresh(user.id);
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
