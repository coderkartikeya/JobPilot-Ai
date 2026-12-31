import { expect, test } from "@playwright/test";
import { profileSchema } from "@/lib/validation/profile";
import { adminClient, createUser, deleteUser, PASSWORD } from "../local-stack";
import { profileFixture } from "../profile-fixture";
import { logIn } from "./helpers";

const db = adminClient();
const tag = `Zq${crypto.randomUUID().slice(0, 8)}`;
let user: Awaited<ReturnType<typeof createUser>>;
let sourceId: string;

test.beforeAll(async () => {
  user = await createUser("jobs");
  const saved = await user.client.rpc("save_profile", { payload: profileSchema.parse(profileFixture()) });
  if (saved.error) throw saved.error;
  const source = await db.from("job_sources").insert({ kind: "lever", identifier: tag, name: tag, enabled: false }).select("id").single();
  if (source.error) throw source.error;
  sourceId = source.data.id;
  const { error } = await db.from("jobs").insert(
    Array.from({ length: 23 }, (_, i) => ({
      source_id: sourceId, source_name: "lever" as const, external_job_id: `${i}`, company: tag, dedupe_key: `${tag}${i}`, content_hash: "h",
      title: i === 0 ? `${tag} React Lead` : `${tag} Role ${i}`, description: "About the role\n• Build things",
      application_url: `https://example.test/${tag}/${i}`, posted_at: new Date(Date.now() - i * 3_600_000).toISOString(),
      required_skills: i === 0 ? ["React", "C++"] : [], location: i === 0 ? "Bangalore, India" : "Berlin, Germany",
      work_mode: i === 0 ? ("remote" as const) : i === 1 ? ("onsite" as const) : null,
    })),
  );
  if (error) throw error;
});
test.afterAll(async () => {
  await db.from("jobs").delete().eq("company", tag);
  await db.from("job_sources").delete().eq("id", sourceId);
  await deleteUser(user.id);
});
test.beforeEach(async ({ page }) => {
  await logIn(page, user.email, PASSWORD);
  await page.waitForURL("**/dashboard");
});

test("search, filter, page, open and save a job", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/dashboard/jobs");
  await page.getByRole("searchbox", { name: "Search jobs" }).fill(tag);
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("23 jobs")).toBeVisible();
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(3);

  // One on-site job is excluded; jobs that don't state a mode stay until strict is on.
  await page.getByLabel("Remote").check();
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("22 jobs")).toBeVisible();
  await page.getByLabel(/Hide jobs that don't state/).check();
  await page.getByLabel("Location").fill("Bengaluru");
  await page.getByRole("textbox", { name: "Skills" }).fill("react.js, cpp");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("1 job", { exact: true })).toBeVisible();

  const apply = page.getByRole("link", { name: /Apply for/ });
  await expect(apply).toHaveAttribute("href", `https://example.test/${tag}/0`);
  await expect(apply).toHaveAttribute("target", "_blank");
  await page.getByRole("button", { name: /^Save / }).click();
  await expect(page.getByRole("button", { name: /^Remove / })).toBeVisible();
  await page.getByRole("link", { name: `${tag} React Lead`, exact: true }).click();
  await expect(page.getByRole("heading", { name: "About the role" })).toBeVisible();
  await page.getByRole("link", { name: "Saved Jobs" }).click();
  await page.waitForURL("**/dashboard/saved");
  await expect(page.getByRole("heading", { name: "Saved jobs", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: `${tag} React Lead` })).toBeVisible();
  await page.getByRole("button", { name: /^Remove / }).click();
  await expect(page.getByText("No saved jobs yet")).toBeVisible();
  expect(errors).toEqual([]);
});

test("odd search input never breaks the page", async ({ page }) => {
  for (const query of [`q=${encodeURIComponent(`"')(,&|!:* \\`)}`, `location=${encodeURIComponent('a",b)*%\\')}`, `skills=${encodeURIComponent('x"},{y')}`, "page=4999", "sort=salary", "view=closing"]) {
    const response = await page.goto(`/dashboard/jobs?${query}`);
    expect(response!.status(), query).toBe(200);
    await expect(page.getByText(/\d jobs?\b|No jobs match|Nothing closing/).first(), query).toBeVisible();
    await expect(page.getByText("didn't load"), query).toHaveCount(0);
  }
});

test("add a job by hand, then delete it", async ({ page }) => {
  await page.goto("/dashboard/jobs/new");
  await page.getByLabel("Link to the job").fill("javascript:alert(1)");
  await page.getByLabel("Job title").fill(`${tag} Manual`);
  await page.getByLabel("Company").fill("Handmade");
  await page.getByLabel(/Job description/).fill("Requirements\n• 3+ years of experience with React");
  await page.getByRole("button", { name: "Add job" }).click();
  await expect(page.getByText("Enter a full link")).toBeVisible();
  await expect(page.getByLabel("Job title")).toHaveValue(`${tag} Manual`);
  await page.getByLabel("Link to the job").fill(`https://example.test/${tag}/manual`);
  await page.getByRole("button", { name: "Add job" }).click();
  await expect(page.getByRole("heading", { name: `${tag} Manual` })).toBeVisible();
  await expect(page.getByText("3+ years", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: /^React$/ }).first()).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete this job" }).click();
  await expect(page).toHaveURL(/\/dashboard\/jobs$/);
});

test("sources are read-only unless you are the owner", async ({ page }) => {
  await page.goto("/dashboard/settings/sources");
  await expect(page.getByText(tag)).toBeVisible();
  await expect(page.getByText("Needs partner access")).toHaveCount(2);
  await expect(page.getByLabel("Job board link")).toHaveCount(0);
  await expect(page.getByRole("switch")).toHaveCount(0);
});
