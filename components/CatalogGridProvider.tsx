"use client";
/**
 * Shared state for the catalog page's live weekly grid:
 *  - previews: classes you've clicked in the list — drawn as shaded boxes on the
 *    grid, but NOT in your plan until you press Add;
 *  - hidden: classes in your plan you've switched off on the grid (to try other
 *    schedules). Hidden classes stay in the plan; this is only a view toggle,
 *    remembered per term in this browser.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { GridSection } from "@/lib/grid-blocks";

type Ctx = {
  previews: Record<string, GridSection>;
  togglePreview: (s: GridSection) => void;
  clearPreviews: () => void;
  hidden: Set<string>;
  toggleHidden: (id: string) => void;
  showAll: () => void;
};

const GridCtx = createContext<Ctx | null>(null);

/**
 * A tiny store so each catalog card re-renders only when ITS OWN preview flips.
 * (With hundreds of cards on screen, re-rendering all of them on every click made
 * clicks feel laggy.) The stable store object never changes, so cards using it
 * are not re-rendered when the rest of the grid state changes.
 */
type PreviewStore = {
  ids: Set<string>;
  listeners: Set<() => void>;
  subscribe: (fn: () => void) => () => void;
  has: (id: string) => boolean;
  toggle: (s: GridSection) => void;
  clear: () => void;
};
const StoreCtx = createContext<PreviewStore | null>(null);

/** Is this card's section currently previewed? Re-renders only when that changes. */
export function usePreviewFlag(id: string): boolean {
  const store = useContext(StoreCtx);
  return useSyncExternalStore(
    (fn) => (store ? store.subscribe(fn) : () => {}),
    () => (store ? store.has(id) : false),
    () => false,
  );
}
export const usePreviewToggle = () => {
  const store = useContext(StoreCtx);
  return store ? store.toggle : null;
};

export function useCatalogGrid(): Ctx {
  const c = useContext(GridCtx);
  if (!c) throw new Error("useCatalogGrid outside CatalogGridProvider");
  return c;
}
/** Safe variant for components that may render outside the provider. */
export const useCatalogGridOptional = () => useContext(GridCtx);

export function CatalogGridProvider({ term, children }: { term: string; children: ReactNode }) {
  const key = `cycle_grid_hidden_${term}`;
  const [previews, setPreviews] = useState<Record<string, GridSection>>({});
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  const previewsRef = useRef<Record<string, GridSection>>({});
  const storeRef = useRef<PreviewStore | null>(null);
  if (!storeRef.current) {
    const listeners = new Set<() => void>();
    storeRef.current = {
      ids: new Set(),
      listeners,
      subscribe: (fn) => {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      has: (id) => storeRef.current!.ids.has(id),
      toggle: () => {},
      clear: () => {},
    };
  }
  const store = storeRef.current;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      setHidden(new Set(raw ? (JSON.parse(raw) as string[]) : []));
    } catch {
      setHidden(new Set());
    }
  }, [key]);

  const persist = useCallback(
    (next: Set<string>) => {
      try {
        localStorage.setItem(key, JSON.stringify([...next]));
      } catch {
        /* private mode — the toggle still works for this visit */
      }
    },
    [key],
  );

  const value = useMemo<Ctx>(
    () => ({
      previews,
      togglePreview: (s) => {
        // One source of truth (the ref) decides on/off, so a click always flips the card.
        const next = { ...previewsRef.current };
        if (next[s.id]) delete next[s.id];
        else next[s.id] = s;
        previewsRef.current = next;
        store.ids = new Set(Object.keys(next));
        store.listeners.forEach((fn) => fn());
        setPreviews(next);
      },
      clearPreviews: () => {
        previewsRef.current = {};
        store.ids = new Set();
        store.listeners.forEach((fn) => fn());
        setPreviews({});
      },
      hidden,
      toggleHidden: (id) =>
        setHidden((h) => {
          const next = new Set(h);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          persist(next);
          return next;
        }),
      showAll: () => {
        const next = new Set<string>();
        setHidden(next);
        persist(next);
      },
    }),
    [previews, hidden, persist, store],
  );

  store.toggle = value.togglePreview;
  store.clear = value.clearPreviews;

  return (
    <GridCtx.Provider value={value}>
      <StoreCtx.Provider value={store}>{children}</StoreCtx.Provider>
    </GridCtx.Provider>
  );
}
