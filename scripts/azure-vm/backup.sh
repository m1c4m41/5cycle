#!/usr/bin/env bash
# Runs ON THE VM (nightly via cron). Makes a consistent copy of the live database
# with sqlite3's online backup, compresses it, and keeps the last 14 days.
set -euo pipefail
DATA_DIR="${DATA_DIR:-$HOME/data}"
OUT_DIR="${OUT_DIR:-$HOME/backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$OUT_DIR"
DB="$(find "$DATA_DIR" -type f -path '*dbs/default/data' | head -n1)"
[ -n "$DB" ] || { echo "database file not found under $DATA_DIR" >&2; exit 1; }
STAMP="$(date -u +%Y%m%d-%H%M%S)"
TMP="$OUT_DIR/5cycle-$STAMP.sqlite"
sqlite3 "$DB" ".backup '$TMP'"
# Refuse to keep a bad backup; leave a single self-contained file (no -wal/-shm).
sqlite3 "$TMP" 'PRAGMA journal_mode=DELETE;' >/dev/null
[ "$(sqlite3 "$TMP" 'PRAGMA integrity_check;')" = "ok" ] || { echo "integrity check failed" >&2; rm -f "$TMP" "$TMP-wal" "$TMP-shm"; exit 1; }
rm -f "$TMP-wal" "$TMP-shm"
gzip -f "$TMP"
find "$OUT_DIR" -name '5cycle-*.sqlite.gz' -mtime +"$KEEP_DAYS" -delete
echo "backup ok: $TMP.gz ($(du -h "$TMP.gz" | cut -f1))"
