#!/usr/bin/env bash
# Installerar MCP-servern för devigtunga.se backoffice (inlägg) på nbm-1 bakom Caddy: https://mcp.devigtunga.se
# Hetzners webbkonsol klarar inte tecknen : @ _ | – därför två korta rader som root:
#   curl -fsSLo m.sh raw.githubusercontent.com/stiggelindbom/evigt-unga-och-vackra/main/verktyg/installera-mcp.sh
#   bash m.sh
# Kör samma två rader igen för att uppdatera till senaste versionen. Inga nycklar i filen:
# den hemliga adressen skapas här på servern, och GitHub-nyckeln läggs in via webbsidan som skriptet visar.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Kör som root."; exit 1; }

VARD="mcp.devigtunga.se"
REPO="https://github.com/stiggelindbom/evigt-unga-och-vackra.git"
APP="devigtunga-mcp"
HEM="/srv/$APP"
DATA="/var/lib/$APP"
MILJO="/etc/$APP.env"
PORT=8787
export DEBIAN_FRONTEND=noninteractive
steg() { printf '\n\033[1;33m==> %s\033[0m\n' "$*"; }

command -v caddy >/dev/null || { echo "Caddy saknas – kör först verktyg/installera-server.sh."; exit 1; }

steg "1/5 Node.js"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  apt-get update -q && apt-get install -y -q nodejs npm git
fi
node -v

steg "2/5 Hämtar koden från GitHub"
id "$APP" >/dev/null 2>&1 || useradd --system --home-dir "$HEM" --shell /usr/sbin/nologin "$APP"
mkdir -p "$HEM" "$DATA"; chown "$APP:$APP" "$HEM" "$DATA"; chmod 700 "$DATA"
if [ -d "$HEM/repo/.git" ]; then
  sudo -u "$APP" git -C "$HEM/repo" fetch -q --depth 1 origin main
  sudo -u "$APP" git -C "$HEM/repo" reset -q --hard origin/main
else
  sudo -u "$APP" git clone -q --depth 1 "$REPO" "$HEM/repo"
fi
cd "$HEM/repo/mcp"
sudo -u "$APP" npm ci --omit=dev --no-audit --no-fund --loglevel=error

steg "3/5 Hemlig adress och tjänst"
if [ ! -f "$MILJO" ]; then
  HEMLIGHET="$(openssl rand -hex 24)"
  printf 'MCP_HEMLIGHET=%s\nPORT=%s\nDATA_MAPP=%s\nNODE_ENV=production\n' "$HEMLIGHET" "$PORT" "$DATA" > "$MILJO"
fi
chown root:"$APP" "$MILJO"; chmod 640 "$MILJO"
HEMLIGHET="$(sed -n 's/^MCP_HEMLIGHET=//p' "$MILJO")"

cat > /etc/systemd/system/$APP.service <<EOF
[Unit]
Description=MCP-server för devigtunga.se backoffice
After=network-online.target
Wants=network-online.target

[Service]
User=$APP
EnvironmentFile=$MILJO
WorkingDirectory=$HEM/repo/mcp
ExecStart=/usr/bin/env node server.mjs
Restart=always
RestartSec=5
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$DATA

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable $APP >/dev/null 2>&1
systemctl restart $APP

steg "4/5 Caddy: https://$VARD"
mkdir -p /etc/caddy/sites
cat > /etc/caddy/sites/$APP.caddy <<EOF
# MCP för devigtunga.se backoffice. Ingen åtkomstlogg (adressen innehåller den hemliga nyckeln).
$VARD {
	header -Server
	reverse_proxy 127.0.0.1:$PORT
}
EOF
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null
systemctl reload caddy

steg "5/5 Kontrollerar"
sleep 2
lokal="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/halsa")"
echo "Tjänsten: $lokal (ska vara 200)"
IP4="$(curl -4 -fsS --max-time 10 https://ifconfig.co 2>/dev/null || true)"
IP6="$(ip -6 addr show scope global 2>/dev/null | awk '/inet6/{print $2}' | cut -d/ -f1 | head -1)"

cat <<EOF

────────────────────────────────────────────────────────────
✅ MCP-SERVERN ÄR INSTALLERAD

1) DNS hos one.com för devigtunga.se (en gång):
     A     mcp   $IP4
EOF
[ -n "$IP6" ] && echo "     AAAA  mcp   $IP6"
cat <<EOF
   Rör inget annat. HTTPS ordnas automatiskt när posten slagit igenom.

2) Lägg in GitHub-nyckeln (en gång) – öppna i webbläsaren:
     https://$VARD/$HEMLIGHET/installera
   Fine-grained token: bara repot evigt-unga-och-vackra,
   Contents: Read and write + Actions: Read and write.

3) Lägg till i Claude: Inställningar → Connectors → Lägg till egen connector
     https://$VARD/$HEMLIGHET/mcp

Adressen är hemlig – dela den inte. Ny adress: ta bort $MILJO och kör skriptet igen.
Loggar:  journalctl -u $APP -n 50 --no-pager
────────────────────────────────────────────────────────────
EOF
