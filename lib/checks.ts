import "server-only";
import dns from "node:dns/promises";
import { parse } from "tldts";
import { safeGet } from "./safe-url";

export type Finding = { check: string; severity: "critical" | "high" | "medium" | "low"; title: string; where: string; why: string; fix: string };
type File = { url: string; body: string };

const PATTERNS: [string, RegExp, Finding["severity"]][] = [
  ["a Stripe secret key", /\b[sr]k_live_[A-Za-z0-9]{20,}/g, "critical"],
  ["an OpenAI or Anthropic key", /\bsk-(?:proj|ant)-[A-Za-z0-9_-]{40,}/g, "critical"],
  ["a Supabase secret key", /\bsb_secret_[A-Za-z0-9_-]{20,}/g, "critical"],
  ["a GitHub token", /\bghp_[A-Za-z0-9]{36}/g, "critical"],
  ["a SendGrid key", /\bSG\.[\w-]{22}\.[\w-]{43}/g, "critical"],
  ["a private key", /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----(?:\\n|\s)+[A-Za-z0-9+/]{40,}/g, "critical"],
  ["an AWS access key ID", /\bAKIA[0-9A-Z]{16}\b/g, "high"],
  ["a Supabase service_role key", /\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g, "critical"],
];

const isServiceRole = (jwt: string) => {
  try { return JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString()).role === "service_role"; }
  catch { return false; }
};

export function secrets(files: File[]): Finding[] {
  const found = new Map<string, Finding>();
  for (const f of files) for (const [name, re, severity] of PATTERNS) for (const [m] of f.body.matchAll(re)) {
    if (m.startsWith("eyJ") && !isServiceRole(m)) continue;
    const shown = m.startsWith("-----") ? "private key block" : `${m.slice(0, 8)}…${m.slice(-4)}`;
    found.set(m, { check: "secrets", severity, title: `Your public code includes what looks like ${name}`,
      where: `${f.url} (${shown})`, why: "Anyone who opens your site can copy it and may be able to use your account.",
      fix: "Revoke and replace this key now. Then move it to a server-only environment variable and call the service from your server." });
  }
  return [...found.values()];
}

export async function mail(host: string): Promise<Finding[]> {
  const info = parse(host, { allowPrivateDomains: true });
  if (info.isPrivate || !info.domain) return [];
  const domain = info.domain;
  const txt = async (name: string) => {
    try { return (await dns.resolveTxt(name)).map((p) => p.join("")); }
    catch (e) {
      if (["ENOTFOUND", "ENODATA"].includes((e as NodeJS.ErrnoException).code ?? "")) return [];
      throw e;
    }
  };
  const spf = (await txt(domain)).find((r) => r.startsWith("v=spf1"));
  const dmarc = (await txt(`_dmarc.${domain}`)).find((r) => r.startsWith("v=DMARC1"));
  const out: Finding[] = [];
  const add = (severity: Finding["severity"], title: string, fix: string) => out.push({ check: "mail", severity, title,
    where: `DNS records for ${domain}`, why: "It is easier for someone to send email pretending to be you.", fix });
  if (!dmarc) add("high", "Your domain has no DMARC record", `Add a TXT record at _dmarc.${domain}: v=DMARC1; p=none; rua=mailto:you@${domain}. Review the reports, then move to p=quarantine.`);
  else if (/;\s*p\s*=\s*none/i.test(dmarc)) add("medium", "Your DMARC policy only monitors", "Once your real mail passes, change p=none to p=quarantine.");
  if (!spf) add("medium", "Your domain has no SPF record", "Add the SPF TXT record from your email provider. If you never send mail, use: v=spf1 -all");
  else if (spf.includes("+all")) add("high", "Your SPF record allows anyone to send", "Replace +all with ~all or -all.");
  return out;
}

export async function blocklist(url: string): Promise<Finding[]> {
  const host = new URL(url).hostname;
  const ask = async (server: string) => {
    const r = new dns.Resolver({ timeout: 5000 });
    r.setServers([server]);
    try { return await r.resolve4(host); }
    catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOTFOUND") return []; throw e; }
  };
  const [normal, cloudflare, quad9] = await Promise.all([ask("1.1.1.1"), ask("1.1.1.2"), ask("9.9.9.9")]);
  const by = [cloudflare.includes("0.0.0.0") && "Cloudflare", normal.length > 0 && !quad9.length && "Quad9"].filter(Boolean);
  const key = process.env.WEBRISK_API_KEY;
  if (key) {
    const q = new URLSearchParams({ uri: url, key });
    for (const t of ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"]) q.append("threatTypes", t);
    const res = await fetch("https://webrisk.googleapis.com/v1/uris:search?" + q);
    if (!res.ok) throw new Error("Web Risk failed");
    if ((await res.json()).threat) by.push("Google");
  }
  return by.length ? [{ check: "blocklist", severity: "critical", title: "Your domain is blocked as a threat by " + by.join(", "),
    where: host, why: "Some visitors cannot reach your site.", fix: "Remove malicious content, then ask each listed provider to review your domain." }] : [];
}

// Only run these after ownership is verified. File contents are never saved.
export async function exposedFiles(base: string): Promise<Finding[]> {
  const tests: [string, RegExp][] = [["/.env", /^(?!\s*<)[\s\S]*^[A-Z][A-Z0-9_]{2,}=.+/m], ["/.git/HEAD", /^ref: refs\//], ["/.git/config", /^\s*\[core\]/]];
  const out: Finding[] = [];
  for (const [path, looksReal] of tests) {
    const r = await safeGet(new URL(path, base).href);
    if (r.status === 200 && looksReal.test(r.body)) out.push({ check: "files", severity: "critical", title: `${path} can be downloaded by anyone`,
      where: new URL(path, base).href, why: "It can reveal keys or your source code.", fix: "Block the file on your host, redeploy, and replace any keys it contained." });
  }
  return out;
}

export async function adminPages(base: string): Promise<Finding[]> {
  const missing = await safeGet(new URL("/no-such-page-8fk2q", base).href);
  const out: Finding[] = [];
  for (const path of ["/admin", "/wp-admin", "/administrator", "/studio", "/editor"]) {
    const url = new URL(path, base).href;
    const r = await safeGet(url);
    if (r.status === 200 && new URL(r.url).pathname.replace(/\/$/, "") === path && r.body !== missing.body &&
      !/type=["']password/i.test(r.body) && /<title>[^<]*(admin|dashboard|studio|editor)/i.test(r.body))
      out.push({ check: "admin", severity: "medium", title: `An admin or editor page may load without login: ${path}`, where: url,
        why: "Strangers may see or change things meant for you.", fix: "Open it in a private window. If it loads, require a server-side login check." });
  }
  return out;
}
