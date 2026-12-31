import { expect, test } from "@playwright/test";
import { createUser, deleteUser, PASSWORD, uniqueEmail, adminClient } from "../local-stack";
import { emailLink, logIn } from "./helpers";

test("sign up, confirm by email, onboard, edit settings, log out", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  const email = uniqueEmail("e2e");

  await page.goto("/");
  await page.getByRole("link", { name: "Sign up" }).click();
  await page.getByLabel("Full name").fill("Asha Rao");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Password/).fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 8 characters")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue(email);
  await page.getByLabel(/Password/).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toContainText("confirmation link");

  await page.goto(await emailLink(email, /Confirm/));
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByLabel("Contact email")).toHaveValue(email);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/onboarding$/);

  await page.getByLabel("Years of experience").fill("abc");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter a number from 0 to 60")).toBeVisible();
  await page.getByLabel("Years of experience").fill("2");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "The job you want" })).toBeFocused();
  // Left as typed text, without pressing Enter: it must still be saved.
  await page.getByLabel("Job titles you want").fill("Frontend Engineer");
  await page.getByLabel("Remote").check();
  await page.getByLabel("Full-time").check();
  await page.getByRole("button", { name: "Continue" }).click();

  await page.getByLabel("Technical skills").fill("React, TypeScript, k8s,");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Finish setup" }).click();

  await expect(page.getByRole("heading", { name: "Welcome, Asha" })).toBeVisible();
  await expect(page.getByText("Frontend Engineer")).toBeVisible();
  await expect(page.getByText("k8s")).toBeVisible();

  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Current job title").fill("Developer");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Current job title")).toHaveValue("Developer");

  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/dashboard/settings");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard%2Fsettings$/);
  expect(errors).toEqual([]);

  const { data } = await adminClient().from("profiles").select("id").eq("contact_email", email).single();
  if (data) await deleteUser(data.id);
});

test("reset a forgotten password", async ({ page }) => {
  const user = await createUser("reset");
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(user.email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("reset link");

  const link = await emailLink(user.email, /Reset/);
  await page.goto(link);
  await expect(page).toHaveURL(/\/reset-password$/);
  await page.getByLabel(/^New password/).fill("a-brand-new-password");
  await page.getByLabel("Repeat new password").fill("a-brand-new-password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await logIn(page, user.email, PASSWORD);
  await expect(page.getByText("That email and password don't match.")).toBeVisible();
  await logIn(page, user.email, "a-brand-new-password");
  await expect(page).toHaveURL(/\/onboarding$/);

  // The link works once.
  await page.context().clearCookies();
  await page.goto(link);
  await expect(page.getByText("That link has expired or was already used")).toBeVisible();
  await deleteUser(user.id);
});

test("guards routes and hides Google when it is not configured", async ({ page, request }) => {
  await page.goto("/login?next=https://evil.example");
  await expect(page.locator('input[name="next"]').first()).toHaveValue("/dashboard");
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
  for (const path of ["/dashboard", "/onboarding", "/reset-password"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    expect(response.headers().location, path).toContain("/login?next=");
  }
});
