import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/session";
import { canReach, liveSession } from "@/lib/advising";
import { inAdvisingMode } from "@/lib/advising-mode";
import { VIEW_COOKIE } from "@/lib/advising-view";

/** Remember (or, with no student, forget) the student an advisor / mentor has open, then go back to where they were. */
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("to") ?? "/planner";
  const to = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/planner";
  const res = new NextResponse(null, { status: 303, headers: { Location: to } });
  const me = await currentUser();
  const id = req.nextUrl.searchParams.get("student") ?? "";
  if (!me || !id) {
    res.cookies.delete(VIEW_COOKIE);
    return res;
  }
  if ((await inAdvisingMode(me)) && (await canReach(me.id, id)) && (await liveSession(me.id, id))) {
    res.cookies.set(VIEW_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 8 * 3600 });
  } else {
    res.headers.set("Location", to + (to.includes("?") ? "&" : "?") + "err=" + encodeURIComponent("You can only open a student's plan during a session they accepted."));
  }
  return res;
}
