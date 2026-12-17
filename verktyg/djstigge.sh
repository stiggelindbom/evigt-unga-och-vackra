#!/usr/bin/env bash
# Lägger DJ Stigge-sidan (dj/ i devigtunga-sajten) på djstigge.se. www.djstigge.se skickar till djstigge.se.
# Körs som root på nbm-1 EFTER verktyg/installera-server.sh (som skapar sajten och blocket devigtunga_innehall):
#   curl -fsSL https://raw.githubusercontent.com/stiggelindbom/evigt-unga-och-vackra/main/verktyg/djstigge.sh | sudo bash
# - DNS för djstigge.se hos one.com först: A och AAAA för @ och www → samma adresser som devigtunga.se.
# - stigges.se, tid.stigges.se och e-posten rörs inte.
# - Går att köra igen.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Kör som root (sudo)."; exit 1; }
[ -f /etc/caddy/sites/devigtunga.caddy ] || { echo "Hittar inte /etc/caddy/sites/devigtunga.caddy – kör verktyg/installera-server.sh först."; exit 1; }

DJ_IP="$(getent ahostsv4 djstigge.se | awk '{print $1}' | sort -u)"
HIT_IP="$(getent ahostsv4 devigtunga.se | awk '{print $1}' | sort -u)"
if [ -z "$DJ_IP" ] || [ "$DJ_IP" != "$HIT_IP" ]; then
  echo "OBS: djstigge.se pekar på '${DJ_IP:-ingenting}', inte på den här servern ($HIT_IP)."
  echo "Caddy kan inte hämta certifikat förrän DNS hos one.com är ändrad – inställningen läggs in ändå och börjar fungera av sig själv när DNS är klar."
fi

NY=/etc/caddy/sites/djstigge.caddy
cat > "$NY" <<'EOF'
# DJ Stigge-sidan (dj/ i devigtunga-sajten) på djstigge.se. Ingen åtkomstlogg (inga IP-adresser sparas).
djstigge.se {
	header Strict-Transport-Security "max-age=31536000"
	@start path /
	rewrite @start /dj/
	import devigtunga_innehall
}

www.djstigge.se {
	redir https://djstigge.se{uri} permanent
}
EOF

if caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
  systemctl reload caddy
  echo "Klart! DJ Stigge-sidan ligger på https://djstigge.se (certifikatet hämtas inom någon minut när DNS pekar hit)."
else
  echo "Caddy godkände inte inställningen – tar bort den igen:"
  caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile || true
  rm -f "$NY"; exit 1
fi
