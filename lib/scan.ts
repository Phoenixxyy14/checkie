import "server-only";
import { fetchSite } from "./fetch-site";
import { safeGet } from "./safe-url";
import * as c from "./checks";
import { deepJobs } from "./deep";

export async function runScan(input: string, deep: boolean) {
  const site = await fetchSite(input);
  const jobs: [string, Promise<c.Finding[]>][] = [
    ["Secrets in public code", Promise.resolve(c.secrets([{ url: site.url, body: site.html }, ...site.scripts]))],
    ["Mail spoofing protection", c.mail(new URL(site.url).hostname)],
    ["Public blocklist", c.blocklist(site.url)],
  ];
  if (deep) jobs.push(...deepJobs(site));
  if (deep) jobs.push(["Exposed files", c.exposedFiles(site.url)], ["Open admin pages", c.adminPages(site.url)]);
  const results = await Promise.allSettled(jobs.map((j) => j[1]));
  const findings: c.Finding[] = [], clean: string[] = [], failed: string[] = [];
  results.forEach((r, i) => {
    const name = jobs[i][0];
    if (r.status === "rejected") failed.push(name);
    else if (r.value.length) findings.push(...r.value);
    else clean.push(name);
  });
  if (site.failedScripts) {
    failed.push(`${site.failedScripts} script(s) could not be read`);
    const i = clean.indexOf("Secrets in public code");
    if (i >= 0) clean.splice(i, 1);
  }
  const rank = ["critical", "high", "medium", "low"];
  findings.sort((a, b) => rank.indexOf(a.severity) - rank.indexOf(b.severity));
  const n = (s: string) => findings.filter((f) => f.severity === s).length;
  const grade = n("critical") ? "F" : n("high") ? "D" : n("medium") > 1 ? "C" : findings.length ? "B" : "A";
  return { url: site.url, findings, clean_checks: clean, failed_checks: failed, grade, top_issue: findings[0] ?? null, status: "complete" };
}

export async function ownsSite(url: string, token: string) {
  const host = new URL(url).hostname;
  const page = await safeGet(url);
  const head = page.body.split(/<\/head>/i)[0].replace(/<!--[\s\S]*?-->/g, "");
  if (new URL(page.url).hostname === host && (head.match(/<meta[^>]*>/gi) ?? []).some((t) => /name=["']scan-verify["']/i.test(t) && t.includes(token))) return true;
  const file = await safeGet(new URL("/.well-known/scan-verify.txt", url).href);
  return new URL(file.url).hostname === host && file.status === 200 && file.body.trim() === token;
}
