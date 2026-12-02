"use client";
/** Wraps a catalog class card: clicking the card (not its buttons or links)
 *  toggles a shaded preview of it on the weekly grid. */
import type { ReactNode } from "react";
import { usePreviewFlag, usePreviewToggle } from "@/components/CatalogGridProvider";
import type { GridSection } from "@/lib/grid-blocks";
import { cn } from "@/lib/util";

export function PreviewCard({
  section,
  inPlan,
  enabled = true,
  children,
}: {
  section: GridSection;
  inPlan: boolean;
  /** Off for signed-out visitors (no grid to preview on). */
  enabled?: boolean;
  children: ReactNode;
}) {
  const toggle = usePreviewToggle();
  const flagged = usePreviewFlag(section.id);
  const on = flagged && !inPlan;
  const canPreview = enabled && !inPlan && section.meetings.length > 0;
  return (
    <div
      className={cn(
        "rounded-2xl transition-shadow",
        canPreview && "cursor-pointer",
        on && "ring-2 ring-brand-500 ring-offset-2",
      )}
      title={canPreview ? (on ? "Click to remove the preview from your grid" : "Click to preview on your grid") : undefined}
      onClick={(e) => {
        if (!toggle || !canPreview) return;
        // Leave links, buttons, form fields and the dropdown alone.
        const t = e.target as HTMLElement;
        if (t.closest("a, button, input, select, textarea, label, summary")) return;
        // The dropdown stretches across the card: its empty space counts as card space
        // while closed; once open, clicks inside it (selecting text, etc.) are left alone.
        if ((t.closest("details") as HTMLDetailsElement | null)?.open) return;
        toggle(section);
      }}
    >
      {children}
    </div>
  );
}
