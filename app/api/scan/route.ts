import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { runScan } from "@/lib/scan";
import { safeGet } from "@/lib/safe-url";

export async function POST(req: Request) {
  try {
    const { url, owner } = await req.json();
    if (typeof owner !== "string" || owner.length < 30) throw new Error("Missing owner");
    const start = await safeGet(String(url));
    const domain = new URL(start.url).hostname;
    const ip = createHash("sha256").update(req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local").digest("hex");
    const since = (ms: number) => new Date(Date.now() - ms).toISOString();
    const count = () => db.from("scans").select("id", { count: "exact", head: true });
    const visitor = await count().eq("ip_hash", ip).gt("created_at", since(86_400_000));
    if (visitor.error) throw visitor.error;
    if ((visitor.count ?? 0) >= 10) return Response.json({ error: "You have used today's free scans." }, { status: 429 });
    const [mine, all] = await Promise.all([count().eq("domain", domain).gt("created_at", since(3_600_000)), count().gt("created_at", since(86_400_000))]);
    if ((mine.count ?? 0) >= 20 || (all.count ?? 0) >= 200) return Response.json({ error: "Scan limit reached. Try later." }, { status: 429 });

    const { data, error } = await db.from("scans").insert({ ip_hash: ip, url: start.url, domain, verify_token: createHash("sha256").update(`${owner}:${domain}`).digest("hex").slice(0, 32) }).select("id, report_key").single();
    if (error) throw error;
    try {
      await db.from("scans").update(await runScan(start.url, false)).eq("id", data.id);
    } catch (e) {
      await db.from("scans").update({ status: "failed" }).eq("id", data.id);
      throw e;
    }
    return Response.json({ id: data.id, key: data.report_key });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "We could not scan that address." }, { status: 400 });
  }
}
