import { answerSuggestionAction } from "@/actions/advising";
import { liveHostsFor, pendingSuggestionsFor } from "@/lib/advising";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Countdown } from "@/components/Countdown";

/** Student's planner: who is looking at the plan right now, and suggestions waiting for a yes or no. Refreshes itself during a live session; otherwise they stay in the inbox. */
export async function LiveSuggestions({ userId, next }: { userId: string; next: string }) {
  const [hosts, pending] = await Promise.all([liveHostsFor(userId), pendingSuggestionsFor(userId)]);
  if (!hosts.length && !pending.length) return null;
  const live = hosts.length > 0;
  return (
    <section aria-label="Live advising" className={`card card-pad space-y-3 ${live ? "border-emerald-300" : ""}`}>
      {live && <AutoRefresh seconds={5} />}
      {live && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="chip border-emerald-300 bg-emerald-50 text-emerald-800">live session</span>
          {hosts.map((h) => (
            <span key={h.id} className="text-ink-700">
              <strong>{h.name}</strong> ({h.role === "advisor" ? "advisor" : "mentor"}) can see your four-year plan · <Countdown startsAt={Number(h.starts_at)} endsAt={Number(h.ends_at)} />
            </span>
          ))}
        </div>
      )}
      <div>
        <h2 className="text-base font-bold">Suggestions{pending.length ? ` (${pending.length})` : ""}</h2>
        {pending.length === 0 ? (
          <p className="text-sm text-ink-500">None yet. If {hosts.map((h) => h.name).join(", ")} suggests a change, it appears here right away. Nothing changes unless you accept.</p>
        ) : (
          <ul className="mt-1 divide-y divide-ink-100">
            {pending.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <span><strong>{g.from_name}</strong> suggests you {g.action === "add" ? "add" : "remove"} <strong>{g.label}</strong></span>
                <span className="ml-auto flex gap-2">
                  <form action={answerSuggestionAction}>
                    <input type="hidden" name="id" value={g.id} /><input type="hidden" name="answer" value="yes" /><input type="hidden" name="next" value={next} />
                    <button className="btn btn-primary px-3 py-1 text-xs">Accept</button>
                  </form>
                  <form action={answerSuggestionAction}>
                    <input type="hidden" name="id" value={g.id} /><input type="hidden" name="answer" value="no" /><input type="hidden" name="next" value={next} />
                    <button className="btn btn-secondary px-3 py-1 text-xs">Ignore</button>
                  </form>
                </span>
              </li>
            ))}
          </ul>
        )}
        {!live && pending.length > 0 && <p className="mt-1 text-xs text-ink-500">These are also in your inbox, so you can decide later.</p>}
      </div>
    </section>
  );
}
