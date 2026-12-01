// Copy every table from one libSQL/SQLite database to another.
//   SRC_URL=libsql://old.turso.io SRC_TOKEN=... DST_URL=https://your-vm... DST_TOKEN=... node scripts/azure-vm/copy-db.mjs
// A local file works as source:  SRC_URL=file:data/db.snapshot.sqlite
import { createClient } from "@libsql/client";
const src = createClient({ url: process.env.SRC_URL, authToken: process.env.SRC_TOKEN });
const dst = createClient({ url: process.env.DST_URL, authToken: process.env.DST_TOKEN });
const objs = (await src.execute("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_litestream%' AND name NOT LIKE 'libsql_%'")).rows;
const tables = objs.filter((o) => o.type === "table");
for (const t of tables) {
  await dst.execute(`DROP TABLE IF EXISTS "${t.name}"`);
  await dst.execute(String(t.sql));
  const cols = (await src.execute(`PRAGMA table_info("${t.name}")`)).rows.map((r) => String(r.name));
  const ph = cols.map(() => "?").join(",");
  const ins = `INSERT INTO "${t.name}"(${cols.map((c) => `"${c}"`).join(",")}) VALUES(${ph})`;
  let offset = 0, total = 0;
  for (;;) {
    const page = (await src.execute({ sql: `SELECT * FROM "${t.name}" LIMIT 500 OFFSET ?`, args: [offset] })).rows;
    if (!page.length) break;
    await dst.batch(page.map((r) => ({ sql: ins, args: cols.map((c) => r[c]) })), "write");
    offset += page.length; total += page.length;
  }
  console.log(t.name, total);
}
for (const o of objs.filter((o) => o.type !== "table")) await dst.execute(String(o.sql)).catch((e) => console.log("skip", o.name, e.message));
console.log("done");
