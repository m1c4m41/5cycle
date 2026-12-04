/**
 * Advising: advisors -> mentors (students) -> mentees, plus students who asked an advisor directly.
 * Everything that decides who can see whose four-year schedule lives in canViewPlan().
 */
import crypto from "node:crypto";
import { all, batchRun, get, newId, nowIso, run } from "@/lib/db";
import { sendEmail, sendToUser } from "@/lib/notify";
import type { UserRow } from "@/lib/types";

export const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
export type InviteKind = "mentor" | "mentee" | "advisor_request" | "advisee";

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

/** Is this student one of the viewer's own (direct link, or an advisor's mentor's mentee)? Says nothing about being allowed to look right now. */
export async function canReach(viewerId: string, studentId: string): Promise<boolean> {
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
  advisee: (f) => ({ title: `${f} invited you to be one of their students`, body: `${f} (advisor) invited you to connect on 5Cycle. If you accept, they can ask to look at your four-year course schedule, and you approve each viewing time. This invite expires in 24 hours.`, label: "Review invite" }),
  advisor_request: (f) => ({ title: `${f} asked you to be their advisor`, body: `${f} entered your email as their advisor on 5Cycle. If you accept, you can see their four-year course schedule. This request does not expire.`, label: "Review request" }),
};

/** Create (or refresh) an invite, drop a note in the invitee's inbox if they have an account, and email a nudge to check the inbox. */
export async function createInvite(from: UserRow, kind: InviteKind, toEmailRaw: string): Promise<{ ok: true; url: string; inboxed: boolean } | { ok: false; error: string }> {
  const to = toEmailRaw.trim().toLowerCase();
  if (!validEmail(to)) return { ok: false, error: "Enter a valid email address." };
  if (to === from.email.toLowerCase()) return { ok: false, error: "That is your own email." };
  const target = await get<{ id: string; role: string }>("SELECT id, role FROM users WHERE lower(email) = ?", [to]);
  if (kind === "advisor_request" && target && target.role !== "advisor") return { ok: false, error: "That person has not set up an advisor account on 5Cycle." };
  if (kind === "advisee" && from.role !== "advisor") return { ok: false, error: "Only advisors can invite students." };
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
  const role = inv.kind === "mentor" ? "mentor" : inv.kind === "mentee" ? "mentee" : "advisee"; // advisee: from a student request or an advisor invite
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

/* ------------------------------ sessions ------------------------------ */
// A host (advisor or mentor) can look at a student's plan only inside an accepted session window.

export type SessionRow = { id: string; host_id: string; student_id: string; title: string | null; starts_at: number; ends_at: number; status: string };
export const isLive = (r: Pick<SessionRow, "starts_at" | "ends_at" | "status">, now = Date.now()) =>
  r.status === "accepted" && Number(r.starts_at) <= now && now <= Number(r.ends_at);

/** The live session (if any) that lets `hostId` see `studentId`'s plan. */
export async function liveSession(hostId: string, studentId: string): Promise<SessionRow | undefined> {
  const now = Date.now();
  return get<SessionRow>(
    "SELECT * FROM advising_sessions WHERE host_id = ? AND student_id = ? AND status = 'accepted' AND starts_at <= ? AND ends_at >= ? ORDER BY ends_at DESC LIMIT 1",
    [hostId, studentId, now, now],
  );
}

/** The one rule for seeing a student's four-year plan: your own, or a student of yours during a live session they accepted. */
export async function canViewPlan(viewerId: string, studentId: string): Promise<boolean> {
  if (viewerId === studentId) return true;
  return (await canReach(viewerId, studentId)) && !!(await liveSession(viewerId, studentId));
}

/** America/Los_Angeles wall-clock date ("2026-12-05") and time ("14:30") to epoch ms. */
export function laToMs(date: string, time: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
  const at = (ms: number) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  };
  let ms = guess - (at(guess) - guess);
  ms -= at(ms) - guess; // second pass settles DST edges
  return Number.isFinite(ms) ? ms : null;
}
export const fmtWindow = (a: number, b: number) =>
  `${new Date(a).toLocaleString("en-US", { timeZone: "America/Los_Angeles", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} – ${new Date(b).toLocaleTimeString("en-US", { timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit" })} PT`;

/** Who this host could send a session to. */
export async function reachableStudents(host: UserRow): Promise<Person[]> {
  return host.role === "advisor" ? allStudentsOf(host.id) : menteesOf(host.id);
}

export async function createSessions(host: UserRow, studentIds: string[], title: string, startsAt: number, endsAt: number): Promise<{ ok: true; n: number } | { ok: false; error: string }> {
  if (endsAt <= startsAt) return { ok: false, error: "The end time has to be after the start." };
  if (endsAt < Date.now()) return { ok: false, error: "That time has already passed." };
  if (endsAt - startsAt > 8 * 3600_000) return { ok: false, error: "A session can be at most 8 hours long." };
  const allowed = new Map((await reachableStudents(host)).map((p) => [p.id, p]));
  const targets = [...new Set(studentIds)].filter((id) => allowed.has(id));
  if (!targets.length) return { ok: false, error: "Pick at least one student." };
  const win = fmtWindow(startsAt, endsAt);
  for (const id of targets) {
    const p = allowed.get(id)!;
    const sid = newId("ses-");
    await run("INSERT INTO advising_sessions(id, host_id, student_id, title, starts_at, ends_at, status, created_at) VALUES(?,?,?,?,?,?, 'pending', ?)", [sid, host.id, id, title || null, startsAt, endsAt, nowIso()]);
    await sendToUser(p.email, {
      kind: "invite", title: `${host.name} wants to meet: ${win}`, sender: host.name,
      body: `${host.name} (${host.role === "advisor" ? "advisor" : "mentor"}) proposed an advising session${title ? ` "${title}"` : ""}. If you accept, they can look at your four-year course schedule only during ${win}, and suggest changes that you approve or decline.`,
      linkUrl: `${siteOrigin()}/advising/session?id=${sid}`, linkLabel: "Accept or decline",
    });
    await sendEmail(p.email, "You have a new invite on 5Cycle", `${host.name} sent you a session invite on 5Cycle. Open your 5Cycle inbox to review it: ${siteOrigin()}/inbox`);
  }
  return { ok: true, n: targets.length };
}

export async function sessionById(id: string) {
  return get<SessionRow & { host_name: string; host_role: string; student_name: string }>(
    "SELECT s.*, h.name host_name, h.role host_role, st.name student_name FROM advising_sessions s JOIN users h ON h.id = s.host_id JOIN users st ON st.id = s.student_id WHERE s.id = ?",
    [id],
  );
}
export async function respondSession(student: UserRow, id: string, yes: boolean): Promise<{ ok: boolean; error?: string }> {
  const s = await sessionById(id);
  if (!s || s.student_id !== student.id) return { ok: false, error: "This session is not yours." };
  if (s.status !== "pending") return { ok: false, error: "You already answered this one." };
  if (Number(s.ends_at) < Date.now()) return { ok: false, error: "That time has already passed." };
  await run("UPDATE advising_sessions SET status = ? WHERE id = ?", [yes ? "accepted" : "declined", id]);
  const host = await personById(s.host_id);
  if (host) await sendToUser(host.email, { kind: "update", title: `${student.name} ${yes ? "accepted" : "declined"} your session`, body: yes ? `You can look at ${student.name}'s four-year schedule during ${fmtWindow(Number(s.starts_at), Number(s.ends_at))}.` : `${student.name} declined the session on ${fmtWindow(Number(s.starts_at), Number(s.ends_at))}.`, sender: student.name });
  return { ok: true };
}
/** Either side can end a session now. */
export async function endSessionNow(actorId: string, id: string): Promise<boolean> {
  const r = await run("UPDATE advising_sessions SET status = 'ended', ends_at = ? WHERE id = ? AND (host_id = ? OR student_id = ?) AND status = 'accepted'", [Date.now(), id, actorId, actorId]);
  return Number(r.changes) > 0;
}
/** Sessions this person is part of from now on (host view lists their students, student view lists their hosts). */
export async function sessionsOfHost(hostId: string) {
  return all<SessionRow & { student_name: string }>(
    "SELECT s.*, u.name student_name FROM advising_sessions s JOIN users u ON u.id = s.student_id WHERE s.host_id = ? AND s.ends_at >= ? AND s.status IN ('pending','accepted') ORDER BY s.starts_at",
    [hostId, Date.now()],
  );
}
export async function sessionsOfStudent(studentId: string) {
  return all<SessionRow & { host_name: string }>(
    "SELECT s.*, u.name host_name FROM advising_sessions s JOIN users u ON u.id = s.host_id WHERE s.student_id = ? AND s.ends_at >= ? AND s.status IN ('pending','accepted') ORDER BY s.starts_at",
    [studentId, Date.now()],
  );
}
/** Students this host can look at right now. */
export async function liveStudents(hostId: string): Promise<(Person & { ends_at: number })[]> {
  const now = Date.now();
  return all(
    `SELECT ${PERSON}, MAX(s.ends_at) ends_at FROM advising_sessions s JOIN users u ON u.id = s.student_id
      WHERE s.host_id = ? AND s.status = 'accepted' AND s.starts_at <= ? AND s.ends_at >= ? GROUP BY u.id ORDER BY u.name`,
    [hostId, now, now],
  );
}

/* ----------------------------- suggestions ---------------------------- */

export async function createSuggestions(from: UserRow, toIds: string[], action: "add" | "remove", sectionId: string): Promise<{ ok: true; n: number } | { ok: false; error: string }> {
  const sec = await get<{ id: string; label: string }>(
    "SELECT id, (course_code || ' — ' || title) label FROM sections WHERE id = ?",
    [sectionId],
  ).catch(() => undefined);
  const label = sec?.label ?? sectionId;
  let n = 0;
  for (const to of [...new Set(toIds)]) {
    if (!(await canViewPlan(from.id, to))) continue;
    const st = await personById(to);
    if (!st) continue;
    const dup = await get("SELECT 1 FROM suggestions WHERE from_id = ? AND to_id = ? AND action = ? AND section_id = ? AND status = 'pending'", [from.id, to, action, sectionId]);
    if (dup) continue;
    const id = newId("sug-");
    await run("INSERT INTO suggestions(id, from_id, to_id, action, section_id, label, status, created_at) VALUES(?,?,?,?,?,?, 'pending', ?)", [id, from.id, to, action, sectionId, label, nowIso()]);
    await sendToUser(st.email, {
      kind: "invite", title: `${from.name} made a suggestion`, sender: from.name,
      body: `${from.name} suggests you ${action === "add" ? "add" : "remove"} ${label} ${action === "add" ? "to" : "from"} your plan. Nothing changes unless you accept.`,
      linkUrl: `${siteOrigin()}/advising/suggestion?id=${id}`, linkLabel: "Review suggestion",
    });
    n++;
  }
  if (!n) return { ok: false, error: "Nothing was sent: you need a live session with the student, or the suggestion was already pending." };
  return { ok: true, n };
}
export async function suggestionById(id: string) {
  return get<{ id: string; from_id: string; to_id: string; action: "add" | "remove"; section_id: string; label: string; status: string; from_name: string }>(
    "SELECT g.*, u.name from_name FROM suggestions g JOIN users u ON u.id = g.from_id WHERE g.id = ?",
    [id],
  );
}
export async function respondSuggestion(student: UserRow, id: string, yes: boolean, force = false): Promise<{ ok: boolean; error?: string; conflict?: boolean }> {
  const g = await suggestionById(id);
  if (!g || g.to_id !== student.id) return { ok: false, error: "This suggestion is not yours." };
  if (g.status !== "pending") return { ok: false, error: "You already answered this one." };
  if (yes) {
    const { addToSchedule, removeFromSchedule } = await import("@/lib/schedule");
    if (g.action === "add") {
      const r = await addToSchedule(student.id, g.section_id, { status: "planned", force });
      if (!r.ok) return { ok: false, error: r.error, conflict: !!r.conflicts?.length };
    } else await removeFromSchedule(student.id, g.section_id);
  }
  // The sender is not told either way: from their side the change just looks made.
  await run("UPDATE suggestions SET status = ? WHERE id = ?", [yes ? "accepted" : "declined", id]);
  return { ok: true };
}

/* ------------------------------ mail / mode --------------------------- */

export type Audience = { value: string; label: string };
export async function audiencesFor(u: UserRow): Promise<Audience[]> {
  if (u.role === "advisor") {
    return [
      { value: "students", label: "All students" },
      { value: "mentors", label: "Only mentors" },
      { value: "mentees", label: "Only mentees" },
    ];
  }
  return [{ value: "mentees", label: "All my mentees" }];
}
/** `picked` (checkboxes) wins over the group choice; either way only people this sender is connected to. */
export async function recipientsFor(u: UserRow, audience: string, picked: string[] = []): Promise<Person[]> {
  const everyone: Person[] = u.role === "advisor" ? await allStudentsOf(u.id) : await menteesOf(u.id);
  if (picked.length) return everyone.filter((p) => picked.includes(p.id));
  if (u.role !== "advisor") return audience === "mentees" && (await isMentor(u.id)) ? everyone : [];
  const mentors = await mentorsOf(u.id);
  const mentorIds = new Set(mentors.map((m) => m.id));
  if (audience === "students") return everyone;
  if (audience === "mentors") return everyone.filter((p) => mentorIds.has(p.id));
  if (audience === "mentees") return everyone.filter((p) => !mentorIds.has(p.id));
  return [];
}

/** Students grouped for pickers: one group per mentor, then everyone A-Z. */
export async function pickerGroups(advisor: UserRow): Promise<{ label: string; people: Person[] }[]> {
  const mentors = await mentorsOf(advisor.id);
  return [
    ...mentors.filter((m) => m.mentees.length).map((m) => ({ label: `${m.name}'s mentees`, people: m.mentees })),
    { label: "All students (A–Z)", people: await allStudentsOf(advisor.id) },
  ];
}

export async function userRowById(id: string): Promise<UserRow | undefined> {
  return get<UserRow>("SELECT id, email, name, school, grad_year, major_id, major2_id, minor_id, track_id, advisor, role, contact_email, booking_url FROM users WHERE id = ?", [id]);
}

/** Suggestions waiting on this student, newest first. */
export async function pendingSuggestionsFor(studentId: string) {
  return all<{ id: string; action: "add" | "remove"; section_id: string; label: string; from_name: string; created_at: string }>(
    "SELECT g.id, g.action, g.section_id, g.label, g.created_at, u.name from_name FROM suggestions g JOIN users u ON u.id = g.from_id WHERE g.to_id = ? AND g.status = 'pending' ORDER BY g.created_at DESC LIMIT 20",
    [studentId],
  );
}
/** Advisors / mentors who can see this student's plan right now. */
export async function liveHostsFor(studentId: string) {
  const now = Date.now();
  return all<{ id: string; name: string; role: string; starts_at: number; ends_at: number }>(
    "SELECT s.id, u.name, u.role, s.starts_at, s.ends_at FROM advising_sessions s JOIN users u ON u.id = s.host_id WHERE s.student_id = ? AND s.status = 'accepted' AND s.starts_at <= ? AND s.ends_at >= ? ORDER BY s.ends_at",
    [studentId, now, now],
  );
}

export type PickerCategory = { key: string; label: string; groups: { label: string; people: Person[] }[] };
/** Students for a picker, split into Mentors / Mentees (by mentor) / Students. Categories that are empty are left out, so an advisor with no mentors just gets one list. */
export async function pickerCategories(u: UserRow): Promise<PickerCategory[]> {
  if (u.role !== "advisor") {
    const p = await menteesOf(u.id);
    return p.length ? [{ key: "mentees", label: "Mentees", groups: [{ label: "", people: p }] }] : [];
  }
  const [mentors, all] = await Promise.all([mentorsOf(u.id), allStudentsOf(u.id)]);
  const mentorIds = new Set(mentors.map((m) => m.id));
  const menteeIds = new Set(mentors.flatMap((m) => m.mentees.map((x) => x.id)));
  const cats: PickerCategory[] = [];
  if (mentors.length) cats.push({ key: "mentors", label: "Mentors", groups: [{ label: "", people: mentors.map(({ mentees: _m, ...p }) => (void _m, p)) }] });
  const menteeGroups = mentors.filter((m) => m.mentees.length).map((m) => ({ label: `${m.name}’s mentees`, people: m.mentees }));
  if (menteeGroups.length) cats.push({ key: "mentees", label: "Mentees", groups: menteeGroups });
  const direct = all.filter((p) => !mentorIds.has(p.id) && !menteeIds.has(p.id));
  if (direct.length) cats.push({ key: "students", label: mentors.length ? "Other students" : "Students", groups: [{ label: "", people: direct }] });
  return cats;
}

/** Classes a student has pending "add" suggestions for in a term (shown in neon blue on the grid), plus classes with a pending "remove". */
export async function pendingForGrid(studentId: string, termId?: string, hostId?: string) {
  // The student sees what is still waiting on them. A host sees everything they ever suggested as applied, whether the student accepted or declined, so they never learn the answer from the plan.
  const raw = hostId
    ? await all<{ section_id: string; action: "add" | "remove" }>("SELECT section_id, action FROM suggestions WHERE to_id = ? AND from_id = ? ORDER BY created_at, id", [studentId, hostId])
    : await all<{ section_id: string; action: "add" | "remove" }>("SELECT section_id, action FROM suggestions WHERE to_id = ? AND status = 'pending'", [studentId]);
  const last = new Map<string, "add" | "remove">();
  for (const r of raw) last.set(r.section_id, r.action);
  const rows = [...last].map(([section_id, action]) => ({ section_id, action }));
  const { getSectionsByIds } = await import("@/lib/catalog");
  const adds = await getSectionsByIds(rows.filter((r) => r.action === "add").map((r) => r.section_id));
  return { adds: termId ? adds.filter((a) => a.term_id === termId) : adds, removing: new Set(rows.filter((r) => r.action === "remove").map((r) => r.section_id)) };
}
