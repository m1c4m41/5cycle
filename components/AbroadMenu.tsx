"use client";
/**
 * "Study abroad" menu for the Course schedule: a dropdown with a checkbox for each
 * term. Tick every term you're abroad, press Save, and those terms get a 🌍 label
 * in the schedule.
 */
import { useEffect, useRef, useState } from "react";
import { setAbroadTermsAction } from "@/actions/requirements";

export type AbroadGroup = { label: string; terms: { id: string; label: string }[] };

export function AbroadMenu({ groups, marked, next }: { groups: AbroadGroup[]; marked: string[]; next: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const all = groups.flatMap((g) => g.terms.map((t) => t.id));

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        className="btn-secondary px-3 py-1 text-xs"
      >
        🌍 Study abroad{marked.length > 0 ? ` (${marked.length})` : ""} ▾
      </button>
      {open && (
        <form
          action={setAbroadTermsAction}
          className="absolute right-0 z-40 mt-1 w-72 max-w-[85vw] rounded-lg border border-ink-200 bg-white p-3 text-left shadow-lg"
        >
          <input type="hidden" name="next" value={next} />
          {all.map((id) => (
            <input key={id} type="hidden" name="shown" value={id} />
          ))}
          <p className="text-xs font-semibold text-ink-700">Which terms are you studying abroad?</p>
          <div className="mt-2 max-h-72 space-y-2 overflow-y-auto pr-1">
            {groups.map((g) => (
              <fieldset key={g.label}>
                <legend className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">{g.label}</legend>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  {g.terms.map((t) => (
                    <label key={t.id} className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-ink-800">
                      <input
                        type="checkbox"
                        name="abroad"
                        value={t.id}
                        defaultChecked={marked.includes(t.id)}
                        className="h-3.5 w-3.5 accent-brand-600"
                      />
                      {t.label.replace(/\s\d{4}$/, "")}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-ink-100 pt-2">
            <button type="submit" className="btn-primary px-3 py-1 text-xs">
              Save
            </button>
            <button type="button" className="btn-ghost px-3 py-1 text-xs" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <span className="ml-auto text-[11px] text-ink-400">shows a 🌍 on the schedule</span>
          </div>
        </form>
      )}
    </div>
  );
}
