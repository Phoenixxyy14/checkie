const fs = require("fs");
const deep = `import "server-only";
import tls from "node:tls";
import { safeGet, safeLookup } from "./safe-url";
import type { Finding } from "./checks";
import type { fetchSite } from "./fetch-site";

type Site = Awaited<ReturnType<typeof fetchSite>>;
const f = (check: string, severity: Finding["severity"], title: string, where: string, why: string, fix: string): Finding => ({ check, severity, title, where, why, fix });

async function headers(s: Site) {
  const h = s.headers, out: Finding[] = [];
  const need = (bad: unknown, sev: Finding["severity"], title: string, why: string, fix: string) => { if (bad) out.push(f("headers", sev, title, s.url, why, fix)); };
  const csp = String(h["content-security-policy"] ?? "");
  need(!csp, "medium", "No Content Security Policy", "Injected scripts can run freely.", "Add a Content-Security-Policy header. Start in report-only mode so nothing breaks.");
  need(!h["strict-transport-security"], "medium", "HTTPS is not enforced with HSTS", "A first visit can be downgraded to HTTP.", "Send Strict-Transport-Security: max-age=31536000");
  need(!h["x-frame-options"] && !csp.includes("frame-ancestors"), "medium", "Your site can be framed by other sites", "Attackers can trick users into clicking hidden buttons.", "Send X-Frame-Options: DENY or CSP frame-ancestors 'none'.");
  need(h["x-content-type-options"] !== "nosniff", "low", "Browsers may guess file types", "A file could be run as a script.", "Send X-Content-Type-Options: nosniff");
  need(!h["referrer-policy"], "low", "No referrer policy", "Page addresses can leak to other sites.", "Send Referrer-Policy: strict-origin-when-cross-origin");
  need(!h["permissions-policy"], "low", "No permissions policy", "Embedded code can ask for camera, mic or location.", "Send Permissions-Policy: camera=(), microphone=(), geolocation=()");
  need(h["x-powered-by"] || /\\d/.test(String(h["server"] ?? "")), "low", "Your server reveals its software", "It helps attackers pick known bugs.", "Remove the X-Powered-By and version details from Server.");
  need(h["access-control-allow-origin"] === "*" && h["access-control-allow-credentials"] === "true", "medium", "Unsafe cross-origin settings", "Other sites are told they may send credentials.", "Allow only your own origins.");
  return out;
}

async function cookies(s: Site) {
  return (s.headers["set-cookie"] ?? []).flatMap((c) => {
    const missing = ["Secure", "HttpOnly", "SameSite"].filter((a) => !new RegExp(";\\\\s*" + a, "i").test(c));
    const name = c.split("=")[0];
    return missing.length ? [f("cookies", "medium", "Cookie " + name + " is missing " + missing.join(", "), s.url, "It may be easier to steal or misuse.", "Set Secure, HttpOnly and SameSite=Lax on session cookies.")] : [];
  });
}

async function https(s: Site) {
  const r = await safeGet("http://" + new URL(s.url).hostname);
  return new URL(r.url).protocol === "http:" ? [f("https", "high", "Your site loads without HTTPS", r.url, "Traffic can be read or changed.", "Redirect all HTTP requests to HTTPS.")] : [];
}

function certificate(s: Site) {
  const host = new URL(s.url).hostname;
  return new Promise<Finding[]>((resolve, reject) => {
    const socket = tls.connect({ host, port: 443, servername: host, lookup: safeLookup }, () => {
      const days = Math.floor((Date.parse(socket.getPeerCertificate().valid_to) - Date.now()) / 86400000);
      socket.destroy();
      resolve(days < 14 ? [f("certificate", "medium", "Your certificate expires in " + days + " days", host, "Visitors will see warnings.", "Renew it and turn on automatic renewal.")] : []);
    });
    socket.setTimeout(8000, () => socket.destroy(new Error("timeout")));
    socket.on("error", reject);
  });
}

async function sourceMaps(s: Site) {
  const out: Finding[] = [];
  for (const script of s.scripts) {
    const m = script.body.match(/\\/\\/# sourceMappingURL=(\\S+)\\s*$/);
    if (!m || m[1].startsWith("data:")) continue;
    const url = new URL(m[1], script.url).href;
    const r = await safeGet(url).catch(() => null);
    if (r?.status === 200 && r.body.includes('"sources"')) out.push(f("sourcemaps", "medium", "Your original source code is downloadable", url, "Anyone can read your code and comments.", "Turn off production source maps and redeploy."));
  }
  return out;
}

async function content(s: Site) {
  const out: Finding[] = [], host = new URL(s.url).hostname;
  if (/<(script|iframe|img)[^>]+src=["']http:\\/\\//i.test(s.html)) out.push(f("content", "medium", "Secure page loads insecure files", s.url, "Those files can be tampered with.", "Change http:// links to https://."));
  const outside = [...s.html.matchAll(/<script[^>]*\\ssrc=["'](https?:\\/\\/[^"']+)["'][^>]*>/gi)].filter((m) => new URL(m[1]).hostname !== host && !/integrity=/i.test(m[0]));
  if (outside.length) out.push(f("content", "low", "Outside scripts load without integrity checks", outside.map((m) => m[1]).join(", "), "If that provider is hacked, so is your page.", "Self-host them or add an integrity attribute to fixed versions."));
  const supa = [s.html, ...s.scripts.map((x) => x.body)].join("").match(/https:\\/\\/[a-z0-9]{20}\\.supabase\\.co/);
  if (supa) out.push(f("database", "low", "Your browser talks to Supabase: confirm Row Level Security", supa[0], "Without it, visitors may read or change data. This check does not test your data.", "Enable RLS on every table and review each policy."));
  return out;
}

export const deepJobs = (s: Site): [string, Promise<Finding[]>][] => [
  ["Security headers", headers(s)], ["Cookie safety", cookies(s)], ["HTTPS enforcement", https(s)],
  ["Certificate", certificate(s)], ["Source maps", sourceMaps(s)], ["Page content and third parties", content(s)],
];
`;
fs.writeFileSync("lib/deep.ts", deep);
function change(file, from, to, done) {
    let t = fs.readFileSync(file, "utf8");
    if (t.includes(done)) return;
    if (!(from instanceof RegExp ? from.test(t) : t.includes(from))) { console.log("NOT FOUND in " + file); process.exitCode = 1; return; }
    fs.writeFileSync(file, t.replace(from, () => to));
}
change("lib/safe-url.ts", "function safeLookup", "export function safeLookup", "export function safeLookup");
change("lib/scan.ts", 'import * as c from "./checks";', 'import * as c from "./checks";\nimport { deepJobs } from "./deep";', 'from "./deep"');
change("lib/scan.ts", "if (deep) jobs.push(", "if (deep) jobs.push(...deepJobs(site));\n  if (deep) jobs.push(", "...deepJobs(site)");
change("lib/checks.ts", /export async function blocklist[\s\S]*?(?=\/\/ Only run)/, `export async function blocklist(url: string): Promise<Finding[]> {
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

`, '"9.9.9.9"');
change("app/page.tsx", "{r.findings?.map(", `<p><b>Summary:</b> {["critical", "high", "medium", "low"].map((s) => \`\${r.findings?.filter((f) => f.severity === s).length} \${s}\`).join(", ")}</p>
              <div className="flex gap-2">
                <button className={btn} onClick={() => navigator.clipboard.writeText("Fix these security issues in my project, one at a time, and explain each change:\\n" + r.findings?.map((f, i) => \`\${i + 1}. [\${f.severity}] \${f.title} at \${f.where}. \${f.fix}\`).join("\\n"))}>Copy fix prompt for your AI tool</button>
                <button className={btn} onClick={() => print()}>Save as PDF</button>
              </div>
              {r.findings?.map(`, "Copy fix prompt");
console.log(process.exitCode ? "Finished with problems. Send a screenshot." : "Done");
