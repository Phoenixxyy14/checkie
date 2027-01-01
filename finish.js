const fs = require("fs");
const layout = "app/layout.tsx", fetcher = "lib/fetch-site.ts";
const tag = '<script src="/test-key.js" async />';
const fresh = 'api.searchParams.set("maxAgeMs", "0");';
const line = 'api.searchParams.set("url", start.url);';
let f = fs.readFileSync(fetcher, "utf8");
if (!f.includes(fresh)) fs.writeFileSync(fetcher, f.replace(line, line + "\n  " + fresh));
let l = fs.readFileSync(layout, "utf8");
if (process.argv[2] === "remove") {
    fs.writeFileSync(layout, l.replace(tag, ""));
    fs.rmSync("public/test-key.js", { force: true });
} else {
    fs.writeFileSync("public/test-key.js", 'window.testKey = "AKIAIOSFODNN7EXAMPLE";\n');
    if (!l.includes(tag)) fs.writeFileSync(layout, l.replace("{children}", "{children}" + tag));
}
console.log("Done");