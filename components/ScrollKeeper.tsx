"use client";
/**
 * Keeps you at the same spot on the page.
 *  - After a form submit that reloads the page (verify email, save profile, …) the
 *    page used to jump to the top; the scroll position is put back instead.
 *  - On a browser refresh the position is restored even when the page is dynamic.
 * Pages that deliberately scroll somewhere (ScrollOnMount) win over this.
 */
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

type W = Window & { __cycleScrolled?: number };
const FORM_KEY = "5c-scroll-form";
const posKey = (u: string) => `5c-scroll:${u}`;

/** Scroll to y, retrying while the page is still growing tall enough (up to ~1.6 s). */
function restore(y: number) {
  const w = window as W;
  const started = Date.now();
  const tick = () => {
    if (Date.now() - (w.__cycleScrolled ?? 0) < 1500) return; // the page chose its own spot
    const tall = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo(0, Math.min(y, Math.max(0, tall)));
    if (tall < y - 2 && Date.now() - started < 1600) setTimeout(tick, 120);
  };
  requestAnimationFrame(() => requestAnimationFrame(tick));
  setTimeout(tick, 150);
}

export function ScrollKeeper() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  // Remember the spot when a form is about to submit. If the page then snaps to the
  // top (a redirect back to the same address), put the spot back.
  useEffect(() => {
    let pending: { path: string; y: number; until: number } | null = null;
    const onSubmit = () => {
      try {
        sessionStorage.setItem(FORM_KEY, JSON.stringify({ path: location.pathname, y: window.scrollY, t: Date.now() }));
      } catch {}
      pending = { path: location.pathname, y: window.scrollY, until: Date.now() + 5000 };
    };
    const onScroll = () => {
      if (!pending) return;
      if (Date.now() > pending.until) {
        pending = null;
        return;
      }
      if (window.scrollY < 5 && pending.y > 100 && location.pathname === pending.path) {
        const y = pending.y;
        pending = null;
        restore(y);
      }
    };
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Keep the latest position for this URL (used after a refresh).
  useEffect(() => {
    const key = posKey(location.pathname + location.search);
    let timer: ReturnType<typeof setTimeout> | null = null;
    const save = () => {
      try {
        sessionStorage.setItem(key, String(window.scrollY));
      } catch {}
    };
    const onScroll = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        save();
      }, 150);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", save);
      if (timer) clearTimeout(timer);
    };
  }, [pathname, search]);

  // After the page changes: put back the spot from a form submit on this same page.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(FORM_KEY);
      if (!raw) return;
      const f = JSON.parse(raw) as { path: string; y: number; t: number };
      if (f.path === pathname && Date.now() - f.t < 20000) {
        sessionStorage.removeItem(FORM_KEY);
        restore(f.y);
      } else {
        sessionStorage.removeItem(FORM_KEY); // submitted from another page, or too old
      }
    } catch {}
  }, [pathname, search]);

  // A browser refresh: restore this URL's last position.
  useEffect(() => {
    const nav = performance.getEntriesByType?.("navigation")?.[0] as PerformanceNavigationTiming | undefined;
    if (nav?.type !== "reload") return;
    try {
      const y = Number(sessionStorage.getItem(posKey(location.pathname + location.search)));
      if (y > 0) restore(y);
    } catch {}
  }, []);

  return null;
}
