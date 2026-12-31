import type { NormalizedJob, Salary } from "../types";
import type { Line } from "./text";

export function parseEmploymentType(hint: string | null | undefined, title: string): NormalizedJob["employment_type"] {
  const text = (hint ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (/\bintern(?:ship)?\b/i.test(title) || text.includes("intern")) return "internship";
  if (/fixed|contract/.test(text) || /\bfixed[ -]term\b|\bcontractor\b|[([-]\s*contract\b/i.test(title)) return "contract";
  if (/temp|seasonal/.test(text)) return "temporary";
  if (/part/.test(text) || /\bpart[ -]time\b/i.test(title)) return "part_time";
  if (/full|permanent|regular/.test(text)) return "full_time";
  return null;
}

const YEARS = /(\d{1,2})\s*(\+)?\s*(?:(?:-|–|—|to)\s*(\d{1,2})\s*\+?\s*)?(?:\+\s*)?(?:years?|yrs?)\b/gi;

type Experience = Pick<NormalizedJob, "experience_min_years" | "experience_max_years" | "experience_required">;

/** Reads "5+ years of experience". Keeps the sentence, so the number can be checked. */
export function parseExperience(lines: Line[]): Experience {
  let best: Experience = { experience_min_years: null, experience_max_years: null, experience_required: null };
  const hasRequirements = lines.some((line) => line.section === "required");
  for (const { text, section } of lines) {
    if (section === "preferred" || (hasRequirements && section !== "required")) continue;
    if (!/experience|working|background|track record|hands-on|building|industry/i.test(text)) continue;
    for (const match of text.matchAll(YEARS)) {
      const min = Number(match[1]);
      const max = match[3] ? Number(match[3]) : null;
      // Above 20 it is nearly always the company's age.
      if (min > 20 || (max !== null && max < min)) continue;
      if (best.experience_min_years === null || min > best.experience_min_years) {
        const snippet = text.replace(/^•\s*/, "");
        best = {
          experience_min_years: min,
          experience_max_years: max,
          experience_required: snippet.length > 240 ? `${snippet.slice(0, 239)}…` : snippet,
        };
      }
    }
  }
  return best;
}

export const NO_SALARY: Salary = { salary_min: null, salary_max: null, salary_currency: null, salary_period: null };

const AMOUNT = String.raw`(\d{2,3}(?:,\d{2,3})+|\d{5,8})(?:\.\d{2})?`;
const RANGE = new RegExp(
  String.raw`(CA\$|C\$|A\$|S\$|US\$|\$|£|€|₹)\s?${AMOUNT}\s*(?:[A-Z]{3}\s*)?(?:-|–|—|to|and)\s*(?:CA\$|C\$|A\$|S\$|US\$|\$|£|€|₹)?\s?${AMOUNT}\s*(USD|CAD|AUD|SGD|NZD|HKD)?`,
);
const SYMBOLS: Record<string, string> = { "CA$": "CAD", "C$": "CAD", "A$": "AUD", "S$": "SGD", "US$": "USD", "£": "GBP", "€": "EUR", "₹": "INR" };

/** Fallback for pay written in the text. Skips amounts whose currency is unclear. */
export function parseSalary(description: string, country: string | null): Salary {
  const match = RANGE.exec(description);
  if (!match) return NO_SALARY;
  const [, symbol, low, high, suffix] = match;
  const currency = suffix ?? SYMBOLS[symbol!] ?? (country === "US" ? "USD" : null);
  const min = Number(low!.replaceAll(",", ""));
  const max = Number(high!.replaceAll(",", ""));
  if (!currency || min > max || min < 10_000) return NO_SALARY;
  const around = description.slice(match.index, match.index + match[0].length + 30);
  return { salary_min: min, salary_max: max, salary_currency: currency, salary_period: /month/i.test(around) ? "month" : "year" };
}
