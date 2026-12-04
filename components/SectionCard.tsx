import Link from "next/link";
import type { Section } from "@/lib/types";
import { AFFILIATION_LABELS, SCHOOL_BY_CODE, STATUS_LABELS } from "@/lib/constants";
import { cn, formatCredits, formatMeeting, truncate } from "@/lib/util";
import { Stars } from "./Stars";
import { extractPrerequisites } from "@/lib/prereq";
import { PrereqText } from "@/components/PrereqText";
import { PastOfferings } from "@/components/PastOfferings";

export function SchoolBadge({ code, small }: { code: string; small?: boolean }) {
  const s = SCHOOL_BY_CODE[code];
  return (
    <span
      className={cn("chip", small ? "px-1.5 py-0 text-[10px]" : "")}
      style={{
        borderColor: `color-mix(in srgb, ${s?.accent ?? "var(--color-uni)"} 40%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${s?.accent ?? "var(--color-uni)"} 8%, transparent)`,
        color: s?.accent ?? "var(--color-ink-600)",
      }}
      title={s?.name ?? code}
    >
      {s?.short ?? code}
    </span>
  );
}

export function SeatsMeter({ s }: { s: Section }) {
  const total = s.seats_total;
  const filled = s.seats_filled;
  if (!total) {
    return (
      <span className="text-xs text-ink-500" title="Seat counts not published for this listing">
        {STATUS_LABELS[s.status] ?? s.status}
      </span>
    );
  }
  const left = Math.max(0, total - filled);
  const over = Math.max(0, filled - total);
  const pct = Math.min(100, Math.round((filled / total) * 100));
  return (
    <span className="inline-flex items-center gap-1.5" title={`${filled}/${total} seats filled`}>
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-ink-200">
        <span
          className={cn("block h-full rounded-full", left === 0 ? "bg-red-500" : "bg-emerald-500")}
          style={{ width: `${pct}%` }}
        />
      </span>
      {over > 0 ? (
        // More people than seats (accepted perms): just the ratio.
        <span
          className="text-xs font-semibold tabular-nums text-red-700"
          title={`${filled} registered for ${total} seats: ${over} over because of accepted perms`}
        >
          {filled}/{total}
        </span>
      ) : (
        <span className={cn("text-xs tabular-nums", left === 0 ? "text-red-700" : "text-ink-600")}>
          {left === 0 ? "Full" : `${left} open`}
          <span className="hidden text-ink-400 sm:inline"> / {total}</span>
        </span>
      )}
    </span>
  );
}

/** How this section fits the signed-in student's saved plan for the term. */
export type FitInfo =
  | { state: "planned" }
  | { state: "fits"; n: number }
  | { state: "conflict"; with: string[]; n: number }
  | { state: "empty" };

/** Catalog result row — the full registrar information set, plus planner extras. */
export function SectionCard({
  s,
  plannedIds,
  reasons,
  fit,
  previewHref,
  next,
  needTag,
  fromFill,
}: {
  s: Section;
  plannedIds: Set<string>;
  reasons?: string[];
  fit?: FitInfo;
  /** Link that opens the weekly-grid preview of this section vs the plan. */
  previewHref?: string;
  /** Where a guest's "Add" should send them (catalog page with filters). */
  next?: string;
  /** Gap-filler: what this class is needed for, shown in the header. */
  needTag?: { label: string; tier: "major" | "minor" | "ge" };
  /** Shown in the gap-filler list: adds stay listed with a remove button. */
  fromFill?: boolean;
}) {
  const href = `/section/${encodeURIComponent(s.id)}`;
  const prereq = extractPrerequisites(s.description);
  return (
    <article className="card px-3 py-2" data-tour="course-card">
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link href={href} className="font-mono text-sm font-bold text-ink-900 hover:underline">
              {s.department} {String(s.course_number).padStart(3, "0")}
              {s.suffix}
              <span className="text-ink-500"> · sec {String(s.section_number).padStart(2, "0")}</span>
            </Link>
            <SchoolBadge code={s.school} small />
            {s.affiliation !== s.school && (
              <span className="chip border-ink-300 bg-ink-100 text-ink-600" title={s.affiliation}>
                {AFFILIATION_LABELS[s.affiliation] ?? s.affiliation}
              </span>
            )}
            {s.half && (
              <span className="chip border-sky-300 bg-sky-50 text-sky-700">{s.half}</span>
            )}
            {needTag && (
              <span
                className={cn(
                  "chip font-semibold",
                  needTag.tier === "ge"
                    ? "border-teal-300 bg-teal-50 text-teal-800"
                    : "border-emerald-400 bg-emerald-50 text-emerald-800",
                )}
              >
                ✓ {needTag.label}
              </span>
            )}
            <span
              className={
                s.perm_count > 0
                  ? "chip border-violet-300 bg-violet-50 text-violet-700"
                  : "chip border-ink-200 bg-ink-50 text-ink-500"
              }
              title="Perms the registrar lists for this section (cross-registration / permission-to-enroll)"
            >
              {s.perm_count} perm{s.perm_count === 1 ? "" : "s"}
            </span>
          </div>

          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-0">
          <Link href={href} className="text-sm font-semibold leading-snug text-ink-800 hover:underline">
            {s.title}
          </Link>

          {s.instructors.length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0 text-xs text-ink-600">
              {s.instructors.map((i, idx) => (
                <span key={i.id} className="inline-flex items-center gap-1">
                  <Link href={`/professors/${encodeURIComponent(i.id)}`} className="hover:underline">
                    {i.name}
                  </Link>
                  <Stars
                    hideEmpty
                    value={i.avg_stars}
                    title="5Cycle students — click to read the reviews"
                    href={`/professors/${encodeURIComponent(i.id)}#reviews`}
                  />
                  {idx < s.instructors.length - 1 && (
                    <span aria-hidden="true" className="-ml-1">
                      ,
                    </span>
                  )}
                </span>
              ))}
            </div>
          ) : (
            <div className="text-xs text-ink-400">Staff / instructor not posted</div>
          )}
          </div>

          {prereq && (
            <p className="mt-0.5 text-xs leading-snug text-ink-700" data-tour="prereq">
              <span className="font-semibold text-amber-800">Prerequisites:</span> <PrereqText text={prereq} />
            </p>
          )}


        </div>

        <div className="flex w-full flex-col items-start gap-0.5 sm:w-48 sm:items-end">
          <span className="text-sm font-semibold text-ink-800">
            {formatCredits(s.credits, s.school)}
          </span>
          {s.school === "HM" && (
            <span className="-mt-1 text-[11px] text-ink-400">
              ≈ {s.credits_5c} 5C credit{s.credits_5c === 1 ? "" : "s"}
            </span>
          )}
          <SeatsMeter s={s} />
          {s.meetings.length > 0 ? (
            <ul className="space-y-0.5 text-right text-xs text-ink-600">
              {s.meetings.map((m, i) => (
                <li key={i} className="font-mono">
                  {formatMeeting(m)}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-xs text-ink-400">TBA</span>
          )}
        </div>
        <div className="w-full basis-full">
          {(s.description || s.areas.length > 0 || (reasons && reasons.length > 0)) && (
            <details className="group mt-0.5" data-tour="details">
              <summary className="inline-flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-ink-500 hover:text-ink-800 [&::-webkit-details-marker]:hidden">
                <span className="inline-block text-xl leading-none transition-transform group-open:rotate-90">▸</span>
                {[
                  s.description ? "Description" : null,
                  s.areas.length > 0 ? `${s.areas.length} area${s.areas.length === 1 ? "" : "s"}` : null,
                  reasons && reasons.length > 0
                    ? `Fills ${reasons.length} requirement${reasons.length === 1 ? "" : "s"}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </summary>
          <div className="@container"><div className="@lg:grid @lg:grid-cols-[minmax(0,1fr)_12rem] @lg:gap-4">
          <div className="min-w-0">
          {s.description && (
            <p className="mt-2 text-sm leading-relaxed text-ink-600">{s.description}</p>
          )}

          {s.areas.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {s.areas.map((a) => (
                <Link
                  key={a.code}
                  href={`/catalog?area=${encodeURIComponent(a.code)}&term=${s.term_id}`}
                  className={cn(
                    "chip hover:bg-ink-100",
                    a.kind === "ge"
                      ? "border-teal-300 bg-teal-50 text-teal-800"
                      : "border-ink-200 bg-white text-ink-500",
                  )}
                  title={`${a.description}${a.kind === "ge" ? " — general education designation" : ""}`}
                >
                  {a.code}
                  <span className="hidden font-normal text-ink-400 sm:inline">
                    {" "}
                    · {truncate(a.description, 34)}
                  </span>
                </Link>
              ))}
            </div>
          )}

          {reasons && reasons.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1">
              {reasons.map((r) => (
                <li key={r} className="chip border-emerald-300 bg-emerald-50 text-emerald-800">
                  ✓ {r}
                </li>
              ))}
            </ul>
          )}
          </div>
          <PastOfferings courseCode={s.course_code} termId={s.term_id} />
          </div></div>
            </details>
          )}
        </div>
      </div>

      <div className="mt-1.5 border-t border-ink-100 pt-1.5 [&_.btn]:px-2.5 [&_.btn]:py-1 [&_.btn]:text-xs [&_.btn-primary]:px-2.5 [&_.btn-primary]:py-1 [&_.btn-secondary]:px-2.5 [&_.btn-secondary]:py-1 [&_.btn-ghost]:px-2 [&_.btn-ghost]:py-1">
        <EnrollSlot s={s} planned={plannedIds.has(s.id)} fit={fit} previewHref={previewHref} next={next} fromFill={fromFill} />
      </div>
    </article>
  );
}

import { EnrollButton } from "./EnrollButton";
import { answerSuggestionAction, suggestAction } from "@/actions/advising";
import { pendingSuggestionsFor } from "@/lib/advising";
import { inAdvisingMode, suggestTargets } from "@/lib/advising-mode";
import { currentUser } from "@/lib/session";

async function EnrollSlot({
  s,
  planned,
  fit,
  previewHref,
  next,
  fromFill,
}: {
  s: Section;
  planned: boolean;
  fromFill?: boolean;
  fit?: FitInfo;
  previewHref?: string;
  next?: string;
}) {
  const me = await currentUser();
  const targets = await suggestTargets(me);
  const hosting = await inAdvisingMode(me);
  // On the student's side: a pending suggestion for this very class shows highlighted, with a yes / no right here.
  const sug = me && !hosting ? (await pendingSuggestionsFor(me.id)).find((g) => g.section_id === s.id) : undefined;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      {sug && (
        <div className="flex w-full flex-wrap items-center gap-2 rounded-lg border-2 border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <span>💡 <strong>{sug.from_name}</strong> suggests you {sug.action === "add" ? "add" : "remove"} this class</span>
          <span className="ml-auto flex gap-2">
            <form action={answerSuggestionAction}>
              <input type="hidden" name="id" value={sug.id} /><input type="hidden" name="answer" value="yes" /><input type="hidden" name="next" value={next ?? "/catalog"} />
              <button className="btn btn-primary px-3 py-1 text-xs">Accept</button>
            </form>
            <form action={answerSuggestionAction}>
              <input type="hidden" name="id" value={sug.id} /><input type="hidden" name="answer" value="no" /><input type="hidden" name="next" value={next ?? "/catalog"} />
              <button className="btn btn-secondary px-3 py-1 text-xs">Ignore</button>
            </form>
          </span>
        </div>
      )}
      {targets.length > 0 ? (
        <form action={suggestAction}>
          <input type="hidden" name="sectionId" value={s.id} />
          <input type="hidden" name="action" value="add" />
          <input type="hidden" name="next" value={next ?? "/catalog"} />
          <button className="btn btn-primary" title={`Sends a suggestion to ${targets.map((t) => t.name).join(", ")}; it only changes their plan if they accept`}>
            Suggest to {targets.length === 1 ? targets[0].name : `${targets.length} students`}
          </button>
        </form>
      ) : hosting ? (
        <span className="text-xs text-ink-500">Browse only in advising mode. Pick students in the Planner to suggest classes.</span>
      ) : (
        <EnrollButton sectionId={s.id} inPlan={planned} next={next} fromFill={fromFill} />
      )}
      <div className="flex flex-wrap items-center gap-2">
        {fit && fit.state !== "planned" && (
          <>
            {fit.state === "fits" && (
              <span
                className="chip border-emerald-300 bg-emerald-50 text-emerald-800"
                title={`No time overlap with your ${fit.n} saved classes this term`}
              >
                ✓ fits your plan
              </span>
            )}
            {fit.state === "conflict" && (
              <span
                className="chip border-red-300 bg-red-50 text-red-700"
                title={`Overlaps ${fit.with.join(", ")}`}
              >
                ⚠ overlaps {fit.with.slice(0, 2).join(", ")}
                {fit.with.length > 2 ? "…" : ""}
              </span>
            )}
            {fit.state === "empty" && (
              <span className="chip border-ink-200 bg-ink-50 text-ink-500">
                nothing saved this term yet
              </span>
            )}
          </>
        )}
        {previewHref && (
          <Link
            href={previewHref}
            className="btn-ghost text-xs"
            title="Show this section on the weekly grid next to your saved classes"
          >
            View on grid
          </Link>
        )}
        <Link href={`/section/${encodeURIComponent(s.id)}`} className="btn-ghost text-xs">
          Details →
        </Link>
      </div>
    </div>
  );
}
