#!/usr/bin/env bash
# Runs ON THE VM, once (as azureuser, with sudo). Installs Node 22, the app's
# folders and the systemd service. Safe to re-run.
#   bash setup-app.sh
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs rsync
fi
command -v rsync >/dev/null || sudo apt-get install -y rsync

sudo mkdir -p /opt/5cycle/releases /var/lib/5cycle
sudo chown -R azureuser:azureuser /opt/5cycle /var/lib/5cycle

if [ ! -f /etc/5cycle.env ]; then
  sudo tee /etc/5cycle.env >/dev/null <<'ENV'
# Secrets for the 5Cycle service. Fill in, then: sudo systemctl restart 5cycle
# The database runs on this same machine (docker compose, port 8080 on localhost).
TURSO_DATABASE_URL=http://127.0.0.1:8080
TURSO_AUTH_TOKEN=
CYCLE_SESSION_SECRET=
CYCLE_ADMIN_TOKEN=
CYCLE_ADMIN_EMAILS=
# Optional: email for seat alerts
RESEND_API_KEY=
MAIL_FROM=
ENV
  sudo chmod 600 /etc/5cycle.env
  sudo chown azureuser:azureuser /etc/5cycle.env
  echo ">> Created /etc/5cycle.env — fill it in (copy the values from Vercel)."
fi

sudo cp 5cycle.service /etc/systemd/system/5cycle.service
sudo systemctl daemon-reload
sudo systemctl enable 5cycle
echo "Done. After the first deploy lands, the service starts; check: systemctl status 5cycle"
