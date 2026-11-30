"use client";
/** Light / dark slider with ☀️ and 🌙 on either side. The choice is remembered in this browser (cookie + localStorage); until then it follows the device's light / dark setting. */
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false); // no sliding animation for the initial state
  useEffect(() => {
    const isDark = document.documentElement.dataset.theme === "dark";
    setDark(isDark);
    // A choice that so far only lives in localStorage also gets its cookie (the server reads the cookie).
    try {
      const ls = localStorage.getItem("5c-theme");
      if ((ls === "dark" || ls === "light") && !/(?:^|;\s*)5c-theme=/.test(document.cookie)) {
        document.cookie = `5c-theme=${ls}; path=/; max-age=31536000; samesite=lax`;
      }
    } catch {}
    const t = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(t);
  }, []);
  const set = (next: boolean) => {
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try {
      localStorage.setItem("5c-theme", next ? "dark" : "light");
    } catch {}
    // A cookie too, so the server can render the right theme from the first byte.
    document.cookie = `5c-theme=${next ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
    setDark(next);
  };
  return (
    <div className="flex items-center gap-1.5" title={dark ? "Dark mode" : "Light mode"}>
      <button
        type="button"
        onClick={() => set(false)}
        aria-label="Light mode"
        className={`text-sm leading-none transition-opacity ${dark ? "opacity-40 hover:opacity-80" : "opacity-100"}`}
      >
        <span aria-hidden>☀️</span>
      </button>
      <button
        type="button"
        role="switch"
        aria-checked={dark}
        aria-label="Dark mode"
        onClick={() => set(!dark)}
        className={`relative h-5 w-9 shrink-0 rounded-full border ${ready ? "transition-colors" : ""} focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 ${
          dark ? "border-brand-500 bg-brand-600" : "border-ink-300 bg-ink-200"
        }`}
      >
        <span
          aria-hidden
          className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow ${ready ? "transition-all" : ""} ${dark ? "left-[1.1rem]" : "left-0.5"}`}
        />
      </button>
      <button
        type="button"
        onClick={() => set(true)}
        aria-label="Dark mode"
        className={`text-sm leading-none transition-opacity ${dark ? "opacity-100" : "opacity-40 hover:opacity-80"}`}
      >
        <span aria-hidden>🌙</span>
      </button>
    </div>
  );
}
