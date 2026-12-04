import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, isGuestUser } from "@/lib/session";
import { fmtWindow, sessionById } from "@/lib/advising";
import { answerSessionAction, endSessionAction } from "@/actions/advising";
import { Flash } from "@/components/AdvisingBits";
import { Countdown } from "@/components/Countdown";

export const dynamic = "force-dynamic";
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.toString().trim() ?? "";

export default async function SessionPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const id = one(sp.id);
  const user = await currentUser();
  if (!user || isGuestUser(user)) redirect(`/login?next=${encodeURIComponent(`/advising/session?id=${id}`)}`);
  const s = id ? await sessionById(id) : undefined;
  if (!s || (s.student_id !== user.id && s.host_id !== user.id)) return <div className="mx-auto max-w-lg"><p className="card card-pad text-sm">This link is not valid for your account.</p></div>;
  const mine = s.student_id === user.id;
  const over = Number(s.ends_at) < Date.now() || s.status === "ended";
  return (
    <div className="mx-auto max-w-lg space-y-3">
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <div className="card card-pad space-y-3">
        <h1 className="text-xl font-bold">{s.title || "Advising session"}</h1>
        <p className="text-sm text-ink-600">
          {mine ? <>{s.host_name} ({s.host_role === "advisor" ? "advisor" : "mentor"}) would like to look at your four-year course schedule</> : <>You asked to look at {s.student_name}&rsquo;s four-year course schedule</>}
          {" "}on <strong>{fmtWindow(Number(s.starts_at), Number(s.ends_at))}</strong>.
        </p>
        {mine && s.status === "pending" && !over && (
          <>
            <p className="text-sm text-ink-600">Only the four-year schedule is visible, only during that time. Anything they suggest changing in your plan waits for your yes or no.</p>
            <div className="flex gap-2">
              <form action={answerSessionAction}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="answer" value="yes" />
                <button className="btn btn-primary">Accept</button>
              </form>
              <form action={answerSessionAction}>
                <input type="hidden" name="id" value={s.id} />
                <input type="hidden" name="answer" value="no" />
                <button className="btn btn-secondary">Decline</button>
              </form>
            </div>
          </>
        )}
        {s.status === "accepted" && !over && (
          <>
            <p className="text-sm"><span className="chip border-emerald-300 bg-emerald-50 text-emerald-800">accepted · <Countdown startsAt={Number(s.starts_at)} endsAt={Number(s.ends_at)} /></span></p>
            <form action={endSessionAction}>
              <input type="hidden" name="id" value={s.id} />
              <input type="hidden" name="next" value={`/advising/session?id=${s.id}`} />
              <button className="btn btn-secondary">End now</button>
            </form>
          </>
        )}
        {s.status === "declined" && <p className="text-sm text-ink-500">Declined.</p>}
        {(s.status === "ended" || (over && s.status !== "declined")) && <p className="text-sm text-ink-500">This session is over.</p>}
        <p className="text-xs"><Link href="/inbox" className="link">Back to inbox</Link></p>
      </div>
    </div>
  );
}
