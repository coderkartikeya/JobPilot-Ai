import { splitSections } from "../jobs/normalization/text";
import type { MatchProfile } from "./types";

/** MiniLM reads about 256 word pieces, so longer text would be cut off anyway. */
const MAX_LENGTH = 900;

/** Raise this when the text below changes: stored vectors are then rebuilt. */
export const TEXT_VERSION = 1;

/** The title and the duties, leaving out requirements and text about the company. */
export function jobText(title: string, description: string): string {
  const bullets = splitSections(description).filter((line) => line.text.startsWith("•"));
  const duties = bullets.filter((line) => line.section === "other");
  return `${title}\n${(duties.length ? duties : bullets).slice(0, 8).map((line) => line.text.slice(1).trim()).join(" ")}`.slice(0, MAX_LENGTH);
}

export const profileText = (profile: MatchProfile) =>
  [profile.targetTitles.join(", "), profile.jobTitle, profile.resume?.experience.slice(0, 400), `Skills: ${profile.skills.join(", ")}`].filter(Boolean).join(". ").slice(0, MAX_LENGTH);
