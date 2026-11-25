import { expect, test } from "./test";

test("every page in the sitemap loads cleanly", async ({ page, request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => new URL(url).pathname,
  );
  expect(paths.length).toBeGreaterThan(3);

  for (const path of paths) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await expect(page.locator("main h1"), path).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
  }
});

test("the head is drawn", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".glyph-stage")).toHaveAttribute("data-ready", "true");
});

test("a missing page is a 404 that works", async ({ page, problems }) => {
  for (const path of ["/nope", "/blog/nope", "/blog/tags/nope"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    await expect(page.locator(".glyph-stage"), path).toHaveAttribute("data-ready", "true");
  }
  // The browser reports the 404s themselves.
  expect(problems.filter((problem) => !problem.includes("404"))).toEqual([]);
  problems.length = 0;
});
