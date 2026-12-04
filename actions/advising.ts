"use server";
/** Advising actions: invites (mentor / mentee), accepting, disconnecting, contact details. Plain-<form> actions that redirect back with ?ok / ?err. */
import { redirect } from "next/navigation";
import { get, run } from "@/lib/db";
import { acceptInvite, createInvite, createSessions, createSuggestions, endSessionNow, isMentor, laToMs, recipientsFor, removeAs, respondSession, respondSuggestion, siteOrigin } from "@/lib/advising";
import { cookies } from "next/headers";
import { feedUrlOk, syncFeed, TZ } from "@/lib/calendar";
import { zoned } from "@/lib/calendar";
import { newId } from "@/lib/db";
import { MODE_COOKIE, TARGETS_COOKIE, inAdvisingMode, suggestTargets } from "@/lib/advising-mode";
import { sendEmail, sendToUser } from "@/lib/notify";
import { assertActionsEnabled, formStr, safeNext, studentOrRedirect, userOrRedirect } from "@/lib/server";

const go = (path: string, key: "ok" | "err", msg: string): never => {
  const sep = path.includes("?") ? "&" : "?";
  return redirect(`${path}${sep}${key}=${encodeURIComponent(msg)}`);
};

/** Advisor: invite a mentor or a student, chosen in the form. */
export async function inviteAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const me = await userOrRedirect("/login?next=/advisor");
  if (me.role !== "advisor") go("/advisor", "err", "Only advisors can invite mentors.");
  const v = await get<{ v: string | null }>("SELECT email_verified_at v FROM users WHERE id = ?", [me.id]);
  if (!v?.v) go("/advisor?tab=invite", "err", "Verify your email first (check your inbox for the code), then you can send invites.");
  const email = formStr(fd, "email");
  const r = await createInvite(me, formStr(fd, "kind") === "advisee" ? "advisee" : "mentor", email);
  if (!r.ok) go("/advisor?tab=invite", "err", r.error);
  go("/advisor?tab=invite", "ok", `Invite sent to ${email.toLowerCase()}. The link expires in 24 hours.`);
}

export async function inviteMenteeAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const me = await userOrRedirect("/login?next=/mentor");
  if (!(await isMentor(me.id))) go("/", "err", "Only mentors can invite mentees.");
  const email = formStr(fd, "email");
  const r = await createInvite(me, "mentee", email);
  if (!r.ok) go("/mentor?tab=invite", "err", r.error);
  go("/mentor?tab=invite", "ok", `Invite sent to ${email.toLowerCase()}. The link expires in 24 hours.`);
}

export async function acceptInviteAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const token = formStr(fd, "token");
  const me = await userOrRedirect(`/login?next=${encodeURIComponent(`/advising/accept?token=${token}`)}`);
  const r = await acceptInvite(me, token);
  if (!r.ok) go(`/advising/accept?token=${encodeURIComponent(token)}`, "err", r.error);
  else redirect(r.kind === "mentor" ? "/mentor?ok=You%20are%20now%20a%20mentor." : r.kind === "advisee" ? "/planner?ok=Connected." : r.kind === "advisor_request" ? "/advisor?ok=Student%20added." : "/planner?ok=You%20are%20now%20a%20mentee.");
}

export async function disconnectAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const me = await userOrRedirect();
  const other = formStr(fd, "id");
  await removeAs(me, other);
  go(safeNext(formStr(fd, "next"), "/planner"), "ok", "Disconnected.");
}

export async function saveContactAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const me = await userOrRedirect();
  const next = safeNext(formStr(fd, "next"), "/advisor");
  if (me.role !== "advisor" && !(await isMentor(me.id))) go(next, "err", "Only advisors and mentors can add contact details.");
  const email = formStr(fd, "contact_email").toLowerCase();
  let url = formStr(fd, "booking_url");
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) go(next, "err", "That contact email does not look right.");
  if (url) {
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    try { new URL(url); } catch { go(next, "err", "That booking link does not look right."); }
  }
  await run("UPDATE users SET contact_email = ?, booking_url = ? WHERE id = ?", [email || null, url || null, me.id]);
  go(next, "ok", "Contact details saved. Your students will see them in their planner.");
}

export async function sendMailAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const me = await userOrRedirect();
  const next = safeNext(formStr(fd, "next"), "/advisor?tab=mail");
  if (me.role !== "advisor" && !(await isMentor(me.id))) go(next, "err", "Only advisors and mentors can send mail.");
  const title = formStr(fd, "title").slice(0, 120);
  const body = formStr(fd, "body").slice(0, 2000);
  if (!title || !body) go(next, "err", "Write a subject and a message.");
  const people = await recipientsFor(me, formStr(fd, "audience"), fd.getAll("to").map(String));
  if (people.length === 0) go(next, "err", "There is nobody in that group yet.");
  for (const p of people) {
    await sendToUser(p.email, { kind: "mail", title, body, sender: me.name });
    await sendEmail(p.email, "You have a new message on 5Cycle", `${me.name} sent you a message on 5Cycle. Open your 5Cycle inbox to read it: ${siteOrigin()}/inbox`);
  }
  go(next, "ok", `Sent to ${people.length} ${people.length === 1 ? "person" : "people"}.`);
}

/* ------------------------ advising mode, sessions ------------------------ */

export async function enterModeAction(): Promise<void> {
  const me = await userOrRedirect("/login?next=/mentor");
  if (!(await isMentor(me.id))) go("/planner", "err", "Only mentors can enter advising mode.");
  (await cookies()).set(MODE_COOKIE, me.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 8 * 3600 });
  redirect("/mentor");
}
export async function exitModeAction(): Promise<void> {
  const me = await userOrRedirect();
  // Leaving advising mode ends any session still running.
  const now = Date.now();
  await run("UPDATE advising_sessions SET status = 'ended', ends_at = ? WHERE host_id = ? AND status = 'accepted' AND starts_at <= ? AND ends_at >= ?", [now, me.id, now, now]);
  const jar = await cookies();
  jar.delete(MODE_COOKIE);
  jar.delete(TARGETS_COOKIE);
  jar.delete("adv_view");
  redirect("/planner");
}

export async function sendSessionAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const me = await userOrRedirect();
  const back = safeNext(formStr(fd, "next"), me.role === "advisor" ? "/advisor?tab=sessions" : "/mentor");
  if (!(await inAdvisingMode(me))) go(back, "err", "Enter advising mode first.");
  const startsAt = laToMs(formStr(fd, "date"), formStr(fd, "start"));
  const endsAt = laToMs(formStr(fd, "date"), formStr(fd, "end"));
  if (!startsAt || !endsAt) go(back, "err", "Pick a day, a start time and an end time.");
  const r = await createSessions(me, fd.getAll("to").map(String), formStr(fd, "title").slice(0, 80), startsAt!, endsAt!);
  if (!r.ok) go(back, "err", r.error);
  else go(back, "ok", `Session invite sent to ${r.n} ${r.n === 1 ? "student" : "students"}. Access starts only after they accept.`);
}

export async function answerSessionAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const id = formStr(fd, "id");
  const me = await userOrRedirect(`/login?next=${encodeURIComponent(`/advising/session?id=${id}`)}`);
  const r = await respondSession(me, id, formStr(fd, "answer") === "yes");
  if (!r.ok) go(`/advising/session?id=${encodeURIComponent(id)}`, "err", r.error ?? "Could not save.");
  go(`/advising/session?id=${encodeURIComponent(id)}`, "ok", formStr(fd, "answer") === "yes" ? "Accepted." : "Declined.");
}

export async function endSessionAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const me = await userOrRedirect();
  await endSessionNow(me.id, formStr(fd, "id"));
  go(safeNext(formStr(fd, "next"), "/planner"), "ok", "Session ended.");
}

/** Which students "Suggest" buttons send to (only ones with a live session count). */
export async function setTargetsAction(fd: FormData): Promise<void> {
  const me = await userOrRedirect();
  const next = safeNext(formStr(fd, "next"), "/planner");
  const jar = await cookies();
  if (formStr(fd, "clear")) jar.delete(TARGETS_COOKIE);
  else jar.set(TARGETS_COOKIE, fd.getAll("to").map(String).join(","), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 8 * 3600 });
  void me;
  redirect(next);
}

export async function suggestAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const me = await userOrRedirect();
  const next = safeNext(formStr(fd, "next"), "/planner");
  const targets = await suggestTargets(me);
  if (!targets.length) go(next, "err", "Choose students with a live session first.");
  const action = formStr(fd, "action") === "remove" ? "remove" : "add";
  const r = await createSuggestions(me, targets.map((t) => t.id), action, formStr(fd, "sectionId"));
  if (!r.ok) go(next, "err", r.error);
  else go(next, "ok", `Suggestion sent to ${r.n} ${r.n === 1 ? "student" : "students"}. It only changes their plan if they accept.`);
}

export async function answerSuggestionAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const id = formStr(fd, "id");
  const me = await studentOrRedirect(`/login?next=${encodeURIComponent(`/advising/suggestion?id=${id}`)}`);
  const r = await respondSuggestion(me, id, formStr(fd, "answer") === "yes", formStr(fd, "force") === "1");
  const path = `/advising/suggestion?id=${encodeURIComponent(id)}`;
  const back = formStr(fd, "next") ? safeNext(formStr(fd, "next"), path) : "";
  if (!r.ok) go(r.conflict ? `${path}&conflict=1` : back || path, "err", r.error ?? "Could not apply.");
  go(back || path, "ok", formStr(fd, "answer") === "yes" ? "Applied to your plan." : "Ignored.");
}

/* ------------------------------- calendar ------------------------------- */

async function hostOrBack(_back: string) {
  const me = await userOrRedirect();
  if (me.role !== "advisor" && !(await isMentor(me.id))) go("/planner", "err", "Only advisors and mentors have a calendar.");
  return { me };
}

export async function saveFeedAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const back = safeNext(formStr(fd, "next"), "/advisor?tab=calendar");
  const { me } = await hostOrBack(back);
  const url = feedUrlOk(formStr(fd, "url"));
  if (!url) go(back, "err", "Paste the secret iCal address from Google Calendar (it starts with https://calendar.google.com/…). Outlook and iCloud calendar links work too.");
  await run("INSERT INTO calendar_feeds(user_id, url, last_synced, last_error) VALUES(?,?,NULL,NULL) ON CONFLICT(user_id) DO UPDATE SET url = excluded.url, last_synced = NULL, last_error = NULL", [me.id, url!]);
  const r = await syncFeed(me.id);
  if (!r.ok) go(back, "err", r.error);
  else go(back, "ok", `Calendar synced: ${r.n} upcoming meeting${r.n === 1 ? "" : "s"}.`);
}
export async function syncNowAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const back = safeNext(formStr(fd, "next"), "/advisor?tab=calendar");
  const { me } = await hostOrBack(back);
  const r = await syncFeed(me.id);
  if (!r.ok) go(back, "err", r.error);
  else go(back, "ok", `Synced: ${r.n} upcoming meeting${r.n === 1 ? "" : "s"}.`);
}
export async function removeFeedAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const back = safeNext(formStr(fd, "next"), "/advisor?tab=calendar");
  const { me } = await hostOrBack(back);
  await run("DELETE FROM calendar_feeds WHERE user_id = ?", [me.id]);
  await run("DELETE FROM calendar_events WHERE user_id = ? AND source = 'ics'", [me.id]);
  go(back, "ok", "Calendar disconnected.");
}
export async function addMeetingAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const back = safeNext(formStr(fd, "next"), "/advisor?tab=calendar");
  const { me } = await hostOrBack(back);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(formStr(fd, "date")), a = /^(\d{2}):(\d{2})$/.exec(formStr(fd, "start")), b = /^(\d{2}):(\d{2})$/.exec(formStr(fd, "end"));
  const title = formStr(fd, "title").slice(0, 120);
  if (!m || !a || !b || !title) go(back, "err", "Add a title, a day, and start and end times.");
  const st = zoned(+m![1], +m![2], +m![3], +a![1], +a![2], TZ), en = zoned(+m![1], +m![2], +m![3], +b![1], +b![2], TZ);
  if (en <= st) go(back, "err", "The end time has to be after the start.");
  let link = formStr(fd, "link");
  if (link && !/^https?:\/\//i.test(link)) link = `https://${link}`;
  const emails = formStr(fd, "emails").split(/[\s,;]+/).map((x) => x.toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
  await run("INSERT INTO calendar_events(id, user_id, source, starts_at, ends_at, title, link, attendees) VALUES(?,?,?,?,?,?,?,?)", [newId("cal-"), me.id, "manual", st, en, title, link || null, JSON.stringify(emails)]);
  go(back, "ok", "Meeting added.");
}
export async function deleteMeetingAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const back = safeNext(formStr(fd, "next"), "/advisor?tab=calendar");
  const { me } = await hostOrBack(back);
  await run("DELETE FROM calendar_events WHERE id = ? AND user_id = ? AND source = 'manual'", [formStr(fd, "id"), me.id]);
  go(back, "ok", "Meeting removed.");
}
