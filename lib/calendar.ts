/**
 * Calendar for advisors and mentors. They paste the secret iCal address of their Google Calendar (Calendly and
 * Google Meet bookings show up there) and 5Cycle reads it; meetings can also be added by hand.
 */
import { all, batchRun, get, newId, run } from "@/lib/db";

export const TZ = "America/Los_Angeles";
const ALLOWED_HOSTS = [/^calendar\.google\.com$/, /^outlook\.office365\.com$/, /^outlook\.live\.com$/, /(^|\.)icloud\.com$/, /^calendly\.com$/];

export type CalEvent = { id: string; user_id: string; source: string; starts_at: number; ends_at: number; title: string; link: string | null; attendees: string };

/** Only https links to well-known calendar hosts are fetched (a pasted address is never allowed to point at our own network). */
export function feedUrlOk(raw: string): string | null {
  let u: URL;
  try { u = new URL(raw.trim().replace(/^webcal:/i, "https:")); } catch { return null; }
  if (u.protocol !== "https:" || u.username || u.password) return null;
  return ALLOWED_HOSTS.some((r) => r.test(u.hostname)) ? u.toString() : null;
}

/* ------------------------------ ICS parsing ------------------------------ */

type Raw = { uid: string; start: number; end: number; allDay: boolean; tz: string | null; title: string; text: string; attendees: string[]; rrule: string | null; exdates: number[]; recurrenceId: number | null };

const unfold = (t: string) => t.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
const unescapeText = (s: string) => s.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");

function partsAt(ms: number, tz: string) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
}
/** Wall-clock time in `tz` to epoch ms. */
export function zoned(y: number, mo: number, d: number, h: number, mi: number, tz: string): number {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  try {
    let ms = guess - (partsAt(guess, tz) - guess);
    ms -= partsAt(ms, tz) - guess;
    return ms;
  } catch { return guess; }
}

function parseWhen(val: string, params: string): { ms: number; allDay: boolean; tz: string | null } | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?(Z)?$/.exec(val.trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (m[4] === undefined) return { ms: zoned(y, mo, d, 0, 0, TZ), allDay: true, tz: TZ };
  const [h, mi] = [Number(m[4]), Number(m[5])];
  if (m[7]) return { ms: Date.UTC(y, mo - 1, d, h, mi), allDay: false, tz: null };
  const tz = /TZID=([^;:]+)/.exec(params)?.[1]?.replace(/^"|"$/g, "") ?? TZ;
  return { ms: zoned(y, mo, d, h, mi, tz), allDay: false, tz };
}

export function parseIcs(text: string): Raw[] {
  const out: Raw[] = [];
  let cur: Record<string, { params: string; val: string }[]> | null = null;
  for (const line of unfold(text)) {
    if (line === "BEGIN:VEVENT") { cur = {}; continue; }
    if (line === "END:VEVENT" && cur) {
      const g = (k: string) => cur![k]?.[0];
      const s = g("DTSTART"); const st = s && parseWhen(s.val, s.params);
      if (st) {
        const e = g("DTEND"); const en = e && parseWhen(e.val, e.params);
        const dur = g("DURATION")?.val;
        let end = en ? en.ms : st.ms + (st.allDay ? 86400000 : 3600000);
        if (!en && dur) { const dm = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/.exec(dur); if (dm) end = st.ms + ((Number(dm[1] || 0) * 24 + Number(dm[2] || 0)) * 60 + Number(dm[3] || 0)) * 60000; }
        const rid = g("RECURRENCE-ID"); const ridv = rid && parseWhen(rid.val, rid.params);
        out.push({
          uid: g("UID")?.val ?? newId("ics-"), start: st.ms, end, allDay: st.allDay, tz: st.tz,
          title: unescapeText(g("SUMMARY")?.val ?? "Meeting"),
          text: [g("DESCRIPTION")?.val, g("LOCATION")?.val, g("URL")?.val, g("X-GOOGLE-CONFERENCE")?.val].filter(Boolean).map((x) => unescapeText(x!)).join("\n"),
          attendees: (cur["ATTENDEE"] ?? []).map((a) => /mailto:([^\s;]+)/i.exec(a.val)?.[1]?.toLowerCase()).filter(Boolean) as string[],
          rrule: g("RRULE")?.val ?? null,
          exdates: (cur["EXDATE"] ?? []).flatMap((x) => x.val.split(",").map((v) => parseWhen(v, x.params)?.ms).filter((n): n is number => !!n)),
          recurrenceId: ridv ? ridv.ms : null,
        });
      }
      cur = null; continue;
    }
    if (!cur) continue;
    const i = line.indexOf(":"); if (i < 0) continue;
    const head = line.slice(0, i); const semi = head.indexOf(";");
    const name = (semi < 0 ? head : head.slice(0, semi)).toUpperCase();
    (cur[name] ??= []).push({ params: semi < 0 ? "" : head.slice(semi), val: line.slice(i + 1) });
  }
  return out;
}

const LINK_RE = /https?:\/\/(?:meet\.google\.com|[\w.-]*zoom\.us|teams\.microsoft\.com|calendly\.com|[\w.-]*webex\.com)[^\s<>"')]*/i;
const DAY = 86400000;
const WD = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/** Occurrences (start ms) of a rule inside [from, to]. Handles DAILY / WEEKLY(+BYDAY) / MONTHLY / YEARLY with INTERVAL, COUNT, UNTIL. */
export function occurrences(ev: Raw, from: number, to: number): number[] {
  if (!ev.rrule) return ev.start >= from - DAY && ev.start <= to ? [ev.start] : [];
  const rule = Object.fromEntries(ev.rrule.split(";").map((p) => p.split("=") as [string, string]));
  const freq = rule.FREQ, interval = Math.max(1, Number(rule.INTERVAL || 1));
  const until = rule.UNTIL ? parseWhen(rule.UNTIL, "")?.ms ?? Infinity : Infinity;
  const count = rule.COUNT ? Number(rule.COUNT) : Infinity;
  const tz = ev.tz;
  const base = new Date(ev.start);
  const bp = tz ? new Date(partsAt(ev.start, tz)) : base; // wall-clock fields via UTC getters
  const [by, bmo, bd, bh, bmi] = [bp.getUTCFullYear(), bp.getUTCMonth() + 1, bp.getUTCDate(), bp.getUTCHours(), bp.getUTCMinutes()];
  const byday = rule.BYDAY ? rule.BYDAY.split(",").map((d) => WD.indexOf(d.slice(-2))) : [bp.getUTCDay()];
  const out: number[] = [];
  let n = 0;
  const startDay = Date.UTC(by, bmo - 1, bd);
  for (let i = 0; i < 4000; i++) {
    const dayMs = startDay + i * DAY;
    const dd = new Date(dayMs);
    const diff = i;
    let match = false;
    if (freq === "DAILY") match = diff % interval === 0;
    else if (freq === "WEEKLY") match = byday.includes(dd.getUTCDay()) && Math.floor((diff + bp.getUTCDay()) / 7) % interval === 0;
    else if (freq === "MONTHLY") match = dd.getUTCDate() === bd && ((dd.getUTCFullYear() - by) * 12 + dd.getUTCMonth() + 1 - bmo) % interval === 0;
    else if (freq === "YEARLY") match = dd.getUTCDate() === bd && dd.getUTCMonth() + 1 === bmo && (dd.getUTCFullYear() - by) % interval === 0;
    if (!match) { if (dayMs > to + 2 * DAY) break; continue; }
    const start = tz ? zoned(dd.getUTCFullYear(), dd.getUTCMonth() + 1, dd.getUTCDate(), bh, bmi, tz) : ev.start + i * DAY;
    if (start > until || ++n > count) break;
    if (start > to) break;
    if (start >= from - DAY) out.push(start);
  }
  return out;
}

export async function syncFeed(userId: string): Promise<{ ok: true; n: number } | { ok: false; error: string }> {
  const feed = await get<{ url: string }>("SELECT url FROM calendar_feeds WHERE user_id = ?", [userId]);
  if (!feed) return { ok: false, error: "Add your calendar address first." };
  const url = feedUrlOk(feed.url);
  const fail = async (error: string) => { await run("UPDATE calendar_feeds SET last_error = ?, last_synced = ? WHERE user_id = ?", [error, Date.now(), userId]); return { ok: false as const, error }; };
  if (!url) return fail("That address is not a supported calendar link.");
  let text: string;
  try {
    const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15000), headers: { Accept: "text/calendar" } });
    if (!res.ok) return fail(`The calendar answered ${res.status}. Check the secret address.`);
    text = (await res.text()).slice(0, 5_000_000);
  } catch { return fail("Could not reach the calendar. Check the address and try again."); }
  if (!text.includes("BEGIN:VCALENDAR")) return fail("That address did not return a calendar.");
  const now = Date.now(), from = now - DAY, to = now + 75 * DAY;
  const raws = parseIcs(text);
  const overridden = new Set(raws.filter((r) => r.recurrenceId !== null).map((r) => `${r.uid}|${r.recurrenceId}`));
  const rows: { sql: string; params: (string | number | null)[] }[] = [{ sql: "DELETE FROM calendar_events WHERE user_id = ? AND source = 'ics'", params: [userId] }];
  const seen = new Set<string>();
  for (const r of raws) {
    const dur = Math.max(r.end - r.start, 0);
    const starts = r.recurrenceId !== null ? (r.start >= from && r.start <= to ? [r.start] : []) : occurrences(r, from, to).filter((s) => !r.exdates.includes(s) && !overridden.has(`${r.uid}|${s}`));
    for (const s of starts) {
      if (s + dur < from || r.allDay) continue; // all-day items are not meetings
      const key = `${r.uid}|${s}`; if (seen.has(key)) continue; seen.add(key);
      rows.push({
        sql: "INSERT INTO calendar_events(id, user_id, source, starts_at, ends_at, title, link, attendees) VALUES(?,?,?,?,?,?,?,?)",
        params: [newId("cal-"), userId, "ics", s, s + (dur || 3600000), r.title.slice(0, 120), LINK_RE.exec(r.text)?.[0] ?? null, JSON.stringify(r.attendees.slice(0, 50))],
      });
    }
  }
  await batchRun(rows);
  await run("UPDATE calendar_feeds SET last_synced = ?, last_error = NULL WHERE user_id = ?", [Date.now(), userId]);
  return { ok: true, n: rows.length - 1 };
}

/** Sync if the last pull is older than five minutes. */
export async function syncIfStale(userId: string): Promise<void> {
  const f = await get<{ last_synced: number | null }>("SELECT last_synced FROM calendar_feeds WHERE user_id = ?", [userId]);
  if (f && (!f.last_synced || Date.now() - Number(f.last_synced) > 5 * 60000)) await syncFeed(userId);
}

export const feedOf = (userId: string) => get<{ url: string; last_synced: number | null; last_error: string | null }>("SELECT url, last_synced, last_error FROM calendar_feeds WHERE user_id = ?", [userId]);
export const eventsBetween = (userId: string, from: number, to: number) =>
  all<CalEvent>("SELECT * FROM calendar_events WHERE user_id = ? AND starts_at >= ? AND starts_at < ? ORDER BY starts_at", [userId, from, to]);
export const eventById = (userId: string, id: string) => get<CalEvent>("SELECT * FROM calendar_events WHERE id = ? AND user_id = ?", [id, userId]);
