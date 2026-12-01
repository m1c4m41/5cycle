// Run once on your Mac:  node scripts/azure-vm/gen-keys.mjs
// Writes jwt.pub (copy to the VM, public) and prints the token for Vercel (secret).
import crypto from "node:crypto";
import fs from "node:fs";
const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
const pub = publicKey.export({ type: "spki", format: "pem" });
fs.writeFileSync(new URL("./jwt.pub", import.meta.url), pub);
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
const head = b64({ alg: "EdDSA", typ: "JWT" });
const body = b64({ a: "rw" });
const sig = crypto.sign(null, Buffer.from(`${head}.${body}`), privateKey).toString("base64url");
console.log("TURSO_AUTH_TOKEN (keep secret, goes in Vercel + your shell):\n" + `${head}.${body}.${sig}`);
