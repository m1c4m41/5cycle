/** "Advising mode": advisors are always in it; a student mentor has to switch it on (a cookie), and off again. Plus the students a person is currently suggesting to. */
import { cookies } from "next/headers";
import { currentUser } from "@/lib/session";
import { isMentor, liveStudents, type Person } from "@/lib/advising";
import type { UserRow } from "@/lib/types";

export const MODE_COOKIE = "adv_mode";
export const TARGETS_COOKIE = "adv_targets";
const VIEW = "adv_view";

export async function inAdvisingMode(u: UserRow | null): Promise<boolean> {
  if (!u) return false;
  if (u.role === "advisor") return true;
  const c = (await cookies()).get(MODE_COOKIE)?.value === u.id;
  return c && (await isMentor(u.id));
}

/** Who "Suggest" buttons currently send to: the chosen students that still have a live session. */
export async function suggestTargets(u: UserRow | null): Promise<(Person & { ends_at: number })[]> {
  if (!u || !(await inAdvisingMode(u))) return [];
  const jar = await cookies();
  // The student whose plan is open is always a target, plus anyone ticked in the planner.
  const ids = new Set((jar.get(TARGETS_COOKIE)?.value ?? "").split(",").filter(Boolean));
  const open = jar.get(VIEW)?.value;
  if (open) ids.add(open);
  if (!ids.size) return [];
  return (await liveStudents(u.id)).filter((p) => ids.has(p.id));
}

export async function advisingUser() {
  return currentUser();
}
