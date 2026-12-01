// Compare row counts: SRC_URL vs DST_URL (same env vars as copy-db.mjs).
import { createClient } from "@libsql/client";
const src = createClient({ url: process.env.SRC_URL, authToken: process.env.SRC_TOKEN });
const dst = createClient({ url: process.env.DST_URL, authToken: process.env.DST_TOKEN });
try { await dst.execute("SELECT 1"); } catch (e) { console.log("Cannot read the new database:", e.message); process.exit(1); }
const names = (await src.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'libsql_%' ORDER BY name")).rows.map((r) => String(r.name));
let bad = 0;
for (const n of names) {
  const a = Number((await src.execute(`SELECT COUNT(*) c FROM "${n}"`)).rows[0].c);
  const b = Number((await dst.execute(`SELECT COUNT(*) c FROM "${n}"`).catch(() => ({ rows: [{ c: -1 }] }))).rows[0].c);
  if (a !== b) bad++;
  console.log(a === b ? "ok  " : "DIFF", n, a, b);
}
console.log(bad ? `${bad} table(s) differ` : "all tables match");
