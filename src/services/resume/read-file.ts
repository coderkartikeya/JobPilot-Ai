import mammoth from "mammoth";
import { getDocumentProxy } from "unpdf";
import { htmlToText } from "../jobs/normalization/text";

export const PDF = "application/pdf";
export const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type FileText = { text: string; links: string[]; issues: string[] };
/** Its message is shown to the user. */
export class FileError extends Error {}

const MAX_PAGES = 12;
const MAX_CHARS = 100_000;
const MAX_UNZIPPED = 60 * 1024 * 1024;
const BULLET = /^(?:[•●▪◦‣■□➢➤✓·*]|[-–—](?=\s)|\uF0B7|o(?=\s+[A-Z]))\s*/;

export const ISSUES = {
  columns: "Your file uses two columns. Some application systems read across both columns and mix up the text.",
  tables: "Your file uses tables. Some application systems skip or reorder text inside them.",
  images: "Your file contains images. Text inside an image can't be read by application systems.",
} as const;

/** What the bytes are, whatever the name or browser claims. */
export function detectType(bytes: Uint8Array): string | null {
  const starts = (...codes: number[]) => codes.every((code, i) => bytes[i] === code);
  if (starts(0x25, 0x50, 0x44, 0x46)) return PDF;
  if (starts(0x50, 0x4b, 0x03, 0x04) && Buffer.from(bytes).includes("word/document.xml")) return DOCX;
  return null;
}

type Piece = { text: string; x: number; right: number; y: number; size: number };

/** An x position that text rarely crosses, with plenty of text on both sides. */
function findGutter(pieces: Piece[]): number | null {
  const left = Math.min(...pieces.map((p) => p.x));
  const width = Math.max(...pieces.map((p) => p.right)) - left;
  const chars = (list: Piece[]) => list.reduce((sum, p) => sum + p.text.length, 0);
  const total = chars(pieces);
  let best: { x: number; crossing: number } | null = null;
  for (let share = 0.25; share <= 0.75; share += 0.02) {
    const x = left + width * share;
    const crossing = chars(pieces.filter((p) => p.x < x - 2 && p.right > x + 2)) / total;
    const right = pieces.filter((p) => p.x >= x - 2);
    // Dates set to the right are short; a real column has whole lines.
    if (crossing > 0.08 || chars(right) / total < 0.2 || chars(right) / total > 0.8 || chars(right) / right.length < 14) continue;
    if (!best || crossing < best.crossing) best = { x, crossing };
  }
  return best?.x ?? null;
}

function toLines(pieces: Piece[]): string[] {
  const rows: Piece[][] = [];
  for (const piece of [...pieces].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows.at(-1);
    if (row && Math.abs(row[0]!.y - piece.y) <= Math.max(2, piece.size * 0.35)) row.push(piece);
    else rows.push([piece]);
  }
  const lines: string[] = [];
  let bullet: { x: number; y: number; size: number } | null = null;
  for (const row of rows) {
    row.sort((a, b) => a.x - b.x);
    let text = "";
    let right = row[0]!.x;
    for (const piece of row) {
      const gap = piece.x - right;
      if (text) text += gap > piece.size * 1.5 ? "\t" : gap > piece.size * 0.12 && !text.endsWith(" ") ? " " : "";
      text += piece.text;
      right = piece.right;
    }
    text = text.replace(/ {2,}/g, " ").trim();
    if (!text) continue;
    const { x, y, size } = row[0]!;
    if (BULLET.test(text)) {
      lines.push(`• ${text.replace(BULLET, "")}`.trim());
      bullet = { x, y, size };
    } else if (bullet && x > bullet.x + 3 && bullet.y - y < size * 2) {
      // The rest of a wrapped bullet is indented past its marker.
      lines[lines.length - 1] = `${lines.at(-1)} ${text}`;
      bullet.y = y;
    } else {
      lines.push(text);
      bullet = null;
    }
  }
  return lines;
}

async function readPdf(bytes: Uint8Array): Promise<FileText> {
  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(bytes));
  } catch (error) {
    const locked = error instanceof Error && error.name === "PasswordException";
    throw new FileError(locked ? "This PDF has a password. Save a copy without one and try again." : "This PDF couldn't be opened. It may be damaged.");
  }
  try {
    if (pdf.numPages > MAX_PAGES) throw new FileError(`This file has ${pdf.numPages} pages. Upload a resume of up to ${MAX_PAGES}.`);
    const lines: string[] = [];
    const links: string[] = [];
    let columns = false;
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const [content, annotations] = await Promise.all([page.getTextContent(), page.getAnnotations()]);
      const pieces = content.items.flatMap((item): Piece[] => {
        if (!("str" in item) || !item.str.trim()) return [];
        const [, , , scale, x, y] = item.transform as number[];
        return [{ text: item.str, x: x!, right: x! + item.width, y: y!, size: item.height || Math.abs(scale!) || 10 }];
      });
      for (const note of annotations as { url?: string }[]) if (note.url) links.push(note.url);
      if (pieces.length === 0) continue;
      const gutter = findGutter(pieces);
      if (gutter === null) lines.push(...toLines(pieces));
      else {
        columns = true;
        lines.push(...toLines(pieces.filter((p) => p.x < gutter - 2)), "", ...toLines(pieces.filter((p) => p.x >= gutter - 2)));
      }
      lines.push("");
    }
    return { text: lines.join("\n"), links, issues: columns ? [ISSUES.columns] : [] };
  } finally {
    await pdf.loadingTask.destroy();
  }
}

/** Adds up the sizes in the zip's directory, so a small file can't unpack into gigabytes. */
function unzippedSize(bytes: Uint8Array): number {
  const data = Buffer.from(bytes);
  let total = 0;
  for (let at = data.indexOf("PK\x01\x02", 0, "latin1"); at !== -1 && at + 28 <= data.length; at = data.indexOf("PK\x01\x02", at + 4, "latin1")) {
    total += data.readUInt32LE(at + 24);
  }
  return total;
}

async function readDocx(bytes: Uint8Array): Promise<FileText> {
  if (unzippedSize(bytes) > MAX_UNZIPPED) throw new FileError("This Word file is too large once opened.");
  let html;
  try {
    html = (await mammoth.convertToHtml({ buffer: Buffer.from(bytes) })).value;
  } catch {
    throw new FileError("This Word file couldn't be opened. It may be damaged.");
  }
  const lines = htmlToText(html.replace(/\t/g, " | ")).split("\n").map((line) => (BULLET.test(line) ? `• ${line.replace(BULLET, "")}` : line));
  return {
    text: lines.join("\n"),
    links: [...html.matchAll(/href="(https?:[^"]+)"/g)].map((match) => match[1]!.replaceAll("&amp;", "&")),
    issues: [html.includes("<table") && ISSUES.tables, html.includes("<img") && ISSUES.images].filter((item) => item !== false),
  };
}

export async function readResumeFile(bytes: Uint8Array): Promise<FileText & { type: string }> {
  const type = detectType(bytes);
  if (!type) throw new FileError("Upload a PDF or a Word file (.docx). Older .doc files need to be saved as .docx first.");
  const file = type === PDF ? await readPdf(bytes) : await readDocx(bytes);
  // Postgres can't store null characters.
  const text = file.text.normalize("NFKC").replace(/[\u0000\u200B-\u200D\uFEFF\u00AD]/g, "").trim();
  if (text.replace(/\s/g, "").length < 80) {
    throw new FileError("No text was found. If this is a scan or an image, export your resume from the program you wrote it in.");
  }
  if (text.length > MAX_CHARS) throw new FileError("This file has too much text to be a resume.");
  return { ...file, text, type };
}
