import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { profileSchema } from "@/lib/validation/profile";
import { resumeToPdf } from "@/services/resume/export-pdf";
import { parseResume } from "@/services/resume/parse";
import { readResumeFile } from "@/services/resume/read-file";
import { adminClient, createUser, deleteUser, PASSWORD } from "../local-stack";
import { profileFixture } from "../profile-fixture";
import { resumeFixture } from "../resume-fixture";
import { logIn } from "./helpers";

const db = adminClient();
const company = `Rx${crypto.randomUUID().slice(0, 8)}`;
let user: Awaited<ReturnType<typeof createUser>>;
let other: typeof user;
let jobId: string;

test.beforeAll(async () => {
  [user, other] = await Promise.all([createUser("studio"), createUser("studio-other")]);
  for (const person of [user, other]) {
    const saved = await person.client.rpc("save_profile", { payload: profileSchema.parse(profileFixture()) });
    if (saved.error) throw saved.error;
  }
  const { data, error } = await db.from("jobs").insert({
    source_name: "lever", external_job_id: company, title: "Frontend Engineer", company, dedupe_key: company, content_hash: "h",
    required_skills: ["GraphQL", "Kafka", "React"], description: "Requirements\n• Bachelor's degree\n• 2+ years of experience with React", application_url: `https://example.test/${company}`,
  }).select("id").single();
  if (error) throw error;
  jobId = data.id;
});
test.afterAll(async () => {
  await db.from("jobs").delete().eq("company", company);
  const files = await db.storage.from("resumes").list(user.id);
  if (files.data?.length) await db.storage.from("resumes").remove(files.data.map((file) => `${user.id}/${file.name}`));
  await Promise.all([deleteUser(user.id), deleteUser(other.id)]);
});

test("upload, edit, tailor, download, check and delete a resume", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await logIn(page, user.email, PASSWORD);
  await page.waitForURL("**/dashboard");

  await page.getByRole("link", { name: "Resume Studio" }).click();
  await page.waitForURL("**/dashboard/resume");
  await page.getByLabel("Your resume").setInputFiles({ name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") });
  await page.getByRole("button", { name: "Upload" }).click();
  await expect(page.getByText("Upload a PDF or a Word file (.docx).")).toBeVisible();
  await page.getByLabel("Your resume").setInputFiles({ name: "asha.pdf", mimeType: "application/pdf", buffer: await resumeToPdf(resumeFixture(), "classic") });
  await page.getByRole("button", { name: "Upload" }).click();

  // Edit and save. The save button is off until something changes.
  await expect(page.getByLabel("Headline")).toHaveValue("Frontend Developer", { timeout: 20_000 });
  await expect(page.getByLabel("Company").first()).toHaveValue("Acme Pay");
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
  await page.getByLabel("Headline").fill("Frontend Engineer");
  await expect(page.getByText("Save to download")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved as a new version")).toBeVisible();
  await expect(page.getByRole("link", { name: "Version 2" })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Headline")).toHaveValue("Frontend Engineer");

  // An earlier version can be brought back.
  await page.getByRole("link", { name: "Version 1" }).click();
  await page.waitForURL(/resume\/[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "Use this version" }).click();
  await page.waitForURL("**/dashboard/resume");
  await expect(page.getByRole("link", { name: "Version 3" })).toBeVisible();

  // The test server names a model that isn't installed, so this is tailoring without AI.
  await page.goto(`/dashboard/jobs/${jobId}`);
  await page.getByRole("button", { name: "Tailor my resume" }).click();
  await page.waitForURL(/resume\/[0-9a-f-]{36}$/, { timeout: 40_000 });
  const copy = page.url();
  const preview = page.getByRole("article", { name: "Resume preview" });
  await expect(preview).toContainText("React, GraphQL, JavaScript");
  await expect(preview).not.toContainText("Kafka");
  await expect(page.getByText("The job asks for Kafka. If you've used it, add where. If not, leave it out.")).toBeVisible();
  await expect(page.getByText("so your wording wasn't changed")).toBeVisible();

  const downloads: [string, string][] = [["PDF", "pdf"], ["Word", "docx"]];
  for (const [name, extension] of downloads) {
    const waiting = page.waitForEvent("download");
    await page.getByRole("link", { name, exact: true }).click();
    const file = await waiting;
    expect(file.suggestedFilename()).toBe(`Asha-Rao-Resume-Frontend-Engineer-${company}.${extension}`);
    const { text, links } = await readResumeFile(await readFile(await file.path()));
    const { content } = parseResume(text, links);
    expect(content.projects.map((project) => project.name)).toEqual(["Budget Board", "Trail Map"]);
    expect(content.experience).toHaveLength(2);
  }

  await page.getByRole("link", { name: "Check ATS fit" }).click();
  await page.waitForURL("**/dashboard/ats?**");
  await expect(page.getByRole("heading", { name: `out of 100 for Frontend Engineer, ${company}` })).toBeVisible();
  await expect(page.getByText("Missing required skills: Kafka.")).toBeVisible();
  await page.getByLabel("Job", { exact: true }).selectOption("");
  await page.getByRole("button", { name: "Check my resume" }).click();
  await expect(page.getByText("Choose a job, or paste a description of at least 100 characters")).toBeVisible();
  await page.getByLabel("Job title").fill("Backend Developer");
  await page.getByLabel("Job description").fill(`Requirements\n- Experience with Kubernetes, PostgreSQL and Python\n- 3+ years of experience\n${"More about the role. ".repeat(6)}`);
  await page.getByRole("button", { name: "Check my resume" }).click();
  await expect(page.getByText("Missing required skills: Kubernetes.")).toBeVisible();

  // Matching now reads the resume.
  await page.goto(`/dashboard/jobs/${jobId}`);
  const analyze = page.getByRole("button", { name: "Analyze" });
  if (await analyze.isVisible()) await analyze.click();
  await expect(page.getByText("Your projects use GraphQL, React.")).toBeVisible({ timeout: 40_000 });

  // Nobody else can open the copy or its file.
  const stranger = await (await browser.newContext()).newPage();
  await logIn(stranger, other.email, PASSWORD);
  await stranger.waitForURL("**/dashboard");
  expect((await stranger.request.get(`${copy}/download?format=pdf`)).status()).toBe(404);
  await stranger.goto(copy);
  await expect(stranger.getByRole("heading", { name: `Frontend Engineer, ${company}` })).toHaveCount(0);

  await page.goto("/dashboard/resume");
  await page.getByRole("button", { name: "Delete my resume" }).click();
  await page.getByRole("button", { name: "Delete the file and every version" }).click();
  await expect(page.getByRole("heading", { name: "Add your resume" })).toBeVisible();
  expect((await db.storage.from("resumes").list(user.id)).data).toEqual([]);
  expect((await db.from("resume_versions").select("id").eq("user_id", user.id)).data).toEqual([]);
  expect(errors).toEqual([]);
});
