import { scoreExperience, scorePreferences, scoreProjects, scoreSkills } from "./parts";
import { DIFFERENT_ROLE, scoreRole } from "./role";
import { PART_KEYS, type MatchJob, type MatchProfile, type Part, type PartKey, type ScoredJob } from "./types";

/** Raise this when the rules change: every score is then recalculated. */
export const SCORER_VERSION = 3;

/** Shared skills don't make a sales job a match for a developer. */
export const DIFFERENT_ROLE_LIMIT = 40;
/** A posting that says very little can't be called a strong match. */
export const THIN_LIMIT = 74;
const THIN_EVIDENCE = 0.6;

const RECOMMENDED_SCORE = 60;
/** Skills, experience and role must each reach this, where known, to be recommended. */
const RECOMMENDED_PART = 0.5;

export const matchLabel = (score: number) =>
  score >= 75 ? "Strong match" : score >= 60 ? "Good match" : score >= 40 ? "Partial match" : "Weak match";

function recommend(score: number | null, parts: Record<PartKey, Part>, conflicts: number): string {
  if (score === null) {
    return parts.skills.value === null
      ? "Not scored, because there are no skills to compare. Read the posting to judge it."
      : "Not scored, because the title doesn't show what kind of role this is.";
  }
  if (parts.responsibilities.value! < DIFFERENT_ROLE) return "Probably not what you're looking for: this is a different kind of role.";
  if (conflicts > 0) return `${matchLabel(score)}, but it conflicts with a preference you set. Check that before applying.`;
  if (score >= 75) return "Strong match. Worth applying.";
  if (score >= 60) return "Good match. Worth a closer look.";
  if (score >= 40) return "Partial match. Apply if you can speak to the gaps.";
  return "Weak match. Other openings are likely to suit you better.";
}

/**
 * Weighted average of the parts that are known. A part with no information is left out and its
 * weight is shared among the rest; it is never given a middling score. Skills and role are
 * needed on both sides, or there is no score at all.
 */
export function scoreJob(profile: MatchProfile, job: MatchJob, similarity: number | null = null): ScoredJob {
  const { part: skills, ...lists } = scoreSkills(profile, job);
  const { part: location, conflicts } = scorePreferences(profile, job);
  const parts: Record<PartKey, Part> = {
    skills,
    experience: scoreExperience(profile, job),
    responsibilities: scoreRole(job.title, profile.targetTitles, similarity),
    projects: scoreProjects(profile, job),
    location,
  };

  const effective = (key: PartKey) => (parts[key].value === null ? 0 : profile.weights[key] * (parts[key].confidence ?? 1));
  const total = PART_KEYS.reduce((sum, key) => sum + effective(key), 0);
  const role = parts.responsibilities.value;
  const scorable = skills.value !== null && role !== null && total > 0;
  const raw = scorable ? (PART_KEYS.reduce((sum, key) => sum + effective(key) * (parts[key].value ?? 0), 0) / total) * 100 : null;

  // Without projects to compare, that part says nothing about how much the posting states.
  const thin = total - effective("projects") < THIN_EVIDENCE * (100 - profile.weights.projects);
  let score = raw === null ? null : Math.round(raw);
  let limit: string | null = null;
  if (score !== null && role! < DIFFERENT_ROLE && score > DIFFERENT_ROLE_LIMIT) {
    score = DIFFERENT_ROLE_LIMIT;
    limit = `Held at ${DIFFERENT_ROLE_LIMIT}% because this is a different kind of role from the ones you want.`;
  } else if (score !== null && thin && score > THIN_LIMIT) {
    score = THIN_LIMIT;
    limit = `Held at ${THIN_LIMIT}% because the posting gives little to compare.`;
  }
  const solid = [skills.value, parts.experience.value, role].every((value) => value === null || value >= RECOMMENDED_PART);
  const collect = (field: "strengths" | "weaknesses" | "suggestions") => PART_KEYS.flatMap((key) => parts[key][field] ?? []);

  return {
    recommended: score !== null && score >= RECOMMENDED_SCORE && solid && conflicts === 0,
    report: {
      score,
      recommendation: recommend(score, parts, conflicts),
      parts: PART_KEYS.map((key) => {
        const { value, detail } = parts[key];
        return { key, detail, score: value === null ? null : Math.round(value * 100), share: score === null ? 0 : Math.round((effective(key) / total) * 100) };
      }),
      ...lists,
      strengths: collect("strengths"),
      weaknesses: collect("weaknesses"),
      suggestions: collect("suggestions"),
      limit,
      semantic: similarity !== null,
    },
  };
}
