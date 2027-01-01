import { webhooks } from "@polar-sh/sdk/2026-10";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const event = await webhooks.validateEvent(await req.text(), Object.fromEntries(req.headers), process.env.POLAR_WEBHOOK_SECRET!);
    if (event.type === "order.paid" && event.data.product_id === process.env.POLAR_PRODUCT_ID) {
      const { error } = await db.from("scans").update({ paid_at: new Date().toISOString(), payment_ref: event.data.id })
        .eq("id", String(event.data.metadata.scanId)).is("paid_at", null);
      if (error) return new Response("Retry", { status: 500 });
    }
    return new Response("ok");
  } catch (e) {
    if (e instanceof webhooks.PolarWebhookVerificationError) return new Response("Bad signature", { status: 403 });
    console.error(e);
    return new Response("Error", { status: 500 });
  }
}
