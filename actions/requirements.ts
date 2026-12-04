"use server";
/**
 * Server Actions — manual counting (multi-box) + manual courses + abroad flag.
 *
 * A course can be checked off against several requirement boxes at once:
 * across sets (GE + major + minor may share a class, but only one class may be
 * shared between any two programs) and, inside the GE set, at most one
 * Educational-Objective box and one Breadth box (see lib/counting.ts for the
 * rules, re-checked on every save). Manual courses (study abroad, transfer credit, create-your-own) get
 * the same treatment. 0.5-credit courses can't tick GE or Breadth boxes — the
 * engine enforces that; their credits still count toward the total.
 */
import { redirect } from "next/navigation";
import { run } from "@/lib/db";
import { getSection } from "@/lib/catalog";
import {
  addManualCourse,
  groupLabel,
  getManualCourse,
  removeManualCourse,
  setAbroadFlag,
  setCourseAssignments,
} from "@/lib/requirements";
import type { ManualCourseKind } from "@/lib/types";
import { termLabel } from "@/lib/util";
import {
  assertActionsEnabled,
  formNum,
  formStr,
  revalidateSchedule,
  studentOrRedirect,
} from "@/lib/server";

/** Append ?ok= / ?err= to `next`, keeping any existing query intact. */
function withNotice(next: string, key: "ok" | "err", value: string): string {
  const url = new URL(next, "http://internal");
  url.searchParams.set(key, value);
  return url.pathname + url.search;
}

const cr = (n: number) => String(Number(n.toFixed(2)));

const KIND_LABEL: Record<ManualCourseKind, string> = {
  abroad: "study abroad",
  transfer: "transfer credit",
  custom: "create-your-own",
  planned: "planned (no section yet)",
  summer: "summer course",
  credit: "course credit",
};

/**
 * Replace the checked boxes for one course.
 * Form fields: courseId, courseKind ('section'|'manual'), groupId[] (the
 * checked boxes), note (optional), next. The "Release all" button submits
 * name="release" value="1" and clears everything back to automatic.
 */
export async function saveCourseCounting(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const user = await studentOrRedirect();
  const next = formStr(fd, "next") || "/requirements";
  // Where a refused save lands (the planner keeps its picker open there).
  const errNext = formStr(fd, "errNext") || next;
  const courseId = formStr(fd, "courseId");
  const courseKind = formStr(fd, "courseKind") === "manual" ? "manual" : "section";
  const note = formStr(fd, "note");
  let groupIds = fd
    .getAll("groupId")
    .map((v) => v.toString().trim())
    .filter(Boolean);

  const manualRow = courseKind === "manual" ? await getManualCourse(courseId, user.id) : undefined;
  const isPinned = manualRow?.kind === "planned"; // a pinned plan needs no advisor reminder
  const label =
    courseKind === "manual"
      ? manualRow?.title ?? "That course"
      : (await getSection(courseId))?.code_string ?? "That course";

  if (!courseId) redirect(withNotice(errNext, "err", "Pick the course to count first."));
  if (fd.has("release")) groupIds = [];

  // A hand-entered / planned class can have its credits changed here (campus scale, HMC ÷ 3).
  let oldCredits: number | null = null;
  const newCredits = formNum(fd, "credits");
  if (courseKind === "manual" && manualRow && newCredits !== null) {
    if (!(newCredits > 0) || newCredits > 12) redirect(withNotice(errNext, "err", "Credits must be more than 0 and at most 12."));
    const norm = user.school === "HM" ? newCredits / 3 : newCredits;
    if (Math.abs(norm - manualRow.credits) > 1e-9) {
      oldCredits = manualRow.credits;
      await run("UPDATE manual_courses SET credits = ? WHERE id = ? AND user_id = ?", [norm, courseId, user.id]);
    }
  }

  const res = await setCourseAssignments(user.id, courseId, courseKind, groupIds, note || null);
  if (!res.ok) {
    if (oldCredits !== null) await run("UPDATE manual_courses SET credits = ? WHERE id = ? AND user_id = ?", [oldCredits, courseId, user.id]);
    redirect(withNotice(errNext, "err", res.error));
  }
  revalidateSchedule();

  if (groupIds.length === 0) {
    redirect(
      withNotice(next, "ok", `${label} is back on automatic — the engine decides where it counts.`),
    );
  }
  const labels = (
    await Promise.all(groupIds.map(async (g) => (await groupLabel(g)) ?? g))
  ).join("; ");
  redirect(
    withNotice(
      next,
      "ok",
      `${label} now counts toward ${labels}${note ? ` (note: ${note})` : ""}.${
        isPinned ? "" : " If it isn’t an official match for a major/minor box, make sure your advisor approves the exception."
      }`,
    ),
  );
}

/**
 * Add a manually-entered course (study abroad / transfer / create-your-own).
 * Form fields: title, credits, kind (abroad|transfer|custom), termId (a real
 * synced term — both the planner and checklist forms always send one),
 * groupId[] (boxes it already counts toward), note, next.
 */
export async function addManualCourseAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const user = await studentOrRedirect();
  const next = formStr(fd, "next") || "/requirements";

  const title = formStr(fd, "title");
  const credits = formNum(fd, "credits");
  const kindRaw = formStr(fd, "kind");
  const kind: ManualCourseKind =
    kindRaw === "abroad" || kindRaw === "transfer" || kindRaw === "planned" || kindRaw === "summer" || kindRaw === "credit" ? kindRaw : "custom";
  let termId = formStr(fd, "termId");
  const termLabelRaw = formStr(fd, "termLabel");
  const note = formStr(fd, "note");
  const groupIds = fd
    .getAll("groupId")
    .map((v) => v.toString().trim())
    .filter(Boolean);

  const res = await addManualCourse(user.id, {
    term_id: termId || null,
    term_label: termLabelRaw,
    title,
    // Students enter credits on their own campus's scale; HMC is 3 per course.
    credits: credits === null || credits === undefined ? NaN : user.school === "HM" ? credits / 3 : credits,
    kind,
    note: note || null,
  });
  if (!res.ok) redirect(withNotice(next, "err", res.error));

  if (groupIds.length > 0) {
    const assign = await setCourseAssignments(user.id, res.id, "manual", groupIds, note || null);
    if (!assign.ok) {
      await removeManualCourse(user.id, res.id); // don't leave a half-added course behind
      redirect(withNotice(next, "err", assign.error));
    }
  }
  revalidateSchedule();

  const when = termId ? termLabel(termId) : termLabelRaw.trim() || "a later term";
  const boxes = groupIds.length
    ? ` It counts toward ${(
        await Promise.all(groupIds.map(async (g) => (await groupLabel(g)) ?? g))
      ).join("; ")}.`
    : " The engine will find boxes for it automatically.";
  redirect(
    withNotice(
      next,
      "ok",
      `Added “${title.trim()}” (${cr(credits ?? 0)} cr, ${KIND_LABEL[kind]}, ${when}) to your plan.${boxes}`,
    ),
  );
}

/** Form fields: id (manual course), next. */
export async function removeManualCourseAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const user = await studentOrRedirect();
  const next = formStr(fd, "next") || "/requirements";
  const id = formStr(fd, "id");
  const m = id ? await getManualCourse(id, user.id) : undefined;
  if (!m) redirect(withNotice(next, "err", "That manual course is not yours."));
  await removeManualCourse(user.id, id);
  revalidateSchedule();
  redirect(
    withNotice(next, "ok", `Removed “${m.title}” from your plan — its counting boxes came with it.`),
  );
}

/**
 * Toggle the "studying abroad this term" flag on the planner.
 * Form fields: termId, abroad (checkbox — present only when checked), next.
 */
export async function setAbroadAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const user = await studentOrRedirect();
  const next = formStr(fd, "next") || "/planner";
  const termId = formStr(fd, "termId");
  if (!termId) redirect(withNotice(next, "err", "Pick a term first."));
  if (!/^(FA|SP|SU)\d{4}$/.test(termId)) redirect(withNotice(next, "err", "Pick a valid term."));
  const abroad = fd.has("abroad");
  await setAbroadFlag(user.id, termId, abroad);
  revalidateSchedule();
  redirect(
    withNotice(
      next,
      "ok",
      abroad
        ? `${termLabel(termId)} is marked as study abroad — add its courses in the course schedule or the by-hand form below.`
        : `${termLabel(termId)} is no longer marked as study abroad.`,
    ),
  );
}

/**
 * Study-abroad menu on the Course schedule. Form fields: `shown` (every term the menu listed),
 * `abroad` (the ticked ones), next. Terms that were listed are switched on or off to match;
 * terms the menu didn't list are left alone.
 */
export async function setAbroadTermsAction(fd: FormData): Promise<void> {
  assertActionsEnabled();
  const user = await studentOrRedirect();
  const next = formStr(fd, "next") || "/planner";
  const ok = (id: string) => /^(FA|SP|SU)\d{4}$/.test(id);
  const shown = fd.getAll("shown").map(String).filter(ok);
  const on = new Set(fd.getAll("abroad").map(String).filter(ok));
  for (const id of shown) await setAbroadFlag(user.id, id, on.has(id));
  revalidateSchedule();
  redirect(
    withNotice(
      next,
      "ok",
      on.size
        ? `Study abroad: ${[...on].sort().map((t) => termLabel(t)).join(", ")}.`
        : "No terms are marked as study abroad.",
    ),
  );
}
