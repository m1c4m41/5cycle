import type { ReactNode } from "react";
import { disconnectAction, saveContactAction } from "@/actions/advising";
import type { Person } from "@/lib/advising";
import { schoolShort } from "@/lib/util";
import Link from "next/link";
import { ConfirmForm } from "@/components/ConfirmForm";
import { sendMailAction } from "@/actions/advising";

export function Flash({ ok, err }: { ok?: string; err?: string }) {
  return (
    <>
      {err && <p className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{err}</p>}
      {ok && <p className="mb-4 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{ok}</p>}
    </>
  );
}

export function PersonRow({ p, next, disconnect, extra }: { p: Person; next: string; disconnect?: boolean; extra?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
      <Link href={`/advising/student/${p.id}`} className="font-semibold text-ink-900 hover:underline">{p.name}</Link>
      <span className="chip border-ink-300 bg-ink-100 text-ink-600">{schoolShort(p.school as never)}</span>
      {p.grad_year && <span className="text-xs text-ink-500">Class of {p.grad_year}</span>}
      <span className="text-xs text-ink-400">{p.email}</span>
      <span className="ml-auto flex items-center gap-3 text-xs">
        <Link href={`/advising/student/${p.id}`} className="link">Four-year schedule →</Link>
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

export function InviteForm({ action, label, hint }: { action: (fd: FormData) => Promise<void>; label: string; hint: string }) {
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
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

export function MailForm({ audiences, next }: { audiences: { value: string; label: string }[]; next: string }) {
  return (
    <form action={sendMailAction} className="space-y-2">
      <input type="hidden" name="next" value={next} />
      <div>
        <label className="label" htmlFor="mail-to">Send to</label>
        <select id="mail-to" name="audience" className="input">
          {audiences.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
        </select>
      </div>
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
