import Link from "next/link";
import { currentUser, isGuestUser } from "@/lib/session";
import { SCHOOLS } from "@/lib/constants";
import { advisorSignupAction } from "@/actions/auth";
import { inviteAction } from "@/actions/advising";
import { audiencesFor, allStudentsOf, liveStudents, mentorsOf, pendingInvitesFrom, sessionsOfHost, siteOrigin } from "@/lib/advising";
import { MailForm, ContactForm, Flash, InviteForm, PendingList, PersonRow, SessionForm, SessionList } from "@/components/AdvisingBits";
import { cn } from "@/lib/util";
import { CalendarPanel } from "@/components/CalendarPanel";

export const dynamic = "force-dynamic";
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.toString().trim() ?? "";

export default async function AdvisorPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const user = await currentUser();
  const err = one(sp.err);
  const ok = one(sp.ok);

  if (!user || isGuestUser(user) || user.role !== "advisor") {
    const student = !!user && !isGuestUser(user);
    return (
      <div className="mx-auto max-w-lg">
        <header className="mb-5">
          <h1 className="text-2xl font-bold tracking-tight">5Cycle for advisors</h1>
          <p className="mt-2 text-sm text-ink-600">
            Browse the catalog, invite student mentors, and see the four-year course schedules of the students you advise.
            Everything you receive (mentor requests, student requests) arrives in your 5Cycle inbox.
          </p>
        </header>
        <Flash ok={ok} err={err} />
        {student ? (
          <p className="card card-pad text-sm text-ink-700">
            You are signed in with a student account ({user.email}). Advisor accounts are separate: sign out and create one with your advisor email.
          </p>
        ) : (
          <form action={advisorSignupAction} className="card card-pad space-y-3">
            <h2 className="text-lg font-bold">Create an advisor account</h2>
            <div>
              <label className="label" htmlFor="name">Name</label>
              <input id="name" name="name" required className="input" defaultValue={one(sp.keep_name)} placeholder="Dr. Medero" />
            </div>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" name="email" type="email" required className="input" defaultValue={one(sp.keep_email)} placeholder="you@pomona.edu" />
            </div>
            <div>
              <label className="label" htmlFor="school">Campus</label>
              <select id="school" name="school" className="input" defaultValue="">
                <option value="">Pick from my email</option>
                {SCHOOLS.filter((s) => s.code !== "CG").map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" name="password" type="password" minLength={8} required className="input" autoComplete="new-password" />
            </div>
            <button className="btn btn-primary w-full">Create advisor account</button>
            <p className="text-center text-xs text-ink-500">
              Already have one? <Link href="/login?next=/advisor" className="link">Sign in</Link>
            </p>
          </form>
        )}
      </div>
    );
  }

  const tab = ["mentors", "students", "calendar", "mail", "sessions", "invite", "contact"].includes(one(sp.tab)) ? one(sp.tab) : "mentors";
  const [students, mentors, pendingMentor, pendingStudent, audiences, live, sessions] = await Promise.all([
    allStudentsOf(user.id),
    mentorsOf(user.id),
    pendingInvitesFrom(user.id, "mentor"),
    pendingInvitesFrom(user.id, "advisee"),
    audiencesFor(user),
    liveStudents(user.id),
    sessionsOfHost(user.id),
  ]);
  const liveUntil = new Map(live.map((p) => [p.id, Number(p.ends_at)]));
  const TABS = [
    { id: "mentors", label: `Mentors (${mentors.length})` },
    { id: "students", label: `Students (${students.length})` },
    { id: "calendar", label: "Calendar" },
    { id: "mail", label: "Mail" },
    { id: "sessions", label: "Sessions" },
    { id: "invite", label: "Invites" },
    { id: "contact", label: "My contact details" },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Advising</h1>
        <p className="mt-1 text-sm text-ink-600">
          Signed in as {user.name}. A student&rsquo;s four-year plan opens only during a session they accepted
          ({live.length} live now). Browse the <Link href="/catalog" className="link">catalog</Link> any time.
        </p>
      </header>
      <Flash ok={ok} err={err} />
      <nav className="flex flex-wrap gap-1.5 border-b border-ink-200 pb-2" aria-label="Advisor sections">
        {TABS.map((t) => (
          <Link key={t.id} href={`/advisor?tab=${t.id}`} className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold", tab === t.id ? "bg-brand-600 text-white" : "text-ink-600 hover:bg-ink-100")}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "mentors" && (
        <section className="space-y-2">
          {mentors.length === 0 && <p className="card card-pad text-sm text-ink-500">No mentors yet. Invite a student under Invites.</p>}
          {mentors.map((m) => (
            <details key={m.id} className="card card-pad">
              <summary className="flex cursor-pointer flex-wrap items-center gap-2 font-semibold text-ink-900">
                {m.name} <span className="chip border-violet-300 bg-violet-50 text-violet-800">Mentor</span>
                <span className="text-xs font-normal text-ink-500">{m.mentees.length} mentee{m.mentees.length === 1 ? "" : "s"}</span>
              </summary>
              <ul className="mt-2 divide-y divide-ink-100">
                <PersonRow p={m} next="/advisor?tab=mentors" disconnect liveUntil={liveUntil.get(m.id)} />
              </ul>
              <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-ink-500">Mentees</h3>
              {m.mentees.length === 0 ? (
                <p className="text-sm text-ink-500">None yet.</p>
              ) : (
                <ul className="divide-y divide-ink-100">{m.mentees.map((p) => <PersonRow key={p.id} p={p} next="/advisor?tab=mentors" disconnect liveUntil={liveUntil.get(p.id)} />)}</ul>
              )}
            </details>
          ))}
        </section>
      )}

      {tab === "students" && (
        <section className="card card-pad">
          <h2 className="text-lg font-bold">All students</h2>
          <p className="text-xs text-ink-500">Everyone connected to you: your mentors, their mentees, and students who asked for you or accepted your invite.</p>
          {students.length === 0 ? (
            <p className="mt-3 text-sm text-ink-500">No students yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-ink-100">
              {students.map((p) => <PersonRow key={p.id} p={p} next="/advisor?tab=students" disconnect liveUntil={liveUntil.get(p.id)} />)}
            </ul>
          )}
        </section>
      )}

      {tab === "calendar" && <CalendarPanel user={user} base="/advisor?tab=calendar" month={one(sp.month)} meetingId={one(sp.meeting)} />}

      {tab === "mail" && (
        <section className="card card-pad">
          <h2 className="text-lg font-bold">Send a message</h2>
          <p className="mb-3 text-xs text-ink-500">Announcements to your students, delivered to their 5Cycle inbox.</p>
          <MailForm audiences={audiences} people={students} next="/advisor?tab=mail" />
        </section>
      )}

      {tab === "sessions" && (
        <section className="space-y-4">
          <div className="card card-pad">
            <h2 className="text-lg font-bold">Send a session link</h2>
            <SessionForm people={students} next="/advisor?tab=sessions" mentorIds={mentors.map((m) => m.id)} />
          </div>
          <div className="card card-pad">
            <h2 className="text-lg font-bold">Upcoming &amp; live sessions</h2>
            <SessionList items={sessions} next="/advisor?tab=sessions" />
          </div>
        </section>
      )}

      {tab === "invite" && (
        <section className="card card-pad">
          <h2 className="text-lg font-bold">Invites</h2>
          <p className="mb-3 text-xs text-ink-500">Invite a student as a mentor, or as one of your students. They get a note in their 5Cycle inbox (and an email telling them to check it). The link expires in 24 hours.</p>
          <InviteForm action={inviteAction} label="Student email" hint="Mentors can then invite their own mentees." kinds={[{ value: "mentor", label: "Mentor" }, { value: "advisee", label: "Student" }]} />
          <PendingList items={[...pendingMentor, ...pendingStudent]} origin={siteOrigin()} />
        </section>
      )}

      {tab === "contact" && (
        <section className="card card-pad">
          <h2 className="text-lg font-bold">How students reach you</h2>
          <ContactForm email={user.contact_email} url={user.booking_url} next="/advisor?tab=contact" who="Students you advise" />
        </section>
      )}
    </div>
  );
}
