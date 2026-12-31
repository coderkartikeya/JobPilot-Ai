import { EMPTY_RESUME, resumeSchema, type ResumeContent } from "@/lib/validation/resume";
import { takeDates } from "./dates";

type Section = "summary" | "experience" | "projects" | "education" | "skills" | "certifications" | "achievements";

const HEADINGS: [Section, RegExp][] = [
  ["summary", /^(?:(?:professional|career|executive|personal)\s+)?(?:summary|profile|objective|about(?: me)?|overview)$/],
  ["experience", /^(?:(?:work|professional|employment|relevant|industry|job|internship)\s+)?(?:experience|history|employment|internships?)(?: history)?$/],
  ["projects", /^(?:(?:personal|academic|key|selected|side|notable|major)\s+)?projects?$/],
  ["education", /^(?:education|academics?|academic (?:background|qualifications?|details)|educational? (?:background|qualifications?)|education (?:and|&) (?:training|qualifications?))$/],
  ["skills", /^(?:(?:technical|core|key|professional)\s+)?(?:skills?|competenc(?:y|ies)|technologies|tech stack|expertise)(?: (?:summary|set|(?:and|&) (?:tools|technologies|expertise|interests)))?$/],
  ["certifications", /^(?:(?:professional\s+)?certifications?|certificates?|licen[sc]es?(?: (?:and|&) certifications?)?|certifications? (?:and|&) (?:licen[sc]es?|courses|training)|courses|courses (?:and|&) certifications?)$/],
  ["achievements", /^(?:(?:key\s+)?achievements?|awards?|honou?rs?|accomplishments?|(?:awards?|honou?rs?|achievements?) (?:and|&) (?:awards?|honou?rs?|achievements?|recognition|certifications?))$/],
];
const OTHER = /^(?:languages?|interests|hobbies|hobbies (?:and|&) interests|publications?|patents?|references|volunteer(?:ing)?(?: (?:work|experience))?|extra[- ]?curricular(?: activities)?|activities|leadership(?: experience)?|positions? of responsibility|open source(?: contributions)?|personal details|additional information|strengths)$/;

const ROLE = /\b(?:engineer|developer|programmer|manager|analyst|intern|trainee|designer|lead|consultant|architect|director|specialist|scientist|administrator|officer|associate|assistant|coordinator|representative|teacher|tutor|nurse|accountant|writer|editor|executive|head|president|founder|co-founder|owner|freelancer?|researcher|technician|supervisor|recruiter|tester|sde|swe|cto|ceo|member of technical staff)\b/i;
const DEGREE = /\b(?:b\.?\s?tech|m\.?\s?tech|b\.?\s?e\b\.?|m\.?\s?e\b\.?|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|bca|mca|bba|mba|b\.?a\b\.?|m\.?a\b\.?|b\.?s\b\.?|m\.?s\b\.?|ph\.?\s?d|bachelor'?s?|master'?s?|doctorate|associate degree|diploma|high school|higher secondary|senior secondary|secondary school|intermediate|class (?:x|xii|10|12)(?:th)?|1[02]th|hsc|ssc|cbse|icse|ged)\b/i;
const SCHOOL = /\b(?:university|college|institute|school|academy|vidyalaya|iit|nit|iiit|polytechnic|bootcamp)\b/i;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE = /(?<![\d/])\+?\(?\d[\d\s().-]{7,18}\d(?![\d/])/;
const URL = /(?:https?:\/\/|www\.)[^\s|,]+|\b(?:linkedin\.com|github\.com|gitlab\.com)\/[^\s|,]+|\b[a-z0-9-]+\.(?:dev|io|me|com|in|org|net|app)(?:\/[^\s|,]*)?(?![\w@])/i;
const PLACE = /^(?:[\p{L}][\p{L} .'-]{1,40},\s*[\p{L}][\p{L} .'-]{1,40}(?:,\s*[\p{L} .'-]{2,40})?|remote|hybrid|on-?site)(?:\s*\((?:remote|hybrid|on-?site)\))?$/iu;

const isBullet = (line: string) => line.startsWith("•");
const unbullet = (line: string) => line.replace(/^•\s*/, "").trim();

function headingOf(line: string): { section: Section | "other"; title: string } | null {
  if (line.length > 60 || isBullet(line)) return null;
  // "E X P E R I E N C E" is a common design choice.
  const joined = /^(?:\p{L} ){3,}\p{L}$/u.test(line) ? line.replace(/ /g, "") : line;
  const title = joined.replace(/[:_\-–—|\s]+$/, "").replace(/^[^\p{L}]+/u, "").trim();
  const key = title.toLowerCase().replace(/\s+/g, " ");
  const known = HEADINGS.find(([, pattern]) => pattern.test(key));
  if (known) return { section: known[0], title };
  return OTHER.test(key) ? { section: "other", title: title === title.toUpperCase() ? title[0] + title.slice(1).toLowerCase() : title } : null;
}

const splitParts = (line: string) => line.split(/\t+|\s+[|·•–—-]\s+|\s*\|\s*/).map((part) => part.replace(/^[\s,|–—-]+|[\s,|–—-]+$/g, "")).filter(Boolean);
const isSentence = (line: string) => line.length > 110 || (/[.;]$/.test(line) && line.split(" ").length > 6);

/** Splits a section into entries: heading lines, then the text under them. */
function toEntries(lines: string[], startsEntry: (line: string, index: number, heads: string[]) => boolean) {
  const entries: { heads: string[]; body: string[] }[] = [];
  lines.forEach((line, index) => {
    const current = entries.at(-1);
    if (isBullet(line)) {
      if (current) current.body.push(unbullet(line));
      else entries.push({ heads: [], body: [unbullet(line)] });
    } else if (current?.body.length && /^[\p{Ll}(&]/u.test(line)) current.body[current.body.length - 1] += ` ${line}`;
    else if (!current || startsEntry(line, index, current.body.length ? [] : current.heads)) entries.push({ heads: [line], body: [] });
    else if (current.body.length === 0 && !isSentence(line) && current.heads.length < 4) current.heads.push(line);
    else current.body.push(line);
  });
  return entries;
}

function parseExperience(lines: string[]): ResumeContent["experience"] {
  const dated = (line?: string) => line !== undefined && !isBullet(line) && takeDates(line) !== null;
  const entries = toEntries(lines, (line, i, heads) => {
    if (isSentence(line)) return false;
    // Dates sit on the first or second line of an entry.
    const near = dated(line) || (!dated(line) && !isBullet(lines[i + 1] ?? "•") && !isSentence(lines[i + 1]!) && dated(lines[i + 1]));
    return heads.length === 0 ? near : near && heads.some(dated);
  });
  return entries.map(({ heads, body }) => {
    const job = { title: "", company: "", location: "", start: "", end: "", bullets: body };
    const parts = heads.flatMap((head) => {
      const dates = job.end ? null : takeDates(head);
      if (dates) Object.assign(job, { start: dates.start, end: dates.end });
      return splitParts(dates?.rest ?? head);
    }).flatMap((part) => {
      const at = /^(.+?)\s+(?:at|@)\s+(.+)$/i.exec(part);
      if (at && ROLE.test(at[1]!)) return [at[1]!, at[2]!];
      const comma = /^([^,]+),\s*(.+)$/.exec(part);
      return comma && ROLE.test(comma[1]!) !== ROLE.test(comma[2]!) ? [comma[1]!, comma[2]!] : [part];
    });
    for (const part of parts) {
      if (!job.title && ROLE.test(part)) job.title = part;
      else if (!job.location && (job.company || parts.length > 2) && PLACE.test(part)) job.location = part;
      else if (!job.company) job.company = part;
      else if (!job.title) job.title = part;
      else job.bullets = [part, ...job.bullets];
    }
    return job;
  });
}

const TECH = /^(?:tech(?:nologies|nology)?(?: (?:stack|used))?|stack|tools(?: used)?|built with|skills)\s*[:–-]\s*/i;
/** Commas inside brackets don't separate: "AWS (S3, EC2)" is one entry. */
const splitList = (text: string) => text.split(/[,;|•·\t](?![^(]*\))/).map((item) => item.replace(/\.$/, "").trim()).filter(Boolean);

function parseProjects(lines: string[]): ResumeContent["projects"] {
  const hasBullets = lines.some(isBullet);
  const entries = toEntries(lines, (line, _, heads) => !TECH.test(line) && !isSentence(line) && (heads.length === 0 || !hasBullets));
  return entries.map(({ heads, body }) => {
    const project = { name: "", tech: [] as string[], link: "", bullets: [] as string[] };
    for (const line of [...heads, ...body]) {
      if (TECH.test(line)) project.tech.push(...splitList(line.replace(TECH, "")));
      else if (heads.includes(line)) {
        const url = URL.exec(line)?.[0];
        if (url && !project.link) project.link = url;
        const [name = "", ...rest] = splitParts(takeDates(line, true)?.rest ?? line).map((p) => p.replace(url ?? "\0", "").trim()).filter(Boolean);
        const named = /^([^:]{2,60}):\s+(.+)$/.exec(name);
        if (project.name) project.bullets.push(line);
        else if (named) {
          project.name = named[1]!;
          project.bullets.push(named[2]!);
        } else project.name = name;
        for (const part of rest) {
          if (part.includes(",") || part.split(" ").length <= 2) project.tech.push(...splitList(part));
          else project.bullets.push(part);
        }
      } else project.bullets.push(line);
    }
    return project;
  });
}

function parseEducation(lines: string[]): ResumeContent["education"] {
  const entries: ResumeContent["education"] = [];
  for (const line of lines.map(unbullet)) {
    const dates = takeDates(line, true);
    // A comma also separates degree from school: "B.Tech, VTU".
    const parts = splitParts(dates?.rest ?? line).flatMap((part) => (DEGREE.test(part) && SCHOOL.test(part) ? part.split(/,\s*(?=[^,]*\b(?:university|college|institute|school|academy|iit|nit|iiit)\b)/i) : [part]));
    const hasDegree = parts.some((part) => DEGREE.test(part));
    const hasSchool = parts.some((part) => SCHOOL.test(part) && !DEGREE.test(part));
    let entry = entries.at(-1);
    if (!entry || (hasDegree && entry.degree) || (hasSchool && entry.institution)) {
      entry = { degree: "", institution: "", start: "", end: "", details: [] };
      entries.push(entry);
    }
    if (dates && !entry.end) Object.assign(entry, { start: dates.start, end: dates.end });
    for (const part of parts) {
      if (!entry.degree && DEGREE.test(part)) entry.degree = part;
      else if (!entry.institution && (SCHOOL.test(part) || (!/\d/.test(part) && part.length < 90))) entry.institution = part;
      else entry.details.push(part);
    }
  }
  return entries;
}

function parseSkills(lines: string[]): string[] {
  const seen = new Set<string>();
  return lines.map(unbullet).flatMap((line) => splitList(line.replace(/^[^:,]{2,45}:\s*/, ""))).filter((skill) => {
    const key = skill.toLowerCase();
    return seen.has(key) ? false : Boolean(seen.add(key));
  });
}

/** One entry per bullet or line; a line starting in lowercase continues the one before. */
const toItems = (lines: string[]) =>
  lines.reduce<string[]>((items, line) => {
    if (!isBullet(line) && items.length && /^\p{Ll}/u.test(line)) items[items.length - 1] += ` ${line}`;
    else items.push(unbullet(line).replace(/\t+/g, " | "));
    return items;
  }, []);

const PROFILE_LINK = /^https?:\/\/(?:www\.)?(?:linkedin\.com\/in\/[^/?#]+|github\.com\/[^/?#]+)\/?$/i;

function parseHeader(lines: string[], links: string[]) {
  const text = lines.join("\n");
  const contact = { ...EMPTY_RESUME.contact, links: [] as string[] };
  contact.email = EMAIL.exec(text)?.[0] ?? "";
  contact.phone = PHONE.exec(text.replace(EMAIL, ""))?.[0].trim() ?? "";
  const rest: string[] = [];
  for (const segment of lines.flatMap((line) => line.split(/\t+|\s*[|•·]\s*|\s{2,}/))) {
    let value = segment.replace(EMAIL, "").replace(contact.phone || "\0", "");
    for (let url = URL.exec(value); url; url = URL.exec(value)) {
      contact.links.push(url[0].replace(/[).,]+$/, ""));
      value = value.replace(url[0], "");
    }
    value = value.replace(/^(?:e-?mail|phone|mobile|tel|address|location|linkedin|github|portfolio|website)\s*:?\s*$/i, "").replace(/^(?:address|location)\s*:\s*/i, "").replace(/^[\s,:–-]+|[\s,:–-]+$/g, "");
    if (value) rest.push(value);
  }
  contact.name = rest.shift() ?? "";
  const place = rest.findIndex((value) => PLACE.test(value) && !ROLE.test(value));
  if (place >= 0) contact.location = rest.splice(place, 1)[0]!;
  const short = rest.findIndex((value) => value.length <= 100 && !/[.]$/.test(value));
  const headline = short >= 0 ? rest.splice(short, 1)[0]! : "";
  const bare = (url: string) => url.toLowerCase().replace(/^https?:\/\/(?:www\.)?|\/$/g, "");
  for (const link of links) if (PROFILE_LINK.test(link) && !contact.links.some((have) => bare(have) === bare(link))) contact.links.push(link);
  return { contact, headline, summary: rest.filter((value) => value.length > 40).join(" ") };
}

/** Cuts whatever is over the form's limits, so an unusual file never fails to load. */
function fit(draft: ResumeContent): ResumeContent {
  for (let result = resumeSchema.safeParse(draft); ; result = resumeSchema.safeParse(draft)) {
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      if (issue.code !== "too_big") throw result.error;
      const path = [...issue.path];
      const key = path.pop()!;
      const parent = path.reduce<unknown>((value, step) => (value as Record<PropertyKey, unknown>)[step], draft) as Record<PropertyKey, string | unknown[]>;
      const value = parent[key]!;
      parent[key] = typeof value === "string" ? value.trim().slice(0, Number(issue.maximum)) : value.slice(0, Number(issue.maximum));
    }
  }
}

export type ParsedResume = { content: ResumeContent; notes: string[] };

/**
 * Reads a resume with rules alone. Everything comes from the file word for word: what isn't
 * found stays empty, and the notes tell the person what to check.
 */
export function parseResume(text: string, links: string[] = []): ParsedResume {
  const sections: { section: Section | "header" | "other"; title: string; lines: string[] }[] = [{ section: "header", title: "", lines: [] }];
  for (const line of text.split("\n").map((item) => item.replace(/[ \u00A0]+/g, " ").trim()).filter(Boolean)) {
    const heading = headingOf(line);
    if (heading) sections.push({ ...heading, lines: [] });
    else sections.at(-1)!.lines.push(line);
  }
  const get = (section: Section) => sections.filter((item) => item.section === section).flatMap((item) => item.lines);
  const header = parseHeader(sections[0]!.lines, links);
  const content = fit({
    contact: header.contact,
    headline: header.headline,
    summary: get("summary").map(unbullet).join(" ") || header.summary,
    experience: parseExperience(get("experience")),
    projects: parseProjects(get("projects")),
    education: parseEducation(get("education")),
    skills: parseSkills(get("skills")),
    certifications: toItems(get("certifications")),
    achievements: toItems(get("achievements")),
    other: sections.filter((item) => item.section === "other" && item.lines.length).map((item) => ({ title: item.title, items: toItems(item.lines) })),
  });

  const missing = [
    !content.contact.name && "your name", !content.contact.email && "an email address", content.experience.length === 0 && content.projects.length === 0 && "any experience or projects",
    content.education.length === 0 && "education", content.skills.length === 0 && "a skills section",
  ].filter(Boolean);
  const partial = content.experience.filter((job) => !job.title || !job.company || !job.end).length;
  return {
    content,
    notes: [
      ...(missing.length ? [`We couldn't find ${missing.join(", ")}. Add what's missing below.`] : []),
      ...(partial ? [`Check your experience: ${partial === 1 ? "one job is" : `${partial} jobs are`} missing a title, company or dates.`] : []),
    ],
  };
}
