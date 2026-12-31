import "server-only";
import { AlignmentType, BorderStyle, Document, HeadingLevel, LevelFormat, Packer, Paragraph, TabStopType, TextRun } from "docx";
import type { ResumeContent } from "@/lib/validation/resume";
import { layoutResume, styleOf } from "./layout";

const A4 = { width: 11906, height: 16838 };

/** Real headings and lists, no tables or text boxes, so Word and other software read it in order. */
export function resumeToDocx(resume: ResumeContent, template: string): Promise<Buffer> {
  const style = styleOf(template);
  const { name, headline, contact, blocks } = layoutResume(resume);
  const size = Math.round(style.size * 2);
  const color = style.accent.slice(1);
  const margin = style.margin * 20;
  const alignment = style.centred ? AlignmentType.CENTER : AlignmentType.LEFT;
  const rightTab = [{ type: TabStopType.RIGHT, position: A4.width - margin * 2 }];

  const line = (left: string, right: string | undefined, bold: boolean, keepNext: boolean) =>
    left || right
      ? [new Paragraph({ keepNext, tabStops: rightTab, children: [new TextRun({ text: left, bold }), ...(right ? [new TextRun({ text: `\t${right}`, color: "444444" })] : [])] })]
      : [];
  const bullets = (items: string[]) => items.map((text) => new Paragraph({ numbering: { reference: "bullets", level: 0 }, spacing: { after: 30 }, children: [new TextRun(text)] }));

  const children = [
    ...(name ? [new Paragraph({ alignment, heading: HeadingLevel.TITLE, children: [new TextRun({ text: name, bold: true, size: size * 2, color })] })] : []),
    ...[headline, contact].filter(Boolean).map((text) => new Paragraph({ alignment, children: [new TextRun({ text, color: "444444" })] })),
    ...blocks.flatMap((block) => [
      new Paragraph({
        heading: HeadingLevel.HEADING_1, keepNext: true, spacing: { before: 200, after: 80 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 5, color, space: 1 } },
        children: [new TextRun({ text: block.title.toUpperCase(), bold: true, color, size: size + 1 })],
      }),
      ...(block.kind === "text" ? [new Paragraph({ children: [new TextRun(block.text)] })]
        : block.kind === "list" ? bullets(block.items)
        : block.entries.flatMap((entry) => [
            ...line(entry.left, entry.right, true, true),
            ...line(entry.sub ?? "", entry.subRight, false, entry.bullets.length > 0),
            ...bullets(entry.bullets),
            new Paragraph({ spacing: { after: 60 }, children: [] }),
          ])),
    ]),
  ];
  const font = style.serif ? "Cambria" : "Calibri";
  return Packer.toBuffer(new Document({
    title: name ? `${name} – Resume` : "Resume", creator: name || undefined,
    styles: { default: { document: { run: { font, size } }, heading1: { run: { font } }, title: { run: { font } } } },
    numbering: { config: [{ reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 300, hanging: 220 } } } }] }] },
    sections: [{ properties: { page: { size: A4, margin: { top: margin, bottom: margin, left: margin, right: margin } } }, children }],
  }));
}
