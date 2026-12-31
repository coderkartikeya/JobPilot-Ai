import type { ResumeContent } from "@/lib/validation/resume";

export type Entry = { left: string; right?: string; sub?: string; subRight?: string; bullets: string[] };
export type Block = { title: string } & ({ kind: "text"; text: string } | { kind: "entries"; entries: Entry[] } | { kind: "list"; items: string[] });

const join = (parts: string[], separator: string) => parts.filter(Boolean).join(separator);
const period = (start: string, end: string) => join([start, end], " – ");

/** One order and wording for the preview, the PDF and the Word file. Empty sections are left out. */
export function layoutResume(resume: ResumeContent): { name: string; headline: string; contact: string; blocks: Block[] } {
  const { contact } = resume;
  const blocks: Block[] = [
    { title: "Summary", kind: "text", text: resume.summary },
    { title: "Skills", kind: "text", text: resume.skills.join(", ") },
    {
      title: "Experience", kind: "entries", entries: resume.experience.map((job) => ({
        left: job.title || job.company, right: period(job.start, job.end),
        sub: job.title ? job.company : "", subRight: job.location, bullets: job.bullets,
      })),
    },
    {
      title: "Projects", kind: "entries", entries: resume.projects.map((project) => ({
        left: project.name, right: project.link, sub: project.tech.length ? `Technologies: ${project.tech.join(", ")}` : "", bullets: project.bullets,
      })),
    },
    {
      title: "Education", kind: "entries", entries: resume.education.map((item) => ({
        left: item.degree || item.institution, right: period(item.start, item.end), sub: item.degree ? item.institution : "", bullets: item.details,
      })),
    },
    { title: "Certifications", kind: "list", items: resume.certifications },
    { title: "Achievements", kind: "list", items: resume.achievements },
    ...resume.other.map((section): Block => ({ title: section.title, kind: "list", items: section.items })),
  ];
  return {
    name: contact.name, headline: resume.headline,
    contact: join([contact.email, contact.phone, contact.location, ...contact.links], " | "),
    blocks: blocks.filter((block) => (block.kind === "text" ? block.text : block.kind === "list" ? block.items.length : block.entries.length)),
  };
}

export type Style = { serif: boolean; size: number; accent: string; centred: boolean; margin: number };
export const STYLES: Record<string, Style> = {
  classic: { serif: true, size: 10.5, accent: "#111111", centred: true, margin: 54 },
  modern: { serif: false, size: 10, accent: "#1d4ed8", centred: false, margin: 54 },
  compact: { serif: false, size: 9, accent: "#111111", centred: false, margin: 40 },
};
export const styleOf = (template: string) => STYLES[template] ?? STYLES.classic!;
