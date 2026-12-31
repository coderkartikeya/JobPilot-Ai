import { expect, test } from "@playwright/test";
import { profileSchema } from "@/lib/validation/profile";
import { adminClient, createUser, deleteUser, PASSWORD } from "../local-stack";
import { profileFixture } from "../profile-fixture";
import { logIn } from "./helpers";

const db = adminClient();
const tag = `Mx${crypto.randomUUID().slice(0, 8)}`;
let user: Awaited<ReturnType<typeof createUser>>;

test.beforeAll(async () => {
  user = await createUser("matching");
  // A skill and title no real posting has, so this test's own job is always the best one.
  const payload = profileSchema.parse(profileFixture({ jobTitles: [`${tag} Engineer`], skills: ["React", "k8s", "Kafka", "Redis"] }));
  const saved = await user.client.rpc("save_profile", { payload });
  if (saved.error) throw saved.error;
  const job = (title: string, required_skills: string[], n: number) => ({
    source_name: "lever" as const, external_job_id: `${tag}${n}`, title, company: tag, dedupe_key: `${tag}${n}`, content_hash: "h", required_skills,
    description: "What you'll do\n• Build things", application_url: `https://example.test/${tag}/${n}`, posted_at: new Date(Date.now() - n * 1000).toISOString(),
    location: "Bengaluru, India", country: "IN", work_mode: "remote" as const, experience_min_years: 2,
  });
  const { error } = await db.from("jobs").insert([
    job(`${tag} Account Executive`, [], 0), job(`${tag} Engineer Partial`, ["React", "Go", "Rust", "Scala"], 1),
    job(`${tag} Engineer Best`, ["React", "Kubernetes", "Kafka", "Redis"], 2),
  ]);
  if (error) throw error;
});
test.afterAll(async () => {
  await db.from("jobs").delete().eq("company", tag);
  await deleteUser(user.id);
});

test("score jobs, see why, sort by match and change the weights", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await logIn(page, user.email, PASSWORD);
  await page.waitForURL("**/dashboard");
  await page.getByRole("link", { name: "Recommended Jobs" }).click();
  await page.waitForURL("**/dashboard/recommended");
  await page.getByRole("button", { name: "Score my jobs" }).click();

  // No worker runs in tests, so this also covers scoring without one.
  const best = page.getByRole("article").filter({ hasText: `${tag} Engineer Best` });
  await expect(best).toBeVisible({ timeout: 40_000 });
  await expect(page.getByText("Updating your scores")).toHaveCount(0, { timeout: 40_000 });
  await expect(best).toContainText(/\d+% match/);
  await expect(page.getByRole("article").filter({ hasText: "Account Executive" })).toHaveCount(0);

  await best.getByRole("button", { name: /^Analyze/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("list", { name: "Required, and in your profile" })).toContainText("Kubernetes");
  await expect(sheet.getByText("Not used yet: your profile has no project details.")).toBeVisible();
  await expect(sheet.getByText("You have 4 of 4 required skills.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);

  await page.goto(`/dashboard/jobs?q=${tag}&sort=match`);
  await expect(page.getByRole("article")).toHaveCount(3);
  await expect(page.getByRole("article").nth(0)).toContainText("Engineer Best");
  await expect(page.getByRole("article").nth(1)).toContainText("Engineer Partial");
  await expect(page.getByRole("article").nth(2)).toContainText("Not scored");

  await page.getByRole("link", { name: `${tag} Engineer Partial`, exact: true }).click();
  await expect(page.getByRole("heading", { name: "How you match" })).toBeVisible();
  await expect(page.getByText("Required skills not in your profile: Go, Rust, Scala.")).toBeVisible();
  const partialUrl = page.url();

  await page.goto("/dashboard/settings");
  await page.getByLabel("Technical skills (%)").fill("100");
  await page.getByRole("button", { name: "Save weights" }).click();
  await expect(page.getByText("The weights must add up to 100")).toBeVisible();
  for (const label of ["Experience (%)", "Role and responsibilities (%)", "Projects (%)", "Location and work preferences (%)"]) await page.getByLabel(label).fill("0");
  await page.getByRole("button", { name: "Save weights" }).click();
  await expect(page.getByText("Weights saved")).toBeVisible();
  await expect(async () => {
    await page.goto(partialUrl);
    await expect(page.getByText("25%, 100% of the score")).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 40_000 });
  expect(errors).toEqual([]);
});
