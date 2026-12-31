import { z } from "zod";

const text = (max: number) => z.string().trim().max(max, `Use at most ${max} characters`);
/** Empty lines are dropped, so a textarea can hold one entry per line. */
const lines = (maxItems: number, maxLength: number) =>
  z.array(text(maxLength)).max(maxItems, `Use at most ${maxItems} lines`).transform((items) => items.filter(Boolean));

export const TEMPLATES = [
  { value: "classic", label: "Classic", hint: "Serif, centred heading" },
  { value: "modern", label: "Modern", hint: "Sans serif with a colour accent" },
  { value: "compact", label: "Compact", hint: "Smaller type, for long resumes" },
] as const;
export type Template = (typeof TEMPLATES)[number]["value"];
export const templateSchema = z.enum(TEMPLATES.map((t) => t.value) as [Template, ...Template[]]);

/** Dates stay as written ("Jan 2022"), so nothing is guessed. Unknown fields are empty. */
export const resumeSchema = z.object({
  contact: z.object({
    name: text(120), email: text(200), phone: text(60), location: text(160), links: lines(10, 300),
  }),
  headline: text(160),
  summary: text(1500),
  experience: z.array(z.object({
    title: text(200), company: text(200), location: text(160), start: text(40), end: text(40), bullets: lines(40, 800),
  })).max(30, "Add at most 30"),
  projects: z.array(z.object({
    name: text(200), tech: lines(40, 80), link: text(300), bullets: lines(30, 800),
  })).max(30, "Add at most 30"),
  education: z.array(z.object({
    degree: text(250), institution: text(250), start: text(40), end: text(40), details: lines(15, 500),
  })).max(15, "Add at most 15"),
  skills: lines(150, 100),
  certifications: lines(40, 400),
  achievements: lines(40, 600),
  /** Sections we have no field for, such as Languages. Kept so nothing is lost. */
  other: z.array(z.object({ title: text(100), items: lines(40, 800) })).max(10, "Add at most 10"),
});
export type ResumeContent = z.output<typeof resumeSchema>;

export const EMPTY_RESUME: ResumeContent = {
  contact: { name: "", email: "", phone: "", location: "", links: [] },
  headline: "", summary: "", experience: [], projects: [], education: [], skills: [], certifications: [], achievements: [], other: [],
};

const changeSchema = z.object({ where: z.string(), before: z.string(), after: z.string() });
/** Stored with a version. Every field has a default, so versions saved earlier still load. */
export const detailsSchema = z.object({
  notes: z.array(z.string()).default([]),
  questions: z.array(z.string()).default([]),
  changes: z.array(changeSchema).default([]),
  /** Rewrites the check refused, with the reason. */
  rejected: z.array(z.object({ where: z.string(), text: z.string(), reason: z.string() })).default([]),
  method: z.enum(["ai", "rules"]).nullable().default(null),
  model: z.string().nullable().default(null),
});
export type VersionDetails = z.output<typeof detailsSchema>;

/** Vercel refuses request bodies over 4.5 MB. */
export const MAX_FILE_MB = 4;
