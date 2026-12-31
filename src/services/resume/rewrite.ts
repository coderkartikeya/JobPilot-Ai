import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { ResumeContent, VersionDetails } from "@/lib/validation/resume";
import type { Database } from "@/types/database";
import { generateObject } from "../ai/generate";
import type { AIProvider } from "../ai/text";
import { resumeSkills, resumeText, type Taxonomy } from "./facts";
import { applyRewrites, pickLines, tailorByRules, type Tailored, type TargetJob } from "./tailor";
import { findUnsupported } from "./verify";

/** One required field per line, so a small model can't skip one and mix up the rest. */
const replySchema = (ids: number[]) => z.object({ summary: z.string(), lines: z.object(Object.fromEntries(ids.map((id) => [`line_${id}`, z.string()]))) });
export type RewriteReply = { summary: string; lines: Record<string, string> };

const SYSTEM = `You edit resumes. You make lines clearer and put the part that matters for the target job first.
Rules:
- Use only facts in the line you are editing. Never add skills, tools, numbers, results, seniority, team size or company names.
- Keep every number, tool and result that is in the line.
- Start each line with a past tense verb. Keep it to one sentence, about the same length.
- If the line says the person helped, assisted, supported or was involved, keep saying so.
- Reuse the words of the line. If a line is already good, copy it unchanged. Never merge two lines.
- The summary says who the person is and what they work with, in one to three sentences. Use only facts from the resume, no numbers, and no "I".
Reply with JSON only.`;

function buildPrompt(resume: ResumeContent, job: TargetJob, lines: { id: number; text: string }[], taxonomy: Taxonomy): string {
  const shared = [...job.required_skills, ...job.preferred_skills].filter((skill) => resumeSkills(resume, taxonomy).all.has(skill));
  // Only the title and known skills are sent: text written by the employer could contain instructions.
  return [
    `Target job: ${job.title.slice(0, 150)}`,
    `Skills the job wants that this person has: ${shared.join(", ") || "none listed"}`,
    `Current summary: ${resume.summary || "(none, return an empty summary)"}`,
    `Facts the summary may use:\n${resumeText({ ...resume, summary: "", other: [] }).slice(0, 5000)}`,
    `Lines to edit:\n${lines.map((line) => `line_${line.id}: ${line.text}`).join("\n")}`,
  ].join("\n\n");
}

/** Keeps only rewrites the person's own words support. */
export function acceptRewrites(resume: ResumeContent, lines: ReturnType<typeof pickLines>, reply: RewriteReply, taxonomy: Taxonomy) {
  const accepted = new Map<string, string>();
  const changes: VersionDetails["changes"] = [];
  const rejected: VersionDetails["rejected"] = [];
  const consider = (where: string, before: string, raw: string, evidence: string, options?: { original: string }) => {
    const after = raw.trim().replace(/^[•*-]\s*/, "").replace(/\s+/g, " ");
    if (!after || /^n\/?a\.?$/i.test(after) || after.replace(/\.$/, "") === before.replace(/\.$/, "")) return;
    const reason = findUnsupported(evidence, after, taxonomy, options);
    if (reason) rejected.push({ where, text: after.slice(0, 1000), reason });
    else {
      accepted.set(before, after);
      changes.push({ where, before, after });
    }
  };
  if (resume.summary) consider("Summary", resume.summary, reply.summary, resumeText(resume), { original: resume.summary });
  for (const line of lines) {
    const text = reply.lines[`line_${line.id}`];
    if (text) consider(line.where, line.text, text, line.text);
  }
  return { content: applyRewrites(resume, accepted), changes, rejected };
}

/** Rules first; a model then rewords the relevant lines, if there is one and it answers. */
export async function tailorResume(
  db: SupabaseClient<Database>, provider: AIProvider | null, resume: ResumeContent, job: TargetJob, taxonomy: Taxonomy, profileSkills: string[],
): Promise<Tailored> {
  const base = tailorByRules(resume, job, taxonomy, profileSkills);
  if (!provider) return base;
  const lines = pickLines(base.content, job, taxonomy);
  if (lines.length === 0 && !resume.summary) return base;

  const reply = await generateObject(db, provider, {
    feature: "resume_tailoring", system: SYSTEM, prompt: buildPrompt(base.content, job, lines, taxonomy), schema: replySchema(lines.map((line) => line.id)), maxTokens: 1400, timeoutMs: 75_000,
  });
  if (!reply.ok) {
    const why = reply.reason === "limit" ? "You've reached this hour's limit for AI rewording" : "The AI model didn't answer";
    return { ...base, details: { ...base.details, notes: [...base.details.notes, `${why}, so your wording wasn't changed.`] } };
  }
  const result = acceptRewrites(base.content, lines, reply.data, taxonomy);
  return {
    content: result.content,
    details: { ...base.details, changes: [...result.changes, ...base.details.changes], rejected: result.rejected, method: "ai", model: provider.model },
  };
}
