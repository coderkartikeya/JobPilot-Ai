import { describe, expect, it } from "vitest";
import { resumeSchema, type ResumeContent } from "@/lib/validation/resume";
import { toMonth, yearsOfExperience } from "@/services/resume/dates";
import { missingGlyphs, resumeToPdf } from "@/services/resume/export-pdf";
import { resumeToDocx } from "@/services/resume/export-docx";
import { parseResume } from "@/services/resume/parse";
import { detectType, FileError, ISSUES, readResumeFile } from "@/services/resume/read-file";
import PDFDocument from "pdfkit";
import { resumeFixture } from "../resume-fixture";

const bytes = (text: string) => new TextEncoder().encode(text);

describe("export, then read back", () => {
  for (const template of ["classic", "modern", "compact"]) {
    for (const [format, make] of [["PDF", resumeToPdf], ["Word", resumeToDocx]] as const) {
      it(`keeps every section in the ${template} ${format} file`, async () => {
        const file = await readResumeFile(await make(resumeFixture(), template));
        expect(parseResume(file.text, file.links)).toEqual({ content: resumeFixture(), notes: [] });
        expect(file.issues).toEqual([]);
      });
    }
  }
  it("flows a long resume over several pages without losing text", async () => {
    const bullets = Array.from({ length: 40 }, (_, i) => `Point ${i + 1} describes a piece of work in enough words that it wraps onto a second line of the page, as real ones often do.`);
    const resume = resumeFixture({ experience: [{ ...resumeFixture().experience[0]!, bullets }] });
    const file = await readResumeFile(await resumeToPdf(resume, "modern"));
    expect(parseResume(file.text).content.experience[0]!.bullets).toEqual(bullets);
  });
  it("exports an almost empty resume", async () => {
    const empty: ResumeContent = { ...resumeFixture(), summary: "", headline: "", experience: [], projects: [], education: [], skills: [], certifications: [], achievements: [], other: [] };
    expect((await resumeToPdf(empty, "classic")).length).toBeGreaterThan(500);
    expect((await resumeToDocx(empty, "unknown")).length).toBeGreaterThan(500);
  });
  it("knows which characters the PDF can't draw", () => {
    expect(missingGlyphs(resumeFixture({ summary: "Łódź – café" }))).toEqual([]);
    expect(missingGlyphs(resumeFixture({ summary: "中 😀" }))).toEqual(["中", "😀"]);
  });
});

describe("parseResume", () => {
  it("reads a common layout with company first, and no bullets marked", () => {
    const { content } = parseResume(`RAVI KUMAR
ravi@example.test | 9876543210 | linkedin.com/in/ravi-example
Pune, Maharashtra

CAREER OBJECTIVE
To build reliable software.

WORK EXPERIENCE
Example Systems Pvt Ltd\t06/2020 - Present
Senior Software Engineer
• Built billing services in Java
and moved them to Kafka.
Sample Corp, Software Engineer (Mar 2018 to May 2020)
• Wrote APIs.

TECHNICAL SKILLS
Languages: Java, Python
Cloud: AWS (S3, EC2), Docker

ACADEMIC QUALIFICATIONS
B.Tech in Computer Science, Example Institute of Technology, 2014 - 2018
Class XII, Example School, 2014

HOBBIES
Chess`);
    expect(content.contact).toEqual({ name: "RAVI KUMAR", email: "ravi@example.test", phone: "9876543210", location: "Pune, Maharashtra", links: ["linkedin.com/in/ravi-example"] });
    expect(content.summary).toBe("To build reliable software.");
    expect(content.experience).toEqual([
      { title: "Senior Software Engineer", company: "Example Systems Pvt Ltd", location: "", start: "06/2020", end: "Present", bullets: ["Built billing services in Java and moved them to Kafka."] },
      { title: "Software Engineer", company: "Sample Corp", location: "", start: "Mar 2018", end: "May 2020", bullets: ["Wrote APIs."] },
    ]);
    expect(content.skills).toEqual(["Java", "Python", "AWS (S3, EC2)", "Docker"]);
    expect(content.education).toMatchObject([
      { degree: "B.Tech in Computer Science", institution: "Example Institute of Technology", start: "2014", end: "2018" },
      { degree: "Class XII", institution: "Example School", end: "2014" },
    ]);
    expect(content.other).toEqual([{ title: "Hobbies", items: ["Chess"] }]);
  });
  it("leaves what it can't find empty, and says so", () => {
    const { content, notes } = parseResume("Some Person\nI like computers and long walks.");
    expect(content).toMatchObject({ experience: [], education: [], skills: [], contact: { email: "" } });
    expect(notes[0]).toContain("an email address, any experience or projects, education, a skills section");
  });
  it("always fits the form's limits", () => {
    const { content } = parseResume(`${"N".repeat(500)}\nSKILLS\n${Array.from({ length: 400 }, (_, i) => `skill${i}`).join(", ")}\nPROJECTS\n${"• long ".repeat(500)}`);
    expect(resumeSchema.safeParse(content).success).toBe(true);
    expect(content.skills).toHaveLength(150);
  });
});

describe("readResumeFile", () => {
  it("goes by content, not by name", async () => {
    expect(detectType(bytes("%PDF-1.7"))).toBe("application/pdf");
    expect(detectType(bytes("PK\x03\x04 xl/workbook.xml"))).toBeNull();
    await expect(readResumeFile(bytes("<html></html>"))).rejects.toThrow(FileError);
  });
  it("explains damaged files and files without text", async () => {
    await expect(readResumeFile(bytes("%PDF-1.7 broken"))).rejects.toThrow("couldn't be opened");
    await expect(readResumeFile(bytes("PK\x03\x04word/document.xml"))).rejects.toThrow("couldn't be opened");
    await expect(readResumeFile(await resumeToPdf({ ...resumeFixture(), ...Object.fromEntries(["experience", "projects", "education", "skills", "certifications", "achievements", "other"].map((key) => [key, []])), summary: "" }, "classic").then(async () => blankPdf()))).rejects.toThrow("No text was found");
  });
  it("reads two columns one after the other, and warns about them", async () => {
    const file = await readResumeFile(await twoColumnPdf());
    expect(file.issues).toEqual([ISSUES.columns]);
    expect(file.text.indexOf("Left line 12")).toBeLessThan(file.text.indexOf("Right line 1 "));
  });
});

function draw(fill: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
  const doc = new PDFDocument();
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve) => doc.on("data", (chunk: Buffer) => chunks.push(chunk)).on("end", () => resolve(Buffer.concat(chunks))));
  fill(doc);
  doc.end();
  return done;
}
const blankPdf = () => draw((doc) => doc.rect(10, 10, 100, 100).stroke());
const twoColumnPdf = () => draw((doc) => {
  for (let i = 1; i <= 12; i++) {
    doc.fontSize(9).text(`Left line ${i} about some earlier work`, 40, 60 + i * 20, { lineBreak: false });
    doc.text(`Right line ${i} about another subject`, 330, 60 + i * 20, { lineBreak: false });
  }
});

describe("yearsOfExperience", () => {
  const now = new Date(2026, 5, 15);
  it("counts overlapping jobs once", () => {
    expect(yearsOfExperience([{ start: "Jan 2022", end: "Dec 2023" }, { start: "Jul 2023", end: "Jun 2024" }], now)).toBe(2.5);
  });
  it("reads the usual ways of writing dates, and none when there are none", () => {
    expect(yearsOfExperience([{ start: "06/2025", end: "Present" }], now)).toBe(1.1);
    expect(yearsOfExperience([{ start: "2020", end: "2021" }], now)).toBe(2);
    expect(yearsOfExperience([{ start: "", end: "2021" }], now)).toBeNull();
    expect(toMonth("someday", now)).toBeNull();
  });
});
