"use client";
/**
 * Program picker used for "Major" and "Second major": the student's own campus
 * is listed open at the top, every other campus is a collapsed drop-down (they
 * can still pick a program from any of them). Submits like a <select>: one
 * hidden input named `name` carries the chosen set id ("" = none).
 *
 * The home campus follows the page's <select id="school"> live, so changing
 * the campus re-orders the list without a reload.
 */
import { useEffect, useState } from "react";
import { cn } from "@/lib/util";
import { OFF_CAMPUS } from "@/lib/offcampus";

export type PickerGroup = { code: string; label: string; sets: { id: string; name: string }[] };

function Row({ id, label, value, onPick }: { id: string; label: string; value: string; onPick: (id: string) => void }) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-2 rounded-md px-2 py-1 text-sm hover:bg-ink-50",
        value === id && "bg-brand-50 font-semibold text-brand-800",
      )}
    >
      <input type="radio" checked={value === id} onChange={() => onPick(id)} className="mt-1 shrink-0" aria-label={label} />
      <span>{label}</span>
    </label>
  );
}

export function MajorPicker({
  name,
  groups,
  homeSchool,
  schoolSelectId = "school",
  defaultValue = "",
  noneLabel,
}: {
  name: string;
  groups: PickerGroup[];
  /** Campus code known at render time (may be "" before the student picks one). */
  homeSchool: string;
  /** id of the page's campus <select>, followed live. */
  schoolSelectId?: string;
  defaultValue?: string;
  noneLabel: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [home, setHome] = useState(homeSchool);

  useEffect(() => {
    const el = document.getElementById(schoolSelectId) as HTMLSelectElement | null;
    if (!el) return;
    const sync = () => setHome(el.value);
    sync();
    el.addEventListener("change", sync);
    return () => el.removeEventListener("change", sync);
  }, [schoolSelectId]);

  const homeGroup = groups.find((g) => g.code === home);
  const others = groups.filter((g) => g.code !== home);
  const chosen = groups.flatMap((g) => g.sets.map((s) => ({ ...s, group: g }))).find((s) => s.id === value);
  // A program at another campus: show what that means for this student's home college.
  const offCampus = chosen && home && chosen.group.code !== home ? OFF_CAMPUS[home] : undefined;

  return (
    <div className="rounded-lg border border-ink-200 bg-white">
      <input type="hidden" name={name} value={value} />

      <div className="flex items-center justify-between gap-2 border-b border-ink-100 px-3 py-2 text-sm">
        <span className="min-w-0 truncate">
          {chosen ? (
            <>
              <span className="text-ink-500">Selected: </span>
              <span className="font-semibold">{chosen.name}</span>
              <span className="text-ink-400"> · {chosen.group.label}</span>
            </>
          ) : (
            <span className="text-ink-500">{noneLabel}</span>
          )}
        </span>
        {chosen && (
          <button type="button" className="shrink-0 text-xs text-ink-500 hover:text-red-600" onClick={() => setValue("")}>
            Clear ✕
          </button>
        )}
      </div>

      {offCampus && (
        <div
          className={cn(
            "border-b px-3 py-2 text-xs",
            offCampus.allowed === "yes"
              ? "border-sky-200 bg-sky-50 text-sky-900"
              : "border-amber-300 bg-amber-50 text-amber-900",
          )}
        >
          <p className="font-semibold">{offCampus.headline}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {offCampus.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <a href={offCampus.source} target="_blank" rel="noreferrer" className="mt-1 inline-block underline">
            Source: college catalog ↗
          </a>
        </div>
      )}

      {homeGroup ? (
        <div className="px-2 py-2">
          <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-ink-500">
            {homeGroup.label} · your campus
          </p>
          <div className="max-h-56 overflow-y-auto">
            <Row id="" label={noneLabel} value={value} onPick={setValue} />
            {homeGroup.sets.map((s) => (
              <Row key={s.id} id={s.id} label={s.name} value={value} onPick={setValue} />
            ))}
          </div>
        </div>
      ) : (
        <p className="px-4 py-2 text-xs text-ink-500">
          Choose your home campus above and its programs appear here first. You can still pick from any campus below.
        </p>
      )}

      <div className="border-t border-ink-100">
        {others.map((g) => (
          <details key={g.code} className="group border-b border-ink-100 last:border-b-0" open={chosen?.group.code === g.code}>
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50">
              <span>
                {g.label} <span className="font-normal text-ink-400">· {g.sets.length} programs</span>
              </span>
              <span aria-hidden className="text-ink-400 transition-transform group-open:rotate-180">
                ▾
              </span>
            </summary>
            <div className="max-h-56 overflow-y-auto px-2 pb-2">
              {g.sets.map((s) => (
                <Row key={s.id} id={s.id} label={s.name} value={value} onPick={setValue} />
              ))}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
