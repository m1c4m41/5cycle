import { bounceAdvisor } from "@/lib/advising";
import Link from "next/link";
import {
  deleteOwnFeedbackForm,
  postFeedbackForm,
  reportFeedbackForm,
  voteFeedbackForm,
} from "@/actions/feedback";
import { ago, listFeedback, type FeedbackPost } from "@/lib/feedback";
import { currentUser } from "@/lib/session";
import { cn } from "@/lib/util";

export const dynamic = "force-dynamic";
export const metadata = { title: "Feedback" };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.toString().trim() ?? "";

function Card({ p, signedIn, sort }: { p: FeedbackPost; signedIn: boolean; sort: string }) {
  const added = p.status === "added";
  return (
    <article className={cn("card card-pad flex gap-3", added && "border-emerald-300")}>
      <div className="flex w-12 shrink-0 flex-col items-center">
        {added ? (
          <span
            className="grid h-9 w-9 place-items-center rounded-full bg-emerald-500 text-lg font-bold text-white"
            title="Added to 5Cycle"
            aria-label="Added to 5Cycle"
          >
            ✓
          </span>
        ) : signedIn ? (
          <form action={voteFeedbackForm}>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="sort" value={sort} />
            <button
              type="submit"
              aria-pressed={p.voted}
              title={p.voted ? "Remove your upvote" : "Upvote"}
              className={cn(
                "flex h-11 w-11 flex-col items-center justify-center rounded-lg border text-xs font-bold leading-none transition-colors",
                p.voted
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-ink-300 bg-white text-ink-700 hover:bg-ink-100",
              )}
            >
              <span aria-hidden>▲</span>
              <span className="mt-0.5 tabular-nums">{p.votes}</span>
            </button>
          </form>
        ) : (
          <Link
            href="/login?next=%2Ffeedback"
            title="Sign in to upvote"
            className="flex h-11 w-11 flex-col items-center justify-center rounded-lg border border-ink-300 bg-white text-xs font-bold leading-none text-ink-700"
          >
            <span aria-hidden>▲</span>
            <span className="mt-0.5 tabular-nums">{p.votes}</span>
          </Link>
        )}
        {added && <span className="mt-1 text-[11px] font-semibold tabular-nums text-ink-500">{p.votes} ▲</span>}
      </div>

      <div className="min-w-0 flex-1">
        <h3 className={cn("text-sm font-bold text-ink-900", added && "text-ink-700")}>
          {p.title}
          {added && <span className="chip ml-2 border-emerald-300 bg-emerald-50 align-middle text-emerald-800">Added</span>}
          {p.mine && <span className="chip ml-2 border-brand-300 bg-white align-middle text-brand-700">Your post</span>}
        </h3>
        <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-ink-600">{p.body}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
          <span>Anonymous</span>
          <span>{added && p.added_at ? `Added ${ago(p.added_at)}` : `Posted ${ago(p.created_at)}`}</span>
          {signedIn && !p.mine && !added && (
            <form action={reportFeedbackForm} className="inline">
              <input type="hidden" name="id" value={p.id} />
              <button type="submit" className="underline hover:text-red-700" title="Flag this post as inappropriate">
                Report
              </button>
            </form>
          )}
          {p.mine && (
            <form action={deleteOwnFeedbackForm} className="inline">
              <input type="hidden" name="id" value={p.id} />
              <button type="submit" className="underline hover:text-red-700">
                Delete
              </button>
            </form>
          )}
        </div>
      </div>
    </article>
  );
}

export default async function FeedbackPage({ searchParams }: { searchParams: Promise<SP> }) {
  await bounceAdvisor();
  const sp = await searchParams;
  const user = await currentUser();
  const sort = one(sp.sort) === "new" ? "new" : "top";
  const { open, added } = await listFeedback(user?.id ?? null, sort);
  const err = one(sp.err);
  const ok = one(sp.ok);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Feedback</h1>
        <p className="text-sm text-ink-600">
          Tell us what you&rsquo;d like to see in 5Cycle. Posts are <strong>anonymous</strong> — no names are
          shown to anyone. Upvote the ideas you want most; when one is built, it moves to the{" "}
          <strong>Added</strong> section below.
        </p>
      </header>

      {err && <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">{err}</p>}
      {ok && <p className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{ok}</p>}

      {user ? (
        <form action={postFeedbackForm} className="card card-pad space-y-3">
          <h2 className="text-sm font-bold text-ink-900">Suggest a feature</h2>
          <div>
            <label className="label" htmlFor="fb-title">Idea</label>
            <input
              id="fb-title"
              name="title"
              maxLength={80}
              defaultValue={one(sp.keep_title)}
              className="input"
              placeholder="e.g. Show a map of where my classes are"
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="fb-body">Details</label>
            <textarea
              id="fb-body"
              name="body"
              rows={4}
              maxLength={700}
              defaultValue={one(sp.keep_body)}
              className="input resize-y"
              placeholder="What would it do, and how would it help you?"
              required
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn-primary">Post anonymously</button>
            <p className="text-xs text-ink-500">
              Keep it about 5Cycle features. Posts with bad language, links, or contact details are blocked, and
              anything reported by a few students is hidden.
            </p>
          </div>
        </form>
      ) : (
        <div className="card card-pad flex flex-wrap items-center justify-between gap-3 text-sm text-ink-700">
          <span>Sign in (or continue as a guest) to post ideas and upvote. Your name is never shown.</span>
          <span className="flex gap-2">
            <Link href="/login?next=%2Ffeedback" className="btn-primary">Sign in</Link>
            <Link href="/guest?next=%2Ffeedback" className="btn-secondary">Continue as guest</Link>
          </span>
        </div>
      )}

      <section className="space-y-3" aria-label="Requested features">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold tracking-tight">
            Requested <span className="text-sm font-normal text-ink-500">({open.length})</span>
          </h2>
          <div className="flex gap-1 text-xs">
            <Link
              href="/feedback"
              className={cn("rounded-full border px-2.5 py-1 font-semibold", sort === "top" ? "border-brand-600 bg-brand-600 text-white" : "border-ink-300 bg-white text-ink-700")}
            >
              Top
            </Link>
            <Link
              href="/feedback?sort=new"
              className={cn("rounded-full border px-2.5 py-1 font-semibold", sort === "new" ? "border-brand-600 bg-brand-600 text-white" : "border-ink-300 bg-white text-ink-700")}
            >
              Newest
            </Link>
          </div>
        </div>
        {open.length === 0 ? (
          <p className="card card-pad text-sm text-ink-600">No ideas yet — be the first to suggest one.</p>
        ) : (
          open.map((p) => <Card key={p.id} p={p} signedIn={!!user} sort={sort} />)
        )}
      </section>

      <section className="space-y-3" aria-label="Added to 5Cycle">
        <h2 className="text-lg font-bold tracking-tight">
          ✅ Added to 5Cycle <span className="text-sm font-normal text-ink-500">({added.length})</span>
        </h2>
        {added.length === 0 ? (
          <p className="card card-pad text-sm text-ink-600">
            Ideas that get built show up here, checked off. Still readable, no longer open for votes.
          </p>
        ) : (
          added.map((p) => <Card key={p.id} p={p} signedIn={!!user} sort={sort} />)
        )}
      </section>
    </div>
  );
}
