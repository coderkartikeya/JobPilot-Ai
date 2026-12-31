import type { Line } from "./text";

export type SkillTerm = { name: string; aliases: string[] };
type Matcher = { name: string; pattern: RegExp };

/** Ordinary words or single letters: count only inside a list or next to a telling word. */
const NEEDS_CONTEXT = new Set([
  "c", "r", "go", "swift", "excel", "express", "next", "nest", "rest", "spring", "spark", "node", "shell", "dart",
  "flask", "rust", "rails", "unix", "ts", "js", "ml", "airflow", "angular",
]);
/** Fine when capitalised: "React", but not "react quickly". */
const CASE_SENSITIVE = new Set(["react", "scala", "agile", "docker", "jest", "cypress", "tableau", "snowflake", "rag", "dbt", "ruby", "vue", "git"]);

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+");
const START = "(?<![\\p{L}\\p{N}_.#+-])";
const END = "(?![\\p{L}\\p{N}_#+]|-\\p{L}|\\.\\p{L})";
const LIST_BEFORE = "(?<=[,/(•:]\\s*|\\b(?:in|with|using|and|or|like|as|know|include|includes|including)\\s+)";
const LIST_AFTER = "(?=\\s*(?:[,/;)]|\\.?$|\\.\\s)|\\s+(?:and|or|programming|language|languages|developer|engineer|services|framework)\\b)";

function patternFor(term: string, name: string): RegExp {
  const key = term.toLowerCase();
  // Aliases are stored in lowercase; borrow the display name's spelling when they match.
  const spelled = key === name.toLowerCase() ? name : term;
  if (NEEDS_CONTEXT.has(key)) {
    const forms = new Set([spelled[0]!.toUpperCase() + spelled.slice(1), spelled.toUpperCase()]);
    return new RegExp(`${LIST_BEFORE}(?:${[...forms].map(escape).join("|")})${END}${LIST_AFTER}`, "mu");
  }
  if (CASE_SENSITIVE.has(key)) {
    const forms = new Set([spelled, spelled[0]!.toUpperCase() + spelled.slice(1), spelled.toUpperCase()]);
    return new RegExp(`${START}(?:${[...forms].map(escape).join("|")})${END}`, "u");
  }
  return new RegExp(`${START}${escape(spelled)}${END}`, "iu");
}

export function buildSkillMatchers(terms: SkillTerm[]): Matcher[] {
  return terms.flatMap(({ name, aliases }) =>
    [name, ...aliases].map((term) => ({ name, pattern: patternFor(term, name) })),
  );
}

const find = (text: string, matchers: Matcher[]) =>
  new Set(matchers.filter(({ pattern }) => pattern.test(text)).map(({ name }) => name));

export function extractSkills(title: string, lines: Line[], matchers: Matcher[]) {
  const text = (keep: (line: Line) => boolean) => lines.filter(keep).map((line) => line.text).join("\n");
  const hasRequirements = lines.some((line) => line.section === "required");
  const required = find(
    `${title}\n${text((line) => (hasRequirements ? line.section === "required" : line.section !== "preferred"))}`,
    matchers,
  );
  const preferred = find(text((line) => line.section === "preferred"), matchers);
  return {
    required: [...required].sort(),
    preferred: [...preferred].filter((name) => !required.has(name)).sort(),
  };
}
