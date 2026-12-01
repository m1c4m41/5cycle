#!/usr/bin/env bash
# Runs ON YOUR MAC. Downloads the newest VM backup into ~/5cycle-backups.
#   KEY=~/Downloads/5cycle-db_key.pem bash scripts/azure-vm/pull-backup.sh
set -euo pipefail
KEY="${KEY:-$HOME/Downloads/5cycle-db_key.pem}"
HOST="${HOST:-azureuser@52.252.182.22}"
DEST="${DEST:-$HOME/5cycle-backups}"
mkdir -p "$DEST"
LATEST="$(ssh -i "$KEY" "$HOST" 'ls -1t ~/backups/5cycle-*.sqlite.gz | head -n1')"
scp -i "$KEY" "$HOST:$LATEST" "$DEST/"
echo "saved: $DEST/$(basename "$LATEST")"
