/** A student's four-year course list, built the same way the planner builds it (used for read-only advisor views). */
import { listEnrollments } from "@/lib/schedule";
import { manualCoursesFor, manualPseudoSection } from "@/lib/requirements";
import { termLabel } from "@/lib/util";
import type { HistoryCourse } from "@/components/CourseHistory";
import type { Section } from "@/lib/types";

function manualGlyph(s: Section): string {
  if (!s.manual) return "";
  return s.manual.kind === "abroad" ? "🌍" : s.manual.kind === "transfer" ? "📦" : s.manual.kind === "planned" ? "📌" : s.manual.kind === "summer" ? "☀️" : s.manual.kind === "credit" ? "🎓" : "✏️";
}

export async function historyFor(userId: string, school: string): Promise<HistoryCourse[]> {
  const [enr, manual] = await Promise.all([listEnrollments(userId), manualCoursesFor(userId)]);
  return [
    ...enr.map((e) => ({
      id: e.section.id,
      code: e.section.code_string,
      title: e.section.title,
      credits: e.section.credits_5c,
      termId: e.section.term_id,
      termLabel: termLabel(e.section.term_id),
      manual: false,
    })),
    ...manual.map((m) => {
      const label = /(Fall|Spring|Summer)\s+(\d{4})/i.exec(m.term_label);
      const fromLabel = label
        ? `${label[1].toLowerCase() === "fall" ? "FA" : label[1].toLowerCase() === "spring" ? "SP" : "SU"}${label[2]}`
        : null;
      const ps = manualPseudoSection(m, school as never);
      return { id: m.id, code: ps.code_string, title: m.title, credits: m.credits, termId: m.term_id ?? fromLabel, termLabel: m.term_label, manual: true, glyph: manualGlyph(ps) };
    }),
  ];
}
