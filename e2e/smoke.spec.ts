import { expect, test, type APIRequestContext } from "@playwright/test";

/** The first published project, found through the sitemap (which lists only published ones). */
async function firstProjectPath(request: APIRequestContext): Promise<string> {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const path = sitemap.match(/<loc>[^<]*?(\/projects\/[a-z0-9-]+)<\/loc>/)?.[1];
  expect(path, "the sitemap lists at least one published project").toBeTruthy();
  return path!;
}

test("the home page shows published projects", async ({ page, request }) => {
  const path = await firstProjectPath(request);
  await page.goto(path);
  const title = (await page.locator("h1").first().textContent())?.trim();

  await page.goto("/");
  const projects = page.locator("#projects");
  await expect(projects).toBeVisible();
  await expect(projects.getByText(title!, { exact: true }).first()).toBeAttached();
});

test("a project page renders with its metadata", async ({ page, request }) => {
  const path = await firstProjectPath(request);
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);

  const heading = page.locator("h1").first();
  await expect(heading).toBeVisible();
  const title = (await heading.textContent())!.trim();

  await expect(page).toHaveTitle(new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /\S/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${path}$`));
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", new RegExp(title.slice(0, 20)));
});

test("the contact form sends an inquiry", async ({ page }) => {
  await page.goto("/#contact");
  const form = page.locator("form").filter({ has: page.locator('[name="message"]') });

  await form.locator('[name="name"]').fill("Smoke Test (please ignore)");
  await form.locator('[name="email"]').fill("smoke-test@example.test");
  await form.locator('[name="phone"]').fill("+8801700000000");
  await form.locator('[name="message"]').fill("Automated smoke test of the contact form. Please ignore.");

  // Turnstile (test keys) issues its token a few seconds after the page loads.
  await expect(form.locator("[name=\"cf-turnstile-response\"]")).not.toHaveValue("", { timeout: 30_000 });

  const sent = page.waitForResponse((response) => response.url().endsWith("/api/inquiries") && response.request().method() === "POST");
  await form.getByRole("button", { name: /send message/i }).click();

  expect((await sent).status()).toBe(201);
  await expect(page.getByText("Message Sent!").first()).toBeVisible();
});
