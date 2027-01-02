import { createPolar } from "@polar-sh/sdk/2026-10";
import { db } from "@/lib/db";
import { runScan, ownsSite } from "@/lib/scan";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  try {
    const { action, id, key, news } = await req.json();
    const { data: s } = await db.from("scans").select("*").eq("id", id).eq("report_key", key).single();
    if (!s) return fail("Not found", 404);
    if (!(await ownsSite(s.url, s.verify_token))) return fail(`Code ${s.verify_token} was not found on ${s.url}. Check that this exact code is deployed there.`);

    if (action === "verify" && s.verified_at) return Response.json({ id: s.id, key: s.report_key });
    if (action === "verify") {
      await db.from("scans").update({ ...(await runScan(s.url, true)), verified_at: new Date().toISOString() }).eq("id", s.id);
      return Response.json({ id: s.id, key: s.report_key });
    }
    if (action === "checkout" && s.verified_at && !s.paid_at) {
      const polar = createPolar({ accessToken: process.env.POLAR_ACCESS_TOKEN!, environment: process.env.POLAR_SERVER === "production" ? "production" : "sandbox" });
      const back = `${new URL(req.url).origin}/report?id=${s.id}&key=${s.report_key}&paid=1`;
      const checkout = await polar.checkouts.create({ products: [process.env.POLAR_PRODUCT_ID!], success_url: back, metadata: { scanId: s.id, news: !!news } });
      return Response.json({ redirect: checkout.url });
    }
    if (action === "rescan" && s.paid_at) {
      const root = s.parent_id ?? s.id;
      const { count } = await db.from("scans").select("id", { count: "exact", head: true }).eq("parent_id", root);
      if ((count ?? 0) >= 5) return fail("All 5 re-checks are used.");
      const result = await runScan(s.url, true);
      const { data, error } = await db.from("scans").insert({ ...result, domain: s.domain, parent_id: root,
        verify_token: s.verify_token, verified_at: new Date().toISOString(), paid_at: s.paid_at }).select("id, report_key").single();
      if (error) throw error;
      return Response.json({ id: data.id, key: data.report_key });
    }
    return fail("Not allowed", 403);
  } catch (e) {
    console.error(e);
    return fail("Something went wrong. Try again.", 500);
  }
}
