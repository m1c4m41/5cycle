"use client";
/**
 * Click-through tutorial that runs on the real pages. The "Tutorial" button on the home
 * page starts it; each step dims the page, spotlights a real element (found by its
 * data-tour attribute) and explains it. "Next" moves on, jumping to the next page when
 * the step lives on another one. If the element isn't on screen (for example the planner
 * before you sign in), the step shows as a centered card instead.
 *
 * The current step lives in sessionStorage so it survives the page changes.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

type Step = {
  path: string;
  /** Value of the element's data-tour attribute. */
  target: string;
  title: string;
  body: string;
  /** Shown instead when the element isn't there (e.g. signed out). */
  fallback?: string;
  /** Open this element when it's a <details>. */
  open?: boolean;
};

const STEPS: Step[] = [
  {
    path: "/catalog",
    target: "course-card",
    title: "Click a course to preview it",
    body: "A preview opens right under the card, so you keep your place in the list. The seat meter shows how full it is, including perm overflow.",
  },
  {
    path: "/catalog",
    target: "prereq",
    title: "Prerequisites are links",
    body: "Tap any prerequisite to jump straight to that course.",
    fallback: "When a course has prerequisites they show on its card, and every one is a link to that course.",
  },
  {
    path: "/catalog",
    target: "details",
    title: "Drop-down for the description",
    body: "Open the arrow on a card for the full description, the areas it fills and why it matches your filters.",
    open: true,
  },
  {
    path: "/planner",
    target: "timetable",
    title: "Plan future classes",
    body: "Add classes to a term and see them on a weekly grid, with time clashes flagged. Switch the term to plan ahead.",
    fallback: "Sign in and the planner lays your classes out on a weekly grid, with time clashes flagged. Switch the term to plan ahead.",
  },
  {
    path: "/planner",
    target: "whatif",
    title: "What ifs",
    body: "Pin a class you haven't picked yet and watch your requirement bars fill as if you'd taken it.",
    fallback: "With a plan started, \"What if\" lets you pin a class you haven't picked and watch your requirement bars fill as if you'd taken it.",
  },
  {
    path: "/planner",
    target: "seat-alert",
    title: "Seat notifications",
    body: "On a full class, tick this and we'll tell you the moment a spot opens (bell, and email if you verify it).",
    fallback: "Plan a full class and a \"Notify me when a spot opens\" box appears on it. Tick it and you get told the moment a seat opens.",
  },
  {
    path: "/requirements",
    target: "counting",
    title: "Pick what a course counts toward",
    body: "Choose which requirement each course fills: a GE, your major, your minor. The checklist updates right away.",
    fallback: "Sign in and pick your GE, major and minor. For each course you choose which requirement it counts toward, and the checklist updates right away.",
  },
];

const KEY = "5c-tour";
const EVENT = "5c-tour-start";

export function startTour() {
  try {
    sessionStorage.setItem(KEY, "0");
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

const read = (): number | null => {
  try {
    const v = sessionStorage.getItem(KEY);
    return v === null ? null : Number(v);
  } catch {
    return null;
  }
};

type Rect = { top: number; left: number; width: number; height: number };

export function Tour() {
  const router = useRouter();
  const pathname = usePathname();
  const [step, setStep] = useState<number | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [missing, setMissing] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(200);

  // Pick up a tour in progress (page change) or a fresh start (button).
  useEffect(() => {
    const sync = () => setStep(read());
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, [pathname]);

  const stop = useCallback(() => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {}
    setStep(null);
    setRect(null);
  }, []);

  const goto = useCallback(
    (n: number) => {
      if (n < 0) return;
      if (n >= STEPS.length) return stop();
      try {
        sessionStorage.setItem(KEY, String(n));
      } catch {}
      setStep(n);
      setRect(null);
      setMissing(false);
      if (STEPS[n].path !== pathname) router.push(STEPS[n].path);
    },
    [pathname, router, stop],
  );

  const s = step === null ? null : STEPS[step];
  const onPage = !!s && s.path === pathname;

  // Starting from the home page: send the user to the first step's page.
  useEffect(() => {
    if (s && s.path !== pathname) router.push(s.path);
  }, [s, pathname, router]);

  // Find the element (it may still be loading), scroll to it, then track it every frame.
  useEffect(() => {
    if (!s || !onPage) return;
    let raf = 0;
    let el: HTMLElement | null = null;
    let tries = 0;
    let scrolled = false;
    const find = () => document.querySelector<HTMLElement>(`[data-tour="${s.target}"]`);
    const tick = () => {
      if (!el || !el.isConnected) {
        el = find();
        if (!el) {
          tries++;
          if (tries > 90) setMissing(true); // ~1.5 s
          raf = requestAnimationFrame(tick);
          return;
        }
        setMissing(false);
      }
      if (!scrolled) {
        scrolled = true;
        if (s.open && el instanceof HTMLDetailsElement) el.open = true;
        const r = el.getBoundingClientRect();
        el.scrollIntoView({ block: r.height > innerHeight * 0.6 ? "start" : "center", behavior: "smooth" });
      }
      const r = el.getBoundingClientRect();
      setRect((p) =>
        p && Math.abs(p.top - r.top) < 0.5 && Math.abs(p.left - r.left) < 0.5 && Math.abs(p.width - r.width) < 0.5 && Math.abs(p.height - r.height) < 0.5
          ? p
          : { top: r.top, left: r.left, width: r.width, height: r.height },
      );
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [s, onPage]);

  useLayoutEffect(() => {
    if (card.current) setCardH(card.current.offsetHeight);
  });

  useEffect(() => {
    if (step === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop();
      else if (e.key === "ArrowRight") goto(step + 1);
      else if (e.key === "ArrowLeft") goto(step - 1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [step, goto, stop]);

  if (step === null || !s || !onPage) return null;

  const vw = typeof window === "undefined" ? 1000 : window.innerWidth;
  const vh = typeof window === "undefined" ? 800 : window.innerHeight;
  const cardW = Math.min(352, vw - 24);
  const hasTarget = !!rect && !missing;
  const pad = 8;
  let cardStyle: React.CSSProperties;
  if (hasTarget && rect) {
    const below = rect.top + rect.height + pad + 12;
    const above = rect.top - pad - 12 - cardH;
    let top: number;
    if (below + cardH < vh - 12) top = below;
    else if (above > 12) top = above;
    else top = vh - cardH - 16; // target too tall: dock at the bottom
    const left = Math.max(12, Math.min(rect.left, vw - cardW - 12));
    cardStyle = { top, left, width: cardW };
  } else {
    cardStyle = { top: Math.max(12, (vh - cardH) / 2), left: (vw - cardW) / 2, width: cardW };
  }
  const last = step === STEPS.length - 1;
  const text = missing && s.fallback ? s.fallback : s.body;

  return (
    <div className="pointer-events-none fixed inset-0 z-[100]" role="dialog" aria-label="Tutorial">
      {hasTarget && rect ? (
        <div
          className="absolute rounded-2xl ring-2 ring-white/90 transition-[top,left,width,height] duration-300 ease-out"
          style={{
            top: rect.top - pad,
            left: rect.left - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow: "0 0 0 9999px rgb(15 20 30 / 0.55)",
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-[rgb(15_20_30/0.55)]" />
      )}
      <div
        ref={card}
        className="glass tour-pop pointer-events-auto absolute rounded-2xl p-4 text-ink-800 transition-[top,left] duration-300 ease-out"
        style={cardStyle}
        key={step}
      >
        <div className="mb-1 flex items-center justify-between text-xs font-semibold text-ink-500">
          <span>
            {step + 1} of {STEPS.length}
          </span>
          <button type="button" onClick={stop} className="rounded-full px-2 py-0.5 hover:bg-ink-100">
            Skip ✕
          </button>
        </div>
        <h3 className="text-base font-bold text-ink-900">{s.title}</h3>
        <p className="mt-1 text-sm leading-snug text-ink-700">{text}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" onClick={() => goto(step - 1)} disabled={step === 0} className="btn-glass !px-3 !py-1.5 text-sm disabled:opacity-40">
            Back
          </button>
          <button type="button" onClick={() => (last ? stop() : goto(step + 1))} className="btn-primary !py-1.5 text-sm">
            {last ? "Done" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
