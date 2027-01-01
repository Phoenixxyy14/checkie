import { connection } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  await connection();
  const { error } = await db.from("scans").select("id").limit(1);
  if (error) console.error(error);
  return Response.json({ ok: !error }, { status: error ? 500 : 200 });
}
