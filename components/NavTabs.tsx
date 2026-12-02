"use client";
/** Top-bar tabs: a glass "bubble" in the student's school color slides to the tab you click (and to the current page's tab). */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export function NavTabs({ links }: { links: { href: string; label: string }[] }) {
  const path = usePathname() ?? "";
  const fromPath = links.find((l) => path === l.href || path.startsWith(l.href + "/"))?.href ?? null;
  // Clicking moves the bubble at once; the route catches up a moment later.
  const [picked, setPicked] = useState<string | null>(fromPath);
  const [box, setBox] = useState<{ x: number; w: number } | null>(null);
  const [armed, setArmed] = useState(false); // no sliding on the very first paint
  const nav = useRef<HTMLElement>(null);

  useEffect(() => setPicked(fromPath), [fromPath]);

  const measure = useCallback(() => {
    const el = picked ? nav.current?.querySelector<HTMLElement>(`[data-href="${picked}"]`) : null;
    setBox(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
  }, [picked]);

  useLayoutEffect(measure, [measure]);
  useEffect(() => {
    window.addEventListener("resize", measure);
    const t = requestAnimationFrame(() => setArmed(true));
    return () => {
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(t);
    };
  }, [measure]);

  return (
    <nav ref={nav} className="relative flex flex-nowrap items-center gap-0.5 whitespace-nowrap text-sm" aria-label="Main">
      <span
        aria-hidden
        className="nav-bubble"
        style={{
          transform: `translateX(${box?.x ?? 0}px)`,
          width: box?.w ?? 0,
          opacity: box ? 1 : 0,
          transition: armed ? undefined : "none",
        }}
      />
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          data-href={l.href}
          className="nav-tab"
          data-active={picked === l.href ? "" : undefined}
          aria-current={fromPath === l.href ? "page" : undefined}
          onClick={() => setPicked(l.href)}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
