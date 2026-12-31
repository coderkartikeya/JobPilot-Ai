import type { NormalizedJob } from "../types";

const CODES =
  "AE AR AT AU BD BE BG BR CA CH CL CN CO CR CY CZ DE DK EE EG ES FI FR GB GR HK HR HU ID IE IL IN IS IT JP KE KR LK LT LU LV MA MT MX MY NG NL NO NP NZ PE PH PK PL PT QA RO RS SA SE SG SI SK TH TR TW UA US UY VN ZA".split(" ");
const display = new Intl.DisplayNames(["en"], { type: "region" });

const COUNTRIES = new Map<string, string>([
  ...CODES.map((code) => [display.of(code)!.toLowerCase(), code] as const),
  ["usa", "US"], ["u.s.", "US"], ["united states of america", "US"], ["uk", "GB"], ["england", "GB"],
  ["scotland", "GB"], ["wales", "GB"], ["uae", "AE"], ["korea", "KR"], ["turkey", "TR"], ["hong kong", "HK"], ["czech republic", "CZ"],
]);

const CITIES: Record<string, string> = Object.fromEntries(
  Object.entries({
    IN: "bengaluru bangalore mumbai delhi new-delhi gurgaon gurugram noida hyderabad chennai pune kolkata ahmedabad jaipur kochi indore",
    US: "san-francisco new-york new-york-city nyc sf dc seattle chicago austin boston los-angeles denver atlanta palo-alto mountain-view san-jose washington miami portland dallas houston",
    GB: "london manchester edinburgh cambridge", CA: "toronto toro vancouver montreal ottawa", DE: "berlin munich hamburg frankfurt",
    FR: "paris", IE: "dublin", NL: "amsterdam", ES: "madrid barcelona", PT: "lisbon porto", PL: "warsaw krakow", SE: "stockholm",
    AU: "sydney melbourne brisbane", JP: "tokyo osaka", KR: "seoul", BR: "são-paulo sao-paulo", MX: "mexico-city cdmx",
    AE: "dubai abu-dhabi", IL: "tel-aviv", CH: "zurich geneva", RO: "bucharest", DK: "copenhagen", AT: "vienna", IT: "milan rome",
  }).flatMap(([code, names]) => names.split(" ").map((name) => [name.replaceAll("-", " "), code])),
);
const US_STATES = new Set(
  "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "),
);

const STATE_NAMES =
  /\b(?:Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming)\b/;

/** Other spellings to include when someone searches for a city. */
const CITY_ALIASES = [["bengaluru", "bangalore"], ["gurugram", "gurgaon"], ["new york", "nyc"], ["mumbai", "bombay"], ["san francisco", "sf"]];
export const citySpellings = (text: string): string[] =>
  CITY_ALIASES.find((names) => names.includes(text.trim().toLowerCase())) ?? [text.trim()];

/** Only for country names and codes, not cities. */
export const countryCode = (text: string) =>
  COUNTRIES.get(text.trim().toLowerCase()) ?? (CODES.includes(text.trim().toUpperCase()) ? text.trim().toUpperCase() : null);

/** Resolves "India", "IN" or "Bengaluru" to an ISO code. */
export function findCountry(text: string): string | null {
  const key = text.trim().toLowerCase();
  return COUNTRIES.get(key) ?? CITIES[key] ?? null;
}

const EUROPE = "AT BE BG CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LT LU LV MT NL NO PL PT RO RS SE SI SK UA";
const AMERICAS = "US CA MX BR AR CL CO CR PE UY";
const REGIONS: [RegExp, Set<string>][] = (
  [
    [/\b(?:europe|european union|eu)\b/i, EUROPE],
    [/\bemea\b/i, `${EUROPE} AE EG IL KE MA NG QA SA TR ZA`],
    [/\b(?:amer|americas)\b/i, AMERICAS],
    [/\bnorth america\b/i, "US CA MX"],
    [/\b(?:latam|latin america)\b/i, "MX BR AR CL CO CR PE UY"],
    [/\b(?:apac|asia)\b/i, "AU BD CN HK ID IN JP KR LK MY NP NZ PH PK SG TH TW VN"],
  ] as [RegExp, string][]
).map(([pattern, codes]) => [pattern, new Set(codes.split(" "))]);

/** Countries covered by a region named in a location, such as "Remote, EMEA". Null when none is named. */
export function regionCountries(location: string): Set<string> | null {
  const named = REGIONS.filter(([pattern]) => pattern.test(location));
  return named.length ? new Set(named.flatMap(([, codes]) => [...codes])) : null;
}

export function parseCountry(location: string | null, hint?: string | null): string | null {
  if (hint) {
    const code = hint.trim().toUpperCase();
    if (CODES.includes(code)) return code;
    const named = findCountry(hint);
    if (named) return named;
  }
  if (!location) return null;
  const parts = location.split(/[,;|/•()]|\s+(?:or|and|-|–)\s+/i).map((part) => part.trim()).filter(Boolean);
  // Names and cities first: "IN" after Bengaluru is India, after Indianapolis it's Indiana.
  for (const part of parts) {
    const code = findCountry(part.replace(/\bremote\b[\s-]*|[\s-]*\bremote\b/i, ""));
    if (code) return code;
  }
  if (/\bUS\b/.test(location)) return "US";
  if (STATE_NAMES.test(location)) return "US";
  return /,\s*([A-Z]{2})\b/.test(location) && US_STATES.has(/,\s*([A-Z]{2})\b/.exec(location)![1]!) ? "US" : null;
}

export function parseWorkMode(hint: string | null | undefined, title: string, location: string | null): NormalizedJob["work_mode"] {
  const text = (hint ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (text === "remote" || text === "hybrid" || text === "onsite") return text;
  const place = `${title} ${location ?? ""}`;
  if (/\bhybrid\b/i.test(place)) return "hybrid";
  if (/\bremote\b/i.test(place)) return "remote";
  if (/\bon-?site\b|\bin[- ]office\b/i.test(place)) return "onsite";
  // Not stated. Guessing "on-site" would hide remote jobs from people filtering for them.
  return null;
}
