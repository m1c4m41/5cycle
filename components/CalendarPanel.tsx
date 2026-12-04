import Link from "next/link";
import type { UserRow } from "@/lib/types";
import { eventById, eventsBetween, feedOf, syncIfStale, TZ, type CalEvent } from "@/lib/calendar";
import { fmtWindow, reachableStudents } from "@/lib/advising";
import { addMeetingAction, deleteMeetingAction, removeFeedAction, saveFeedAction, syncNowAction } from "@/actions/advising";
import { SessionForm } from "@/components/AdvisingBits";
import { Countdown } from "@/components/Countdown";
import { cn } from "@/lib/util";

const dayKey = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: TZ });
const hm = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

/** Month grid of the host's meetings. Clicking a meeting opens its card, where the session link is sent with the time and students filled in. */
export async function CalendarPanel({ user, base, month, meetingId }: { user: UserRow; base: string; month?: string; meetingId?: string }) {
  await syncIfStale(user.id);
  const today = dayKey(Date.now());
  const ym = /^\d{4}-\d{2}$/.test(month ?? "") ? month! : today.slice(0, 7);
  const [Y, M] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(Y, M - 1, 1));
  const gridStart = Date.UTC(Y, M - 1, 1 - first.getUTCDay());
  const gridEnd = gridStart + 42 * 86400000;
  // Pull a day either side so zone differences never hide a meeting at the edge.
  const [events, feed, picked, people] = await Promise.all([
    eventsBetween(user.id, gridStart - 86400000, gridEnd + 86400000),
    feedOf(user.id),
    meetingId ? eventById(user.id, meetingId) : Promise.resolve(undefined),
    reachableStudents(user),
  ]);
  const byDay = new Map<string, CalEvent[]>();
  for (const e of events) { const k = dayKey(Number(e.starts_at)); (byDay.get(k) ?? byDay.set(k, []).get(k)!).push(e); }
  const sep = base.includes("?") ? "&" : "?";
  const href = (m: string, id?: string) => `${base}${sep}month=${m}${id ? `&meeting=${id}` : ""}#calendar`;
  const shift = (d: number) => { const x = new Date(Date.UTC(Y, M - 1 + d, 1)); return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}`; };
  const title = first.toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" });
  const days = Array.from({ length: 42 }, (_, i) => new Date(gridStart + i * 86400000));
  const now = Date.now();
  const attendees: string[] = picked ? JSON.parse(picked.attendees) : [];
  const matched = people.filter((p) => attendees.includes(p.email.toLowerCase()));
  const others = attendees.filter((a) => a !== user.email.toLowerCase() && !people.some((p) => p.email.toLowerCase() === a));

  return (
    <section id="calendar" className="space-y-4 scroll-mt-20">
      <div className="card card-pad space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{title}</h2>
          <div className="flex gap-1.5 text-sm">
            <Link href={href(shift(-1))} className="btn btn-secondary">←</Link>
            <Link href={href(today.slice(0, 7))} className="btn btn-secondary">Today</Link>
            <Link href={href(shift(1))} className="btn btn-secondary">→</Link>
          </div>
        </div>
        <div className="overflow-x-auto">
          <div className="grid min-w-[44rem] grid-cols-7 gap-px overflow-hidden rounded-lg border border-ink-200 bg-ink-200 text-xs">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="bg-ink-50 px-2 py-1 font-semibold text-ink-600">{d}</div>)}
            {days.map((d) => {
              const k = d.toISOString().slice(0, 10);
              const list = byDay.get(k) ?? [];
              return (
                <div key={k} className={cn("min-h-[5.5rem] bg-white p-1 dark:bg-slate-900/60", d.getUTCMonth() + 1 !== M && "opacity-50", k === today && "ring-2 ring-inset ring-brand-400")}>
                  <div className="px-1 text-[11px] font-semibold text-ink-500">{d.getUTCDate()}</div>
                  <ul className="space-y-0.5">
                    {list.map((e) => {
                      const soon = Number(e.starts_at) - now < 15 * 60000 && Number(e.ends_at) > now;
                      return (
                        <li key={e.id}>
                          <Link href={href(ym, e.id)} className={cn("block truncate rounded px-1 py-0.5 hover:opacity-90", picked?.id === e.id ? "bg-brand-600 text-white" : soon ? "bg-emerald-100 text-emerald-900" : "bg-brand-50 text-brand-900")} title={`${e.title} · ${clock(Number(e.starts_at))}`}>
                            {clock(Number(e.starts_at)).replace(":00", "")} {e.title}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
        <p className="text-xs text-ink-500">Times are Claremont time. Click a meeting to open its card and send the session link.</p>
      </div>

      {picked && (
        <div id="meeting" className="card card-pad space-y-3 border-brand-300 scroll-mt-20">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold">{picked.title}</h3>
              <p className="text-sm text-ink-600">
                {fmtWindow(Number(picked.starts_at), Number(picked.ends_at))}{" · "}
                <span className="font-semibold"><Countdown startsAt={Number(picked.starts_at)} endsAt={Number(picked.ends_at)} /></span>
              </p>
              {picked.link && <p className="mt-1 text-sm"><a href={picked.link} target="_blank" rel="noopener noreferrer" className="link">Open the meeting link ↗</a></p>}
              {matched.length > 0 && <p className="mt-1 text-xs text-ink-500">On this meeting: {matched.map((p) => p.name).join(", ")}</p>}
              {others.length > 0 && <p className="text-xs text-ink-400">Not connected to you on 5Cycle: {others.join(", ")}</p>}
            </div>
            {picked.source === "manual" && (
              <form action={deleteMeetingAction}>
                <input type="hidden" name="id" value={picked.id} /><input type="hidden" name="next" value={base} />
                <button className="text-xs text-ink-400 hover:text-red-600">Remove meeting</button>
              </form>
            )}
          </div>
          <div className="border-t border-ink-100 pt-3">
            <h4 className="mb-2 text-sm font-semibold text-ink-800">Send the session link</h4>
            <SessionForm
              key={picked.id}
              people={people}
              next={href(ym, picked.id)}
              defaults={{ title: picked.title, date: dayKey(Number(picked.starts_at)), start: hm(Number(picked.starts_at)), end: hm(Number(picked.ends_at)), checked: matched.map((p) => p.id) }}
            />
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card card-pad space-y-2">
          <h3 className="text-lg font-bold">Sync your calendar</h3>
          <p className="text-xs text-ink-500">
            In Google Calendar open Settings → your calendar → <strong>Secret address in iCal format</strong> and paste it here. Calendly bookings and Google Meet links show up
            once Calendly is connected to that Google Calendar. Outlook and iCloud calendar links work too. 5Cycle only reads it.
          </p>
          <form action={saveFeedAction} className="space-y-2">
            <input type="hidden" name="next" value={base} />
            <input name="url" type="url" required className="input" placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" defaultValue="" aria-label="Calendar address" />
            <button className="btn btn-primary">{feed ? "Replace address & sync" : "Connect & sync"}</button>
          </form>
          {feed && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
              <span>Connected{feed.last_synced ? `, synced ${new Date(Number(feed.last_synced)).toLocaleString("en-US", { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}` : ""}.</span>
              {feed.last_error && <span className="text-red-700">{feed.last_error}</span>}
              <form action={syncNowAction}><input type="hidden" name="next" value={base} /><button className="link">Sync now</button></form>
              <form action={removeFeedAction}><input type="hidden" name="next" value={base} /><button className="text-ink-400 hover:text-red-600">Disconnect</button></form>
            </div>
          )}
        </div>
        <div className="card card-pad space-y-2">
          <h3 className="text-lg font-bold">Add a meeting by hand</h3>
          <form action={addMeetingAction} className="grid gap-2 sm:grid-cols-3">
            <input type="hidden" name="next" value={base} />
            <div className="sm:col-span-3"><label className="label" htmlFor="m-title">Title</label><input id="m-title" name="title" required maxLength={120} className="input" /></div>
            <div><label className="label" htmlFor="m-date">Day</label><input id="m-date" name="date" type="date" required defaultValue={today} className="input" /></div>
            <div><label className="label" htmlFor="m-start">From</label><input id="m-start" name="start" type="time" required defaultValue="14:00" className="input" /></div>
            <div><label className="label" htmlFor="m-end">To</label><input id="m-end" name="end" type="time" required defaultValue="14:30" className="input" /></div>
            <div className="sm:col-span-3"><label className="label" htmlFor="m-link">Meeting link (optional)</label><input id="m-link" name="link" className="input" placeholder="meet.google.com/…" /></div>
            <div className="sm:col-span-3"><label className="label" htmlFor="m-emails">Student emails (optional)</label><input id="m-emails" name="emails" className="input" placeholder="so they are pre-ticked when you send the session link" /></div>
            <div className="sm:col-span-3"><button className="btn btn-secondary">Add meeting</button></div>
          </form>
        </div>
      </div>
    </section>
  );
}
