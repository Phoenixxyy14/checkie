const fs = require("fs");
const read = (f) => fs.readFileSync(f, "utf8");
const write = (f, t) => fs.writeFileSync(f, t);
if (!fs.existsSync("landing.html")) { console.log("Put landing.html in this folder first."); process.exit(1); }
let h = read("landing.html");
const swap = (a, b) => { if (!h.includes(a)) console.log("skipped: " + a.slice(0, 40)); h = h.split(a).join(b); };

const client = `let run = 0;
async function runScan(url) {
  const mine = ++run, note = document.getElementById("checking-url");
  clearScanTimers(); overlay.classList.add("show");
  document.getElementById("result-view").classList.add("hide");
  document.getElementById("loader").classList.add("show");
  note.textContent = "Checking " + url; renderSteps(0);
  checkSteps.slice(1).forEach((_, i) => scanTimer.push(setTimeout(() => renderSteps(i + 1), 2500 * (i + 1))));
  try {
    let owner = localStorage.getItem("owner");
    if (!owner) { owner = crypto.randomUUID(); localStorage.setItem("owner", owner); }
    const data = await (await fetch("/api/scan", { method: "POST", body: JSON.stringify({ url, owner }) })).json();
    if (mine !== run) return;
    if (data.error) throw new Error(data.error);
    location.href = "/report?id=" + data.id + "&key=" + data.key;
  } catch (e) {
    if (mine !== run) return;
    clearScanTimers(); note.textContent = e.message + " Close this box and try again.";
  }
}
function bindScan(id) {
  document.getElementById(id).addEventListener("submit", (e) => {
    e.preventDefault();
    const url = e.target.url.value.trim();
    if (url) runScan(url); else e.target.url.focus();
  });
}
bindScan("hero-scan"); bindScan("bottom-scan");
document.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => {
  const input = document.querySelector("#hero-scan input");
  input.scrollIntoView({ block: "center" }); input.focus({ preventScroll: true });
}));
const close = () => { run++; clearScanTimers(); overlay.classList.remove("show"); };
document.getElementById("close").addEventListener("click", close);
overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });

`;
const a = h.indexOf("function showResult"), b = h.indexOf("const head = document");
if (a < 0 || b < 0) { console.log("This landing.html is different. Send a screenshot."); process.exit(1); }
h = h.slice(0, a) + client + h.slice(b);

swap("Demo sequence for this page. It is not a live scan.", "Keep this tab open.");
swap('"Crawling the public pages"', '"Reading the homepage scripts"');
swap('"Checking for private files",', "");
swap('"Checking admin pages",', "");
swap("SPF, DKIM, and DMARC", "SPF and DMARC");
swap('["SPF", "DKIM", "DMARC"]', '["SPF", "DMARC"]');
swap("Files such as .env", "After you verify the site is yours, Checkie checks this. Files such as .env");
swap("An admin or editor page that opens", "After you verify the site is yours, Checkie checks this. An admin or editor page that opens");
swap("No account. No install. Just the URL.", "No account. No install. File and admin checks are free once you verify you own the site.");

const token = (read("app/layout.tsx").match(/"scan-verify":\s*"([a-f0-9]+)"/) || [])[1];
h = h.replace("</head>", () => '<link href="https://fonts.googleapis.com/css2?family=Pixelify+Sans&family=Press+Start+2P&display=swap" rel="stylesheet">\n' +
    (token ? '<meta name="scan-verify" content="' + token + '">\n' : "") + "</head>");
fs.mkdirSync("public", { recursive: true }); write("public/landing.html", h);

fs.mkdirSync("app/report", { recursive: true });
if (fs.existsSync("app/page.tsx")) fs.renameSync("app/page.tsx", "app/report/page.tsx");
let p = read("app/report/page.tsx");
p = p.replace("`/?id=${id}&key=${key}`", "`/report?id=${id}&key=${key}`")
    .replace('"rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"', '"rounded-full bg-black px-5 py-3 font-semibold text-white disabled:opacity-50"')
    .replace('<h1 className="text-3xl font-bold">What is your site exposing?</h1>', '<a href="/" className="text-xl font-bold">Checkie</a>\n      <h1 className="text-3xl font-bold">Your site check</h1>')
    .replace("finding(s) locked", "finding(s) locked").replace(": $19<", ": $29<");
write("app/report/page.tsx", p);
write("app/api/act/route.ts", read("app/api/act/route.ts").replace("/?id=${s.id}", "/report?id=${s.id}"));

let c = read("next.config.ts");
if (!c.includes("landing.html")) {
    c = c.replace(/const nextConfig[^=]*=\s*\{/, (m) => m + '\n  async rewrites() { return { beforeFiles: [{ source: "/", destination: "/landing.html" }], afterFiles: [], fallback: [] }; },');
    write("next.config.ts", c);
}
fs.rmSync(".next", { recursive: true, force: true });
console.log(c.includes("landing.html") ? "Done" : "Could not edit next.config.ts. Send a screenshot.");