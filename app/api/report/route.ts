import { connection } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  await connection();
  const q = new URL(req.url).searchParams;
  const { data: s } = await db.from("scans").select("*").eq("id", q.get("id")).eq("report_key", q.get("key")).single();
  if (!s || s.status !== "complete") return Response.json({ error: "Report not found" }, { status: 404 });
  const verified = !!s.verified_at, paid = !!s.paid_at;
  const top = s.top_issue && { title: s.top_issue.title, why: s.top_issue.why, where: verified ? s.top_issue.where : null };
  let previous = null;
  if (paid && s.parent_id) previous = (await db.from("scans").select("grade, findings").eq("id", s.parent_id).single()).data;
  return Response.json({
    domain: s.domain, grade: s.grade, top, verified, paid, failed: s.failed_checks,
    locked: Math.max(s.findings.length - 1, 0), count: s.findings.length,
    token: verified ? null : s.verify_token,
    findings: paid ? s.findings : null, clean: paid ? s.clean_checks : null, previous,
  });
}
