const fs = require("fs");
const f = "app/api/act/route.ts";
let t = fs.readFileSync(f, "utf8");
t = t.replace(/environment: process\.env\.POLAR_SERVER[^}]*\}/, 'environment: "production" }')
    .replace("process.env.POLAR_ACCESS_TOKEN!", 'process.env.POLAR_ACCESS_TOKEN!.replace(/["\'\\s]/g, "")')
    .replace("process.env.POLAR_PRODUCT_ID!", 'process.env.POLAR_PRODUCT_ID!.replace(/["\'\\s]/g, "")');
fs.writeFileSync(f, t);
console.log(t.includes('environment: "production"') ? "Done" : "Not changed");