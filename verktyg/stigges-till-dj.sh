#!/usr/bin/env bash
# Låter stigges.se (och www.stigges.se) visa DJ Stigge-sidan (dj/ i devigtunga-sajten) i stället för att skicka vidare till Facebook.
# Körs som root på nbm-1 EFTER verktyg/installera-server.sh (som skapar sajten och blocket devigtunga_innehall):
#   curl -fsSL https://raw.githubusercontent.com/stiggelindbom/evigt-unga-och-vackra/main/verktyg/stigges-till-dj.sh | sudo bash
# - DNS behöver inte ändras: stigges.se pekar redan på nbm-1. E-posten (MX hos Microsoft 365) rörs inte.
# - tid.stigges.se (iTime) och andra underdomäner påverkas inte.
# - Den gamla inställningen sparas i /etc/caddy/sparat-stigges-<tid>/ och kan läggas tillbaka.
# - Går att köra igen.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Kör som root (sudo)."; exit 1; }
[ -f /etc/caddy/sites/devigtunga.caddy ] || { echo "Hittar inte /etc/caddy/sites/devigtunga.caddy – kör verktyg/installera-server.sh först."; exit 1; }

NY=/etc/caddy/sites/stigges.caddy
SPARA=/etc/caddy/sparat-stigges-$(date +%Y%m%d-%H%M%S)

# Leta upp var stigges.se redan är inställt (t.ex. vidarekopplingen till Facebook). Underdomäner som tid.stigges.se räknas inte.
mapfile -t TRAFFAR < <(grep -rlE '^[[:space:]]*(https?://)?(www\.)?stigges\.se([[:space:]]*,|[[:space:]]*\{|[[:space:]]*$)' /etc/caddy --include='*' 2>/dev/null | grep -v "^$NY$" | grep -v '/sparat-stigges-' || true)

for f in "${TRAFFAR[@]}"; do
  # Filen får bara flyttas undan om den inte innehåller andra sajter än stigges.se/www.stigges.se
  andra=$(grep -E '^[^#[:space:]][^{]*\{' "$f" | grep -vE '^[[:space:]]*(https?://)?(www\.)?stigges\.se' | grep -vE '^\(' || true)
  if [ -n "$andra" ] || [ "$f" = /etc/caddy/Caddyfile ]; then
    echo "stigges.se är inställt i $f tillsammans med andra sajter:"
    grep -nE 'stigges\.se' "$f"
    echo "Ta bort blocket för stigges.se/www.stigges.se ur den filen för hand (spara en kopia först) och kör skriptet igen."
    exit 1
  fi
  mkdir -p "$SPARA"; mv "$f" "$SPARA/"; echo "Flyttade undan $f till $SPARA/"
done

cat > "$NY" <<'EOF'
# stigges.se – DJ Stigge-sidan (dj/ i devigtunga-sajten). Ingen åtkomstlogg (inga IP-adresser sparas).
stigges.se {
	header Strict-Transport-Security "max-age=31536000"
	@start path /
	rewrite @start /dj/
	import devigtunga_innehall
}

www.stigges.se {
	redir https://stigges.se{uri} permanent
}
EOF

if caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
  systemctl reload caddy
  echo "Klart! stigges.se visar nu DJ Stigge-sidan (det kan ta en minut innan certifikatet är klart)."
  [ -d "$SPARA" ] && echo "Den gamla inställningen ligger i $SPARA/"
else
  echo "Caddy godkände inte inställningen – återställer:"
  caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile || true
  rm -f "$NY"; [ -d "$SPARA" ] && mv "$SPARA"/* /etc/caddy/sites/ 2>/dev/null || true
  exit 1
fi
