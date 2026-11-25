import { readFileSync } from "node:fs";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Written by scripts/csp.mjs after the build. Without it, as on a host that
 * doesn't run the standalone server, inline scripts are allowed instead.
 */
function readHashes(): Record<string, string[]> | undefined {
  try {
    const file = path.join(/* turbopackIgnore: true */ process.cwd(), "csp.json");
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return undefined;
  }
}

const hashes = readHashes();

/** Pages are keyed by name, and a tag's name may be encoded in its address. */
function decode(pathname: string) {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

function scriptSources(pathname: string) {
  if (!hashes) return "'unsafe-inline'";
  const page = decode(pathname);
  const own = Object.hasOwn(hashes, page) ? hashes[page] : undefined;
  return (own ?? hashes["/_not-found"]).map((hash) => `'sha256-${hash}'`).join(" ");
}

function policy(pathname: string) {
  return [
    "default-src 'self'",
    `script-src 'self' ${scriptSources(pathname)}`,
    "script-src-attr 'none'",
    "style-src 'self'",
    // Style attributes come in the HTML, from React and next/image.
    "style-src-attr 'unsafe-inline'",
    // Avatars, game art and album covers in the Discord card.
    "img-src 'self' data: https://cdn.discordapp.com https://media.discordapp.net https://i.scdn.co",
    "connect-src 'self' wss://api.lanyard.rest",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  // Development tools need eval and inline styles.
  if (process.env.NODE_ENV === "production") {
    response.headers.set(
      "Content-Security-Policy",
      policy(request.nextUrl.pathname),
    );
  }
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api/|_next/|static/|images/).*)",
      // Prefetches only bring data for a page that already has its policy.
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
