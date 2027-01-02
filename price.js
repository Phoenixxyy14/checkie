const fs = require("fs");
const page = "public/landing.html", report = "app/report/page.tsx";
if (!fs.existsSync(page)) { console.log("Run node wire.js first."); process.exit(1); }
let h = fs.readFileSync(page, "utf8").split("$29").join("$21").split("$19").join("$21");
if (!h.includes('id="founding"'))
    h = h.replace(/<body[^>]*>/, (m) => m + '\n<div id="founding" style="background:#111;color:#fff;text-align:center;padding:10px 16px;font-size:14px;font-weight:600">Founding price: $21 for the first 10 founders only. The price goes up after.</div>');
fs.writeFileSync(page, h);
let r = fs.readFileSync(report, "utf8").replace(/: \$(19|29)</, ": $21 founding price<");
fs.writeFileSync(report, r);
console.log("Done");
