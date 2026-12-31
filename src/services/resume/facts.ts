import type { ResumeContent } from "@/lib/validation/resume";
import type { SkillTerm } from "../jobs/normalization/skills";
import { buildSkillMatchers } from "../jobs/normalization/skills";

export type Matchers = ReturnType<typeof buildSkillMatchers>;
export type Taxonomy = { matchers: Matchers; canonical: (skill: string) => string };

export function buildTaxonomy(terms: SkillTerm[]): Taxonomy {
  const names = new Map(terms.flatMap(({ name, aliases }) => [name, ...aliases].map((term) => [term.toLowerCase(), name] as const)));
  return { matchers: buildSkillMatchers(terms), canonical: (skill) => names.get(skill.trim().toLowerCase()) ?? skill.trim() };
}

export const findSkills = (text: string, { matchers }: Taxonomy) =>
  new Set(matchers.filter(({ pattern }) => pattern.test(text)).map(({ name }) => name));

/** A listed item names a skill outright; text around it may name more ("AWS (S3, EC2)"). */
const listed = (items: string[], taxonomy: Taxonomy) => [
  ...items.map(taxonomy.canonical), ...findSkills(items.join(", "), taxonomy),
];

export const jobText = (job: ResumeContent["experience"][number]) => [job.title, ...job.bullets].join("\n");
export const projectText = (project: ResumeContent["projects"][number]) => [project.name, project.tech.join(", "), ...project.bullets].join("\n");

const projectSkillsOf = (project: ResumeContent["projects"][number], taxonomy: Taxonomy) =>
  new Set([...listed(project.tech, taxonomy), ...findSkills(projectText(project), taxonomy)]);

/** Skills by where the resume shows them. Names come from the taxonomy where there is one. */
export function resumeSkills(resume: ResumeContent, taxonomy: Taxonomy) {
  const work = findSkills(resume.experience.map(jobText).join("\n"), taxonomy);
  const projects = new Set(resume.projects.flatMap((project) => [...projectSkillsOf(project, taxonomy)]));
  const elsewhere = findSkills([resume.headline, resume.summary, ...resume.certifications, ...resume.achievements].join("\n"), taxonomy);
  const list = new Set(listed(resume.skills, taxonomy));
  return { list, work, projects, all: new Set([...list, ...work, ...projects, ...elsewhere]) };
}

/** Every word the person supplied, as evidence for checking rewrites. */
export const resumeText = (resume: ResumeContent) =>
  [
    resume.headline, resume.summary, ...resume.experience.map((job) => `${jobText(job)}\n${job.company}`),
    ...resume.projects.map(projectText), ...resume.education.flatMap((e) => [e.degree, e.institution, ...e.details]),
    resume.skills.join(", "), ...resume.certifications, ...resume.achievements, ...resume.other.flatMap((s) => s.items),
  ].filter(Boolean).join("\n");
