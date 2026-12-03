"use client";
/**
 * A short "ⓘ label" link that opens the longer explanation in a glass pop-out.
 * Use it instead of a paragraph of help text: the page shows one line, the detail is one click away.
 * Built on the native <dialog>, so Escape, focus and the dimmed backdrop work out of the box.
 */
import { useRef, type ReactNode } from "react";

export function Explain({
  label = "How this works",
  title,
  children,
  className = "",
}: {
  label?: string;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className={`link inline-flex items-center gap-1 text-xs ${className}`}
      >
        <span aria-hidden>ⓘ</span>
        {label}
      </button>
      <dialog
        ref={ref}
        className="explain glass m-auto w-[min(32rem,calc(100vw-2rem))] rounded-3xl p-0 text-ink-800"
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close(); // click on the dimmed backdrop
        }}
      >
        <div className="space-y-3 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-base font-bold text-ink-900">{title ?? label}</h3>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              aria-label="Close"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink-500 hover:bg-ink-100"
            >
              ✕
            </button>
          </div>
          <div className="space-y-2 text-sm leading-relaxed text-ink-700">{children}</div>
        </div>
      </dialog>
    </>
  );
}
