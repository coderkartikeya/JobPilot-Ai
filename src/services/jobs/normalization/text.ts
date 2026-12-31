import { convert } from "html-to-text";

const block = { options: { leadingLineBreaks: 2, trailingLineBreaks: 1, uppercase: false } };
const OPTIONS = {
  wordwrap: false as const,
  limits: { maxInputLength: 1_000_000 },
  selectors: [
    { selector: "a", options: { ignoreHref: true } },
    { selector: "img", format: "skip" },
    { selector: "script", format: "skip" },
    { selector: "style", format: "skip" },
    { selector: "ul", options: { itemPrefix: "• ", leadingLineBreaks: 1, trailingLineBreaks: 1 } },
    { selector: "p", options: { leadingLineBreaks: 1, trailingLineBreaks: 1 } },
    ...["h1", "h2", "h3", "h4", "h5", "h6"].map((selector) => ({ selector, ...block })),
  ],
};

/** Descriptions are stored as plain text, so nothing from a job board is ever rendered as HTML. */
export function htmlToText(html: string): string {
  return convert(html, OPTIONS)
    .replace(/[\u200B-\u200D\uFEFF\u0000]/g, "")
    .replace(/\u00A0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type SectionKind = "required" | "preferred" | "other";
export type Line = { text: string; section: SectionKind };

const PREFERRED = /nice[ -]to[ -]have|preferred|bonus|(?:added|big|a|is|as) plus\b|good to have|desirable|not required|ideally/i;
const REQUIRED =
  /require|qualif|you have\b|you.?ve\b|you bring|looking for|who you are|you.?ll need|you need|must[ -]have|minimum|skills|about you\b|we value|experience|your background|fit if|what it takes/i;

export const isHeading = (line: string) => line.length <= 100 && !line.startsWith("•") && !/[.!;,]$/.test(line);

/** Labels each line by the section it sits in, going by the nearest heading above it. */
export function splitSections(description: string): Line[] {
  let section: SectionKind = "other";
  let sawBullet = false;
  const lines: Line[] = [];
  for (const text of description.split("\n").map((line) => line.trim()).filter(Boolean)) {
    const bullet = text.startsWith("•");
    if (isHeading(text)) {
      if (PREFERRED.test(text)) section = "preferred";
      else if (REQUIRED.test(text)) section = "required";
      else if (text.endsWith(":") || text.split(" ").length <= 6) section = "other";
      sawBullet = false;
    } else if (!bullet && sawBullet) {
      // A paragraph after the bullets is closing text about the company, not a requirement.
      section = "other";
    }
    sawBullet ||= bullet;
    lines.push({ text, section: PREFERRED.test(text) ? "preferred" : section });
  }
  return lines;
}
