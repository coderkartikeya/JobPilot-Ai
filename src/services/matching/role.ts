import type { Part } from "./types";

/**
 * Kinds of work, most specific first: the first pattern that fits wins, so "Sales Engineer"
 * is sales and "Machine Learning Engineer" isn't general software.
 */
const FIELDS: [name: string, label: string, pattern: RegExp][] = [
  ["recruiting", "recruiting and HR", /\b(recruit\w*|talent|people (?:partner|operations|ops)|human resources|hr)\b/],
  ["solutions", "customer-facing technical work", /\b(solutions? (?:architect|engineer|consultant)|forward deployed|field engineer|customer engineer|pre-?sales|support engineer|technical (?:account|support|services)|developer relations|developer advocate|implementation|deployment strategist|delivery)\b/],
  ["sales", "sales", /\b(account (?:executive|manager|director)|sales|business development|gtm|hunter|grower|partner(?:ships?)? (?:manager|lead|director)|partnerships?|territory|customer success|revenue)\b/],
  ["marketing", "marketing", /\b(marketing|brand|content (?:writer|strategist)|copywriter|communications|seo)\b/],
  ["legal", "legal", /\b(counsel|legal|attorney|lawyer|paralegal|compliance)\b/],
  ["finance", "finance", /\b(financ\w*|accountant|accounting|tax|treasury|payroll|collections|lending|credit|audit\w*|underwrit\w*)\b/],
  ["management", "engineering management", /\b(engineering (?:manager|director|lead)|(?:manager|director|head|vp),? (?:of )?(?:software )?engineering)\b/],
  ["product", "product management", /\bproduct (?:manager|owner|lead|management)\b/],
  ["program", "program management", /\b(?:program|project|delivery) (?:manager|lead|management)\b/],
  ["design", "design", /\b(designer|ux|ui|user research\w*|product design)\b/],
  ["security", "security", /\b(security|appsec|infosec|penetration)\b/],
  ["quality", "quality assurance", /\b(qa|sdet|test(?:ing)? engineer|quality assurance|quality engineer|automation engineer)\b/],
  ["ml", "machine learning", /\b(machine learning|ml|ai (?:engineer|researcher|scientist)|deep learning|applied scientist|research (?:scientist|engineer)|computer vision|nlp)\b/],
  ["data", "data", /\b(data (?:engineer\w*|scientist|science|analyst|analytics|architect)|analytics|business intelligence|bi)\b/],
  ["hardware", "hardware", /\b(hardware|mechanical|electrical|firmware|asic|manufacturing)\b/],
  ["infrastructure", "infrastructure", /\b(devops|sre|site reliability|reliability|infrastructure|cloud engineer|network engineer|systems (?:engineer|administrator)|platform engineer|production engineer|database (?:administrator|engineer))\b/],
  ["mobile", "mobile development", /\b(ios|android|mobile|flutter|react native)\b/],
  ["software", "software development", /\b(software|fullstack|frontend|backend|web|developer|programmer|sde|swe|(?:api|product|application|applications|javascript|typescript|react|node|python|java|golang|ruby|php) engineer|member of technical staff)\b/],
  // Catch-alls, so an unusual title still counts as "not the same job" rather than unknown.
  ["engineering", "another kind of engineering", /\bengineer\b/],
  ["business", "business and operations", /\b(operations|strateg\w*|procurement|enablement|assistant|coordinator|administrat\w*|manager|specialist|analyst|associate|director|consultant|executive|representative|trainer)\b/],
];

/** Neighbouring fields: worth seeing, but not the same job. */
const RELATED = new Set(
  ["software-mobile", "software-infrastructure", "software-ml", "software-data", "software-solutions", "software-quality",
    "software-security", "software-management", "software-engineering", "infrastructure-engineering", "hardware-engineering", "infrastructure-security", "infrastructure-data", "infrastructure-management", "data-ml",
    "data-finance", "sales-solutions", "sales-marketing", "product-program", "product-design", "product-management", "design-marketing"]
    .flatMap((pair) => [pair, pair.split("-").reverse().join("-")]),
);

const SPELLINGS: [RegExp, string][] = [
  [/\bfull[\s-]?stack\b/g, "fullstack"], [/\bfront[\s-]?end\b/g, "frontend"], [/\bback[\s-]?end\b/g, "backend"],
  [/\bdev ops\b/g, "devops"], [/\b(?:sr|snr)\b\.?/g, "senior"], [/\bjr\b\.?/g, "junior"], [/\beng\b/g, "engineer"],
];
/** Words that say how senior or where, not what kind of work. */
const FILLER = new Set(
  "senior junior staff principal lead associate intern internship graduate grad new mid level entry i ii iii iv v 1 2 3 4 the a an of and or for with to in at remote hybrid onsite engineer developer programmer specialist engineering software".split(" "),
);

export const simplifyTitle = (title: string) =>
  SPELLINGS.reduce((text, [pattern, word]) => text.replace(pattern, word), title.toLowerCase()).replace(/\s+/g, " ").trim();

const words = (title: string) => title.split(/[^\p{L}\p{N}+#.]+/u).filter((word) => word && !FILLER.has(word));

function fieldOf(title: string) {
  // The part before a comma or dash names the job; the rest is usually the team.
  const head = title.split(/\s[-–—|:]\s|[,(–—|:]/)[0]!;
  return FIELDS.find(([, , pattern]) => pattern.test(head)) ?? FIELDS.find(([, , pattern]) => pattern.test(title)) ?? null;
}

type TitleFit = { value: number | null; fieldLabel: string | null; target: string };

function compareTitles(jobTitle: string, target: string): TitleFit {
  const [job, wanted] = [simplifyTitle(jobTitle), simplifyTitle(target)];
  const [jobField, wantedField] = [fieldOf(job), fieldOf(wanted)];
  const jobWords = new Set(words(job));
  const wantedWords = words(wanted);
  const namesIt = wantedWords.length > 0 && wantedWords.every((word) => jobWords.has(word));
  const fit = (value: number | null) => ({ value, fieldLabel: jobField?.[1] ?? null, target });

  if (!jobField || !wantedField) return fit(namesIt ? 1 : null);
  if (jobField[0] !== wantedField[0]) {
    return fit(RELATED.has(`${jobField[0]}-${wantedField[0]}`) ? (namesIt ? 0.6 : 0.45) : 0);
  }
  if (namesIt) return fit(1);
  const opposite = (a: string, b: string) => jobWords.has(a) && !jobWords.has(b) && wantedWords.includes(b) && !wantedWords.includes(a);
  return fit(opposite("backend", "frontend") || opposite("frontend", "backend") ? 0.5 : 0.8);
}

/** all-MiniLM-L6-v2 scores unrelated postings near 0.2 and clear matches near 0.55 (measured on 700 real postings). */
const scaleSimilarity = (cosine: number) => Math.min(1, Math.max(0, (cosine - 0.2) / 0.35));
const SEMANTIC_SHARE = 0.2;

/** Below this the job is a different kind of work, whatever else matches. */
export const DIFFERENT_ROLE = 0.4;

/**
 * Titles decide; wording similarity only adjusts. The small embedding model puts recruiters and
 * engineers at a tech company close together, so it must not overrule a title that is clear.
 */
export function scoreRole(jobTitle: string, targets: string[], similarity: number | null): Part {
  const semantic = similarity === null ? null : scaleSimilarity(similarity);
  const best = targets
    .map((target) => compareTitles(jobTitle, target))
    .sort((a, b) => (b.value ?? -1) - (a.value ?? -1))[0];

  if (!best || best.value === null) {
    if (semantic === null) return { value: null, detail: "The job title doesn't say clearly what kind of role this is." };
    return { value: semantic, detail: "The title is unusual, so this compares the wording of the duties with your roles and skills.", confidence: 0.5 };
  }
  const value = semantic === null || best.value < DIFFERENT_ROLE ? best.value : best.value * (1 - SEMANTIC_SHARE) + semantic * SEMANTIC_SHARE;
  if (best.value >= 1) {
    return { value, detail: `The title matches "${best.target}", a role you want.`, strengths: [`The title matches a role you want: ${best.target}.`] };
  }
  if (best.value >= 0.8) return { value, detail: `The same kind of work as "${best.target}".`, strengths: [`Same kind of work as ${best.target}.`] };
  if (best.value >= DIFFERENT_ROLE) {
    return { value, detail: `Close to "${best.target}", but not the same job. This one looks like ${best.fieldLabel}.` };
  }
  const label = best.fieldLabel ?? "a different kind of work";
  return { value, detail: `This looks like ${label}, not "${best.target}".`, weaknesses: [`This looks like ${label}, which isn't a role you listed.`] };
}
