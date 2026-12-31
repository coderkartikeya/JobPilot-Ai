import type { ResumeContent } from "@/lib/validation/resume";
import { splitSections } from "../jobs/normalization/text";
import { scoreRole } from "../matching/role";
import { yearsOfExperience } from "./dates";
import { resumeSkills, resumeText, type Taxonomy } from "./facts";
import { repeatedTerms, type TargetJob } from "./tailor";

export type AtsJob = TargetJob & { experience_min_years: number | null };
/** `score` is 0 to 100, or null when the posting gives nothing to compare. */
export type AtsCheck = { key: string; label: string; weight: number; score: number | null; detail: string; advice: string[] };
export type AtsReport = {
  score: number;
  checks: AtsCheck[];
  keywords: { name: string; required: boolean; found: "shown" | "listed" | "missing" }[];
  /** Repeated words of the posting. A hint only. */
  terms: { word: string; found: boolean }[];
};

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const listOf = (items: string[], max = 6) => (items.length > max ? `${items.slice(0, max).join(", ")} and ${items.length - max} more` : items.join(", "));
/** Named only in the skills list: weaker than being shown in use. */
const LISTED_WORTH = 0.75;

function keywordCheck(resume: ResumeContent, job: AtsJob, taxonomy: Taxonomy) {
  const have = resumeSkills(resume, taxonomy);
  const keywords: AtsReport["keywords"] = [...job.required_skills.map((name) => ({ name, required: true })), ...job.preferred_skills.map((name) => ({ name, required: false }))]
    .map((item) => ({ ...item, found: have.work.has(item.name) || have.projects.has(item.name) ? "shown" : have.all.has(item.name) ? "listed" : "missing" }));
  const check: AtsCheck = { key: "keywords", label: "Skills the posting names", weight: 40, score: null, detail: "The posting names no skills we recognise.", advice: [] };
  if (keywords.length === 0) return { check, keywords };
  const worth = (item: (typeof keywords)[number]) => (item.required ? 1 : 0.25);
  const total = keywords.reduce((sum, item) => sum + worth(item), 0);
  const got = keywords.reduce((sum, item) => sum + worth(item) * (item.found === "shown" ? 1 : item.found === "listed" ? LISTED_WORTH : 0), 0);
  const names = (found: string, required = true) => keywords.filter((item) => item.found === found && item.required === required).map((item) => item.name);
  const required = keywords.filter((item) => item.required);
  check.score = Math.round((got / total) * 100);
  check.detail = `Your resume names ${keywords.filter((item) => item.found !== "missing").length} of the ${plural(keywords.length, "skill")} in this posting${required.length ? `, including ${required.filter((item) => item.found !== "missing").length} of ${required.length} required` : ""}.`;
  if (names("missing").length) check.advice.push(`Missing required skills: ${listOf(names("missing"))}. Add any you have really used, and say where.`);
  if (names("listed").length) check.advice.push(`Only in your skills list: ${listOf(names("listed"))}. Mention them in a job or project where you used them.`);
  if (names("missing", false).length) check.advice.push(`Nice to have, not on your resume: ${listOf(names("missing", false))}.`);
  return { check, keywords };
}

function experienceCheck(resume: ResumeContent, job: AtsJob, now: Date): AtsCheck {
  const check: AtsCheck = { key: "experience", label: "Relevant experience", weight: 20, score: null, detail: "", advice: [] };
  const role = scoreRole(job.title, [resume.headline, ...resume.experience.map((item) => item.title)].filter(Boolean), null);
  const years = yearsOfExperience(resume.experience, now);
  const scores: number[] = [];
  const details: string[] = [];
  if (role.value !== null && resume.experience.length > 0) {
    scores.push(role.value);
    details.push(role.value >= 0.8 ? "Your job titles are the same kind of work." : role.value >= 0.4 ? "Your job titles are related, but not the same kind of work." : "Your job titles are a different kind of work.");
    if (role.value < 0.8) check.advice.push("Put the parts of your work closest to this role first, and say in your summary why you're moving towards it.");
  }
  const min = job.experience_min_years;
  if (min !== null && min > 0) {
    if (years === null) check.advice.push(`The posting asks for ${min}+ years, but your resume has no dates to add up. Add start and end dates.`);
    else {
      scores.push(Math.min(1, years / min));
      details.push(`The posting asks for ${min}+ years. The dates on your resume add up to about ${years}.`);
      if (years < min) check.advice.push("Include internships, freelance work or large projects with dates if they're relevant.");
    }
  }
  if (scores.length) check.score = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100);
  check.detail = details.join(" ") || (resume.experience.length ? "The posting doesn't say how much experience it needs." : "Your resume has no work experience section to compare.");
  return check;
}

const LEVELS: [number, string, RegExp][] = [
  [4, "a doctorate", /\bph\.?\s?d\b|\bdoctora(?:te|l)\b/i],
  [3, "a master's degree", /\bmaster'?s?(?: degree| of)?\b(?!\w)|\bm\.?\s?tech\b|\bm\.?\s?sc\b|\bmba\b|\bmca\b|\bm\.?s\.?(?= (?:in|degree)|\/)/i],
  [2, "a bachelor's degree", /\bbachelor'?s?\b|\bb\.?\s?tech\b|\bb\.?\s?sc\b|\bb\.?\s?e\b\.?(?= |$)|\bbca\b|\bbba\b|\bb\.?\s?com\b|\bb\.?[as]\.?(?=[ /])/i],
  [1, "a diploma", /\bdiploma\b|\bassociate'?s? degree\b/i],
];

/** "A degree in Computer Science" without a level usually means a bachelor's. */
const ANY_DEGREE = /\b(?:undergraduate|college|university|relevant|technical|cs|engineering|a) degree\b|\bdegree in\b/i;
const levelsIn = (text: string) => {
  const named = LEVELS.filter(([, , pattern]) => pattern.test(text));
  return named.length || !ANY_DEGREE.test(text) ? named : LEVELS.filter(([level]) => level === 2);
};

function educationCheck(resume: ResumeContent, job: AtsJob): AtsCheck {
  const check: AtsCheck = { key: "education", label: "Education", weight: 10, score: null, detail: "The posting doesn't state an education requirement.", advice: [] };
  const line = splitSections(job.description).find(({ text }) => /\bdegree\b|\bbachelor|\bmaster'?s\b|\bph\.?d\b|\bdiploma\b|\bb\.?tech\b/i.test(text) && levelsIn(text).length > 0);
  if (!line) return check;
  // "Bachelor's or Master's" asks for the lower one.
  const [level, name] = levelsIn(line.text).at(-1)!;
  const mine = Math.max(0, ...resume.education.map((item) => LEVELS.find(([, , pattern]) => pattern.test(`${item.degree} `))?.[0] ?? 0));
  const optional = line.section === "preferred" || /equivalent|or similar|preferred|not required/i.test(line.text);
  if (mine >= level) return { ...check, score: 100, detail: `The posting mentions ${name}, and your resume shows one at that level or above.` };
  if (optional) return { ...check, score: 70, detail: `The posting mentions ${name}, but accepts equivalent experience or lists it as preferred.` };
  return {
    ...check, score: resume.education.length && mine === 0 ? 50 : 0,
    detail: `The posting asks for ${name}. ${resume.education.length ? "Your resume doesn't clearly show one." : "Your resume has no education section."}`,
    advice: ["If you have this qualification, write its full name, such as \"Bachelor of Science in Computer Science\"."],
  };
}

function sectionCheck(resume: ResumeContent): AtsCheck {
  const items: [boolean, string, string][] = [
    [Boolean(resume.contact.name), "name", "Add your name at the top."],
    [Boolean(resume.contact.email), "email", "Add your email address."],
    [Boolean(resume.contact.phone), "phone number", "Add a phone number."],
    [Boolean(resume.summary), "summary", "Add a summary of two or three sentences."],
    [resume.experience.length > 0 || resume.projects.length > 0, "experience or projects", "Add your work experience or projects."],
    [resume.skills.length > 0, "skills", "Add a skills section."],
    [resume.education.length > 0, "education", "Add your education."],
  ];
  const missing = items.filter(([ok]) => !ok);
  return {
    key: "sections", label: "Complete sections", weight: 12, score: Math.round(((items.length - missing.length) / items.length) * 100),
    detail: missing.length ? `Missing: ${missing.map(([, name]) => name).join(", ")}.` : "All the sections most systems look for are there.",
    advice: missing.map(([, , advice]) => advice),
  };
}

function formatCheck(resume: ResumeContent, fileIssues: string[]): AtsCheck {
  const undated = resume.experience.filter((job) => !job.start && !job.end).length;
  const incomplete = resume.experience.filter((job) => !job.title || !job.company).length;
  const words = resumeText(resume).split(/\s+/).length;
  const advice = [
    ...fileIssues.map((issue) => `${issue} Downloading your resume from here gives you a single-column version.`),
    ...(undated ? [`${plural(undated, "job")} ${undated === 1 ? "has" : "have"} no dates.`] : []),
    ...(incomplete ? [`${plural(incomplete, "job")} ${incomplete === 1 ? "is" : "are"} missing a title or company.`] : []),
    ...(words > 1100 ? [`It's about ${words} words. Most resumes work better under two pages, or about 900 words.`] : []),
    ...(words < 120 ? [`It's only about ${words} words, so there's little to search. Say more about what you did.`] : []),
  ];
  return {
    key: "formatting", label: "Formatting", weight: 10, score: Math.max(0, 100 - advice.length * 25),
    detail: advice.length ? `${plural(advice.length, "thing")} could cause trouble.` : "Nothing we check for would stop software from reading it.", advice,
  };
}

function readabilityCheck(resume: ResumeContent): AtsCheck {
  const bullets = [...resume.experience, ...resume.projects].flatMap((item) => item.bullets);
  const check: AtsCheck = { key: "readability", label: "Readability", weight: 8, score: null, detail: "There are no points under your jobs or projects to check.", advice: [] };
  if (bullets.length === 0) return { ...check, score: 0, advice: ["Add two to five short points under each job, saying what you did."] };
  const long = bullets.filter((text) => text.split(/\s+/).length > 35).length;
  const personal = bullets.filter((text) => /\b(?:I|my|me)\b/.test(text)).length;
  const vague = bullets.filter((text) => /^(?:responsible for|duties included|worked on|helped (?:with|to)|involved in|tasked with)\b/i.test(text)).length;
  const measured = bullets.filter((text) => /\d/.test(text)).length;
  const share = (count: number) => count / bullets.length;
  check.score = Math.round(100 * Math.max(0, 1 - share(long) * 0.6 - share(personal) * 0.4 - share(vague) * 0.6 - (measured === 0 ? 0.25 : 0)));
  check.detail = `${plural(bullets.length, "point")}, ${measured} with a number.`;
  if (long) check.advice.push(`${plural(long, "point")} ${long === 1 ? "is" : "are"} over 35 words. Split or shorten ${long === 1 ? "it" : "them"}.`);
  if (vague) check.advice.push(`${plural(vague, "point")} ${vague === 1 ? "starts" : "start"} with a phrase like "Responsible for". Start with what you did, such as "Built" or "Wrote".`);
  if (personal) check.advice.push("Leave out \"I\" and \"my\". Resumes are usually written without them.");
  if (measured === 0) check.advice.push("No point has a number. Add one where you know it, such as users, time or size.");
  return check;
}

/**
 * Compares a resume with one posting. Every point comes from a check shown to the user, and
 * checks the posting gives nothing for are left out, as in matching.
 */
export function analyzeAts(resume: ResumeContent, job: AtsJob, taxonomy: Taxonomy, fileIssues: string[] = [], now = new Date()): AtsReport {
  const { check, keywords } = keywordCheck(resume, job, taxonomy);
  const checks = [check, experienceCheck(resume, job, now), educationCheck(resume, job), sectionCheck(resume), formatCheck(resume, fileIssues), readabilityCheck(resume)];
  const known = checks.filter((item) => item.score !== null);
  const text = resumeText(resume).toLowerCase();
  const skip = new Set([job.company, ...keywords.map((item) => item.name)].flatMap((name) => name.toLowerCase().split(/\s+/)));
  return {
    score: Math.round(known.reduce((sum, item) => sum + item.score! * item.weight, 0) / known.reduce((sum, item) => sum + item.weight, 0)),
    checks, keywords,
    terms: repeatedTerms(job.description).filter((word) => !skip.has(word)).map((word) => ({ word, found: text.includes(word.replace(/(?:ing|ed|s)$/, "")) })),
  };
}
