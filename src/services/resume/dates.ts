const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const POINT = `(?:${MONTH}\\.?,?\\s*(?:(?:19|20)\\d{2}|['’]\\d{2})|(?:0?[1-9]|1[0-2])[/.](?:19|20)\\d{2}|(?:19|20)\\d{2})`;
const NOW = "(?:present|current|now|ongoing|till date|to date|today)";
const RANGE = new RegExp(`\\(?\\b(${POINT})\\s*(?:-|–|—|to|until)\\s*(${POINT}|${NOW})\\b\\)?`, "i");
const SINGLE = new RegExp(`\\(?(?<![\\d/])\\b(${POINT})\\b\\)?`, "i");

export type Dates = { start: string; end: string; rest: string };

/** Takes a date range out of a line, keeping it as written. */
export function takeDates(line: string, allowSingle = false): Dates | null {
  const range = RANGE.exec(line);
  const match = range ?? (allowSingle ? SINGLE.exec(line) : null);
  if (!match) return null;
  const rest = `${line.slice(0, match.index)}\t${line.slice(match.index + match[0].length)}`;
  return range ? { start: match[1]!, end: match[2]!, rest } : { start: "", end: match[1]!, rest };
}

/** Months since year 0, or null when there is no year. `last` counts a bare year to its end. */
export function toMonth(text: string, now: Date, last = false): number | null {
  if (new RegExp(`^${NOW}$`, "i").test(text.trim())) return now.getFullYear() * 12 + now.getMonth();
  const year = /(?:19|20)\d{2}/.exec(text)?.[0] ?? (/['’](\d{2})/.exec(text) ? `20${/['’](\d{2})/.exec(text)![1]}` : null);
  if (!year) return null;
  const named = MONTHS.findIndex((month) => text.toLowerCase().includes(month));
  const numbered = /\b(\d{1,2})[/.]\d{4}/.exec(text);
  const month = named >= 0 ? named : numbered ? Number(numbered[1]) - 1 : last ? 11 : 0;
  return Math.min(Number(year) * 12 + month, now.getFullYear() * 12 + now.getMonth());
}

/** Years covered by dated jobs, counting overlaps once. Null when no job has usable dates. */
export function yearsOfExperience(jobs: { start: string; end: string }[], now = new Date()): number | null {
  const spans = jobs.flatMap(({ start, end }) => {
    const [from, to] = [toMonth(start, now), toMonth(end, now, true)];
    return from !== null && to !== null && to >= from ? [[from, to + 1] as const] : [];
  }).sort((a, b) => a[0] - b[0]);
  if (spans.length === 0) return null;
  let months = 0;
  let covered = -Infinity;
  for (const [from, to] of spans) {
    months += Math.max(0, to - Math.max(from, covered));
    covered = Math.max(covered, to);
  }
  return Math.round((months / 12) * 10) / 10;
}
