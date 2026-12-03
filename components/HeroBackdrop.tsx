"use client";
/** Full-screen campus photo behind the landing hero. It fades (and drifts up a little) as you scroll down, then is gone. */
import { useEffect, useRef } from "react";

export function HeroBackdrop({ src }: { src: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const p = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.75)));
      el.style.opacity = String(1 - p);
      el.style.transform = `translateY(${-p * 40}px) scale(${1 + p * 0.03})`;
      el.style.visibility = p >= 1 ? "hidden" : "visible";
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    return () => {
      removeEventListener("scroll", queue);
      removeEventListener("resize", queue);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 will-change-[opacity,transform]">
      {/* The photo fades to transparent at the bottom (a mask, not a color), so whatever the page
          background is — flat in light mode, a glowing gradient in dark mode — shows through with no seam. */}
      <div
        className="absolute inset-0"
        style={{
          WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 40%, transparent 100%)",
          maskImage: "linear-gradient(to bottom, #000 0%, #000 40%, transparent 100%)",
        }}
      >
        <img src={src} alt="" className="h-full w-full object-cover" />
        {/* A touch of shade at the top keeps the glass text readable. */}
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(to bottom, rgb(0 0 0 / 0.10) 0%, rgb(0 0 0 / 0) 45%)" }}
        />
      </div>
    </div>
  );
}
