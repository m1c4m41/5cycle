import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser, isGuestUser } from "@/lib/session";
import { canViewPlan, personById } from "@/lib/advising";
import { historyFor } from "@/lib/history";
import { currentTermId } from "@/lib/ingest";
import { CourseHistory } from "@/components/CourseHistory";
import { schoolShort } from "@/lib/util";

export const dynamic = "force-dynamic";

export default async function StudentPlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await currentUser();
  if (!me || isGuestUser(me)) redirect(`/login?next=${encodeURIComponent(`/advising/student/${id}`)}`);
  if (!(await canViewPlan(me.id, id))) notFound(); // same answer whether the student exists or not
  const p = await personById(id);
  if (!p) notFound();
  const [courses, liveTerm] = await Promise.all([historyFor(id, p.school), currentTermId()]);
  return (
    <div className="space-y-4">
      <header>
        <p className="text-xs"><Link href={me.role === "advisor" ? "/advisor" : "/mentor"} className="link">← Back</Link></p>
        <h1 className="text-2xl font-bold tracking-tight">{p.name}</h1>
        <p className="text-sm text-ink-500">{schoolShort(p.school as never)}{p.grad_year ? ` · Class of ${p.grad_year}` : ""} · four-year schedule (view only)</p>
      </header>
      <CourseHistory courses={courses} currentTerm={liveTerm} syncedTerms={[]} next="/" school={p.school} readOnly />
    </div>
  );
}
