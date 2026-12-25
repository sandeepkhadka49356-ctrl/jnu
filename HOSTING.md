# Hosting runbook — Hoststack VPS

Deploying this site to a **Hoststack Boost X2 VPS** (2 vCPU, 4 GB RAM, 80 GB
NVMe, Ubuntu 24.04 LTS, Mumbai) with **Cloudflare** in front and the domain
**jodhpurnationaluniversityjodhpur.org** registered at GoDaddy.

> **Billed annually, and that is deliberate.** The first server on this project
> was terminated and permanently deleted — disk image included — over a single
> unpaid monthly invoice, with no suspension period. Turn on auto-pay, and put
> a reminder in a calendar a fortnight before the renewal date.

Follow it top to bottom the first time. Every command runs on the server unless
it says otherwise.

```
GoDaddy      registration only — nameservers point at Cloudflare
Cloudflare   DNS + CDN + free SSL
   │
YouStable    Ubuntu 24.04
   ├── Caddy        :80/:443  reverse proxy, automatic HTTPS
   ├── Next.js      :3000     the app, under systemd
   ├── PostgreSQL   :5432     local only
   └── /srv/jnu/var media and uploaded documents
```

---

## 0. Before you start

You need:

- The server's **IP address** and root password (YouStable welcome email)
- Access to the **GoDaddy** account holding the domain
- A **Cloudflare** account (free)
- An **SSH key** on your own machine. If you don't have one:
  ```bash
  ssh-keygen -t ed25519 -C "jnu-deploy"      # on YOUR machine, not the server
  cat ~/.ssh/id_ed25519.pub                  # copy this
  ```

> **Order matters.** Do the server (§1–§9) before the DNS (§10). Caddy needs to
> answer on the domain to obtain its certificate, and it can only do that once
> the server is actually serving.

---

## 1. First login and a non-root user

```bash
ssh root@YOUR_SERVER_IP
```

Create a user to run the app. Nothing should run as root.

```bash
adduser --disabled-password --gecos "" jnu
usermod -aG sudo jnu

# Give the account a password. --disabled-password above means it has none,
# and an account with no password cannot use sudo at all: every sudo command
# fails authentication with no way to recover except logging back in as root.
passwd jnu
mkdir -p /home/jnu/.ssh && chmod 700 /home/jnu/.ssh
nano /home/jnu/.ssh/authorized_keys      # paste your PUBLIC key, save
chown -R jnu:jnu /home/jnu/.ssh && chmod 600 /home/jnu/.ssh/authorized_keys
```

Open a **second terminal** and confirm the key works before you close the first:

```bash
ssh jnu@YOUR_SERVER_IP
```

If that fails, fix it now — do not proceed. Locking yourself out of a fresh VPS
means asking support to rebuild it.

Once it works, harden SSH.

**Do not edit `/etc/ssh/sshd_config` for this.** Ubuntu 24.04 cloud images ship
`/etc/ssh/sshd_config.d/60-cloudimg-settings.conf`, which sets
`PasswordAuthentication yes`, and sshd takes the **first** value it reads for a
keyword. The drop-in is read before your edit, so the edit is ignored in
silence — the file says one thing and the server does another. Write a drop-in
that sorts earlier instead:

```bash
sudo tee /etc/ssh/sshd_config.d/00-hardening.conf > /dev/null <<'EOF'
# Sorts before 60-cloudimg-settings.conf. sshd takes the FIRST value it sees
# for each keyword, so this file wins over anything set later.
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
EOF

sudo sshd -t && echo "config OK"      # syntax check BEFORE restarting
sudo systemctl restart ssh
```

Verify from another window before closing this one. `ssh jnu@IP` should still
work, and `ssh root@IP` should answer `Permission denied (publickey)` — the
`(publickey)` confirms password authentication is off as well.

---

## 2. Firewall and fail2ban

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y ufw fail2ban

sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable
sudo systemctl enable --now fail2ban
```

PostgreSQL is deliberately **not** opened. It listens on localhost only.

---

## 3. Swap — do not skip this

4 GB is not enough to run `next build` reliably. Without swap the build gets
OOM-killed, usually with no useful error, and it looks like a code problem.

```bash
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
sudo sysctl vm.swappiness=10
echo 'vm.swappiness=10' | sudo tee -a /etc/sysctl.conf

free -h        # Swap should show 4.0Gi
```

---

## 4. Node.js 24, PostgreSQL, Caddy, git

```bash
# Node 24. The server ran 22 at first and was moved to 24 while chasing a
# sharp failure that turned out to be a CPU problem, not a Node one. 24 is
# what is installed and what the build is tested against, so pin to it rather
# than letting a rebuild land on a different major.
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs git

# PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# Caddy
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
  | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
  | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy

node -v && psql --version && caddy version
```

---

## 5. The database

```bash
sudo -u postgres psql
```

```sql
CREATE USER jnu WITH PASSWORD 'PUT_A_LONG_RANDOM_PASSWORD_HERE';
CREATE DATABASE jnu OWNER jnu;
\q
```

Generate that password properly — `openssl rand -base64 32` — and keep it.

Tune Postgres for a 4 GB box (the defaults assume far more):

```bash
sudo nano /etc/postgresql/16/main/postgresql.conf
```

```
shared_buffers = 256MB
effective_cache_size = 1GB
work_mem = 8MB
maintenance_work_mem = 128MB
max_connections = 50
```

```bash
sudo systemctl restart postgresql
```

---

## 6. Get the code

```bash
sudo mkdir -p /srv/jnu && sudo chown jnu:jnu /srv/jnu
cd /srv
git clone https://github.com/sandeepkhadka49356-ctrl/jnu.git jnu
cd /srv/jnu
```

Private repo, so use a deploy key or a personal access token. A **read-only
deploy key** is the better choice — it cannot push.

Create the directories uploads go into. **Outside `public/`** — anything under
`public/` is served to anyone who asks, and these hold Aadhaar scans.

```bash
mkdir -p /srv/jnu/var/media /srv/jnu/var/uploads
chmod 700 /srv/jnu/var/uploads
```

---

## 7. Environment

```bash
nano /srv/jnu/.env
```

```bash
# Local Postgres. No pooler here, so both URLs are the same — but DIRECT_URL
# must exist because prisma/schema.prisma declares directUrl.
DATABASE_URL="postgresql://jnu:YOUR_DB_PASSWORD@localhost:5432/jnu"
DIRECT_URL="postgresql://jnu:YOUR_DB_PASSWORD@localhost:5432/jnu"

# Generate on the server:  openssl rand -base64 48
AUTH_SECRET="PASTE_A_FRESH_48_BYTE_SECRET"

# EXACT public origin. Every canonical URL, the sitemap, the Open Graph tags
# and every certificate QR code is built from this. A wrong value damages
# search ranking silently rather than breaking anything visible.
NEXT_PUBLIC_SITE_URL="https://jodhpurnationaluniversityjodhpur.org"

# Persistent, outside public/.
MEDIA_DIR="/srv/jnu/var/media"
UPLOAD_DIR="/srv/jnu/var/uploads"

NODE_ENV=production
PORT=3000
```

```bash
chmod 600 /srv/jnu/.env
```

Prisma's CLI reads `.env`; Next reads `.env` too in production. One file is
enough here.

---

## 8. Build

```bash
cd /srv/jnu
npm ci
npm run build          # prisma generate + migrate deploy + seed + next build
```

Expect **8–15 minutes** on one vCPU. It will use swap; that is what swap is for.

If it is killed anyway, build on your own machine or in GitHub Actions and copy
the `.next` directory up. See §15.

Create the first administrator:

```bash
npm run admin:create -- --email admin@jodhpurnationaluniversityjodhpur.org --name "Administrator"
```

It asks for a password without echoing it. Minimum 12 characters — use more.

---

## 9. Run it under systemd

```bash
sudo nano /etc/systemd/system/jnu.service
```

```ini
[Unit]
Description=Jodhpur National University website
After=network.target postgresql.service
Wants=postgresql.service

[Service]
Type=simple
User=jnu
WorkingDirectory=/srv/jnu
EnvironmentFile=/srv/jnu/.env
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=5

# Only the two upload directories are writable.
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true
ReadWritePaths=/srv/jnu/var /srv/jnu/.next

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now jnu
sudo systemctl status jnu --no-pager
curl -I http://localhost:3000/        # expect HTTP/1.1 200 OK
```

systemd rather than PM2: one less daemon on a one-core box, and it already
handles restart-on-crash and start-on-boot.

---

## 10. DNS — GoDaddy to Cloudflare

1. **Cloudflare** → Add a site → `jodhpurnationaluniversityjodhpur.org` → Free plan
2. Cloudflare gives you **two nameservers**
3. **GoDaddy** → your domain → **Nameservers → Change → I'll use my own** → paste both → save
4. Wait for Cloudflare to show **Active** (usually minutes, up to 24 h)

Then in Cloudflare **DNS**:

| Type | Name | Content | Proxy |
|---|---|---|---|
| A | `@` | YOUR_SERVER_IP | **DNS only (grey) for now** |
| CNAME | `www` | `jodhpurnationaluniversityjodhpur.org` | **DNS only (grey) for now** |

> Grey cloud **for now**. Caddy needs a direct connection to obtain its
> certificate. You turn the proxy on in §12, after HTTPS works.

Mail records from the Zoho setup (MX, SPF, DKIM, DMARC) are **always grey
cloud, permanently**. Proxying a mail record silently stops mail arriving.

---

## 11. Caddy

```bash
sudo nano /etc/caddy/Caddyfile
```

```caddy
jodhpurnationaluniversityjodhpur.org {
	encode zstd gzip
	reverse_proxy localhost:3000

	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains"
		X-Content-Type-Options "nosniff"
		Referrer-Policy "strict-origin-when-cross-origin"
	}
}

# One canonical host. Serving both splits ranking signals between two URLs
# that Google sees as different pages.
www.jodhpurnationaluniversityjodhpur.org {
	redir https://jodhpurnationaluniversityjodhpur.org{uri} permanent
}

# Each extra site you host is another block like the one above, pointing at
# its own port.
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl restart caddy
sudo systemctl status caddy --no-pager | head -6      # expect active (running)
```

**No `log` block, deliberately.** Writing to `/var/log/caddy/jnu.log` fails with
`permission denied` on a stock install — the config still validates, so
`caddy validate` says it is fine and only the service start fails. Caddy logs
to journald without any of that:

```bash
sudo journalctl -u caddy -f
```

Visit `https://jodhpurnationaluniversityjodhpur.org` — it should load with a
valid certificate. Caddy obtains and renews it automatically; there is nothing
to configure and nothing that expires in a year.

---

## 12. Turn the Cloudflare proxy on

Only once HTTPS works directly.

1. Cloudflare → **SSL/TLS** → mode **Full (strict)**
2. Cloudflare → **DNS** → switch `@` and `www` to **Proxied (orange)**
3. Reload the site

Static pages now serve from Cloudflare's Mumbai edge and your one vCPU barely
gets touched. This matters more on this box than it would on a bigger one.

Worth enabling: **Always Use HTTPS**, **Brotli**, and **Auto Minify off**
(the build already minifies; doing it twice occasionally breaks things).

---

## 13. Backups

The database holds student records and issued degree certificates. Assume the
host's backups do not exist until you have restored from one.

```bash
sudo mkdir -p /srv/backups && sudo chown jnu:jnu /srv/backups
nano /srv/jnu/backup.sh
```

```bash
#!/usr/bin/env bash
set -euo pipefail
cd /srv/jnu
STAMP=$(date +%F-%H%M)

pg_dump "$(grep -oP '(?<=^DATABASE_URL=").*(?=")' .env)" \
  | gzip > "/srv/backups/db-$STAMP.sql.gz"

tar -czf "/srv/backups/media-$STAMP.tar.gz" -C /srv/jnu var

# Keep 14 days locally.
find /srv/backups -name '*.gz' -mtime +14 -delete

# OFF-SERVER copy. A backup on the same disk as the database is not a backup.
# rclone to Backblaze B2 / Google Drive / S3 — configure once with `rclone config`.
# rclone copy /srv/backups remote:jnu-backups --max-age 25h
```

```bash
chmod +x /srv/jnu/backup.sh
crontab -e
```

```
15 2 * * * /srv/jnu/backup.sh >> /srv/backups/backup.log 2>&1
```

**Then test a restore.** An untested backup is a guess:

```bash
createdb -U jnu jnu_restore_test
gunzip -c /srv/backups/db-YYYY-MM-DD-HHMM.sql.gz | psql -U jnu jnu_restore_test
```

---

## 14. Go-live checklist

```bash
# Canonical must be YOUR domain, not the old .co.in
curl -s https://jodhpurnationaluniversityjodhpur.org/ | grep -o 'rel="canonical" href="[^"]*"'

# Sitemap and robots
curl -s https://jodhpurnationaluniversityjodhpur.org/sitemap.xml | head -20
curl -s https://jodhpurnationaluniversityjodhpur.org/robots.txt

# Admin and student areas must be noindex
curl -s https://jodhpurnationaluniversityjodhpur.org/admin/login/ | grep -o 'name="robots" content="[^"]*"'

# www must 301, not 200
curl -sI https://www.jodhpurnationaluniversityjodhpur.org/ | head -1
```

Then, in the admin panel:

- [ ] **Site details** — contact and verification addresses on the new domain
- [ ] **Pop-up notice** — replace or switch off the test content
- [ ] **Students** — remove the demo records before real ones are added.
      Results are public by roll number, so demo students are publicly readable
- [ ] **Distance education** — switch on when ready, then add the menu entry
- [ ] **Recognition** — no claim without evidence and a verification date

And off-site:

- [ ] Google Search Console — add the property, submit the sitemap
- [ ] Bing Webmaster Tools — same
- [ ] Google Business Profile for the campus. With a `.org` rather than a
      `.co.in` this is the main India-targeting signal you have
- [ ] Send a test email to `verification@` and confirm it arrives

---

## 14a. Restoring a database backup

```bash
cd /srv/jnu
npm run db:restore /path/to/jnu-dump-YYYY-MM-DD.json
rm -rf .next                 # NOT optional — see below
npm run build
sudo systemctl restart jnu
```

**`rm -rf .next` is the step that catches people.** Public pages are
prerendered at build time, and the content reads behind them go through
`unstable_cache`, which Next persists to `.next/cache` and reuses across
builds. So a build run after a restore will happily regenerate every page from
the *cached* database reads taken before it — the database is right, the build
is fresh, the service has restarted, and the site still shows the old content
with nothing anywhere reporting a problem.

Removing `.next` entirely forces every page to be read from the database again.

The same cache explains a crash of the form `Cannot read properties of
undefined` on a field added in the deploy you are running: the cached DTO was
serialised before that field existed.

---

## 15. Deploying a change

```bash
cd /srv/jnu
git pull
npm ci --include=dev
npm run build
sudo systemctl restart jnu
```

Then, if the deploy added or changed anything under `public/`, **purge the
Cloudflare cache** — see §15a. Skipping it is how a new image ends up 404ing
for a month on a server that has the file.

**`--include=dev` is not optional.** The build runs here, and `tsx`,
`typescript`, `tailwindcss`, `postcss` and `autoprefixer` are devDependencies.
`.env` sets `NODE_ENV=production`, so the moment that variable is in your shell —
sourcing `.env` to run a `psql` query is enough, and it persists for the life of
the tmux session — a plain `npm ci` silently omits them and the build dies at
`sh: 1: tsx: not found`. The flag wins regardless of the environment.

**Once a second site shares this box, cap the build.** A `next build` peaks
around 2 GB on a 4 GB machine, and an uncapped one will take the other site
down with it. Run it inside a scope with limits, from inside tmux:

```bash
cd /srv/jnu
sudo systemd-run --scope --uid=jnu --gid=jnu   -p MemoryHigh=1536M -p MemoryMax=2G -- npm run build
```

The build then slows, or dies alone, instead of taking the machine with it.

Capping `jnu.service` does NOT do this: builds run from the shell in tmux,
outside the service's cgroup entirely. Both services also carry
`OOMScoreAdjust=-500`, so the kernel reaches for a build before either site.

**`npm run build` breaks the live site while it runs — not just on restart.**
This is the part that is easy to get wrong, because it reads as though the old
version keeps serving until you restart. It does not. `next build` empties and
rewrites `.next/` in place, and `next start` serves `/_next/static/…` from
those files on every request. So from the moment the build begins, the running
process is still handing out HTML that names chunks which are no longer on
disk. The browser gets 404s for its JavaScript, React cannot hydrate, and
every visitor sees:

> Application error: a client-side exception has occurred

The site repairs itself the moment the build finishes and you restart. It was
seen live on 25 December 2026 during two builds run this way.

Two consequences worth holding on to:

- **Build and restart as one movement.** Never leave a built-but-unrestarted
  server sitting, and never start a build you are not about to finish. The gap
  is not a safe state; it is an outage.
- **The §15a Caddy rule is what stops this becoming a month-long outage.**
  Those 404s carry `Cache-Control: no-store`, so Cloudflare answers `BYPASS`
  and never files them. Without it the edge would cache a missing chunk under
  the long expiry Next sets for `/_next/static` and the site would stay broken
  long after the build was done. Verified during this incident.

The real fix is to stop building here at all — see below.

The site is also down for a few seconds on the restart itself. On this box the
build is the slow part, and it competes with serving traffic — so **do not
deploy during results week**.

**If builds become painful**, move them off the server: build in GitHub Actions
or locally, then `rsync` the `.next` directory and `package.json` up and just
restart. That removes the single biggest load this server carries.

---

## 15a. Purging the Cloudflare cache

Cloudflare proxies this domain (§12), so visitors never reach the server
directly. The edge keeps its own copy of every static file and answers from
that copy until it expires. Deploying does not tell it anything.

**Cloudflare caches 404s as readily as it caches images.** If anything asks
for a file during the window between `git pull` and `systemctl restart` —
a browser with the new page open, a monitor, you checking whether the deploy
landed — the server answers 404 because the file is not being served yet, and
the edge files that 404 away under a 30-day expiry. The deploy then finishes
and the file is on disk, but Cloudflare never asks again. It already has an
answer. This has happened once on this site: four images added in one deploy
served 404 to the world for hours while sitting intact on the server.

So: **purge after every deploy that touches `public/`.**

1. **dash.cloudflare.com** → click the domain
   **jodhpurnationaluniversityjodhpur.org**. You have to be inside the domain;
   the Caching menu does not exist at account level.
2. **Caching** → **Configuration** → **Purge Everything** → confirm.

Takes about thirty seconds. Nothing is lost — the edge simply re-fetches from
the server on the next request. The only cost is a slightly slower first hit
per file while the cache refills.

Custom Purge takes individual URLs and is tempting for a surgical fix, but it
matches on the exact absolute URL, and a path pasted without the `https://`
prefix is accepted and purges nothing. It looks like it worked. Purge
Everything has no such failure mode, and on a site this size the rewarm is
not worth optimising.

### Stopping it happening again

Purging is the cure. This is the prevention, and it is worth doing once.

The reason an error gets cached at all is `config/redirects.mjs`:

```js
{ source: '/images/:path*',
  headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] }
```

Next applies that by **URL pattern, whatever the response status**. A 404
for a file that is not on disk yet goes out stamped "cache me for thirty
days", and every cache in the chain obeys. Next cannot condition a header
on status, so the fix does not belong in the app. Caddy knows the status,
so it belongs there.

In `/etc/caddy/Caddyfile`, the JNU site's `reverse_proxy` line becomes a
block:

```caddyfile
reverse_proxy localhost:3000 {
    @err status 4xx 5xx
    handle_response @err {
        route {
            header >Cache-Control "no-store"
            copy_response
        }
    }
}
```

Real assets keep their thirty days; nothing with a 4xx or 5xx status can be
cached by anybody. Two details here are load-bearing rather than stylistic, and both were
established by running the variants against the real backend on a spare
port, not by reading the manual:

- **`route`** forces the written order. Caddy sorts directives into its own
  canonical order inside a block, and without it `copy_response` can run
  before the header is set -- which fails silently and looks exactly like a
  change that did nothing.
- **The `>` prefix** is what makes it a replacement. Plain
  `header Cache-Control "no-store"` emits *two* `Cache-Control` lines, its
  own and the upstream 30-day one, leaving every cache to combine them and
  pick. `header -Cache-Control` followed by a set is worse: it strips both
  and the response goes out with no `Cache-Control` at all. Only `>` yields
  a single clean `Cache-Control: no-store`.

Apply it, keeping a way back:

```bash
sudo cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak
sudo nano /etc/caddy/Caddyfile                 # make the edit above
sudo caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

**Validate before reloading.** `reload` on a bad config leaves the running
server up with the old one, but `restart` would take both sites down. If it
goes wrong: `sudo cp /etc/caddy/Caddyfile.bak /etc/caddy/Caddyfile && sudo
systemctl reload caddy`.

Check it took, on a path that does not exist:

```bash
curl -sI https://jodhpurnationaluniversityjodhpur.org/images/university/nope.png \
  | grep -i cache-control
```

`no-store` means it is working. `public, max-age=2592000` means it is not.
The second site on this box proxies to :3001 and can take the same block,
if its app ever sets long cache headers of its own.

### Telling a purge from a cache that ignored you

```bash
curl -sI https://jodhpurnationaluniversityjodhpur.org/images/university/jnu-crest.png \
  | grep -iE '^HTTP|^cf-cache-status|^age:'
```

`age` is the seconds since the edge stored its copy. After a real purge it
resets to a small number. **`age` still in the thousands means the purge did
not reach that object**, whatever the dashboard said — the single most useful
thing to check, because the failure mode here is silent.

To prove a problem is Cloudflare's and not the server's, ask the origin
directly, bypassing the proxy (substitute the server's own IP):

```bash
curl -sk --resolve jodhpurnationaluniversityjodhpur.org:443:YOUR_SERVER_IP \
  -o /dev/null -w '%{http_code} %{size_download}\n' \
  https://jodhpurnationaluniversityjodhpur.org/images/university/jnu-crest.png
```

200 with a real byte count from the origin, 404 through the proxy, is a cache
problem and nothing else. No amount of rebuilding will fix it.

---

## 16. When something is wrong

```bash
sudo systemctl status jnu              # is the app running
sudo journalctl -u jnu -n 100 --no-pager
sudo journalctl -u caddy -n 50 --no-pager
curl -I http://localhost:3000/         # app alive behind the proxy?
free -h                                # swap in heavy use = need more RAM
uptime                                 # load above 1.0 sustained = need more CPU
df -h                                  # 50 GB fills faster than you expect
sudo -u postgres psql -c "SELECT count(*) FROM pg_stat_activity;"
```

| Symptom | Usual cause |
|---|---|
| 502 from Caddy | App not running — `systemctl status jnu` |
| Build killed, no error | Out of memory — check swap is on (§3) |
| Certificate fails | Cloudflare proxy on too early; grey-cloud it, retry, re-enable |
| Mail not arriving | An MX record is proxied — must be grey cloud |
| Canonicals wrong | `NEXT_PUBLIC_SITE_URL` wrong; it is baked in at build, so rebuild |
| Uploads vanish | `MEDIA_DIR`/`UPLOAD_DIR` not set, so writing somewhere temporary |

## When to upgrade

Any one of these means move to vProfessional (2 vCPU / 8 GB):

- `uptime` load average sustained above 1.0
- Swap in constant use under normal traffic
- Origin responses over ~300 ms
- You add a third Node application
- Results week is coming
