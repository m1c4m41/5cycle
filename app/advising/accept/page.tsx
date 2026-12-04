import Link from "next/link";
import { currentUser, isGuestUser } from "@/lib/session";
import { getInvite } from "@/lib/advising";
import { acceptInviteAction } from "@/actions/advising";
import { Flash } from "@/components/AdvisingBits";

export const dynamic = "force-dynamic";
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.toString().trim() ?? "";

const WHAT = {
  mentor: (n: string) => ({ h: `${n} invited you to be a mentor`, p: "As a mentor you can see the four-year course schedule of each of your mentees and invite more students. Your advisor can also see your schedule and your mentees' schedules. Nothing else in your account is shared." }),
  mentee: (n: string) => ({ h: `${n} invited you to be their mentee`, p: "Your mentor (and their advisor) will be able to see your four-year course schedule. Nothing else in your account is shared. You can disconnect any time from your planner." }),
  advisee: (n: string) => ({ h: `${n} invited you to connect`, p: "If you accept, this advisor can ask to look at your four-year course schedule. You approve every viewing time, and you can disconnect any time. Nothing else in your account is shared." }),
  advisor_request: (n: string) => ({ h: `${n} asked you to be their advisor`, p: "If you accept, you can see their four-year course schedule. Nothing else in their account is shared." }),
} as const;

export default async function AcceptPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const token = one(sp.token);
  const [inv, user] = await Promise.all([token ? getInvite(token) : null, currentUser()]);
  const next = encodeURIComponent(`/advising/accept?token=${token}`);
  const w = inv ? WHAT[inv.kind](inv.from.name) : null;
  return (
    <div className="mx-auto max-w-lg">
      <Flash err={one(sp.err)} ok={one(sp.ok)} />
      {!inv || !w ? (
        <p className="card card-pad text-sm text-ink-700">This link is not valid.</p>
      ) : inv.used ? (
        <p className="card card-pad text-sm text-ink-700">This link was already used.</p>
      ) : inv.expired ? (
        <p className="card card-pad text-sm text-ink-700">This invite expired. Ask {inv.from.name} for a new one.</p>
      ) : (
        <div className="card card-pad space-y-3">
          <h1 className="text-xl font-bold">{w.h}</h1>
          <p className="text-sm text-ink-600">{w.p}</p>
          {!user || isGuestUser(user) ? (
            <p className="text-sm">
              <Link href={`/login?next=${next}`} className="btn btn-primary">Sign in to accept</Link>{" "}
              <Link href={inv.kind === "advisor_request" ? "/advisor" : `/signup?next=${next}`} className="link ml-2">Create an account</Link>
              <span className="mt-2 block text-xs text-ink-500">Use the email this was sent to ({inv.to_email}).</span>
            </p>
          ) : (
            <form action={acceptInviteAction}>
              <input type="hidden" name="token" value={token} />
              <button className="btn btn-primary">Accept</button>
              <Link href="/inbox" className="link ml-3 text-sm">Not now</Link>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
