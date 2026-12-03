# Hosting 5Cycle on the Azure VM

The VM already runs the database (libSQL via docker compose). The app runs next to it as a
systemd service (`5cycle`, port 3000); Caddy serves it over HTTPS. Every push to `main`
deploys through `.github/workflows/deploy.yml`.

The app keeps the catalog fresh itself (hourly auto-sync inside the process), so nothing
else needs scheduling.

## One-time setup (do all of this BEFORE pushing the workflow)

1. **Copy these files to the VM** (from your Mac, in the repo):
   `scp -i KEY scripts/azure-vm/{setup-app.sh,5cycle.service} azureuser@VM:~/`
2. **On the VM:** `bash setup-app.sh`, then fill in `/etc/5cycle.env`
   (`TURSO_AUTH_TOKEN`, `CYCLE_SESSION_SECRET`, `CYCLE_ADMIN_TOKEN`, `CYCLE_ADMIN_EMAILS`,
   mail keys — same values as Vercel; the DB URL is already `http://127.0.0.1:8080`).
3. **Deploy key** (on your Mac): `ssh-keygen -t ed25519 -f ~/5cycle_deploy -N ""`, append
   `~/5cycle_deploy.pub` to `~/.ssh/authorized_keys` on the VM.
4. **GitHub → repo → Settings → Secrets and variables → Actions**, add:
   - `VM_SSH_KEY` — contents of `~/5cycle_deploy` (the private key)
   - `VM_HOST` — the VM's IP or DNS name
   - `VM_USER` — `azureuser`
   - `VM_KNOWN_HOSTS` — output of `ssh-keyscan -t ed25519 <VM_HOST>`
5. **Run the first deploy** (push, or Actions → Deploy to Azure VM → Run workflow). The app comes
   up on the VM's port 3000.

## Cut over from Vercel

1. On the VM, check the app: `curl -I http://127.0.0.1:3000/`
2. Put the new `docker-compose.yml` and `Caddyfile` from this folder in the VM's compose folder
   and run `docker compose up -d`. The public address now serves the **app** (the database is
   reachable only from the VM itself), so the Vercel site stops working at this moment.
3. Point any custom domain at the VM's IP (add the name to the Caddyfile first).
4. Pause or delete the Vercel project once the new site looks right.

Passkeys are tied to the domain, so set up the `/admin` passkey again on the new address.
