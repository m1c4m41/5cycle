/**
 * Operator-console gate, independent of student accounts. Two layers, fail-closed:
 *   1. the browser has unlocked the console with the operator's passkey (a short-lived signed cookie),
 *   2. each admin action still presents CYCLE_ADMIN_TOKEN.
 * The token also bootstraps the very first passkey registration.
 */
import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { all, get, nowIso, run } from "./db";
import { secret } from "./session";

/** The one operator identity every passkey belongs to. */
export const ADMIN_SUBJECT = "admin";

const UNLOCK_COOKIE = "cycle_admin_pk";
const CHALLENGE_COOKIE = "cycle_admin_ch";
const UNLOCK_TTL_S = 8 * 3600;
const CHALLENGE_TTL_S = 300;

const mac = (v: string) => crypto.createHmac("sha256", secret()).update(`admin:${v}`).digest("base64url");
const eq = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** The site's WebAuthn identity, taken from the request's own host. */
export async function relyingParty(): Promise<{ rpID: string; origin: string }> {
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "localhost").split(",")[0].trim();
  const proto = (h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")).split(",")[0].trim();
  return { rpID: host.replace(/:\d+$/, ""), origin: `${proto}://${host}` };
}

const cookieOpts = (maxAge: number) => ({
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge,
});

/* ----- unlock cookie ----- */
export async function setUnlocked(): Promise<void> {
  const userId = ADMIN_SUBJECT;
  const exp = Math.floor(Date.now() / 1000) + UNLOCK_TTL_S;
  const body = `${userId}.${exp}`;
  (await cookies()).set(UNLOCK_COOKIE, `${body}.${mac(body)}`, cookieOpts(UNLOCK_TTL_S));
}

export async function clearUnlocked(): Promise<void> {
  (await cookies()).delete(UNLOCK_COOKIE);
}

async function isUnlocked(userId: string): Promise<boolean> {
  const v = (await cookies()).get(UNLOCK_COOKIE)?.value;
  if (!v) return false;
  const i = v.lastIndexOf(".");
  if (i <= 0) return false;
  const body = v.slice(0, i);
  if (!eq(v.slice(i + 1), mac(body))) return false;
  const [uid, exp] = body.split(".");
  return uid === userId && Number(exp) > Date.now() / 1000;
}

/** True when this browser has unlocked the console with the operator's passkey. */
export async function adminOk(): Promise<boolean> {
  return isUnlocked(ADMIN_SUBJECT);
}

/* ----- challenge cookie (ties a verify call to the options we issued) ----- */
export async function setChallenge(purpose: "reg" | "auth", challenge: string): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + CHALLENGE_TTL_S;
  const body = `${purpose}.${ADMIN_SUBJECT}.${exp}.${challenge}`;
  (await cookies()).set(CHALLENGE_COOKIE, `${body}.${mac(body)}`, cookieOpts(CHALLENGE_TTL_S));
}

export async function takeChallenge(purpose: "reg" | "auth"): Promise<string | null> {
  const jar = await cookies();
  const v = jar.get(CHALLENGE_COOKIE)?.value;
  jar.delete(CHALLENGE_COOKIE); // single use
  if (!v) return null;
  const i = v.lastIndexOf(".");
  if (i <= 0) return null;
  const body = v.slice(0, i);
  if (!eq(v.slice(i + 1), mac(body))) return null;
  const [p, uid, exp, ...rest] = body.split(".");
  if (p !== purpose || uid !== ADMIN_SUBJECT || Number(exp) <= Date.now() / 1000) return null;
  return rest.join(".");
}

/* ----- stored passkeys ----- */
export type PasskeyRow = { credential_id: string; public_key: string; counter: number; transports: string | null };

export async function allPasskeys(): Promise<PasskeyRow[]> {
  return all<PasskeyRow>("SELECT credential_id, public_key, counter, transports FROM admin_credentials");
}

export async function savePasskey(id: string, publicKey: Uint8Array, counter: number, transports?: string[]) {
  await run(
    "INSERT INTO admin_credentials(credential_id, public_key, counter, transports, created_at) VALUES(?,?,?,?,?)",
    [id, Buffer.from(publicKey).toString("base64url"), counter, transports ? JSON.stringify(transports) : null, nowIso()],
  );
}

export async function bumpCounter(id: string, counter: number) {
  await run("UPDATE admin_credentials SET counter = ? WHERE credential_id = ?", [counter, id]);
}

export async function passkeyById(id: string): Promise<PasskeyRow | null> {
  return (await get<PasskeyRow>(
    "SELECT credential_id, public_key, counter, transports FROM admin_credentials WHERE credential_id = ?",
    [id],
  )) ?? null;
}
