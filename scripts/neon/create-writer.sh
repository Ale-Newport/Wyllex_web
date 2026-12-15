#!/usr/bin/env bash
# Enables login for the insert-only waitlist_writer role with a fresh random password and
# stores its pooled connection string as the DATABASE_URL secret of the Cloudflare Pages
# project. The password is never printed or written to disk.
# Usage: OWNER_URL='postgresql://...' scripts/neon/create-writer.sh [pages-project]
# Production only: preview deployments deliberately have no DATABASE_URL (signup returns 503).
set -euo pipefail
: "${OWNER_URL:?Set OWNER_URL to the owner connection string (from neon connection-string)}"
project="${1:-wyllex}"
password="$(openssl rand -base64 36 | tr -dc 'A-Za-z0-9' | head -c 40)"
psql "$OWNER_URL" -v ON_ERROR_STOP=1 -q -v pw="$password" <<'SQL'
alter role waitlist_writer with login password :'pw';
SQL
# Same host as the owner URL, pooled endpoint, TLS required.
host="$(python3 -c 'import sys,urllib.parse as u; p=u.urlsplit(sys.argv[1]); print(p.hostname)' "$OWNER_URL")"
db="$(python3 -c 'import sys,urllib.parse as u; print(u.urlsplit(sys.argv[1]).path.lstrip("/"))' "$OWNER_URL")"
case "$host" in *-pooler.*) ;; *) host="${host/./-pooler.}" ;; esac
printf 'postgresql://waitlist_writer:%s@%s/%s?sslmode=require&channel_binding=require' "$password" "$host" "$db" |
  npx wrangler pages secret put DATABASE_URL --project-name "$project"  >/dev/null
echo "DATABASE_URL updated for $project (production)."
