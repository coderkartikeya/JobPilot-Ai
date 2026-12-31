/** Spellings that mean the same job. Each group is searched as one word. */
const SYNONYMS = [
  ["full stack", "fullstack"], ["front end", "frontend"], ["back end", "backend"],
  ["developer", "engineer", "dev", "programmer"], ["senior", "sr"], ["junior", "jr"],
  ["devops", "dev ops"], ["machine learning", "ml"], ["qa", "quality assurance"],
];

const TOKEN = /(-?)(?:"([^"]*)"|([^\s"]+))/g;
const clean = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}.+#]+/gu, " ").replace(/(^|\s)\.+(?=\s|$)/g, "$1").trim();
const phrase = (words: string, weight: string) =>
  `(${words.split(" ").map((word) => `'${word}'${weight}`).join(" <-> ")})`;

/**
 * Builds a Postgres tsquery: all words required, "quoted phrases", -exclusions, and the
 * synonyms above. Returns null when there is nothing to search for.
 */
export function toTsQuery(input: string, titlesOnly = false): string | null {
  const weight = titlesOnly ? ":A" : "";
  const terms: string[] = [];
  const add = (words: string, exact: boolean, negate: boolean) => {
    const group = exact ? undefined : SYNONYMS.find((names) => names.includes(words));
    const any = `(${(group ?? [words]).map((name) => phrase(name, weight)).join(" | ")})`;
    terms.push(negate ? `!${any}` : any);
  };

  // Join two-word names ("full stack", "Full-Stack") before splitting into words.
  let plain: string[] = [];
  const flush = () => {
    for (let i = 0; i < plain.length; i++) {
      const pair = `${plain[i]} ${plain[i + 1]}`;
      if (SYNONYMS.some((names) => names.includes(pair))) {
        add(pair, false, false);
        i++;
      } else add(plain[i]!, false, false);
    }
    plain = [];
  };
  for (const [, minus, quoted, word] of input.matchAll(TOKEN)) {
    const words = clean(quoted ?? word ?? "");
    if (!words) continue;
    if (quoted !== undefined || minus) {
      flush();
      add(words, quoted !== undefined, minus === "-");
    } else plain.push(...words.split(" "));
  }
  flush();
  return terms.length ? terms.join(" & ") : null;
}
