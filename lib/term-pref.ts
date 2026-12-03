/**
 * The term a student last picked, remembered in a cookie so it survives
 * refreshes, closing the tab and navigating between pages. An explicit ?term=
 * in the URL always wins; this only fills in when there isn't one.
 */
import { cache } from "react";
import { cookies } from "next/headers";
import { all, get } from "./db";
import { termChronoKey } from "./hyperschedule";
import { currentTermId } from "./ingest";

/** A new cookie name, so terms remembered by the old "every page view" behaviour don't pin anyone. */
export const TERM_COOKIE = "term_pick";

/** The newest term that actually has classes loaded (not one the registrar has only announced). */
export const newestTermId: () => Promise<string> = cache(async () => {
  const rows = await all<{ id: string }>(
    "SELECT t.id FROM terms t WHERE EXISTS (SELECT 1 FROM sections s WHERE s.term_id = t.id)",
  );
  return rows.map((r) => r.id).sort((a, b) => termChronoKey(b) - termChronoKey(a))[0] ?? "";
});

/** What a page shows when the URL names no term and the student hasn't picked one: the newest term. */
export async function defaultTerm(): Promise<string> {
  return (await newestTermId()) || (await currentTermId());
}

/** The remembered term, or "" when none is set or it is no longer a real term. */
export async function preferredTerm(): Promise<string> {
  try {
    const v = (await cookies()).get(TERM_COOKIE)?.value ?? "";
    if (!/^(FA|SP|SU)\d{4}$/.test(v)) return "";
    return (await get<{ id: string }>("SELECT id FROM terms WHERE id = ?", [v]))?.id ?? "";
  } catch {
    return "";
  }
}
