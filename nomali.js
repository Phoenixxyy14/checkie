const fs = require("fs");
const f = "app/page.tsx";
const keep = fs.readFileSync(f, "utf8").split("\n")
    .filter((l) => !/Also email me product news|will be emailed/.test(l));
fs.writeFileSync(f, keep.join("\n"));
console.log("Done");