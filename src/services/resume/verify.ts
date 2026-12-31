import { findSkills, type Taxonomy } from "./facts";

/** Verbs and glue that don't change what someone claims to have done. */
const NEUTRAL = new Set(
  ("built build building create created creating develop developed developing write wrote written writing implement implemented implementing " +
    "make made making use used using work worked working add added adding include included including provide provided providing support supported " +
    "supporting maintain maintained maintaining deliver delivered delivering handle handled handling set setup test tested testing fix fixed fixing " +
    "a an the and or of for to in on with by from as at into through via across within that which who this these their its it is are was were be been " +
    "while where when both also so than then during after before over under up out off all each other more like between without per not no along alongside together " +
    "allow allowed allowing enable enabled enabling let lets using based such new focused focusing focus experience experienced skilled background professional hands").split(" "),
);

/** Words that raise the claim: leadership, results, scale, rank. Never allowed unless the source says so. */
const CLAIMS =
  /^(?:led|lead(?:s|ing|er|ership)?|manag\w*|mentor\w*|supervis\w*|architect\w*|spearhead\w*|own(?:ed|s|ing|ership)|head(?:ed|ing)|direct(?:ed|ing)|drove|driv(?:e|ing)|pioneer\w*|orchestrat\w*|increas\w*|reduc\w*|improv\w*|boost\w*|optimi[sz]\w*|accelerat\w*|enhanc\w*|streamlin\w*|sav(?:ed|ing|ings)|doubl\w*|tripl\w*|halv\w*|grew|grow\w*|maximi[sz]\w*|minimi[sz]\w*|award\w*|certif\w*|licen[sc]ed|expert\w*|senior|principal|chief|proven|extensive\w*|deep|advanced|proficien\w*|master\w*|successful\w*|significant\w*|substantial\w*|numerous|multiple|several|dozens?|hundreds?|thousands?|millions?|billions?|large-?scale|scalab\w*|scal(?:ed|ing)|high|large|scale|cross|functional|won|win\w*|robust|enterprise|production|world-?class|best|top|first|only|revenue|profit\w*|customers?|clients?|stakeholders?|cross-?functional|team|teams|global\w*|international\w*|nationwide|efficien\w*|seamless\w*|critical|complex|one|two|three|four|five|six|seven|eight|nine|ten|twenty|fifty|hundred|decade\w*|years?)$/;

/** Words that mean the same on a resume. If the source has one, the others are fine. */
const SAME = ["cut reduce reduced reducing lower lowered lowering decrease decreased decreasing", "app apps application applications", "get getting got retrieve retrieved retrieving fetch fetched fetching",
  "move moved moving migrate migrated migrating", "increase increased increasing raise raised raising", "site website", "load loads loading loaded", "fast faster quick quicker quickly"].map((group) => group.split(" "));
/** Someone who helped didn't do it alone. */
const SHARED = /\b(?:help(?:ed|ing)?|assist(?:ed|ing)?|involved|contribut(?:ed|ing)|support(?:ed|ing)|part of|participat(?:ed|ing)|took part|collaborat(?:ed|ing)|along with|together with)\b/i;

const words = (text: string) => text.toLowerCase().match(/[\p{L}][\p{L}'’]*/gu) ?? [];
const stem = (word: string) => {
  const cut = word.replace(/(?:ations?|ments?|ings?|ions?|ers?|ors?|ed|es|ly|s)$/, "");
  return (cut.length >= 3 ? cut : word).replace(/e$/, "").replace(/([bdgmnprt])\1$/, "$1");
};
const numbers = (text: string) => (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/,/g, "").replace(/\.0+$/, ""));

/**
 * Says why a rewrite can't be used, or null when it only says what the source says.
 * Strict on purpose: refusing a good rewrite costs nothing, because the original stays.
 */
export function findUnsupported(
  source: string, rewrite: string, taxonomy: Taxonomy,
  /** `original`: the text being replaced, when `source` is wider evidence. Numbers may only come from it. */
  { original }: { original?: string } = {},
): string | null {
  const maxLength = original === undefined ? source.length * 1.4 + 30 : Math.max(450, original.length * 1.4);
  const numberSource = original ?? source;
  if (!rewrite.trim()) return "It was empty.";
  if (/[\n<>{}[\]]|https?:/.test(rewrite)) return "It wasn't plain text.";
  if (rewrite.length > maxLength) return "It was much longer than the original.";

  const known = new Set(numbers(numberSource));
  const number = numbers(rewrite).find((n) => !known.has(n));
  if (number) return `It added a number you didn't give: ${number}.`;
  // Same digits with a different unit is a different claim.
  const units = (text: string) => new Set((text.match(/\d+(?:[.,]\d+)*\s*(?:%|percent\b|[x×]\b|[kmb]\b|\+)/gi) ?? []).map((unit) => unit.toLowerCase().replace(/\s|,/g, "").replace("percent", "%")));
  const sourceUnits = units(numberSource);
  const unit = [...units(rewrite)].find((item) => !sourceUnits.has(item));
  if (unit) return `It changed a number: ${unit}.`;

  const owned = findSkills(source, taxonomy);
  const skill = [...findSkills(rewrite, taxonomy)].find((name) => !owned.has(name));
  if (skill) return `It added a skill this text doesn't mention: ${skill}.`;

  const sourceWords = new Set(words(`${source}\n${original ?? ""}`));
  const stems = new Set([...sourceWords].map(stem));
  for (const group of SAME) if (group.some((word) => sourceWords.has(word))) group.forEach((word) => sourceWords.add(word));
  const supported = (word: string) => sourceWords.has(word) || stems.has(stem(word));
  const claim = words(rewrite).find((word) => CLAIMS.test(word) && !supported(word));
  if (claim) return `It added a claim you didn't make: "${claim}".`;

  // Names of companies, products and places. The first word is capitalised anyway.
  const name = rewrite.split(/\s+/).slice(1).map((token) => token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .find((token) => /\p{Lu}/u.test(token) && !token.toLowerCase().split(/[^\p{L}\p{N}]+/u).every((part) => !part || supported(part) || /^\d+$/.test(part)));
  if (name) return `It added a name you didn't mention: ${name}.`;

  const added = [...new Set(words(rewrite).filter((word) => !supported(word) && !NEUTRAL.has(word)))];
  if (added.length) return `It added wording you didn't use: ${added.slice(0, 4).join(", ")}.`;

  // A summary picks what fits the job, so it may leave things out.
  if (original !== undefined) return null;
  const shared = SHARED.exec(source);
  if (shared && !SHARED.test(rewrite)) return `It dropped "${shared[0].toLowerCase()}", which makes your part sound bigger.`;
  // Dropping a skill or a result would weaken the line.
  const lost = [...owned].find((item) => !findSkills(rewrite, taxonomy).has(item)) ?? numbers(source).find((n) => !numbers(rewrite).includes(n));
  return lost ? `It left out ${lost}.` : null;
}
