import type { ReactNode } from "react";
import { disconnectAction, saveContactAction } from "@/actions/advising";
import type { Person } from "@/lib/advising";
import { schoolShort } from "@/lib/util";
import Link from "next/link";
import { ConfirmForm } from "@/components/ConfirmForm";
import { endSessionAction, sendMailAction, sendSessionAction } from "@/actions/advising";
import { Countdown } from "@/components/Countdown";
import { fmtWindow } from "@/lib/advising";

export function Flash({ ok, err }: { ok?: string; err?: string }) {
  return (
    <>
      {err && <p className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{err}</p>}
      {ok && <p className="mb-4 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{ok}</p>}
    </>
  );
}

export function PersonRow({ p, next, disconnect, extra, liveUntil }: { p: Person; next: string; disconnect?: boolean; extra?: ReactNode; liveUntil?: number }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
      <span className="font-semibold text-ink-900">{p.name}</span>
      <span className="chip border-ink-300 bg-ink-100 text-ink-600">{schoolShort(p.school as never)}</span>
      {p.grad_year && <span className="text-xs text-ink-500">Class of {p.grad_year}</span>}
      <span className="text-xs text-ink-400">{p.email}</span>
      <span className="ml-auto flex items-center gap-3 text-xs">
        {liveUntil ? (
          <>
            <span className="chip border-emerald-300 bg-emerald-50 text-emerald-800">live · <Countdown startsAt={0} endsAt={liveUntil} /></span>
            <Link href={`/planner?student=${p.id}`} className="link">Open planner →</Link>
          </>
        ) : (
          <span className="text-ink-400" title="Send a session invite; they approve a time window first">no live session</span>
        )}
        {disconnect && (
          <ConfirmForm
            action={disconnectAction}
            title={`Remove ${p.name}?`}
            message={`You and ${p.name} will no longer be connected on 5Cycle, and you will stop seeing each other's four-year schedule access. To reconnect, a new invite is needed.`}
            buttonLabel="Remove"
          >
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="next" value={next} />
          </ConfirmForm>
        )}
      </span>
      {extra}
    </li>
  );
}

export function InviteForm({ action, label, hint, kinds }: { action: (fd: FormData) => Promise<void>; label: string; hint: string; kinds?: { value: string; label: string }[] }) {
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      {kinds && (
        <div>
          <label className="label" htmlFor="invite-kind">Invite as</label>
          <select id="invite-kind" name="kind" className="input">
            {kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
        </div>
      )}
      <div className="min-w-[14rem] flex-1">
        <label className="label" htmlFor="invite-email">{label}</label>
        <input id="invite-email" name="email" type="email" required className="input" placeholder="student@pomona.edu" />
        <p className="mt-1 text-xs text-ink-500">{hint}</p>
      </div>
      <button className="btn btn-primary">Send invite</button>
    </form>
  );
}

export function ContactForm({ email, url, next, who }: { email: string | null; url: string | null; next: string; who: string }) {
  return (
    <form action={saveContactAction} className="space-y-2">
      <input type="hidden" name="next" value={next} />
      <p className="text-xs text-ink-500">{who} see this under the What-if box in their planner so they can reach you.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="contact_email">Contact email</label>
          <input id="contact_email" name="contact_email" type="email" defaultValue={email ?? ""} className="input" placeholder="you@college.edu" />
        </div>
        <div>
          <label className="label" htmlFor="booking_url">Calendly / booking link</label>
          <input id="booking_url" name="booking_url" defaultValue={url ?? ""} className="input" placeholder="calendly.com/you" />
        </div>
      </div>
      <button className="btn btn-secondary">Save contact details</button>
    </form>
  );
}

export function PendingList({ items, origin }: { items: { token: string; to_email: string; expires_at: number | null }[]; origin: string }) {
  if (!items.length) return null;
  return (
    <div className="mt-4">
      <h3 className="text-sm font-semibold text-ink-700">Waiting for a reply</h3>
      <ul className="mt-1 space-y-2">
        {items.map((i) => (
          <li key={i.token} className="text-xs text-ink-600">
            <span className="font-semibold">{i.to_email}</span>
            {i.expires_at && <span className="text-ink-400"> · expires {new Date(Number(i.expires_at)).toLocaleString()}</span>}
            <input readOnly value={`${origin}/advising/accept?token=${i.token}`} className="input mt-1 font-mono text-[11px]" aria-label={`Invite link for ${i.to_email}`} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MailForm({ audiences, people, next }: { audiences: { value: string; label: string }[]; people: Person[]; next: string }) {
  return (
    <form action={sendMailAction} className="space-y-2">
      <input type="hidden" name="next" value={next} />
      <div>
        <label className="label" htmlFor="mail-to">Send to</label>
        <select id="mail-to" name="audience" className="input">
          {audiences.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
        </select>
      </div>
      {people.length > 0 && (
        <details className="rounded-lg border border-ink-200 px-3 py-2 text-sm">
          <summary className="cursor-pointer font-semibold text-ink-600">Or pick individuals (overrides the group above)</summary>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {people.map((p) => (
              <li key={p.id}>
                <label className="flex items-center gap-2"><input type="checkbox" name="to" value={p.id} /> {p.name} <span className="text-xs text-ink-400">{p.email}</span></label>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div>
        <label className="label" htmlFor="mail-title">Subject</label>
        <input id="mail-title" name="title" required maxLength={120} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="mail-body">Message</label>
        <textarea id="mail-body" name="body" required rows={5} maxLength={2000} className="input" />
      </div>
      <p className="text-xs text-ink-500">It lands in their 5Cycle inbox, and they get an email telling them to check it.</p>
      <button className="btn btn-primary">Send</button>
    </form>
  );
}

export type SessionItem = { id: string; student_name: string; starts_at: number; ends_at: number; status: string };

export function SessionForm({ people, next, defaults, mentorIds }: { people: Person[]; next: string; mentorIds?: string[]; defaults?: { title: string; date: string; start: string; end: string; checked: string[] } }) {
  const tomorrow = new Date(Date.now() + 86400_000).toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
  return (
    <form action={sendSessionAction} className="space-y-3">
      <input type="hidden" name="next" value={next} />
      <p className="text-xs text-ink-500">
        You can look at a student&rsquo;s four-year plan only during a session they accept. Pick a day and a time frame (Claremont time), choose who it goes to, and each student gets an invite in their inbox.
      </p>
      <div className="grid gap-2 sm:grid-cols-4">
        <div className="sm:col-span-4">
          <label className="label" htmlFor="ses-title">Title (optional)</label>
          <input id="ses-title" name="title" maxLength={80} className="input" placeholder="Spring planning" defaultValue={defaults?.title} />
        </div>
        <div><label className="label" htmlFor="ses-date">Day</label><input id="ses-date" name="date" type="date" required defaultValue={defaults?.date ?? tomorrow} className="input" /></div>
        <div><label className="label" htmlFor="ses-start">From</label><input id="ses-start" name="start" type="time" required defaultValue={defaults?.start ?? "14:00"} className="input" /></div>
        <div><label className="label" htmlFor="ses-end">To</label><input id="ses-end" name="end" type="time" required defaultValue={defaults?.end ?? "14:30"} className="input" /></div>
      </div>
      {people.length === 0 ? (
        <p className="text-sm text-ink-500">No students to invite yet.</p>
      ) : (
        <fieldset>
          <legend className="label">Send to</legend>
          <ul className="grid gap-1 sm:grid-cols-2">
            {people.map((p) => (
              <li key={p.id}><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="to" value={p.id} defaultChecked={defaults?.checked.includes(p.id)} /> {p.name}{mentorIds?.includes(p.id) && <span className="chip border-violet-300 bg-violet-50 text-violet-800">Mentor</span>}</label></li>
            ))}
          </ul>
        </fieldset>
      )}
      <button className="btn btn-primary" disabled={people.length === 0}>Send session invites</button>
    </form>
  );
}

export function SessionList({ items, next }: { items: SessionItem[]; next: string }) {
  if (!items.length) return <p className="text-sm text-ink-500">No upcoming sessions.</p>;
  return (
    <ul className="divide-y divide-ink-100">
      {items.map((x) => (
        <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-sm">
          <span className="font-semibold">{x.student_name}</span>
          <span className="text-xs text-ink-500">{fmtWindow(Number(x.starts_at), Number(x.ends_at))}</span>
          {x.status === "accepted" ? (
            <span className="chip border-emerald-300 bg-emerald-50 text-emerald-800">accepted · <Countdown startsAt={Number(x.starts_at)} endsAt={Number(x.ends_at)} /></span>
          ) : (
            <span className="chip border-amber-300 bg-amber-50 text-amber-800">waiting for a reply</span>
          )}
          {x.status === "accepted" && (
            <form action={endSessionAction} className="ml-auto">
              <input type="hidden" name="id" value={x.id} />
              <input type="hidden" name="next" value={next} />
              <button className="text-xs text-ink-400 hover:text-red-600">End now</button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
