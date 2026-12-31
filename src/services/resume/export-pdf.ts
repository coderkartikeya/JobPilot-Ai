import path from "node:path";
import PDFDocument from "pdfkit";
import type { ResumeContent } from "@/lib/validation/resume";
import { layoutResume, styleOf, type Entry } from "./layout";

const font = (name: string) => path.join(process.cwd(), "src/assets/fonts", `${name}.ttf`);
const GREY = "#444444";

/** Plain single-column text, in reading order, so it can be selected, searched and parsed. */
export function resumeToPdf(resume: ResumeContent, template: string): Promise<Buffer> {
  const style = styleOf(template);
  const { size, margin } = style;
  const { name, headline, contact, blocks } = layoutResume(resume);
  const family = style.serif ? "NotoSerif" : "NotoSans";
  const doc = new PDFDocument({ size: "A4", margin, font: font(`${family}-Regular`), info: { Title: `${name} – Resume`.replace(/^ – /, ""), Author: name } });
  doc.registerFont("regular", font(`${family}-Regular`)).registerFont("bold", font(`${family}-Bold`));
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk)).on("end", () => resolve(Buffer.concat(chunks))).on("error", reject);
  });

  const width = doc.page.width - margin * 2;
  const align = style.centred ? "center" as const : "left" as const;
  const write = (text: string, face: "regular" | "bold", fontSize: number, color = "#111111", options: PDFKit.Mixins.TextOptions = {}) =>
    doc.font(face).fontSize(fontSize).fillColor(color).text(text, margin + ((options.indent as number) || 0), doc.y, { width, lineGap: 1.5, ...options, indent: 0 });
  /** Starts a new page rather than leaving a heading alone at the bottom. */
  const room = (height: number) => {
    if (doc.y + height > doc.page.height - margin) doc.addPage();
  };

  function row(left: string, right: string | undefined, face: "regular" | "bold", color: string) {
    if (!left && !right) return;
    const y = doc.y;
    doc.font("regular").fontSize(size - 0.5);
    const rightWidth = right ? Math.min(doc.widthOfString(right) + 2, width * 0.5) : 0;
    write(left || " ", face, size, color, { width: width - rightWidth - (right ? 12 : 0) });
    const after = doc.y;
    if (right) {
      doc.font("regular").fontSize(size - 0.5).fillColor(GREY).text(right, margin + width - rightWidth, y, { width: rightWidth, align: "right", lineGap: 1.5 });
    }
    doc.y = Math.max(after, doc.y);
  }
  function bullet(text: string) {
    const indent = size * 1.2;
    doc.font("regular").fontSize(size);
    room(Math.min(doc.heightOfString(text, { width: width - indent, lineGap: 1.5 }), size * 4));
    const y = doc.y;
    doc.fillColor("#111111").text("•", margin + 2, y, { width: indent, lineBreak: false });
    doc.y = y;
    write(text, "regular", size, "#111111", { indent, width: width - indent });
    doc.y += 1.5;
  }
  function entry(item: Entry) {
    room(size * 5);
    row(item.left, item.right, "bold", "#111111");
    row(item.sub ?? "", item.subRight, "regular", GREY);
    doc.y += 2;
    item.bullets.forEach(bullet);
    doc.y += size * 0.5;
  }

  if (name) write(name, "bold", size * 2, style.accent, { align });
  if (headline) write(headline, "regular", size * 1.15, GREY, { align });
  if (contact) write(contact, "regular", size - 0.5, GREY, { align });
  for (const block of blocks) {
    doc.y += size * 0.7;
    room(size * 6);
    write(block.title.toUpperCase(), "bold", size * 1.05, style.accent);
    doc.moveTo(margin, doc.y + 1).lineTo(margin + width, doc.y + 1).lineWidth(0.6).strokeColor(style.accent).stroke();
    doc.y += 5;
    if (block.kind === "text") write(block.text, "regular", size);
    else if (block.kind === "list") block.items.forEach(bullet);
    else block.entries.forEach(entry);
  }
  doc.end();
  return done;
}

/** Characters the PDF fonts can't draw, such as Chinese or emoji. Word files don't have this limit. */
export function missingGlyphs(resume: ResumeContent): string[] {
  const doc = new PDFDocument({ font: font("NotoSans-Regular") });
  const face = (doc as unknown as { _font: { font: { hasGlyphForCodePoint(code: number): boolean } } })._font.font;
  const used = new Set([...JSON.stringify(resume)].filter((char) => char.codePointAt(0)! > 126));
  doc.end();
  return [...used].filter((char) => !face.hasGlyphForCodePoint(char.codePointAt(0)!));
}
