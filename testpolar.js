const env = require("fs").readFileSync(".env.local", "utf8");
const get = (n) => (env.match(new RegExp("^" + n + "=(.*)$", "m"))?.[1] ?? "").trim();
(async () => {
    for (const host of ["api.polar.sh", "sandbox-api.polar.sh"]) {
        const r = await fetch(`https://${host}/v1/checkouts/`, {
            method: "POST",
            headers: { Authorization: "Bearer " + get("POLAR_ACCESS_TOKEN"), "content-type": "application/json" },
            body: JSON.stringify({ products: [get("POLAR_PRODUCT_ID")] }),
        });
        const d = await r.json();
        console.log(host, r.status, d.url ? "WORKS " + d.url : JSON.stringify(d));
    }
})();