"use client";
/**
 * "Offered before" panel for a catalog card: which earlier Fall / Spring terms the
 * course ran in, so students can see its pattern. Loads only when the card's
 * description dropdown is opened (one small request, cached for a few minutes).
 */
import { useEffect, useRef, useState } from "react";

type Data = { offered: string[]; terms: string[] };

const key = (t: string) => {
  const m = /^(FA|SP|SU)(\d{4})$/.exec(t);
  return m ? Number(m[2]) * 10 + (m[1] === "SP" ? 1 : m[1] === "FA" ? 2 : 3) : 0;
};

export function PastOfferings({ courseCode, termId }: { courseCode: string; termId: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const details = root.current?.closest("details");
    if (!details) return;
    let started = false;
    const load = () => {
      if (started || !details.open) return;
      started = true;
      fetch(`/api/offerings?code=${encodeURIComponent(courseCode)}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((j: Data) => setData(j))
        .catch(() => setFailed(true));
    };
    load();
    details.addEventListener("toggle", load);
    return () => details.removeEventListener("toggle", load);
  }, [courseCode]);

  const shown = key(termId);
  const past = (data?.terms ?? []).filter((t) => key(t) < shown && !t.startsWith("SU")).sort((a, b) => key(a) - key(b));
  const offered = new Set(data?.offered ?? []);
  const rows = (["FA", "SP"] as const).map((season) => {
    const terms = past.filter((t) => t.startsWith(season));
    return { season, label: season === "FA" ? "Fall" : "Spring", terms, hits: terms.filter((t) => offered.has(t)).length };
  });
  const total = rows.reduce((n, r) => n + r.terms.length, 0);
  const hits = rows.reduce((n, r) => n + r.hits, 0);
  const rate = (r: (typeof rows)[number]) => (r.terms.length ? r.hits / r.terms.length : 0);

  let summary = "";
  if (data && total > 0) {
    const [f, s] = rows;
    if (hits === 0) summary = "Not offered in earlier terms we have";
    else if (rate(f) >= 0.6 && rate(s) >= 0.6) summary = "Offered fall and spring";
    else if (rate(f) >= 0.6 && rate(s) < 0.4) summary = "Usually fall";
    else if (rate(s) >= 0.6 && rate(f) < 0.4) summary = "Usually spring";
    else summary = `Offered ${hits} of ${total} earlier terms`;
  }

  return (
    <div ref={root} className="mt-2 text-xs @lg:mt-0" aria-label="Past offerings">
      <p className="font-semibold uppercase tracking-wide text-ink-500">Offered before</p>
      {failed ? (
        <p className="mt-1 text-ink-400">Couldn&rsquo;t load.</p>
      ) : !data ? (
        <p className="mt-1 text-ink-400">Loading…</p>
      ) : total === 0 ? (
        <p className="mt-1 text-ink-400">No earlier terms in our data yet.</p>
      ) : (
        <>
          <p className="mt-0.5 font-semibold text-ink-800">{summary}</p>
          {rows.map((r) => (
            <div key={r.season} className="mt-1.5">
              <p className="text-ink-500">{r.label}</p>
              <div className="mt-0.5 flex flex-wrap gap-1">
                {r.terms.map((t) => {
                  const on = offered.has(t);
                  return (
                    <span
                      key={t}
                      title={`${r.label} ${t.slice(2)}: ${on ? "offered" : "not offered"}`}
                      className={
                        on
                          ? "chip border-emerald-300 bg-emerald-50 px-1.5 py-0 text-[11px] text-emerald-800"
                          : "chip border-ink-200 px-1.5 py-0 text-[11px] text-ink-400 line-through"
                      }
                    >
                      {on ? "✓ " : ""}
                      {t.slice(2)}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
