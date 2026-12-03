import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, isGuestUser } from "@/lib/session";
import { listNotifications, type NotificationRow } from "@/lib/notify";
import { DesktopToggle } from "@/components/DesktopToggle";
import { SoundToggle } from "@/components/SoundToggle";
import { LocalTime } from "@/components/LocalTime";
import { deleteNotificationAction, markAllReadAction, markReadAction } from "@/actions/notifications";

export const dynamic = "force-dynamic";

const TABS = [
  { id: "all", label: "All" },
  { id: "seat_open", label: "Seat alerts" },
  { id: "mail", label: "Mail" },
  { id: "invite", label: "Invites" },
  { id: "update", label: "Updates" },
] as const;

const KIND_CHIP: Record<string, { label: string; cls: string }> = {
  seat_open: { label: "Seat alert", cls: "border-amber-300 bg-amber-50 text-amber-800" },
  mail: { label: "Mail", cls: "border-sky-300 bg-sky-50 text-sky-800" },
  invite: { label: "Invite", cls: "border-violet-300 bg-violet-50 text-violet-800" },
  update: { label: "Update", cls: "border-emerald-300 bg-emerald-50 text-emerald-800" },
};

const EMPTY: Record<string, string> = {
  all: "Your inbox is empty. Seat alerts, mail from the 5Cycle team, invites and website updates will show up here.",
  seat_open: "No seat alerts yet. Tick “Notify me when a spot opens” on a full class in your planner.",
  mail: "No mail yet.",
  invite: "No invites yet.",
  update: "No website updates yet.",
};

function Item({ n }: { n: NotificationRow }) {
  const chip = KIND_CHIP[n.kind] ?? { label: n.kind, cls: "border-ink-300 bg-ink-100 text-ink-600" };
  const unread = !n.read_at;
  return (
    <li className={`card card-pad ${unread ? "border-brand-300 bg-brand-50/40" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`chip ${chip.cls}`}>{chip.label}</span>
        {n.sender && n.kind !== "seat_open" && <span className="text-xs text-ink-500">from {n.sender}</span>}
        <span className="ml-auto text-xs text-ink-400">
          <LocalTime iso={n.created_at} />
        </span>
      </div>
      <p className="mt-1.5 text-sm font-semibold text-ink-900">
        {unread ? "● " : ""}
        {n.title}
      </p>
      <p className="mt-0.5 whitespace-pre-line text-sm text-ink-700">{n.body}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {n.link_url && (
          <Link
            href={n.link_url}
            className="btn-secondary text-xs"
            {...(n.link_url.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}
          >
            {n.link_label || "Open"}
          </Link>
        )}
        {n.section_id && (
          <>
            <Link href={`/section/${encodeURIComponent(n.section_id)}`} className="link">
              View class
            </Link>
            <Link href="/planner" className="link">
              Planner
            </Link>
          </>
        )}
        <form action={markReadAction} className="ml-auto inline">
          <input type="hidden" name="id" value={n.id} />
          <input type="hidden" name="read" value={unread ? "1" : "0"} />
          <button type="submit" className="link">
            {unread ? "Mark read" : "Mark unread"}
          </button>
        </form>
        <form action={deleteNotificationAction} className="inline">
          <input type="hidden" name="id" value={n.id} />
          <button type="submit" className="text-ink-500 hover:text-red-600">
            Delete
          </button>
        </form>
      </div>
    </li>
  );
}

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=%2Finbox");
  const { tab: rawTab } = await searchParams;
  const tab = TABS.some((t) => t.id === rawTab) ? (rawTab as string) : "all";
  const items = await listNotifications(user.id);
  const unread = items.filter((n) => !n.read_at).length;
  const shown = tab === "all" ? items : items.filter((n) => n.kind === tab);
  const count = (id: string) => (id === "all" ? items : items.filter((n) => n.kind === id)).filter((n) => !n.read_at).length;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Inbox</h1>
        {unread > 0 && (
          <form action={markAllReadAction}>
            <button type="submit" className="btn-secondary text-xs">
              Mark all read
            </button>
          </form>
        )}
      </header>

      <nav className="flex flex-wrap gap-1.5" aria-label="Inbox folders">
        {TABS.map((t) => {
          const u = count(t.id);
          const on = t.id === tab;
          return (
            <Link
              key={t.id}
              href={t.id === "all" ? "/inbox" : `/inbox?tab=${t.id}`}
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                on ? "border-brand-400 bg-brand-50 text-brand-800" : "border-ink-200 text-ink-600 hover:bg-ink-100"
              }`}
              aria-current={on ? "page" : undefined}
            >
              {t.label}
              {u > 0 && <span className="ml-1.5 rounded-full bg-red-600 px-1.5 text-[10px] text-white">{u}</span>}
            </Link>
          );
        })}
      </nav>

      {shown.length === 0 ? (
        <div className="card card-pad text-sm text-ink-600">{EMPTY[tab]}</div>
      ) : (
        <ul className="space-y-2">
          {shown.map((n) => (
            <Item key={n.id} n={n} />
          ))}
        </ul>
      )}

      <details className="card card-pad text-sm text-ink-600">
        <summary className="cursor-pointer font-semibold text-ink-800">Alert settings</summary>
        <p className="mt-2">
          Tick <strong>Notify me when a spot opens</strong> on a full class in your planner and you&rsquo;ll get a seat
          alert here every time a seat opens, until you mark the class Registered (or untick it)
          {isGuestUser(user) ? "" : " (and an email, when email alerts are switched on)"}.
          {isGuestUser(user) && (
            <>
              {" "}
              Without an account, everything stays in this inbox;{" "}
              <Link href="/profile#save-account" className="link">
                create an account
              </Link>{" "}
              to be emailed too.
            </>
          )}
        </p>
        <div className="mt-3 space-y-2">
          <SoundToggle />
          <DesktopToggle />
        </div>
        <p className="mt-2 text-xs text-ink-500">
          The chime and the pop-up work while 5Cycle is open in a browser tab (checked about every 30 seconds) — keep a
          tab open in the background. Your browser may stay silent until you&rsquo;ve clicked on the page once, and each
          browser or device has its own settings.
        </p>
      </details>
    </div>
  );
}
