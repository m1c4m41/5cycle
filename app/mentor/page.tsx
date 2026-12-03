import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, isGuestUser } from "@/lib/session";
import { inviteMenteeAction } from "@/actions/advising";
import { isMentor, menteesOf, pendingInvitesFrom, siteOrigin, guidesOf } from "@/lib/advising";
import { MailForm, ContactForm, Flash, InviteForm, PendingList, PersonRow } from "@/components/AdvisingBits";

export const dynamic = "force-dynamic";
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.toString().trim() ?? "";

export default async function MentorPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const user = await currentUser();
  if (!user || isGuestUser(user)) redirect("/login?next=/mentor");
  if (!(await isMentor(user.id))) redirect("/planner");
  const [mentees, pending, guides] = await Promise.all([menteesOf(user.id), pendingInvitesFrom(user.id, "mentee"), guidesOf(user.id)]);
  const advisors = guides.filter((g) => g.role === "advisor");
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Mentor</h1>
        <p className="mt-1 text-sm text-ink-600">
          {advisors.length ? `Mentoring for ${advisors.map((a) => a.name).join(", ")}. ` : ""}
          You can see your mentees&rsquo; four-year course schedules, nothing else.
        </p>
      </header>
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <section className="card card-pad">
        <h2 className="text-lg font-bold">Your mentees ({mentees.length})</h2>
        {mentees.length === 0 ? (
          <p className="mt-2 text-sm text-ink-500">No mentees yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-ink-100">{mentees.map((p) => <PersonRow key={p.id} p={p} next="/mentor" disconnect />)}</ul>
        )}
      </section>
      <section className="card card-pad">
        <h2 className="text-lg font-bold">Invite a mentee</h2>
        <p className="mb-3 text-xs text-ink-500">They get a note in their 5Cycle inbox; the link expires in 24 hours.</p>
        <InviteForm action={inviteMenteeAction} label="Student email" hint="They must accept before you can see their schedule." />
        <PendingList items={pending} origin={siteOrigin()} />
      </section>
      <section className="card card-pad">
        <h2 className="text-lg font-bold">Message your mentees</h2>
        <MailForm audiences={[{ value: "mentees", label: "All my mentees" }]} next="/mentor" />
      </section>
      <section className="card card-pad">
        <h2 className="text-lg font-bold">How your mentees reach you</h2>
        <ContactForm email={user.contact_email} url={user.booking_url} next="/mentor" who="Your mentees" />
      </section>
      <p className="text-xs text-ink-500"><Link href="/planner" className="link">← Back to my planner</Link></p>
    </div>
  );
}
