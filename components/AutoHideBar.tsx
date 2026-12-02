"use client";
/**
 * Keeps the catalog search/filters reachable while scrolling.
 *
 * The filter card pins just under the top bar as the page scrolls (CSS sticky, so
 * it follows the scroll natively). Once pinned, further scrolling slides it to the
 * right, a little per pixel, until only a small glass "Search & filters" tab is
 * left on the right edge. Scrolling back up slides it back out. Click the tab to
 * open the filters on top of the page; click it again, click outside or press
 * Escape to close.
 *
 * Scroll progress is written straight to the elements' styles (no React render per
 * scroll event) so the motion stays smooth.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Pixels of scrolling (after the card pins) for it to travel fully to the side. */
const TRAVEL = 280;

export function AutoHideBar({ children }: { children: ReactNode }) {
  const sentinel = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const tab = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState(57);
  const progress = useRef(0);
  const openRef = useRef(false);

  // Write the current slide position to the elements.
  const apply = useRef(() => {});
  apply.current = () => {
    const p = progress.current;
    const el = panel.current;
    const tb = tab.current;
    if (el) {
      const shown = openRef.current || p <= 0;
      // Slide right by the panel's own width plus the page margin as progress goes 0 -> 1.
      const dist = (el.offsetWidth + 80) * p;
      el.style.transform = shown && openRef.current ? "translateX(0)" : `translateX(${dist}px)`;
      el.style.opacity = openRef.current ? "1" : String(Math.max(0, 1 - Math.max(0, p - 0.55) / 0.45));
      el.style.pointerEvents = openRef.current || p < 0.02 ? "auto" : "none";
      el.style.visibility = openRef.current || p < 0.999 ? "visible" : "hidden";
    }
    if (tb) {
      const t = Math.max(0, Math.min(1, (p - 0.35) / 0.65));
      tb.style.transform = `translateX(${(1 - t) * 100}%)`;
      tb.style.opacity = String(t);
      tb.style.pointerEvents = t > 0.3 ? "auto" : "none";
    }
  };

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const header = document.querySelector("header");
      const hh = header ? Math.round(header.getBoundingClientRect().height) : 57;
      setTop((t) => (t === hh ? t : hh));
      const s = sentinel.current;
      if (!s) return;
      // How far the card has been pushed past its pinned position.
      const past = hh + 8 - s.getBoundingClientRect().top;
      progress.current = Math.max(0, Math.min(1, past / TRAVEL));
      apply.current();
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // Opening / closing animates; scrolling itself never does.
  useEffect(() => {
    openRef.current = open;
    const el = panel.current;
    if (el) {
      el.style.transition = "transform 380ms cubic-bezier(0.22,1,0.36,1), opacity 260ms ease-out";
      apply.current();
      const t = setTimeout(() => {
        if (panel.current) panel.current.style.transition = "none";
      }, 420);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Click outside or Escape closes.
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      const t = e.target as Node;
      if (panel.current?.contains(t) || tab.current?.contains(t)) return;
      setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    // display: contents so the sticky card is positioned against the whole page section, not just this wrapper.
    <div style={{ display: "contents" }}>
      {/* Zero-height marker at the card's natural position. The negative margin cancels the page's flex gap (gap-5) so it adds no space. */}
      <div ref={sentinel} aria-hidden style={{ height: 0, marginBottom: "-1.25rem" }} />
      <div
        ref={panel}
        className="sticky z-20 overflow-y-auto will-change-transform"
        style={{ top: top + 8, maxHeight: `calc(100vh - ${top + 24}px)`, transition: "none" }}
      >
        {children}
      </div>
      <button
        ref={tab}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="glass fixed right-0 z-40 rounded-l-2xl border-r-0 px-1.5 py-4 text-xs font-semibold text-ink-700 hover:text-ink-900"
        style={{
          top: top + 72,
          writingMode: "vertical-rl",
          transform: "translateX(100%)",
          opacity: 0,
          pointerEvents: "none",
        }}
        aria-expanded={open}
      >
        <span aria-hidden className={`mb-1.5 inline-block transition-transform ${open ? "rotate-180" : ""}`}>◂</span>
        Search &amp; filters
      </button>
    </div>
  );
}
