import "server-only";
import { safeGet } from "./safe-url";

export async function fetchSite(input: string) {
  const start = await safeGet(input);
  const api = new URL("https://api.context.dev/v1/web/scrape/html");
  api.searchParams.set("url", start.url);
  api.searchParams.set("maxAgeMs", "0");
  const res = await fetch(api, { headers: { Authorization: `Bearer ${process.env.CONTEXT_DEV_API_KEY}` }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`Context.dev failed: ${res.status}`);
  const { html } = (await res.json()) as { html: string };
  const found = [...html.matchAll(/<script[^>]*\ssrc=["']([^"']+)["']/gi)].map((m) => new URL(m[1].replace(/&amp;/g, "&"), start.url).href);
  const urls = [...new Set(found)].slice(0, 15);
  const results = await Promise.allSettled(urls.map((u) => safeGet(u)));
  const scripts = results.flatMap((r) => (r.status === "fulfilled" && r.value.status === 200 ? [r.value] : []));
  return { url: start.url, headers: start.headers, html, scripts, failedScripts: urls.length - scripts.length };
}
