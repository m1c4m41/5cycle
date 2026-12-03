"use client";
/** Passkey prompt for the operator console: unlock, set up the first passkey, or add another. */
import { useState } from "react";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";

const call = async (step: string, body: unknown) => {
  const r = await fetch(`/api/admin/passkey/${step}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Something went wrong.");
  return j;
};

export function AdminUnlock({ mode }: { mode: "unlock" | "setup" | "add" }) {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg("");
    try {
      await fn();
      window.location.reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Cancelled.");
      setBusy(false);
    }
  };

  const unlock = () =>
    run(async () => {
      const optionsJSON = await call("auth-options", {});
      const response = await startAuthentication({ optionsJSON });
      await call("auth-verify", { response });
    });

  const register = () =>
    run(async () => {
      const optionsJSON = await call("register-options", { token });
      const response = await startRegistration({ optionsJSON });
      await call("register-verify", { response, token });
    });

  return (
    <div className="space-y-3">
      {mode === "setup" && (
        <div className="sm:max-w-64">
          <label className="label">Admin token (first-time setup)</label>
          <input
            type="password"
            className="input"
            autoComplete="off"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="CYCLE_ADMIN_TOKEN"
          />
        </div>
      )}
      <button
        type="button"
        className={mode === "add" ? "btn-secondary text-xs" : "btn-primary"}
        disabled={busy || (mode === "setup" && !token)}
        onClick={mode === "unlock" ? unlock : register}
      >
        {mode === "unlock" ? "Unlock with passkey" : mode === "setup" ? "Set up passkey" : "Add another passkey"}
      </button>
      {msg && <p className="text-sm text-red-600">{msg}</p>}
    </div>
  );
}
