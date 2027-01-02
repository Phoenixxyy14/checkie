const fs = require("fs");
function change(file, from, to, done) {
    const t = fs.readFileSync(file, "utf8");
    if (t.includes(done)) return;
    if (!t.includes(from)) { console.log("NOT FOUND in " + file); process.exitCode = 1; return; }
    fs.writeFileSync(file, t.replace(from, () => to));
}
const scan = "app/api/scan/route.ts";
if (!fs.readFileSync(scan, "utf8").includes("createHash")) { console.log("Run node update.js first."); process.exit(1); }
// 1. Limit each visitor to 10 scans a day
change(scan, "const since = (ms: number)", `const ip = createHash("sha256").update(req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local").digest("hex");
    const since = (ms: number)`, "const ip = createHash");
change(scan, "const [mine, all]", `const visitor = await count().eq("ip_hash", ip).gt("created_at", since(86_400_000));
    if (visitor.error) throw visitor.error;
    if ((visitor.count ?? 0) >= 10) return Response.json({ error: "You have used today's free scans." }, { status: 429 });
    const [mine, all]`, "const visitor =");
change(scan, "insert({ url: start.url, domain,", "insert({ ip_hash: ip, url: start.url, domain,", "ip_hash: ip,");
// 2. A verified scan is not run again
change("app/api/act/route.ts", 'if (action === "verify") {', 'if (action === "verify" && s.verified_at) return Response.json({ id: s.id, key: s.report_key });\n    if (action === "verify") {', 'action === "verify" && s.verified_at');
// 3. Security headers
change("next.config.ts", "const nextConfig: NextConfig = {", `const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ] }];
  },`, "async headers()");
console.log(process.exitCode ? "Finished with problems. Send a screenshot." : "Done");