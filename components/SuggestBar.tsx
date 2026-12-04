import { setTargetsAction } from "@/actions/advising";
import { currentUser } from "@/lib/session";
import { inAdvisingMode, suggestTargets } from "@/lib/advising-mode";
import { Countdown } from "@/components/Countdown";

/** Shown on the catalog while an advisor / mentor is suggesting to students: who gets the suggestions, and a way to stop. */
export async function SuggestBar({ next }: { next: string }) {
  const me = await currentUser();
  if (!me || !(await inAdvisingMode(me))) return null;
  const t = await suggestTargets(me);
  if (!t.length) return null;
  return (
    <form action={setTargetsAction} className="card card-pad flex flex-wrap items-center gap-2 border-brand-300 bg-brand-50/60 text-sm">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="clear" value="1" />
      <span className="font-semibold text-ink-900">Suggesting to:</span>
      {t.map((p) => <span key={p.id} className="chip border-brand-300 bg-white text-ink-800">{p.name} · <Countdown startsAt={0} endsAt={Number(p.ends_at)} /></span>)}
      <span className="text-xs text-ink-500">Buttons below send a suggestion; nothing changes until they accept.</span>
      <button className="btn btn-secondary ml-auto">Stop suggesting</button>
    </form>
  );
}
