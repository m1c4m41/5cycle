/** The student an advisor / mentor currently has open. It follows them across Catalog, Planner and Checklist (a cookie), and lasts while the session does. */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { UserRow } from "@/lib/types";
import { canReach, liveSession, userRowById } from "@/lib/advising";
import { inAdvisingMode } from "@/lib/advising-mode";

export const VIEW_COOKIE = "adv_view";

export type View = {
  /** The student being viewed, with a live session; null when none is open. */
  viewed: Awaited<ReturnType<typeof userRowById>> | null;
  session: Awaited<ReturnType<typeof liveSession>> | null;
  /** A student was asked for in the URL but can't be opened (no live session). */
  denied: boolean;
};

function urlOf(path: string, sp: Record<string, string | string[] | undefined>) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) for (const x of Array.isArray(v) ? v : [v]) if (x) q.append(k, x);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

/**
 * Resolve who is open: ?student= wins, otherwise the remembered one. When the URL names a student the cookie
 * doesn't hold yet, this redirects through /advising/view once to remember it (pages can't set cookies themselves).
 */
export async function resolveView(me: UserRow | null, path: string, sp: Record<string, string | string[] | undefined>): Promise<View> {
  const none: View = { viewed: null, session: null, denied: false };
  if (!me || !(await inAdvisingMode(me))) return none;
  const param = Array.isArray(sp.student) ? sp.student[0] : sp.student;
  const cookie = (await cookies()).get(VIEW_COOKIE)?.value ?? "";
  const want = param || cookie;
  if (!want || want === me.id) return none;
  const session = (await canReach(me.id, want)) ? await liveSession(me.id, want) : undefined;
  const viewed = session ? await userRowById(want) : null;
  if (!session || !viewed) return { ...none, denied: !!param };
  if (param && param !== cookie) redirect(`/advising/view?student=${encodeURIComponent(want)}&to=${encodeURIComponent(urlOf(path, sp))}`);
  return { viewed, session, denied: false };
}
