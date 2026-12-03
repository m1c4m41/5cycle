"use client";
/** Right-edge dots for the landing page's segments: shows where you are, click to jump. */
import { useEffect, useState } from "react";

export function SegmentDots({ segments }: { segments: { id: string; label: string }[] }) {
  const [active, setActive] = useState(segments[0]?.id);

  useEffect(() => {
    const onScroll = () => {
      // The segment whose top has most recently passed the upper third of the screen.
      let cur = segments[0]?.id;
      for (const s of segments) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top < innerHeight * 0.35) cur = s.id;
      }
      // At the very bottom the last segment can't reach the upper third; count it as active.
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = segments[segments.length - 1]?.id;
      setActive(cur);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [segments]);

  return (
    <nav aria-label="Page sections" className="fixed right-3 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-3 lg:flex">
      {segments.map((s) => (
        <a
          key={s.id}
          href={`#${s.id}`}
          aria-label={s.label}
          aria-current={active === s.id ? "true" : undefined}
          className="group relative flex items-center justify-end"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        >
          <span className="pointer-events-none absolute right-5 whitespace-nowrap rounded-full bg-ink-900 px-2.5 py-1 text-[11px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
            {s.label}
          </span>
          <span
            className={`block rounded-full border transition-all ${
              active === s.id
                ? "h-3.5 w-3.5 border-transparent bg-[var(--school,var(--color-brand-600))]"
                : "h-2.5 w-2.5 border-ink-400 bg-transparent group-hover:bg-ink-300"
            }`}
          />
        </a>
      ))}
    </nav>
  );
}
