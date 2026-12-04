import Link from "next/link";
import { currentUser, isGuestUser } from "@/lib/session";
import { unreadCount, latestUnreadId } from "@/lib/notify";
import { BellLink } from "@/components/BellLink";
import { NavTabs } from "@/components/NavTabs";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GuestKeepAlive } from "@/components/GuestKeepAlive";
import { logoutAction } from "@/actions/auth";
import { schoolShort } from "@/lib/util";
import { isMentor } from "@/lib/advising";
import { inAdvisingMode } from "@/lib/advising-mode";

const LINKS = [
  { href: "/catalog", label: "Catalog" },
  { href: "/planner", label: "Planner" },
  { href: "/requirements", label: "Checklist" },
  { href: "/professors", label: "Professors" },
  { href: "/feedback", label: "Feedback" },
];

export async function Nav() {
  const user = await currentUser();
  const [unread, latestId] = user ? await Promise.all([unreadCount(user.id), latestUnreadId(user.id)]) : [0, null];
  const mentor = !!user && user.role !== "advisor" && (await isMentor(user.id));
  const hosting = !!user && (user.role === "advisor" || (mentor && (await inAdvisingMode(user))));
  const links =
    hosting
      ? [{ href: "/catalog", label: "Catalog" }, { href: "/planner", label: "Planner" }, { href: "/requirements", label: "Checklist" }, { href: user!.role === "advisor" ? "/advisor" : "/mentor", label: "Advising" }, { href: "/feedback", label: "Feedback" }]
      : mentor
        ? [...LINKS.filter((l) => l.href !== "/feedback"), { href: "/mentor", label: "Advising" }, { href: "/feedback", label: "Feedback" }]
        : LINKS;
  return (
    <header className="sticky top-0 z-30 px-3 pb-1 pt-2 sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2">
        <Link href="/" aria-label="5Cycle home" className="glass flex h-11 items-center gap-1.5 rounded-2xl px-3.5 font-bold tracking-tight text-ink-900">
          <img src="/logo-5.png" alt="" className="h-7 w-auto" />
          <span aria-hidden="true" className="text-lg text-black">
            ycle
          </span>
        </Link>

        <div className="glass order-last flex h-11 w-full items-center overflow-x-auto rounded-2xl px-1.5 lg:order-none lg:w-auto lg:overflow-visible">
          <NavTabs links={links} />
        </div>

        <div className="glass ml-auto flex h-11 items-center gap-2 rounded-2xl px-3 text-sm">
          <ThemeToggle />
          {user ? (
            <>
              <BellLink initialUnread={unread} initialLatestId={latestId} />
              <span className="hidden text-ink-500 sm:inline">
                {isGuestUser(user) ? "No account" : user.name}
                <span className="ml-1.5 chip border-ink-300 bg-ink-100 text-ink-600">
                  {schoolShort(user.school)}
                </span>
              </span>
              {isGuestUser(user) ? (
                <>
                  <GuestKeepAlive />
                  <Link href="/profile#save-account" className="btn-primary" title="Keep your plan on any device">
                    Save your plan
                  </Link>
                  <Link href="/profile" className="btn-ghost">
                    Profile
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/profile" className="btn-ghost">
                    Account
                  </Link>
                  <form action={logoutAction} className="inline">
                    <button type="submit" className="btn-ghost">
                      Sign out
                    </button>
                  </form>
                </>
              )}
            </>
          ) : (
            <>
              <Link href="/login" className="btn-ghost">
                Sign in
              </Link>
              <Link href="/signup" className="btn-primary">
                Create account
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
