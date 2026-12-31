import { EMPLOYMENT_TYPES, labelFor, WORK_MODES } from "@/constants/profile";
import { citySpellings, countryCode, findCountry, parseCountry, regionCountries } from "../jobs/normalization/location";
import { simplifyTitle } from "./role";
import type { MatchJob, MatchProfile, Part } from "./types";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const listOf = (items: string[], max = 5) =>
  items.length <= max ? items.join(", ") : `${items.slice(0, max).join(", ")} and ${items.length - max} more`;

/** With fewer listed skills than this, one lucky match shouldn't decide the score. */
const ENOUGH_SKILLS = 3;
const PREFERRED_WORTH = 0.25;

export function scoreSkills(profile: MatchProfile, job: MatchJob) {
  const owned = new Set([...profile.skills, ...(profile.resume?.skills ?? [])].map((skill) => skill.toLowerCase()));
  const has = (skill: string) => owned.has(skill.toLowerCase());
  const lists = {
    matchedSkills: job.required_skills.filter(has),
    missingSkills: job.required_skills.filter((skill) => !has(skill)),
    matchedPreferred: job.preferred_skills.filter(has),
    missingPreferred: job.preferred_skills.filter((skill) => !has(skill)),
  };
  const listed = job.required_skills.length + job.preferred_skills.length;
  if (listed === 0) return { ...lists, part: { value: null, detail: "No skills we recognise were found in this posting." } as Part };
  if (owned.size === 0) return { ...lists, part: { value: null, detail: "Your profile has no skills yet." } as Part };

  const value =
    (lists.matchedSkills.length + PREFERRED_WORTH * lists.matchedPreferred.length) /
    (job.required_skills.length + PREFERRED_WORTH * job.preferred_skills.length);
  const detail = [
    job.required_skills.length > 0 && `You have ${lists.matchedSkills.length} of ${plural(job.required_skills.length, "required skill")}`,
    job.preferred_skills.length > 0 && `${job.required_skills.length ? "" : "You have "}${lists.matchedPreferred.length} of ${plural(job.preferred_skills.length, "nice-to-have skill")}`,
  ].filter(Boolean).join(", and ");
  const part: Part = {
    value,
    detail: `${detail}.${listed < ENOUGH_SKILLS ? " The posting lists few skills, so this counts for less." : ""}`,
    confidence: Math.min(1, listed / ENOUGH_SKILLS),
    strengths: lists.matchedSkills.length ? [`You have these required skills: ${listOf(lists.matchedSkills)}.`] : [],
    weaknesses: lists.missingSkills.length ? [`Required skills not in your profile: ${listOf(lists.missingSkills)}.`] : [],
    suggestions: [
      ...(lists.missingSkills.length
        ? [`If you've used ${listOf(lists.missingSkills, 3)}, add ${lists.missingSkills.length === 1 ? "it" : "them"} to your profile. If not, ${lists.missingSkills.length === 1 ? "it's" : "they're"} worth learning for roles like this.`]
        : []),
      ...(lists.matchedPreferred.length ? [`Mention ${listOf(lists.matchedPreferred, 3)} when you apply: the posting lists ${lists.matchedPreferred.length === 1 ? "it" : "them"} as nice to have.`] : []),
    ],
  };
  return { ...lists, part };
}

/** Projects rarely cover a whole posting, so showing this many of its skills is full marks. */
const ENOUGH_PROJECT_SKILLS = 4;

export function scoreProjects(profile: MatchProfile, job: MatchJob): Part {
  if (!profile.resume) return { value: null, detail: "Add your resume to compare your projects." };
  if (profile.resume.projects === 0) return { value: null, detail: "Your resume has no projects." };
  const wanted = job.required_skills.length ? job.required_skills : job.preferred_skills;
  if (wanted.length === 0) return { value: null, detail: "No skills we recognise were found in this posting." };
  const shown = new Set(profile.resume.projectSkills.map((skill) => skill.toLowerCase()));
  const matched = wanted.filter((skill) => shown.has(skill.toLowerCase()));
  return {
    value: Math.min(1, matched.length / Math.min(wanted.length, ENOUGH_PROJECT_SKILLS)),
    detail: matched.length ? `Your projects use ${listOf(matched)}.` : "None of your projects show the skills this posting asks for.",
    confidence: Math.min(1, wanted.length / ENOUGH_SKILLS),
    strengths: matched.length >= 2 ? [`Your projects show ${listOf(matched)}.`] : [],
  };
}

/** Used only when the posting gives no number. The explanation says it is an assumption. */
const LEVELS: [RegExp, string, number][] = [
  [/\b(?:principal|distinguished|director|head of|vp|vice president)\b/, "principal or director", 10],
  [/(?<!technical )\bstaff\b/, "staff", 8],
  [/\b(?:senior|lead)\b/, "senior", 5],
  [/\b(?:intern|internship|new grad|graduate|entry level|junior|early career)\b/, "entry", 0],
];

export function scoreExperience(profile: MatchProfile, job: MatchJob): Part {
  const mine = plural(profile.years, "year");
  let min = job.experience_min_years;
  let asks = min === null ? "" : `The posting asks for ${min}+ years`;
  if (min === null) {
    const level = LEVELS.find(([pattern]) => pattern.test(simplifyTitle(job.title)));
    if (!level) return { value: null, detail: "The posting doesn't say how much experience it needs." };
    min = level[2];
    asks = min === 0 ? "The title is entry level" : `No number is given, but the title is ${level[1]} level, which usually means ${min}+ years`;
  }
  const detail = `${asks}. You have ${mine}.`;
  if (profile.years >= min) {
    const max = job.experience_max_years;
    const above = max !== null && profile.years > max;
    return {
      value: 1,
      detail: above ? `${detail} That is above its stated range of up to ${plural(max, "year")}.` : detail,
      strengths: min > 0 ? [`You have the experience asked for: ${mine}.`] : [],
    };
  }
  return {
    value: profile.years / min,
    detail,
    weaknesses: [`${asks}; you have ${mine}.`],
    suggestions: min - profile.years <= 2 ? ["You're close on experience. Internships, freelance work and substantial projects can help make the case."] : [],
  };
}

type Check = { ok: number; good: string; bad: string };

function locationCheck(profile: MatchProfile, job: MatchJob): Check | null {
  const wanted = profile.locations.filter((place) => !/^(?:remote|anywhere)$/i.test(place.trim()));
  if (wanted.length === 0 || (!job.location && !job.country)) return null;
  const text = (job.location ?? "").toLowerCase();
  // Short names such as "sf" must match a whole word.
  const mentions = (name: string) =>
    new RegExp(`(?<![\\p{L}])${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").test(text);
  const countries = new Set<string | null>([job.country, ...(job.location ?? "").split(";").map((place) => parseCountry(place))].filter(Boolean));
  const place = job.location ?? job.country!;

  const exact = wanted.some((item) => {
    const code = countryCode(item);
    return code ? countries.has(code) : citySpellings(item).some(mentions);
  });
  if (exact) return { ok: 1, good: `It's in a place you prefer: ${place}`, bad: "" };
  // "Remote, EMEA" names a region instead; with neither, the job could be anywhere.
  const allowed = countries.size > 0 ? countries : regionCountries(text);
  if (!allowed) return null;
  const sameCountry = wanted.some((item) => allowed.has(findCountry(item) ?? parseCountry(item) ?? ""));
  if (sameCountry && job.work_mode === "remote") return { ok: 1, good: "It's remote and open to a country you prefer", bad: "" };
  if (sameCountry) return { ok: 0.5, good: "It's in a country or region you prefer, but not a city you listed", bad: "" };
  return { ok: 0, good: "", bad: `It's in ${place}, which isn't one of your preferred locations` };
}

/** Accepting everything isn't a preference, so those checks are left out rather than counted as a match. */
export function scorePreferences(profile: MatchProfile, job: MatchJob): { part: Part; conflicts: number } {
  const checks: (Check | null)[] = [locationCheck(profile, job)];
  if (job.work_mode && profile.workModes.length > 0 && profile.workModes.length < WORK_MODES.length) {
    const name = labelFor(WORK_MODES, job.work_mode).toLowerCase();
    checks.push({ ok: Number(profile.workModes.includes(job.work_mode)), good: `It's ${name}, as you want`, bad: `It's ${name}, which you didn't choose` });
  }
  if (job.employment_type && profile.employmentTypes.length > 0 && profile.employmentTypes.length < EMPLOYMENT_TYPES.length) {
    const name = labelFor(EMPLOYMENT_TYPES, job.employment_type).toLowerCase();
    checks.push({ ok: Number(profile.employmentTypes.includes(job.employment_type)), good: `The job type is ${name}, as you want`, bad: `The job type is ${name}, which you didn't choose` });
  }
  if (profile.salaryMin && job.salary_annual_max !== null && job.salary_currency === profile.salaryCurrency) {
    checks.push({ ok: Number(job.salary_annual_max >= profile.salaryMin), good: "The stated pay reaches your minimum", bad: "The stated pay is below your minimum" });
  }
  const known = checks.filter((check) => check !== null);
  if (known.length === 0) return { conflicts: 0, part: { value: null, detail: "Nothing here could be compared with your preferences." } };
  const bad = known.filter((check) => check.ok === 0).map((check) => check.bad);
  const good = known.filter((check) => check.ok > 0).map((check) => check.good);
  return {
    conflicts: bad.length,
    part: {
      value: known.reduce((sum, check) => sum + check.ok, 0) / known.length,
      detail: `${[...bad, ...good].join(". ")}.`,
      strengths: known.filter((check) => check.ok === 1).map((check) => `${check.good}.`),
      weaknesses: bad.map((text) => `${text}.`),
    },
  };
}
