import type { ResumeContent, VersionDetails } from "@/lib/validation/resume";
import { splitSections } from "../jobs/normalization/text";
import { findSkills, projectText, resumeSkills, type Taxonomy } from "./facts";

/** Raise this when tailoring rules change, so saved results aren't reused. */
export const TAILOR_VERSION = 1;

export type TargetJob = { title: string; company: string; description: string; required_skills: string[]; preferred_skills: string[] };
type Change = VersionDetails["changes"][number];

const STOP = new Set(
  ("about above across after also and any are been being both but can company could each etc from have having help here into its join just like looking make many more most must need new other our out over own role should some such team teams than that the their them then there these they this those through time using very want well were what when where which who will with within work working would year years you your experience ability strong skills knowledge understanding including across based ensure required preferred responsibilities requirements qualifications candidate candidates opportunity environment plus good great excellent people business").split(" "),
);
const terms = (text: string) => (text.toLowerCase().match(/[\p{L}][\p{L}+#.-]{3,}/gu) ?? []).map((word) => word.replace(/[.-]+$/, "")).filter((word) => !STOP.has(word));

/** Words a posting repeats in its duties and requirements. Shown as a hint, never scored. */
export function repeatedTerms(description: string, limit = 12): string[] {
  const bullets = splitSections(description).filter((line) => line.text.startsWith("•"));
  const counts = new Map<string, number>();
  for (const { text } of bullets) for (const word of new Set(terms(text))) counts.set(word, (counts.get(word) ?? 0) + 1);
  return [...counts].filter(([, count]) => count >= 3).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([word]) => word);
}

/** How much a piece of the resume says about this job. */
export function relevanceTo(job: TargetJob, taxonomy: Taxonomy): (text: string) => number {
  const required = new Set(job.required_skills);
  const preferred = new Set(job.preferred_skills);
  const wording = new Set([...terms(job.title), ...repeatedTerms(job.description, 30)]);
  return (text) => {
    let score = 0;
    for (const skill of findSkills(text, taxonomy)) score += required.has(skill) ? 3 : preferred.has(skill) ? 1.5 : 0;
    return score + Math.min(2, new Set(terms(text).filter((word) => wording.has(word))).size * 0.4);
  };
}

/** Highest first; equal items keep their order. */
const rank = <T,>(items: T[], score: (item: T) => number) =>
  items.map((item, index) => ({ item, index, value: score(item) })).sort((a, b) => b.value - a.value || a.index - b.index).map(({ item }) => item);
const moved = <T,>(before: T[], after: T[]) => before.some((item, index) => item !== after[index]);
const listOf = (items: string[], max = 6) => (items.length > max ? `${items.slice(0, max).join(", ")} and ${items.length - max} more` : items.join(", "));

export type Tailored = { content: ResumeContent; details: VersionDetails };

/** Rearranges the person's own content for one job. Adds nothing, so it needs no AI and no checking. */
export function tailorByRules(resume: ResumeContent, job: TargetJob, taxonomy: Taxonomy, profileSkills: string[] = []): Tailored {
  const relevance = relevanceTo(job, taxonomy);
  const required = new Set(job.required_skills);
  const wanted = [...job.required_skills, ...job.preferred_skills];
  const have = resumeSkills(resume, taxonomy);
  const notes: string[] = [];
  const changes: Change[] = [];

  // Used in the work or projects, but missing from the list that people scan first.
  const unlisted = wanted.filter((skill) => have.all.has(skill) && !have.list.has(skill));
  const skills = rank([...resume.skills, ...unlisted], (skill) => {
    const name = taxonomy.canonical(skill);
    return required.has(name) ? 2 : job.preferred_skills.includes(name) ? 1 : 0;
  });
  if (unlisted.length) notes.push(`Added to your skills list, because your resume already shows them: ${listOf(unlisted)}.`);
  if (moved(resume.skills, skills)) changes.push({ where: "Skills", before: resume.skills.join(", "), after: skills.join(", ") });

  let reordered = 0;
  const order = <T extends { bullets: string[] }>(entry: T): T => {
    const bullets = rank(entry.bullets, relevance);
    if (moved(entry.bullets, bullets)) reordered++;
    return { ...entry, bullets };
  };
  const experience = resume.experience.map(order);
  const ranked = rank(resume.projects, (project) => relevance(projectText(project)));
  const projects = ranked.map(order);
  if (reordered) notes.push(`Moved the most relevant points to the top in ${reordered} ${reordered === 1 ? "place" : "places"}.`);
  if (moved(resume.projects, ranked)) notes.push(`Moved the project closest to this job to the top: ${ranked[0]!.name || "untitled"}.`);
  if (!notes.length && !changes.length) notes.push("Your resume already puts the most relevant content first, so nothing was moved.");

  const profile = new Set(profileSkills.map(taxonomy.canonical));
  const missing = job.required_skills.filter((skill) => !have.all.has(skill));
  const inProfile = missing.filter((skill) => profile.has(skill));
  const unknown = missing.filter((skill) => !profile.has(skill));
  const unproven = job.required_skills.filter((skill) => have.list.has(skill) && !have.work.has(skill) && !have.projects.has(skill));
  const recent = resume.experience[0];
  const questions = [
    inProfile.length > 0 && `Your profile lists ${listOf(inProfile)}, but your resume doesn't. Where did you use ${inProfile.length === 1 ? "it" : "them"}?`,
    unknown.length > 0 && `The job asks for ${listOf(unknown)}. If you've used ${unknown.length === 1 ? "it" : "any of them"}, add where. If not, leave ${unknown.length === 1 ? "it" : "them"} out.`,
    unproven.length > 0 && `You list ${listOf(unproven)}, but no job or project shows ${unproven.length === 1 ? "it" : "them"} in use. Can you add an example?`,
    recent && recent.bullets.length > 0 && !/\d/.test(recent.bullets.join(" ")) && `Do you have a number for your work as ${recent.title || "your latest role"}, such as users, time saved or size? Only add one you can back up.`,
    !resume.summary && "You have no summary. Would you like to add two or three sentences about the work you do?",
  ].filter((question) => typeof question === "string");

  return {
    content: { ...resume, skills, experience, projects },
    details: { notes, questions, changes, rejected: [], method: "rules", model: null },
  };
}

export type Rewritable = { id: number; where: string; text: string };

/** The lines worth rewording: those that already relate to the job. Capped so a small model finishes in time. */
export function pickLines(resume: ResumeContent, job: TargetJob, taxonomy: Taxonomy, limit = 8): Rewritable[] {
  const relevance = relevanceTo(job, taxonomy);
  const all = [
    ...resume.experience.flatMap((entry) => entry.bullets.map((text) => ({ where: [entry.title, entry.company].filter(Boolean).join(", ") || "Experience", text }))),
    ...resume.projects.flatMap((entry) => entry.bullets.map((text) => ({ where: entry.name || "Project", text }))),
  ].filter(({ text }) => text.length >= 25);
  return rank(all, ({ text }) => relevance(text)).slice(0, limit).map((line, id) => ({ id: id + 1, ...line }));
}

/** Swaps accepted rewrites in, by exact text. */
export function applyRewrites(resume: ResumeContent, rewrites: Map<string, string>): ResumeContent {
  const swap = <T extends { bullets: string[] }>(entry: T): T => ({ ...entry, bullets: entry.bullets.map((text) => rewrites.get(text) ?? text) });
  return { ...resume, summary: rewrites.get(resume.summary) ?? resume.summary, experience: resume.experience.map(swap), projects: resume.projects.map(swap) };
}

