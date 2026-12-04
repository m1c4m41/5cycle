import type { UserRow } from "@/lib/types";
import { liveStudents, pickerCategories } from "@/lib/advising";
import { StudentSelect } from "@/components/StudentSelect";

/** Catalog: advisors and mentors choose a student whose grid to show. Opens only with a live session. */
export async function StudentGridPicker({ me, sp, currentId, denied }: { me: UserRow; sp: Record<string, string | string[] | undefined>; currentId: string; denied: boolean }) {
  const [live, cats] = await Promise.all([liveStudents(me.id), pickerCategories(me)]);
  const liveIds = new Set(live.map((p) => p.id));
  const selCats = cats.map((c) => ({ ...c, groups: c.groups.map((g) => ({ label: g.label, people: g.people.map((p) => ({ id: p.id, name: p.name, live: liveIds.has(p.id) })) })) }));
  const keep = Object.entries(sp).filter(([k]) => k !== "student" && k !== "preview").flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).filter((x): x is string => !!x).map((x) => [k, x] as const));
  return (
    <form method="get" action="/catalog" className="card card-pad space-y-2">
      {keep.map(([k, v], i) => <input key={`${k}${i}`} type="hidden" name={k} value={v} />)}
      <label className="label" htmlFor="grid-student">Open a student&rsquo;s grid</label>
      <div className="flex gap-2">
        <StudentSelect categories={selCats} current={currentId} id="grid-student" placeholder="The grid (no student)" />
        <button className="btn btn-secondary">Open</button>
        {currentId && <a href={`/advising/view?student=&to=${encodeURIComponent("/catalog")}`} className="btn btn-ghost" title="Close this student everywhere (Catalog, Planner, Checklist)">Close</a>}
      </div>
      {denied && <p className="text-xs text-red-700">You can only look at a student&rsquo;s grid during a session they accepted.</p>}
    </form>
  );
}
