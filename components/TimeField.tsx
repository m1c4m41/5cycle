"use client";
/** A clock time as "h:mm" plus an AM / PM drop-down. Submits a 24-hour "HH:MM" value (what the catalog filter reads). */
import { useState } from "react";

function parse(v: string): { text: string; ap: "AM" | "PM" } {
  const m = /^(\d{1,2}):(\d{2})/.exec(v || "");
  if (!m) return { text: "", ap: "AM" };
  const h = Number(m[1]);
  const ap = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return { text: `${h12}:${m[2]}`, ap };
}

/** "9", "9:35", "935", "09:35" + AM/PM -> "HH:MM", or "" when it isn't a valid time. */
function to24(text: string, ap: string): string {
  const t = text.trim();
  let h: number;
  let min = 0;
  const colon = /^(\d{1,2})(?::(\d{1,2}))?$/.exec(t);
  const run = /^(\d{1,2})(\d{2})$/.exec(t);
  if (colon) {
    h = Number(colon[1]);
    min = colon[2] === undefined ? 0 : Number(colon[2]);
  } else if (run && t.length >= 3) {
    h = Number(run[1]);
    min = Number(run[2]);
  } else return "";
  if (!(h >= 1 && h <= 12) || min > 59) return "";
  const h24 = (h % 12) + (ap === "PM" ? 12 : 0);
  return `${String(h24).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

export function TimeField({
  name,
  defaultValue = "",
  ariaLabel,
  caption,
}: {
  name: string;
  /** 24-hour "HH:MM" from the URL, if any. */
  defaultValue?: string;
  ariaLabel: string;
  caption: string;
}) {
  const init = parse(defaultValue);
  const [text, setText] = useState(init.text);
  const [ap, setAp] = useState<string>(init.ap);
  const value = to24(text, ap);
  const bad = text.trim() !== "" && value === "";
  return (
    <div className="min-w-0">
      <div className="flex gap-1">
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="9:00"
          aria-label={ariaLabel}
          aria-invalid={bad}
          className={`input min-w-0 flex-1 ${bad ? "border-red-400" : ""}`}
        />
        <select value={ap} onChange={(e) => setAp(e.target.value)} aria-label={`${ariaLabel}: AM or PM`} className="input w-[4.25rem] shrink-0 !px-2">
          <option>AM</option>
          <option>PM</option>
        </select>
      </div>
      <p className="mt-0.5 text-[10px] text-ink-400">{caption}</p>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}
