import "server-only";
import { createHash } from "node:crypto";
import type { createClient } from "@/lib/supabase/server";
import type { ResumeContent, VersionDetails } from "@/lib/validation/resume";
import { resumeSkills, type Taxonomy } from "./facts";

export const hashOf = (...parts: unknown[]) => createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 32);

export type NewVersion = {
  content: ResumeContent;
  template: string;
  source: "parsed" | "manual" | "ai_tailored" | "rule_tailored";
  details: VersionDetails;
  tailored?: { jobId: string | null; label: string; sourceKey: string | null };
  file?: { path: string; name: string; type: string; text: string; issues: string[] };
};

/** Adds a version and returns its id. Nothing earlier is changed. */
export async function saveVersion(db: Awaited<ReturnType<typeof createClient>>, taxonomy: Taxonomy, version: NewVersion): Promise<string> {
  const skills = resumeSkills(version.content, taxonomy);
  const { data, error } = await db.rpc("save_resume_version", {
    payload: {
      content: version.content, template: version.template, source: version.source, details: version.details,
      hash: hashOf(version.content), skills: [...skills.all].sort(), projectSkills: [...skills.projects].sort(),
      tailored: Boolean(version.tailored), jobId: version.tailored?.jobId ?? null, label: version.tailored?.label ?? null,
      sourceKey: version.tailored?.sourceKey ?? null, file: version.file ?? null,
    },
  });
  if (error) throw new Error("Could not save your resume", { cause: error });
  return data;
}
