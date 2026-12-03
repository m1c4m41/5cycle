import { NextResponse } from "next/server";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { currentUser } from "@/lib/session";
import { adminOk, bumpCounter, passkeyById, passkeysFor, relyingParty, savePasskey, setChallenge, setUnlocked, takeChallenge } from "@/lib/admin";
import { isAdminToken, isAdminUser } from "@/lib/server";

export const dynamic = "force-dynamic";

const notFound = () => new NextResponse("Not found", { status: 404 });
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
const ok = (body: unknown) => NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });

/** Passkey registration / sign-in for the operator console. Everything 404s for non-operators. */
export async function POST(req: Request, { params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  const user = await currentUser();
  if (!user || !isAdminUser(user)) return notFound();

  const { rpID, origin } = await relyingParty();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const existing = await passkeysFor(user.id);

  if (step === "register-options") {
    // The first passkey needs the admin token; later ones need an unlocked console.
    if (existing.length === 0 ? !isAdminToken(String(body.token ?? "")) : !(await adminOk(user)))
      return bad(existing.length === 0 ? "Admin token required to set up the first passkey." : "Unlock the console first.", 403);
    const options = await generateRegistrationOptions({
      rpName: "5Cycle admin",
      rpID,
      userName: user.email,
      userID: new TextEncoder().encode(user.id),
      attestationType: "none",
      excludeCredentials: existing.map((p) => ({ id: p.credential_id })),
      authenticatorSelection: { residentKey: "preferred", userVerification: "required" },
    });
    await setChallenge("reg", user.id, options.challenge);
    return ok(options);
  }

  if (step === "register-verify") {
    if (existing.length === 0 ? !isAdminToken(String(body.token ?? "")) : !(await adminOk(user)))
      return bad("Not allowed.", 403);
    const challenge = await takeChallenge("reg", user.id);
    if (!challenge) return bad("That request expired — try again.");
    try {
      const v = await verifyRegistrationResponse({
        response: body.response as RegistrationResponseJSON,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
      });
      if (!v.verified || !v.registrationInfo) return bad("Could not verify the passkey.");
      const c = v.registrationInfo.credential;
      await savePasskey(user.id, c.id, c.publicKey, c.counter, c.transports);
      await setUnlocked(user.id);
      return ok({ ok: true });
    } catch (e) {
      return bad(e instanceof Error ? e.message : "Could not verify the passkey.");
    }
  }

  if (step === "auth-options") {
    if (existing.length === 0) return bad("No passkey set up yet.", 409);
    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: "required",
      allowCredentials: existing.map((p) => ({ id: p.credential_id })),
    });
    await setChallenge("auth", user.id, options.challenge);
    return ok(options);
  }

  if (step === "auth-verify") {
    const challenge = await takeChallenge("auth", user.id);
    if (!challenge) return bad("That request expired — try again.");
    const response = body.response as AuthenticationResponseJSON;
    const stored = await passkeyById(String(response?.id ?? ""));
    if (!stored || stored.user_id !== user.id) return bad("Unknown passkey.", 403);
    try {
      const v = await verifyAuthenticationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
        credential: {
          id: stored.credential_id,
          publicKey: new Uint8Array(Buffer.from(stored.public_key, "base64url")),
          counter: Number(stored.counter),
          transports: stored.transports ? JSON.parse(stored.transports) : undefined,
        },
      });
      if (!v.verified) return bad("Passkey check failed.", 403);
      await bumpCounter(stored.credential_id, v.authenticationInfo.newCounter);
      await setUnlocked(user.id);
      return ok({ ok: true });
    } catch (e) {
      return bad(e instanceof Error ? e.message : "Passkey check failed.", 403);
    }
  }

  return notFound();
}
