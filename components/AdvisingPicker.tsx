import { setTargetsAction } from "@/actions/advising";
import type { UserRow } from "@/lib/types";
import { liveStudents, menteesOf, pickerGroups } from "@/lib/advising";
import { suggestTargets } from "@/lib/advising-mode";

/** Planner header for advisors and mentors in advising mode: open a student's plan, and choose who suggestions go to. */
export async function AdvisingPicker({ me, currentId, term, showTargets = true }: { me: UserRow; currentId: string; term: string; showTargets?: boolean }) {
  const [live, targets, groups] = await Promise.all([
    liveStudents(me.id),
    suggestTargets(me),
    me.role === "advisor" ? pickerGroups(me) : menteesOf(me.id).then((p) => [{ label: "My mentees", people: p }]),
  ]);
  const liveIds = new Set(live.map((p) => p.id));
  const picked = new Set(targets.map((t) => t.id));
  const here = `/planner?term=${term}${currentId ? `&student=${currentId}` : ""}`;
  return (
    <section className="card card-pad space-y-3" aria-label="Advising">
      <form method="get" action="/planner" className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="term" value={term} />
        <div className="min-w-[14rem]">
          <label className="label" htmlFor="student">Open a student&rsquo;s plan</label>
          <select id="student" name="student" defaultValue={currentId} className="input">
            <option value="">Choose a student</option>
            {groups.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.people.map((p) => (
                  <option key={`${g.label}${p.id}`} value={p.id}>{p.name}{liveIds.has(p.id) ? " · live" : " · no live session"}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <button className="btn btn-secondary">Open</button>
        <span className="text-xs text-ink-500">Plans open only during a session the student accepted.</span>
      </form>

      {showTargets && (
      <form action={setTargetsAction} className="space-y-2 border-t border-ink-100 pt-3">
        <input type="hidden" name="next" value={here} />
        <p className="text-sm font-semibold text-ink-800">Suggest to</p>
        {live.length === 0 ? (
          <p className="text-xs text-ink-500">No live sessions right now. Send a session link from the Advising tab.</p>
        ) : (
          <div className="space-y-2">
            {groups.map((g) => {
              const ppl = g.people.filter((p) => liveIds.has(p.id));
              if (!ppl.length) return null;
              return (
                <fieldset key={g.label}>
                  <legend className="text-xs font-semibold uppercase tracking-wide text-ink-500">{g.label}</legend>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {ppl.map((p) => (
                      <label key={`${g.label}${p.id}`} className="flex items-center gap-1.5 text-sm">
                        <input type="checkbox" name="to" value={p.id} defaultChecked={picked.has(p.id) || p.id === currentId} /> {p.name}
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary">Use these students</button>
            </div>
            <p className="text-xs text-ink-500">While students are selected, the catalog and plan show Suggest buttons instead of Add. Nothing changes for a student until they accept.</p>
          </div>
        )}
      </form>
      )}
      {showTargets && picked.size > 0 && (
        <form action={setTargetsAction}>
          <input type="hidden" name="next" value={here} />
          <input type="hidden" name="clear" value="1" />
          <button className="btn btn-secondary">Stop suggesting</button>
        </form>
      )}
    </section>
  );
}
