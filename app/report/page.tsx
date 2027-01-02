"use client";
import { useEffect, useState } from "react";

type F = { title: string; why: string; where: string | null; fix?: string; severity?: string };
type Report = { domain: string; grade: string; top: F | null; verified: boolean; paid: boolean; failed: string[]; locked: number; count: number;
  token: string | null; findings: F[] | null; clean: string[] | null; previous: { grade: string; findings: F[] } | null };

const btn = "rounded-full bg-black px-5 py-3 font-semibold text-white disabled:opacity-50";

const owner = () => {
  let o = localStorage.getItem("owner");
  if (!o) { o = crypto.randomUUID(); localStorage.setItem("owner", o); }
  return o;
};

export default function Home() {
  const [url, setUrl] = useState("");
  const [ids, setIds] = useState<{ id: string; key: string } | null>(null);
  const [r, setR] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [news, setNews] = useState(false);

  async function load(id: string, key: string) {
    const data = await (await fetch(`/api/report?id=${id}&key=${key}`)).json();
    if (data.error) return setMsg(data.error);
    setIds({ id, key }); setR(data);
    history.replaceState(null, "", `/report?id=${id}&key=${key}`);
  }

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const id = q.get("id"), key = q.get("key");
    if (!id || !key) return;
    if (q.get("paid")) {
      setMsg("Confirming payment. Refresh in a few seconds if the report is still locked.");
      setTimeout(() => load(id, key), 4000);
    }
    load(id, key);
  }, []);

  async function post(path: string, body: object) {
    setBusy(true); setMsg("");
    try {
      const data = await (await fetch(path, { method: "POST", body: JSON.stringify(body) })).json();
      if (data.error) setMsg(data.error);
      else if (data.redirect) location.href = data.redirect;
      else await load(data.id, data.key);
    } catch { setMsg("Request failed. Try again."); }
    setBusy(false);
  }
  const act = (action: string) => post("/api/act", { action, ...ids, news });
  const fixed = r?.previous?.findings.filter((o) => !r.findings?.some((n) => n.title === o.title)) ?? [];

  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <a href="/" className="text-xl font-bold">Checkie</a>
      <h1 className="text-3xl font-bold">Your site check</h1>
      <p>Free check of public code, mail setup and blocklists. It is not a penetration test.</p>
      <div className="flex gap-2">
        <input className="flex-1 rounded border px-3 py-2" placeholder="yoursite.com" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button className={btn} disabled={busy || !url} onClick={() => post("/api/scan", { url, owner: owner() })}>Scan</button>
      </div>
      {busy && <p>Working. This can take up to a minute.</p>}
      {msg && <p role="status">{msg}</p>}
      {r && (
        <section className="space-y-3 break-words">
          <h2 className="text-2xl font-bold">{r.domain}: grade {r.grade}{r.verified ? "" : " (provisional)"}</h2>
          {r.previous && <p>Previous grade: {r.previous.grade}. Fixed since then: {fixed.length ? fixed.map((f) => f.title).join("; ") : "nothing yet"}.</p>}
          {r.failed.length > 0 && <p>Could not check: {r.failed.join(", ")}</p>}
          {!r.paid && (r.top ? <div className="rounded border p-3"><b>{r.top.title}</b><p>{r.top.why}</p>{r.top.where && <p>Where: {r.top.where}</p>}</div> : <p>No issues found by the checks that ran.</p>)}
          {!r.paid && r.locked > 0 && <p>🔒 {r.locked} more finding(s) locked</p>}
          {!r.verified && (
            <div className="space-y-2 rounded border p-3">
              <p><b>Own this site?</b> Verify for free to run the file and admin page checks and see where the top issue is. Add this inside your homepage &lt;head&gt;, deploy, then verify:</p>
              <code className="block">{`<meta name="scan-verify" content="${r.token}">`}</code>
              <p>Or put only the code {r.token} in /.well-known/scan-verify.txt</p>
              <button className={btn} disabled={busy} onClick={() => act("verify")}>Verify</button>
            </div>
          )}
          {r.verified && !r.paid && r.count > 0 && <label className="block"><input type="checkbox" checked={news} onChange={(e) => setNews(e.target.checked)} /> Also email me product news</label>}
          {r.verified && !r.paid && r.count > 0 && <p>Your report link will be emailed to the address you pay with.</p>}
          {r.verified && !r.paid && r.count > 0 && <button className={btn} disabled={busy} onClick={() => act("checkout")}>Unlock every finding and fix: $21 founding price</button>}
          {r.paid && (
            <>
              <p>Bookmark this page. The link is your report, so keep it private.</p>
              <p><b>Summary:</b> {["critical", "high", "medium", "low"].map((s) => `${r.findings?.filter((f) => f.severity === s).length} ${s}`).join(", ")}</p>
              <div className="flex gap-2">
                <button className={btn} onClick={() => navigator.clipboard.writeText("Fix these security issues in my project, one at a time, and explain each change:\n" + r.findings?.map((f, i) => `${i + 1}. [${f.severity}] ${f.title} at ${f.where}. ${f.fix}`).join("\n"))}>Copy fix prompt for your AI tool</button>
                <button className={btn} onClick={() => print()}>Save as PDF</button>
              </div>
              {r.findings?.map((f, i) => <div key={i} className="rounded border p-3"><b>{f.severity?.toUpperCase()}: {f.title}</b><p>Where: {f.where}</p><p>{f.why}</p><p><b>Fix:</b> {f.fix}</p></div>)}
              <p>Came back clean: {r.clean?.join(", ") || "none"}</p>
              <button className={btn} disabled={busy} onClick={() => act("rescan")}>Re-check</button>
            </>
          )}
        </section>
      )}
    </main>
  );
}
