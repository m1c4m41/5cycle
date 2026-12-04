import type { UserRow } from "@/lib/types";
import { liveStudents, menteesOf, pickerGroups } from "@/lib/advising";

/** Catalog: advisors and mentors choose a student whose grid to show. Opens only with a live session. */
export async function StudentGridPicker({ me, sp, currentId, denied }: { me: UserRow; sp: Record<string, string | string[] | undefined>; currentId: string; denied: boolean }) {
  const [live, groups] = await Promise.all([
    liveStudents(me.id),
    me.role === "advisor" ? pickerGroups(me) : menteesOf(me.id).then((p) => [{ label: "My mentees", people: p }]),
  ]);
  const liveIds = new Set(live.map((p) => p.id));
  const keep = Object.entries(sp).filter(([k]) => k !== "student" && k !== "preview").flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).filter((x): x is string => !!x).map((x) => [k, x] as const));
  return (
    <form method="get" action="/catalog" className="card card-pad space-y-2">
      {keep.map(([k, v], i) => <input key={`${k}${i}`} type="hidden" name={k} value={v} />)}
      <label className="label" htmlFor="grid-student">Open a student&rsquo;s grid</label>
      <div className="flex gap-2">
        <select id="grid-student" name="student" defaultValue={currentId} className="input">
          <option value="">The grid (no student)</option>
          {groups.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.people.map((p) => <option key={`${g.label}${p.id}`} value={p.id}>{p.name}{liveIds.has(p.id) ? " · live" : " · no live session"}</option>)}
            </optgroup>
          ))}
        </select>
        <button className="btn btn-secondary">Open</button>
      </div>
      {denied && <p className="text-xs text-red-700">You can only look at a student&rsquo;s grid during a session they accepted.</p>}
    </form>
  );
}
