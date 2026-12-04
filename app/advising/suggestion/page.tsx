import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, isGuestUser } from "@/lib/session";
import { suggestionById } from "@/lib/advising";
import { answerSuggestionAction } from "@/actions/advising";
import { Flash } from "@/components/AdvisingBits";

export const dynamic = "force-dynamic";
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.toString().trim() ?? "";

export default async function SuggestionPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const id = one(sp.id);
  const user = await currentUser();
  if (!user || isGuestUser(user)) redirect(`/login?next=${encodeURIComponent(`/advising/suggestion?id=${id}`)}`);
  const g = id ? await suggestionById(id) : undefined;
  if (!g || g.to_id !== user.id) return <div className="mx-auto max-w-lg"><p className="card card-pad text-sm">This link is not valid for your account.</p></div>;
  return (
    <div className="mx-auto max-w-lg space-y-3">
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <div className="card card-pad space-y-3">
        <h1 className="text-xl font-bold">{g.from_name} made a suggestion</h1>
        <p className="text-sm text-ink-700">
          {g.action === "add" ? "Add" : "Remove"} <strong>{g.label}</strong> {g.action === "add" ? "to" : "from"} your plan.
        </p>
        {g.status === "pending" ? (
          <div className="flex flex-wrap gap-2">
            <form action={answerSuggestionAction}>
              <input type="hidden" name="id" value={g.id} />
              <input type="hidden" name="answer" value="yes" />
              {one(sp.conflict) && <input type="hidden" name="force" value="1" />}
              <button className="btn btn-primary">{one(sp.conflict) ? "Add anyway (overlaps)" : "Yes, apply it"}</button>
            </form>
            <form action={answerSuggestionAction}>
              <input type="hidden" name="id" value={g.id} />
              <input type="hidden" name="answer" value="no" />
              <button className="btn btn-secondary">No thanks</button>
            </form>
          </div>
        ) : (
          <p className="text-sm text-ink-500">You {g.status} this suggestion.</p>
        )}
        <p className="text-xs"><Link href="/planner" className="link">My planner</Link> · <Link href="/inbox" className="link">Inbox</Link></p>
      </div>
    </div>
  );
}
