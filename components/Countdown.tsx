"use client";
import { useEffect, useState } from "react";

/** "ends in 12:34" while a session is live, "starts in …" before it. */
export function Countdown({ startsAt, endsAt, className }: { startsAt: number; endsAt: number; className?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return <span className={className}>…</span>;
  const f = (ms: number) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(x).padStart(2, "0")}`;
  };
  if (now > endsAt) return <span className={className}>ended</span>;
  if (now < startsAt) return <span className={className}>starts in {f(startsAt - now)}</span>;
  return <span className={className}>ends in {f(endsAt - now)}</span>;
}
