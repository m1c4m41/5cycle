import { NextResponse } from "next/server";
import { all } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Which terms a course has been offered in: `?code=CSCI 005 HM` (the
 * term-independent course_code). Returns the terms it ran and every term we
 * have classes for, so the card can show gaps (offered / not offered).
 */
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code")?.trim().slice(0, 40) ?? "";
  if (!code) return NextResponse.json({ error: "code required" }, { status: 400 });
  const [offered, terms] = await Promise.all([
    all<{ term_id: string }>("SELECT DISTINCT term_id FROM sections WHERE course_code = ?", [code]),
    all<{ id: string }>("SELECT t.id FROM terms t WHERE EXISTS (SELECT 1 FROM sections s WHERE s.term_id = t.id)"),
  ]);
  return NextResponse.json(
    { offered: offered.map((r) => r.term_id), terms: terms.map((r) => r.id) },
    { headers: { "Cache-Control": "private, max-age=300" } },
  );
}
