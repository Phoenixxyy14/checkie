import { connection } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
    await connection(); // run on every request, not at build time

    const { error } = await db.from("scans").select("id").limit(1);
    if (error) {
        console.error(error);
        return Response.json({ ok: false }, { status: 500 });
    }
    return Response.json({ ok: true });
}