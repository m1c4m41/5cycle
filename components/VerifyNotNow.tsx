"use client";
/** "Not now" for the verify-email banner: hides it for this tab only, so it returns when the site is opened again. */
export function VerifyNotNow() {
  return (
    <button
      type="button"
      className="btn-ghost px-3 py-1 text-xs"
      onClick={() => {
        try {
          sessionStorage.setItem("5c-verify-dismissed", "1");
        } catch {}
        document.documentElement.dataset.verifyDismissed = "1";
      }}
    >
      Not now
    </button>
  );
}
