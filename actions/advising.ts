"use server";
/** Advising actions: invites (mentor / mentee), accepting, disconnecting, contact details. Plain-<form> actions that redirect back with ?ok / ?err. */
import { redirect } from "next/navigation";
import { get, run } from "@/lib/db";
import { acceptInvite, createInvite, isMentor, recipientsFor, removeAs, siteOrigin } from "@/lib/advising";
import { sendEmail, sendToUser } from "@/lib/notify";
import { assertActionsEnabled, formStr, safeNext, userOrRedirect } from "@/lib/server";

const go = (path: string, key: "ok" | "err", msg: string): never => {
  const sep = path.includes("?") ? "&" : "?";
  return redirect(`${path}${sep}${key}=${encodeURIComponent(msg)}`);
};

export async function inviteMentorAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const me = await userOrRedirect("/login?next=/advisor");
  if (me.role !== "advisor") go("/advisor", "err", "Only advisors can invite mentors.");
  const v = await get<{ v: string | null }>("SELECT email_verified_at v FROM users WHERE id = ?", [me.id]);
  if (!v?.v) go("/advisor?tab=invite", "err", "Verify your email first (check your inbox for the code), then you can send invites.");
  const email = formStr(fd, "email");
  const r = await createInvite(me, "mentor", email);
  if (!r.ok) go("/advisor?tab=invite", "err", r.error);
  go("/advisor?tab=invite", "ok", `Invite sent to ${email.toLowerCase()}. The link expires in 24 hours.`);
}

export async function inviteMenteeAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const me = await userOrRedirect("/login?next=/mentor");
  if (!(await isMentor(me.id))) go("/", "err", "Only mentors can invite mentees.");
  const email = formStr(fd, "email");
  const r = await createInvite(me, "mentee", email);
  if (!r.ok) go("/mentor", "err", r.error);
  go("/mentor", "ok", `Invite sent to ${email.toLowerCase()}. The link expires in 24 hours.`);
}

export async function acceptInviteAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const token = formStr(fd, "token");
  const me = await userOrRedirect(`/login?next=${encodeURIComponent(`/advising/accept?token=${token}`)}`);
  const r = await acceptInvite(me, token);
  if (!r.ok) go(`/advising/accept?token=${encodeURIComponent(token)}`, "err", r.error);
  else redirect(r.kind === "mentor" ? "/mentor?ok=You%20are%20now%20a%20mentor." : r.kind === "advisor_request" ? "/advisor?ok=Student%20added." : "/planner?ok=You%20are%20now%20a%20mentee.");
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
  const people = await recipientsFor(me, formStr(fd, "audience"));
  if (people.length === 0) go(next, "err", "There is nobody in that group yet.");
  for (const p of people) {
    await sendToUser(p.email, { kind: "mail", title, body, sender: me.name });
    await sendEmail(p.email, "You have a new message on 5Cycle", `${me.name} sent you a message on 5Cycle. Open your 5Cycle inbox to read it: ${siteOrigin()}/inbox`);
  }
  go(next, "ok", `Sent to ${people.length} ${people.length === 1 ? "person" : "people"}.`);
}
