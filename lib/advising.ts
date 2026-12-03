/**
 * Advising: advisors -> mentors (students) -> mentees, plus students who asked an advisor directly.
 * Everything that decides who can see whose four-year schedule lives in canViewPlan().
 */
import crypto from "node:crypto";
import { all, batchRun, get, nowIso, run } from "@/lib/db";
import { sendEmail, sendToUser } from "@/lib/notify";
import type { UserRow } from "@/lib/types";

export const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
export type InviteKind = "mentor" | "mentee" | "advisor_request";

export type Person = { id: string; name: string; email: string; school: string; role: string; grad_year: number | null; major_id: string | null };
const PERSON = "u.id, u.name, u.email, u.school, u.role, u.grad_year, u.major_id";

export const isAdvisor = (u: Pick<UserRow, "role"> | null | undefined) => u?.role === "advisor";
const validEmail = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

export function siteOrigin(): string {
  return (process.env.SITE_URL || "https://5cycle.app").replace(/\/+$/, "");
}

/** Mentors an advisor has, the students under each, and direct advisees. */
export async function mentorsOf(advisorId: string): Promise<(Person & { mentees: Person[] })[]> {
  const mentors = await all<Person>(
    `SELECT ${PERSON} FROM advising_links l JOIN users u ON u.id = l.child_id WHERE l.parent_id = ? AND l.role = 'mentor' ORDER BY u.name`,
    [advisorId],
  );
  return Promise.all(mentors.map(async (m) => ({ ...m, mentees: await menteesOf(m.id) })));
}
export const menteesOf = (mentorId: string) =>
  all<Person>(`SELECT ${PERSON} FROM advising_links l JOIN users u ON u.id = l.child_id WHERE l.parent_id = ? AND l.role = 'mentee' ORDER BY u.name`, [mentorId]);
export const adviseesOf = (advisorId: string) =>
  all<Person>(`SELECT ${PERSON} FROM advising_links l JOIN users u ON u.id = l.child_id WHERE l.parent_id = ? AND l.role = 'advisee' ORDER BY u.name`, [advisorId]);

/** Everyone an advisor can see: mentors, their mentees, and direct advisees (deduped). */
export async function allStudentsOf(advisorId: string): Promise<Person[]> {
  const rows = await all<Person>(
    `SELECT DISTINCT ${PERSON} FROM users u WHERE u.id IN (
        SELECT child_id FROM advising_links WHERE parent_id = ?1
        UNION SELECT m.child_id FROM advising_links l JOIN advising_links m ON m.parent_id = l.child_id AND m.role = 'mentee'
              WHERE l.parent_id = ?1 AND l.role = 'mentor'
     ) ORDER BY u.name`,
    [advisorId],
  );
  return rows;
}

/** People who guide this student (their advisors and mentors), for the contact cards. */
export async function guidesOf(studentId: string): Promise<{ id: string; name: string; role: "advisor" | "mentor"; contact_email: string | null; booking_url: string | null }[]> {
  const direct = await all<{ id: string; name: string; role: string; contact_email: string | null; booking_url: string | null; lrole: string }>(
    `SELECT u.id, u.name, u.role, u.contact_email, u.booking_url, l.role lrole
       FROM advising_links l JOIN users u ON u.id = l.parent_id WHERE l.child_id = ?`,
    [studentId],
  );
  return direct.map((d) => ({ id: d.id, name: d.name, role: d.role === "advisor" ? "advisor" : "mentor", contact_email: d.contact_email, booking_url: d.booking_url }));
}

/** The one rule for seeing a student's four-year schedule. */
export async function canViewPlan(viewerId: string, studentId: string): Promise<boolean> {
  if (viewerId === studentId) return true;
  const r = await get(
    `SELECT 1 FROM advising_links WHERE parent_id = ?1 AND child_id = ?2
     UNION SELECT 1 FROM advising_links l JOIN advising_links m ON m.parent_id = l.child_id AND m.role = 'mentee'
           WHERE l.parent_id = ?1 AND l.role = 'mentor' AND m.child_id = ?2
           AND EXISTS (SELECT 1 FROM users v WHERE v.id = ?1 AND v.role = 'advisor')`,
    [viewerId, studentId],
  );
  return !!r;
}

export async function personById(id: string): Promise<(Person & { contact_email: string | null; booking_url: string | null }) | undefined> {
  return get(`SELECT ${PERSON}, u.contact_email, u.booking_url FROM users u WHERE u.id = ?`, [id]);
}

export const isMentor = async (userId: string) => !!(await get("SELECT 1 FROM advising_links WHERE child_id = ? AND role = 'mentor'", [userId]));

/* ------------------------------ invites ------------------------------- */

export function inviteUrl(token: string) {
  return `${siteOrigin()}/advising/accept?token=${encodeURIComponent(token)}`;
}

const COPY: Record<InviteKind, (from: string) => { title: string; body: string; label: string }> = {
  mentor: (f) => ({ title: `${f} invited you to be a mentor`, body: `${f} (advisor) asked you to be one of their student mentors on 5Cycle. As a mentor you can see your mentees' four-year course schedules and invite students to mentor. This invite expires in 24 hours.`, label: "Review invite" }),
  mentee: (f) => ({ title: `${f} invited you to be their mentee`, body: `${f} (student mentor) invited you to be their mentee on 5Cycle. They will be able to see your four-year course schedule, nothing else. This invite expires in 24 hours.`, label: "Review invite" }),
  advisor_request: (f) => ({ title: `${f} asked you to be their advisor`, body: `${f} entered your email as their advisor on 5Cycle. If you accept, you can see their four-year course schedule. This request does not expire.`, label: "Review request" }),
};

/** Create (or refresh) an invite, drop a note in the invitee's inbox if they have an account, and email a nudge to check the inbox. */
export async function createInvite(from: UserRow, kind: InviteKind, toEmailRaw: string): Promise<{ ok: true; url: string; inboxed: boolean } | { ok: false; error: string }> {
  const to = toEmailRaw.trim().toLowerCase();
  if (!validEmail(to)) return { ok: false, error: "Enter a valid email address." };
  if (to === from.email.toLowerCase()) return { ok: false, error: "That is your own email." };
  const target = await get<{ id: string; role: string }>("SELECT id, role FROM users WHERE lower(email) = ?", [to]);
  if (kind === "advisor_request" && target && target.role !== "advisor") return { ok: false, error: "That person has not set up an advisor account on 5Cycle." };
  if (kind !== "advisor_request" && target?.role === "advisor") return { ok: false, error: "Advisor accounts cannot be mentors or mentees." };
  if (target) {
    const dup = await get("SELECT 1 FROM advising_links WHERE (parent_id = ?1 AND child_id = ?2) OR (parent_id = ?2 AND child_id = ?1)", [from.id, target.id]);
    if (dup) return { ok: false, error: "You are already connected." };
  }
  // Only one open invite per pair and kind.
  await run("DELETE FROM advising_invites WHERE from_id = ? AND lower(to_email) = ? AND kind = ? AND used_at IS NULL", [from.id, to, kind]);
  const token = crypto.randomBytes(24).toString("base64url");
  await run("INSERT INTO advising_invites(token, kind, from_id, to_email, expires_at, used_at, created_at) VALUES(?,?,?,?,?,NULL,?)", [
    token, kind, from.id, to, kind === "advisor_request" ? null : Date.now() + INVITE_TTL_MS, nowIso(),
  ]);
  const url = inviteUrl(token);
  const c = COPY[kind](from.name);
  const inboxed = await sendToUser(to, { kind: "invite", title: c.title, body: c.body, sender: from.name, linkUrl: url, linkLabel: c.label });
  // The email is only a nudge: details and the accept button live in the 5Cycle inbox.
  await sendEmail(to, "You have a new invite on 5Cycle", `${from.name} sent you something on 5Cycle. Open your 5Cycle inbox to review and accept it: ${siteOrigin()}/inbox${inboxed ? "" : `\n\nNo account yet? Sign up with this email address first, then use this link: ${url}`}`);
  return { ok: true, url, inboxed };
}

export type InviteView = { token: string; kind: InviteKind; from: Person; to_email: string; expired: boolean; used: boolean };
export async function getInvite(token: string): Promise<InviteView | null> {
  const r = await get<{ token: string; kind: InviteKind; from_id: string; to_email: string; expires_at: number | null; used_at: string | null }>("SELECT * FROM advising_invites WHERE token = ?", [token]);
  if (!r) return null;
  const from = await personById(r.from_id);
  if (!from) return null;
  return { token: r.token, kind: r.kind, from, to_email: r.to_email, expired: r.expires_at !== null && Number(r.expires_at) < Date.now(), used: !!r.used_at };
}

export async function acceptInvite(user: UserRow, token: string): Promise<{ ok: true; kind: InviteKind; fromName: string } | { ok: false; error: string }> {
  const inv = await getInvite(token);
  if (!inv) return { ok: false, error: "This link is not valid." };
  if (inv.used) return { ok: false, error: "This link was already used." };
  if (inv.expired) return { ok: false, error: "This invite expired. Ask for a new one." };
  if (inv.to_email.toLowerCase() !== user.email.toLowerCase()) return { ok: false, error: `This invite was sent to ${inv.to_email}. Sign in with that email.` };
  if (inv.kind === "advisor_request" && user.role !== "advisor") return { ok: false, error: "Only an advisor account can accept this." };
  if (inv.kind !== "advisor_request" && user.role === "advisor") return { ok: false, error: "Advisor accounts cannot be mentors or mentees." };
  const role = inv.kind === "mentor" ? "mentor" : inv.kind === "mentee" ? "mentee" : "advisee";
  // mentor / mentee: parent = inviter, child = acceptor. advisor_request: the student asked, the advisor accepts.
  const [parent, child] = inv.kind === "advisor_request" ? [user.id, inv.from.id] : [inv.from.id, user.id];
  await batchRun([
    { sql: "INSERT OR IGNORE INTO advising_links(parent_id, child_id, role, created_at) VALUES(?,?,?,?)", params: [parent, child, role, nowIso()] },
    { sql: "UPDATE advising_invites SET used_at = ? WHERE token = ?", params: [nowIso(), token] },
  ]);
  const who = user.name;
  await sendToUser(inv.from.email, { kind: "update", title: `${who} accepted your ${inv.kind === "advisor_request" ? "advisor request" : "invite"}`, body: `${who} is now connected with you on 5Cycle.`, sender: who });
  return { ok: true, kind: inv.kind, fromName: inv.from.name };
}

export async function pendingInvitesFrom(userId: string, kind: InviteKind) {
  return all<{ token: string; to_email: string; expires_at: number | null; created_at: string }>(
    "SELECT token, to_email, expires_at, created_at FROM advising_invites WHERE from_id = ? AND kind = ? AND used_at IS NULL AND (expires_at IS NULL OR expires_at > ?) ORDER BY created_at DESC",
    [userId, kind, Date.now()],
  );
}

export async function removeLink(actorId: string, otherId: string): Promise<void> {
  // Either side can end a link; the advisor can also drop a mentor (their mentees stay with that mentor).
  await run("DELETE FROM advising_links WHERE (parent_id = ?1 AND child_id = ?2) OR (parent_id = ?2 AND child_id = ?1)", [actorId, otherId]);
}

/** Advisors only get the home page, catalog and advising pages: send them away from student-only pages. */
export async function bounceAdvisor(): Promise<void> {
  const { currentUser } = await import("@/lib/session");
  const { redirect } = await import("next/navigation");
  if ((await currentUser())?.role === "advisor") redirect("/advisor");
}

/** Remove a connection. Either side can; an advisor can also remove a mentee of one of their mentors. */
export async function removeAs(actor: UserRow, otherId: string): Promise<void> {
  await removeLink(actor.id, otherId);
  if (actor.role === "advisor") {
    await run(
      "DELETE FROM advising_links WHERE child_id = ?1 AND role = 'mentee' AND parent_id IN (SELECT child_id FROM advising_links WHERE parent_id = ?2 AND role = 'mentor')",
      [otherId, actor.id],
    );
  }
}

export type Audience = { value: string; label: string };
/** Who this person may send mail to, as selectable audiences. */
export async function audiencesFor(u: UserRow): Promise<Audience[]> {
  if (u.role === "advisor") {
    const mentors = await mentorsOf(u.id);
    return [
      { value: "students", label: "All my students" },
      { value: "mentors", label: "All my mentors" },
      ...mentors.map((m) => ({ value: `mentor:${m.id}`, label: `${m.name}'s mentees` })),
    ];
  }
  return [{ value: "mentees", label: "All my mentees" }];
}
export async function recipientsFor(u: UserRow, audience: string): Promise<Person[]> {
  if (u.role === "advisor") {
    if (audience === "students") return allStudentsOf(u.id);
    if (audience === "mentors") return (await mentorsOf(u.id)).map(({ mentees: _m, ...p }) => (void _m, p));
    if (audience.startsWith("mentor:")) {
      const m = (await mentorsOf(u.id)).find((x) => x.id === audience.slice(7));
      return m ? m.mentees : [];
    }
    return [];
  }
  return audience === "mentees" && (await isMentor(u.id)) ? menteesOf(u.id) : [];
}
