import { expect, type Page } from "@playwright/test";
import { BASE_URL } from "../../playwright.config";
import { stack } from "../local-stack";

/** Waits for the newest email to an address and returns the link inside it. */
export async function emailLink(to: string, subject: RegExp): Promise<string> {
  let link = "";
  await expect(async () => {
    const search = await fetch(`${stack.mailUrl}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const { messages } = (await search.json()) as { messages: { ID: string; Subject: string }[] };
    const message = messages.find((item) => subject.test(item.Subject));
    expect(message).toBeTruthy();
    const body = (await (await fetch(`${stack.mailUrl}/api/v1/message/${message!.ID}`)).json()) as { HTML: string };
    link = /href="([^"]+)"/.exec(body.HTML)![1]!.replaceAll("&amp;", "&").replace("http://localhost:3000", BASE_URL);
  }).toPass({ timeout: 15_000 });
  return link;
}

export async function logIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}
