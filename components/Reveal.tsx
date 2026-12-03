"use client";
/** Fades and lifts its children into place every time they scroll into view (a small stagger via `delay`). Content stays visible if scripting or motion is off. */
import { useEffect, useRef, useState, type ReactNode } from "react";

export function Reveal({
  children,
  delay = 0,
  className = "",
  as: Tag = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "li" | "section";
}) {
  const ref = useRef<HTMLElement>(null);
  // "idle" = shown as rendered (before scripting runs); "hidden" = off screen; "in" = on screen.
  const [state, setState] = useState<"idle" | "hidden" | "in">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Watches for good: it pops in whenever it scrolls into view and fades back out when it leaves, so the effect replays every time.
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[entries.length - 1];
        setState(e.isIntersecting ? "in" : "hidden");
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const T = Tag as "div";
  return (
    <T
      ref={ref as React.RefObject<HTMLDivElement>}
      className={`${state === "idle" ? "" : "reveal"} ${className}`}
      data-in={state === "in" ? "" : undefined}
      style={delay && state === "in" ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </T>
  );
}
