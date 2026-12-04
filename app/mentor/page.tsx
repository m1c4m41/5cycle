import Link from "next/link";
import { cn } from "@/lib/util";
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

  const tab = ["mentees", "calendar", "mail", "sessions", "invite", "contact"].includes(one(sp.tab)) ? one(sp.tab) : "mentees";
  const [mentees, pending, guides, audiences, live, sessions] = await Promise.all([
    menteesOf(user.id), pendingInvitesFrom(user.id, "mentee"), guidesOf(user.id), audiencesFor(user), liveStudents(user.id), sessionsOfHost(user.id),
  ]);
  const liveUntil = new Map(live.map((p) => [p.id, Number(p.ends_at)]));
  const advisors = guides.filter((g) => g.role === "advisor");
  const TABS = [
    { id: "mentees", label: `Mentees (${mentees.length})` },
    { id: "calendar", label: "Calendar" },
    { id: "mail", label: "Mail" },
    { id: "sessions", label: "Sessions" },
    { id: "invite", label: "Invites" },
    { id: "contact", label: "My contact details" },
  ];
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Advising</h1>
          <p className="mt-1 text-sm text-ink-600">
            {advisors.length ? `Mentoring for ${advisors.map((a) => a.name).join(", ")}. ` : ""}
            A mentee&rsquo;s four-year plan opens only during a session they accepted ({live.length} live now).
            Your own plan and profile are locked until you exit advising mode, and exiting ends any session still running.
          </p>
        </div>
        <form action={exitModeAction}><button className="btn btn-secondary">Exit advising mode</button></form>
      </header>
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <nav className="flex flex-wrap gap-1.5 border-b border-ink-200 pb-2" aria-label="Advising sections">
        {TABS.map((t) => (
          <Link key={t.id} href={`/mentor?tab=${t.id}`} className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold", tab === t.id ? "bg-brand-600 text-white" : "text-ink-600 hover:bg-ink-100")}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "mentees" && (
        <section className="card card-pad">
          <h2 className="text-lg font-bold">Your mentees</h2>
          {mentees.length === 0 ? (
            <p className="mt-2 text-sm text-ink-500">No mentees yet. Invite a student under Invites.</p>
          ) : (
            <ul className="mt-2 divide-y divide-ink-100">{mentees.map((p) => <PersonRow key={p.id} p={p} next="/mentor?tab=mentees" disconnect liveUntil={liveUntil.get(p.id)} />)}</ul>
          )}
        </section>
      )}

      {tab === "calendar" && <CalendarPanel user={user} base="/mentor?tab=calendar" month={one(sp.month)} meetingId={one(sp.meeting)} />}

      {tab === "mail" && (
        <section className="card card-pad">
          <h2 className="text-lg font-bold">Send a message</h2>
          <p className="mb-3 text-xs text-ink-500">Delivered to your mentees&rsquo; 5Cycle inbox.</p>
          <MailForm audiences={audiences} people={mentees} next="/mentor?tab=mail" />
        </section>
      )}

      {tab === "sessions" && (
        <section className="space-y-4">
          <div className="card card-pad">
            <h2 className="text-lg font-bold">Send a session link</h2>
            <SessionForm people={mentees} next="/mentor?tab=sessions" />
          </div>
          <div className="card card-pad">
            <h2 className="text-lg font-bold">Upcoming &amp; live sessions</h2>
            <SessionList items={sessions} next="/mentor?tab=sessions" />
          </div>
        </section>
      )}

      {tab === "invite" && (
        <section className="card card-pad">
          <h2 className="text-lg font-bold">Invites</h2>
          <p className="mb-3 text-xs text-ink-500">They get a note in their 5Cycle inbox (and an email telling them to check it). The link expires in 24 hours.</p>
          <InviteForm action={inviteMenteeAction} label="Student email" hint="They must accept before you can ask for a session." />
          <PendingList items={pending} origin={siteOrigin()} />
        </section>
      )}

      {tab === "contact" && (
        <section className="card card-pad">
          <h2 className="text-lg font-bold">How your mentees reach you</h2>
          <ContactForm email={user.contact_email} url={user.booking_url} next="/mentor?tab=contact" who="Your mentees" />
        </section>
      )}
    </div>
  );
}
