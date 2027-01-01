import { webhooks } from "@polar-sh/sdk/2026-10";
import { db } from "@/lib/db";

async function emailReport(req: Request, id: string, email: string | null | undefined, news: boolean) {
  if (!email) return;
  const { data: s, error } = await db.from("scans").update({ buyer_email: email, wants_news: news }).eq("id", id).select("domain, report_key").single();
  if (error) throw error;
  const link = `${new URL(req.url).origin}/?id=${id}&key=${s.report_key}`;
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY!, "content-type": "application/json" },
    body: JSON.stringify({ sender: { email: process.env.EMAIL_FROM, name: "Site scanner" }, to: [{ email }],
      subject: `Your security report for ${s.domain}`,
      htmlContent: `<p>Your report is ready.</p><p><a href="${link}">Open the report</a></p><p>Keep this link private.</p>` }),
  });
  if (!res.ok) throw new Error(await res.text());
}

export async function POST(req: Request) {
  try {
    const event = await webhooks.validateEvent(await req.text(), Object.fromEntries(req.headers), process.env.POLAR_WEBHOOK_SECRET!);
    if (event.type === "order.paid" && event.data.product_id === process.env.POLAR_PRODUCT_ID) {
      const { error } = await db.from("scans").update({ paid_at: new Date().toISOString(), payment_ref: event.data.id })
        .eq("id", String(event.data.metadata.scanId)).is("paid_at", null);
      if (error) return new Response("Retry", { status: 500 });
      await emailReport(req, String(event.data.metadata.scanId), event.data.customer.email, event.data.metadata.news === true)
        .catch((e) => console.error("Email failed", e));
    }
    return new Response("ok");
  } catch (e) {
    if (e instanceof webhooks.PolarWebhookVerificationError) return new Response("Bad signature", { status: 403 });
    console.error(e);
    return new Response("Error", { status: 500 });
  }
}
