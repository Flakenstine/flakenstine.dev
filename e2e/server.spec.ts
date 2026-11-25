import { expect, test } from "./test";

test("the policy allows no inline scripts of its own making", async ({ page, problems }) => {
  const response = await page.goto("/");
  const policy = response!.headers()["content-security-policy"];
  const scripts = /script-src ([^;]+)/.exec(policy)![1];
  expect(scripts).toContain("'sha256-");
  expect(scripts).not.toContain("unsafe");

  const ran = await page.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "window.injected = true";
    document.body.append(script);
    return "injected" in window;
  });
  expect(ran).toBe(false);
  // Refusing it is reported, which is the point.
  expect(problems.join()).toContain("Content Security Policy");
  problems.length = 0;
});

test("security headers are sent", async ({ request }) => {
  for (const path of ["/", "/blog", "/api/contact", "/icon.png"]) {
    const headers = (await request.get(path)).headers();
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    expect(headers["x-powered-by"], path).toBeUndefined();
  }
});

test("old posts redirect", async ({ request }) => {
  const get = (path: string) => request.get(path, { maxRedirects: 0 });
  const hello = await get("/blog/hello-world");
  expect(hello.status()).toBe(308);
  expect(hello.headers().location).toBe("/blog/hello-world-again");
  expect((await get("/blog/my-journey-bazzite")).headers().location).toBe("/blog");
});

test.describe("the contact endpoint", () => {
  const send = { name: "Ada", email: "ada@example.com", message: "Hello there" };

  test("is healthy when mail is configured", async ({ request }) => {
    expect((await request.get("/api/contact")).status()).toBe(204);
  });

  test("turns away bad input and bots", async ({ request }) => {
    const headers = { "cf-connecting-ip": "203.0.113.1" };
    const post = (data: object) => request.post("/api/contact", { headers, data });
    expect((await post({})).status()).toBe(400);
    expect((await post({ ...send, email: "nope" })).status()).toBe(400);
    expect((await post({ ...send, website: "spam" })).status()).toBe(400);
  });

  test("limits how often one client can write", async ({ request }) => {
    const headers = { "cf-connecting-ip": `198.51.100.${test.info().retry + 1}` };
    const post = () => request.post("/api/contact", { headers, data: {} });
    for (let i = 0; i < 5; i++) expect((await post()).status()).toBe(400);
    const limited = await post();
    expect(limited.status()).toBe(429);
    expect(Number(limited.headers()["retry-after"])).toBeGreaterThan(0);
  });
});
