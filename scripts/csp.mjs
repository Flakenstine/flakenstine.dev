// Runs after `next build`. Hashes the inline scripts of every prerendered page,
// so src/proxy.ts can allow exactly those and nothing else.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = ".next/server/app";
const hashes = {};

for (const file of readdirSync(root, { recursive: true })) {
  if (!file.endsWith(".html")) continue;
  const html = readFileSync(path.join(root, file), "utf8");
  const inline = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)]
    // JSON-LD is data, which the policy doesn't apply to.
    .filter(([, attrs]) => !/\ssrc=|application\/ld\+json/.test(attrs))
    .map(([, , code]) => createHash("sha256").update(code).digest("base64"));

  const route = `/${file.replaceAll(path.sep, "/").slice(0, -".html".length)}`;
  hashes[route === "/index" ? "/" : route] = [...new Set(inline)];
}

if (!hashes["/"]?.length || !hashes["/_not-found"]?.length) {
  throw new Error(`No inline scripts found in ${root}. Did its layout change?`);
}

writeFileSync(".next/standalone/csp.json", JSON.stringify(hashes));
console.log(`Hashed the inline scripts of ${Object.keys(hashes).length} pages`);
