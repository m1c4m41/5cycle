"use client";
/** Scrolls to an element id when the page loads (server-action redirects drop the #hash). */
import { useEffect } from "react";

export function ScrollOnMount({ id }: { id: string }) {
  useEffect(() => {
    const el = document.getElementById(id);
    if (!el) return;
    (window as unknown as { __cycleScrolled?: number }).__cycleScrolled = Date.now(); // tells ScrollKeeper to stand down
    el.scrollIntoView({ block: "start" });
  }, [id]);
  return null;
}
