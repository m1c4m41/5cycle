import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, isGuestUser } from "@/lib/session";
import { enterModeAction, exitModeAction, inviteMenteeAction } from "@/actions/advising";
import { audiencesFor, guidesOf, isMentor, liveStudents, menteesOf, pendingInvitesFrom, sessionsOfHost, siteOrigin } from "@/lib/advising";
import { inAdvisingMode } from "@/lib/advising-mode";
import { CalendarPanel } from "@/components/CalendarPanel";
import { ContactForm, Flash, InviteForm, MailForm, PendingList, PersonRow, SessionForm, SessionList } from "@/components/AdvisingBits";

export const dynamic = "force-dynamic";
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.toString().trim() ?? "";

export default async function MentorPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const user = await currentUser();
  if (!user || isGuestUser(user)) redirect("/login?next=/mentor");
  if (user.role === "advisor") redirect("/advisor");
  if (!(await isMentor(user.id))) redirect("/planner");

  if (!(await inAdvisingMode(user))) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <Flash ok={one(sp.ok)} err={one(sp.err)} />
        <div className="card card-pad space-y-3">
          <h1 className="text-2xl font-bold tracking-tight">Advising</h1>
          <p className="text-sm text-ink-600">
            You are a student mentor. Advising mode lets you invite mentees, schedule sessions, and, only during a session a mentee accepted, look at their four-year plan and suggest changes.
            Your own planner stays as it is.
          </p>
          <form action={enterModeAction}><button className="btn btn-primary">Enter advising mode</button></form>
        </div>
      </div>
    );
  }

  const [mentees, pending, guides, audiences, live, sessions] = await Promise.all([
    menteesOf(user.id), pendingInvitesFrom(user.id, "mentee"), guidesOf(user.id), audiencesFor(user), liveStudents(user.id), sessionsOfHost(user.id),
  ]);
  const liveUntil = new Map(live.map((p) => [p.id, Number(p.ends_at)]));
  const advisors = guides.filter((g) => g.role === "advisor");
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Advising mode</h1>
          <p className="mt-1 text-sm text-ink-600">
            {advisors.length ? `Mentoring for ${advisors.map((a) => a.name).join(", ")}. ` : ""}
            A mentee&rsquo;s four-year plan opens only during a session they accepted.
          </p>
        </div>
        <form action={exitModeAction}><button className="btn btn-secondary">Exit advising mode</button></form>
      </header>
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <section className="card card-pad">
        <h2 className="text-lg font-bold">Your mentees ({mentees.length})</h2>
        {mentees.length === 0 ? (
          <p className="mt-2 text-sm text-ink-500">No mentees yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-ink-100">{mentees.map((p) => <PersonRow key={p.id} p={p} next="/mentor" disconnect liveUntil={liveUntil.get(p.id)} />)}</ul>
        )}
      </section>
      <CalendarPanel user={user} base="/mentor" month={one(sp.month)} meetingId={one(sp.meeting)} />
      <section className="card card-pad">
        <h2 className="text-lg font-bold">Send a session link</h2>
        <SessionForm people={mentees} next="/mentor" />
      </section>
      <section className="card card-pad">
        <h2 className="text-lg font-bold">Upcoming &amp; live sessions</h2>
        <SessionList items={sessions} next="/mentor" />
      </section>
      <section className="card card-pad">
        <h2 className="text-lg font-bold">Invite a mentee</h2>
        <p className="mb-3 text-xs text-ink-500">They get a note in their 5Cycle inbox; the link expires in 24 hours.</p>
        <InviteForm action={inviteMenteeAction} label="Student email" hint="They must accept before you can ask for a session." />
        <PendingList items={pending} origin={siteOrigin()} />
      </section>
      <section className="card card-pad">
        <h2 className="text-lg font-bold">Message your mentees</h2>
        <MailForm audiences={audiences} people={mentees} next="/mentor" />
      </section>
      <section className="card card-pad">
        <h2 className="text-lg font-bold">How your mentees reach you</h2>
        <ContactForm email={user.contact_email} url={user.booking_url} next="/mentor" who="Your mentees" />
      </section>
      <p className="text-xs text-ink-500"><Link href="/planner" className="link">← Back to my planner</Link></p>
    </div>
  );
}
