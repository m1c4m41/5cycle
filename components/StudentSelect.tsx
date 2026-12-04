"use client";
import { useState } from "react";

type P = { id: string; name: string; live: boolean };
export type SelCategory = { key: string; label: string; groups: { label: string; people: P[] }[] };

/** Two-step picker: a category (Mentors / Mentees / Students) and then the student inside it. With one category only the student list shows. */
export function StudentSelect({ categories, current, name = "student", id, placeholder }: { categories: SelCategory[]; current: string; name?: string; id?: string; placeholder: string }) {
  const start = categories.find((c) => c.groups.some((g) => g.people.some((p) => p.id === current)))?.key ?? (categories.length === 1 ? categories[0].key : "");
  const [cat, setCat] = useState(start);
  const [val, setVal] = useState(current);
  const shown = categories.find((c) => c.key === cat);
  return (
    <div className="flex flex-wrap gap-2">
      {categories.length > 1 && (
        <select aria-label="Group" value={cat} onChange={(e) => { setCat(e.target.value); setVal(""); }} className="input w-auto">
          <option value="">Choose a group</option>
          {categories.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
      )}
      <select id={id} name={name} value={val} onChange={(e) => setVal(e.target.value)} disabled={!shown} className="input min-w-[12rem] flex-1">
        <option value="">{shown ? placeholder : "Pick a group first"}</option>
        {shown?.groups.map((g) => {
          const opts = g.people.map((p) => <option key={`${g.label}${p.id}`} value={p.id}>{p.name}{p.live ? " · live" : " · no live session"}</option>);
          return g.label ? <optgroup key={g.label} label={g.label}>{opts}</optgroup> : opts;
        })}
      </select>
      {/* A disabled select is not submitted, so an empty choice sends nothing. */}
    </div>
  );
}
