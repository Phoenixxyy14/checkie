const fs = require("fs");
function change(file, from, to, done) {
  let t = fs.readFileSync(file, "utf8");
  if (t.includes(done || to)) return;
  if (!(from instanceof RegExp ? from.test(t) : t.includes(from))) { console.log("NOT FOUND in " + file + ": " + from); process.exitCode = 1; return; }
  fs.writeFileSync(file, t.replace(from, () => to));
  console.log("updated " + file);
}
const page = "app/page.tsx", scan = "app/api/scan/route.ts", act = "app/api/act/route.ts", hook = "app/api/webhook/route.ts";

change(page, 'post("/api/scan", { url })', 'post("/api/scan", { url, owner: owner() })');
change(page, "export default function Home() {", `const owner = () => {
  let o = localStorage.getItem("owner");
  if (!o) { o = crypto.randomUUID(); localStorage.setItem("owner", o); }
  return o;
};

export default function Home() {`, "const owner = () =>");
change(scan, 'import { db } from "@/lib/db";', 'import { createHash } from "node:crypto";\nimport { db } from "@/lib/db";', "createHash }");
change(scan, "const { url } = await req.json();", "const { url, owner } = await req.json();\n    if (typeof owner !== \"string\" || owner.length < 30) throw new Error(\"Missing owner\");");
change(scan, "insert({ url: start.url, domain })", 'insert({ url: start.url, domain, verify_token: createHash("sha256").update(`${owner}:${domain}`).digest("hex").slice(0, 32) })', "verify_token: createHash");
change(scan, ">= 5 ||", ">= 20 ||");
change(act, 'return fail("We could not find your tag or file. Deploy it, then try again.");', 'return fail(`Code ${s.verify_token} was not found on ${s.url}. Check that this exact code is deployed there.`);');

// Blocklist without a card
change("lib/checks.ts", /export async function blocklist[\s\S]*?(?=\/\/ Only run)/, `export async function blocklist(url: string): Promise<Finding[]> {
  const host = new URL(url).hostname;
  const resolver = new dns.Resolver({ timeout: 5000 });
  resolver.setServers(["1.1.1.2"]);
  const ips = await resolver.resolve4(host);
  return ips.includes("0.0.0.0") ? [{ check: "blocklist", severity: "critical", title: "Your site is blocked as malicious by Cloudflare security DNS",
    where: host, why: "Some visitors cannot open your site.", fix: "Remove any malicious content, then report a false positive to Cloudflare." }] : [];
}

`, 'setServers(["1.1.1.2"])');