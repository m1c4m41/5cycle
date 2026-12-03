"use client";
/** A form button that opens a warning popout first; the action only runs after "Yes, remove". */
import { useRef, type ReactNode } from "react";

export function ConfirmForm({
  action, title, message, confirmLabel = "Yes, remove", buttonLabel, buttonClass, children,
}: {
  action: (fd: FormData) => Promise<void>;
  title: string;
  message: string;
  confirmLabel?: string;
  buttonLabel: string;
  buttonClass?: string;
  children?: ReactNode; // hidden inputs
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  return (
    <form action={action} className="inline">
      {children}
      <button type="button" onClick={() => dlg.current?.showModal()} className={buttonClass ?? "text-ink-400 hover:text-red-600"}>
        {buttonLabel}
      </button>
      <dialog ref={dlg} className="m-auto w-[min(26rem,92vw)] rounded-2xl border border-ink-200 bg-white p-5 text-left text-ink-900 shadow-2xl backdrop:bg-black/40 dark:bg-slate-900">
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="mt-2 text-sm text-ink-600">{message}</p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn btn-secondary" onClick={() => dlg.current?.close()}>Cancel</button>
          <button type="submit" className="btn bg-red-600 text-white hover:bg-red-700">{confirmLabel}</button>
        </div>
      </dialog>
    </form>
  );
}
