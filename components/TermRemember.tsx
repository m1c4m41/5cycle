"use client";
import { useEffect } from "react";

/** Writes the chosen-term cookie (client-side, one year) — server components can't. */
export function rememberTerm(term: string) {
  if (!/^(FA|SP|SU)\d{4}$/.test(term)) return;
  try {
    document.cookie = `term_pick=${term}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    /* cookies blocked — the URL still carries the term */
  }
}

/** Renders nothing. Saves the term only when it was named in the URL (the student picked it or followed a link to it); the plain default is never saved, so it can move on to a newer term. */
export function TermRemember({ term, explicit }: { term: string; explicit: boolean }) {
  useEffect(() => {
    if (explicit) rememberTerm(term);
  }, [term, explicit]);
  return null;
}
