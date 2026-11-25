import { expect, test } from "./test";

test("the command palette finds a post", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Search and commands" }).click();
  await page.getByRole("combobox").fill("hello world");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/blog\/hello-world-again$/);
  await expect(page.locator("article")).toBeVisible();
});

test("a post's contents link to its headings", async ({ page }) => {
  await page.goto("/blog/hello-world-again");
  const links = page.getByRole("navigation", { name: "In this post" }).getByRole("link");
  const ids = await page.locator("article h2").evaluateAll((all) => all.map((el) => `#${el.id}`));
  expect(ids.length).toBeGreaterThan(1);
  expect(await links.evaluateAll((all) => all.map((el) => el.getAttribute("href")))).toEqual(ids);
});

test("the tool pad follows the arrow keys", async ({ page }) => {
  await page.goto("/");
  const keys = page.locator(".pad-key");
  await expect(keys.and(page.locator('[tabindex="0"]'))).toHaveCount(1);
  await keys.first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(keys.nth(5)).toBeFocused();
  await expect(page.locator(".pad-screen")).toContainText("06/15");
});

test("the phosphor is remembered", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "Amber" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-phosphor", "amber");
});

test("a string rings when it is crossed", async ({ page }) => {
  await page.goto("/blog");
  const strand = page.locator(".site-header .strand");
  const box = (await strand.boundingBox())!;
  const line = box.y + box.height / 2;
  // Until the page is live, crossing it does nothing.
  await expect(async () => {
    await page.mouse.move(600, line - 30);
    await page.mouse.move(610, line + 30);
    expect(
      await strand.evaluate((el) => Number(el.style.getPropertyValue("--ring"))),
    ).toBeGreaterThan(0);
  }).toPass();
});

test("Discord shows what is going on", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".now-line")).toHaveText("playing World of Warcraft");
});

test.describe("the contact form", () => {
  test("explains what is missing", async ({ page }) => {
    await page.goto("/#chat");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Enter your name.")).toBeVisible();
    await expect(page.getByText("Enter your email address.")).toBeVisible();
    await expect(page.getByText("Enter a message.")).toBeVisible();
  });

  test("sends a message", async ({ page }) => {
    let sent: unknown;
    await page.route("/api/contact", async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({ json: { message: "Email sent successfully!" } });
    });
    await page.goto("/#chat");
    await page.getByLabel("Name").fill("Ada");
    await page.getByLabel("Email").fill("ada@example.com");
    await page.getByLabel("Message").fill("Hello from a test");
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Message sent")).toBeVisible();
    await expect(page.getByLabel("Name")).toHaveValue("");
    expect(sent).toEqual({
      name: "Ada",
      email: "ada@example.com",
      message: "Hello from a test",
      website: "",
    });
  });
});
