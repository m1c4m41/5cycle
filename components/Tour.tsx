"use client";
/**
 * Hands-on tutorial that runs on the real pages. The home page's "Tutorial" button starts it.
 *
 * Each step dims everything except one real element and asks the student to do something
 * with it ("click a course", "add it to your plan"). Doing it moves the tour on by itself;
 * "Next" is always there to skip ahead. Steps that need an account fall back to a plain
 * explanation card when nobody is signed in.
 *
 * Kept light on purpose: the spotlight and card are positioned by writing styles straight to
 * the elements once per animation frame (no React render while scrolling), and the dimming is
 * four plain rectangles around the target rather than a giant shadow or a blur.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

type Task = {
  /** The student's action that completes the step. */
  on: "click" | "submit";
  /** CSS selector for the element they act on (matched with closest()). */
  selector: string;
};
type Step = {
  path: string;
  /** CSS selector of the element to spotlight. */
  target?: string;
  title: string;
  body: string;
  /** Short call to action shown above the buttons while the task is open. */
  ask?: string;
  task?: Task;
  /** Needs a signed-in (or guest) account; otherwise `fallback` is shown as a plain card. */
  needsAccount?: boolean;
  fallback?: string;
  /** Only for students who picked a pre-health track. */
  preHealth?: boolean;
  /** Open this element if it's a <details>. */
  open?: boolean;
  /** Scroll to the top of the page first (for things inside the pinned filter panel). */
  top?: boolean;
};

const dt = (n: string) => `[data-tour="${n}"]`;

const ALL_STEPS: Step[] = [
  // ---- Catalog ----
  {
    path: "/catalog",
    target: dt("course-card"),
    title: "Look at a class",
    body: "This is every class at the 5Cs. The seat bar shows how full it is, and perm overflow counts too (19/15 is possible).",
    ask: "Click the class to preview it.",
    task: { on: "click", selector: dt("course-card") },
  },
  {
    path: "/catalog",
    target: dt("add"),
    title: "Add a class",
    body: "Anything you add lands in your planner and your checklist at once.",
    ask: "Press “Add to plan”.",
    task: { on: "submit", selector: `${dt("add")} form` },
    needsAccount: true,
    fallback: "Make a free account (or a guest profile) and “Add to plan” puts a class in your planner and your checklist at once.",
  },
  {
    path: "/catalog",
    target: dt("details"),
    title: "Description and prerequisites",
    body: "Open the arrow on any card for the full description and the requirements it fills. Prerequisites show on the card and every one is a link to that course.",
    open: true,
  },
  {
    path: "/catalog",
    title: "Fill your empty slots",
    body: "At the bottom of the Search & filters panel is “Find classes for my empty time slots”. It lists classes that fit around the ones you already have, with the ones that fill a requirement first.",
    needsAccount: true,
    fallback: "Once you have an account, “Find classes for my empty time slots” lists classes that fit around the ones you already have, requirement-fillers first.",
  },
  // ---- Planner ----
  {
    path: "/planner",
    target: dt("four-year"),
    title: "Your four-year plan",
    body: "Classes you take at the 5Cs get here through the catalog’s “Add to plan”. Classes you haven’t picked a section for yet, you plan right here.",
    needsAccount: true,
    fallback: "With an account, the planner shows all four years in one grid. Classes you take at the 5Cs arrive through the catalog’s “Add to plan”; future classes you plan right in the grid.",
  },
  {
    path: "/planner",
    target: dt("four-year"),
    title: "Plan a future class",
    body: "Every term that hasn’t happened yet has a “+ plan a class” link.",
    ask: "Click “+ plan a class” on any future term.",
    task: { on: "click", selector: dt("plan-link") },
    needsAccount: true,
    fallback: "Every future term in the grid has a “+ plan a class” link. Give the class a name and tick what it counts toward.",
  },
  {
    path: "/planner",
    target: dt("plan-form"),
    title: "Name it and check it off",
    body: "The check boxes say which requirements the class will count toward.",
    ask: "Type a name, tick a box or two, then press Add.",
    task: { on: "submit", selector: dt("plan-form") },
    needsAccount: true,
    fallback: "Name the class and tick the boxes for the requirements it will count toward, then Add.",
  },
  {
    path: "/planner",
    target: dt("whatif"),
    title: "What if",
    body: "Your planned class shows here. Solid bars are your checklist today; striped is what your planned classes would add.",
    needsAccount: true,
    fallback: "With a planned class, “What if” draws each requirement twice: solid is your checklist today, striped is what your planned classes would add.",
  },
  // ---- Checklist ----
  {
    path: "/requirements",
    target: dt("counting-details"),
    title: "Automatic or your choice",
    body: "Classes count toward requirements automatically. If you want one to count somewhere else, this drop-down lets you pick the boxes yourself.",
    ask: "Open the drop-down.",
    task: { on: "click", selector: `${dt("counting-details")} summary` },
    needsAccount: true,
    fallback: "On the checklist, each class counts toward requirements automatically. A drop-down on every class lets you pick the boxes yourself instead.",
  },
  {
    path: "/requirements",
    target: '[id^="set-track-"]',
    title: "Your pre-health track",
    body: "Your track adds its own set of course boxes, the courses it usually expects.",
    ask: "Expand the card.",
    task: { on: "click", selector: '[id^="set-track-"] summary' },
    preHealth: true,
    needsAccount: true,
  },
  {
    path: "/requirements",
    target: "#hours",
    title: "Hour logs",
    body: "Log shadowing, clinical and volunteer hours here. The bar shows how close you are to the usual targets.",
    preHealth: true,
    needsAccount: true,
  },
  {
    path: "/requirements",
    title: "You’re set",
    body: "That’s the loop: find classes in the catalog, plan them in the planner, and watch the checklist fill in. You can replay this tutorial any time from the home page.",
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

const readStep = (): number | null => {
  try {
    const v = sessionStorage.getItem(KEY);
    return v === null ? null : Number(v);
  } catch {
    return null;
  }
};

const PAD = 8;

export function Tour({ signedIn, hasTrack }: { signedIn: boolean; hasTrack: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const steps = ALL_STEPS.filter((s) => !s.preHealth || hasTrack);
  const [step, setStep] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [missing, setMissing] = useState(false);

  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const sync = () => setStep(readStep());
    sync();
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, [pathname]);

  const stop = useCallback(() => {
    clearTimeout(advanceTimer.current);
    try {
      sessionStorage.removeItem(KEY);
    } catch {}
    setStep(null);
  }, []);

  const goto = useCallback(
    (n: number) => {
      clearTimeout(advanceTimer.current);
      if (n < 0) return;
      if (n >= steps.length) return stop();
      try {
        sessionStorage.setItem(KEY, String(n));
      } catch {}
      setDone(false);
      setMissing(false);
      setStep(n);
      if (steps[n].path !== pathname) router.push(steps[n].path);
    },
    [pathname, router, steps, stop],
  );

  const s = step === null ? null : (steps[Math.min(step, steps.length - 1)] ?? null);
  const onPage = !!s && s.path === pathname;
  const noAccount = !!s?.needsAccount && !signedIn;

  // Started from another page: head to this step's page.
  useEffect(() => {
    if (s && s.path !== pathname) router.push(s.path);
  }, [s, pathname, router]);

  // Detect the student doing the task.
  useEffect(() => {
    if (!s?.task || !onPage || noAccount) return;
    const { on, selector } = s.task;
    const handler = (e: Event) => {
      if (!(e.target instanceof Element) || !e.target.closest(selector)) return;
      setDone(true);
      // Remember the next step right away: the click may be a full page load that wipes this timer.
      try {
        sessionStorage.setItem(KEY, String(Math.min((step ?? 0) + 1, steps.length - 1)));
      } catch {}
      clearTimeout(advanceTimer.current);
      advanceTimer.current = setTimeout(() => goto((step ?? 0) + 1), on === "click" ? 450 : 1100);
    };
    document.addEventListener(on, handler, true);
    return () => document.removeEventListener(on, handler, true);
  }, [s, onPage, noAccount, step, steps.length, goto]);

  // Spotlight + card placement. Pure DOM writes, once per frame; React state only changes when something is found / lost.
  useEffect(() => {
    if (!s || !onPage) return;
    let raf = 0;
    let el: HTMLElement | null = null;
    let scrolled = false;
    let scrollTries = 0;
    let lastScroll = 0;
    let lost = 0;
    let last = "";
    const dim = (n: HTMLDivElement | null, t: number, l: number, w: number, h: number) => {
      if (!n) return;
      n.style.cssText = `top:${t}px;left:${l}px;width:${Math.max(0, w)}px;height:${Math.max(0, h)}px`;
    };
    const place = (r: DOMRect | null) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const c = card.current;
      const cw = Math.min(360, vw - 24);
      const ch = c ? c.offsetHeight : 200;
      let ct: number;
      let cl: number;
      if (r) {
        const hx = Math.max(0, r.left - PAD);
        const hy = Math.max(0, r.top - PAD);
        const hw = Math.min(vw, r.right + PAD) - hx;
        const hh = Math.min(vh, r.bottom + PAD) - hy;
        dim(top.current, 0, 0, vw, hy);
        dim(bottom.current, hy + hh, 0, vw, vh - hy - hh);
        dim(left.current, hy, 0, hx, hh);
        dim(right.current, hy, hx + hw, vw - hx - hw, hh);
        if (ring.current) ring.current.style.cssText = `display:block;top:${hy}px;left:${hx}px;width:${hw}px;height:${hh}px`;
        const below = hy + hh + 12;
        const above = hy - 12 - ch;
        ct = below + ch < vh - 12 ? below : above > 12 ? above : vh - ch - 16;
        ct = Math.max(12, Math.min(ct, vh - ch - 12));
        cl = Math.max(12, Math.min(r.left, vw - cw - 12));
      } else {
        dim(top.current, 0, 0, vw, vh);
        dim(bottom.current, 0, 0, 0, 0);
        dim(left.current, 0, 0, 0, 0);
        dim(right.current, 0, 0, 0, 0);
        if (ring.current) ring.current.style.display = "none";
        ct = Math.max(12, (vh - ch) / 2);
        cl = (vw - cw) / 2;
      }
      if (c) c.style.cssText = `top:${ct}px;left:${cl}px;width:${cw}px`;
    };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!s.target || noAccount) {
        const key = `c${window.innerWidth}x${window.innerHeight}${card.current?.offsetHeight}`;
        if (key !== last) {
          last = key;
          place(null);
        }
        return;
      }
      if (!el || !el.isConnected) {
        el = document.querySelector<HTMLElement>(s.target);
        if (!el) {
          lost++;
          if (lost === 150) setMissing(true); // ~2.5 s of not finding it
          if (lost > 150) {
            const key = `m${window.innerWidth}${card.current?.offsetHeight}`;
            if (key !== last) {
              last = key;
              place(null);
            }
          }
          return;
        }
        lost = 0;
        setMissing(false);
        scrolled = false;
        scrollTries = 0;
      }
      const bring = () => {
        if (!el) return;
        lastScroll = performance.now();
        scrollTries++;
        if (s.open && el instanceof HTMLDetailsElement) el.open = true;
        // Anything inside a collapsed card has to be opened before it can be shown.
        for (let n = el.parentElement; n; n = n.parentElement) if (n instanceof HTMLDetailsElement) n.open = true;
        const b = el.getBoundingClientRect();
        const want = b.height > innerHeight * 0.6 ? b.top - 90 : b.top - (innerHeight - b.height) / 2;
        if (Math.abs(want) > 8) window.scrollBy({ top: want, behavior: "instant" as ScrollBehavior });
      };
      if (!scrolled) {
        scrolled = true;
        bring();
      } else {
        // Something else (the page restoring its scroll position, content loading in) may have moved the page: bring it back.
        const b = el.getBoundingClientRect();
        if ((b.bottom < 40 || b.top > innerHeight - 40) && scrollTries < 8 && performance.now() - lastScroll > 350) bring();
      }
      const r = el.getBoundingClientRect();
      const key = `${r.top | 0},${r.left | 0},${r.width | 0},${r.height | 0},${card.current?.offsetHeight},${window.innerWidth}`;
      if (key !== last) {
        last = key;
        place(r);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [s, onPage, noAccount]);

  useEffect(() => {
    if (step === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [step, stop]);

  if (step === null || !s || !onPage) return null;

  const plain = noAccount || missing;
  const text = plain && s.fallback ? s.fallback : s.body;
  const ask = !plain && s.ask && s.task ? s.ask : null;
  const last = step >= steps.length - 1;
  const dimCls = "pointer-events-auto absolute bg-[rgb(15_20_30/0.55)]";

  return (
    <div className="pointer-events-none fixed inset-0 z-[100]" role="dialog" aria-label="Tutorial">
      <div ref={top} className={dimCls} />
      <div ref={bottom} className={dimCls} />
      <div ref={left} className={dimCls} />
      <div ref={right} className={dimCls} />
      <div ref={ring} className="absolute hidden rounded-2xl ring-2 ring-white/90" />
      <div
        ref={card}
        key={step}
        className="card tour-pop pointer-events-auto absolute !bg-white p-4 text-ink-800 shadow-2xl"
      >
        <div className="mb-1 flex items-center justify-between text-xs font-semibold text-ink-500">
          <span>
            Step {step + 1} of {steps.length}
          </span>
          <button type="button" onClick={stop} className="rounded-full px-2 py-0.5 hover:bg-ink-100">
            Skip tutorial ✕
          </button>
        </div>
        <h3 className="text-base font-bold text-ink-900">{s.title}</h3>
        <p className="mt-1 text-sm leading-snug text-ink-700">{text}</p>
        {ask && (
          <p
            className={`mt-2 rounded-lg px-2.5 py-1.5 text-sm font-semibold ${
              done ? "bg-emerald-50 text-emerald-800" : "bg-brand-50 text-brand-800"
            }`}
          >
            {done ? "✓ Nice, that’s it." : `👉 ${ask}`}
          </p>
        )}
        <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" onClick={() => goto(step - 1)} disabled={step === 0} className="btn-glass !px-3 !py-1.5 text-sm disabled:opacity-40">
            Back
          </button>
          <button type="button" onClick={() => (last ? stop() : goto(step + 1))} className={`${ask && !done ? "btn-glass" : "btn-primary"} !py-1.5 text-sm`}>
            {last ? "Finish" : ask && !done ? "Skip step" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
