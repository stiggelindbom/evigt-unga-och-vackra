# MCP för devigtunga.se backoffice

Låter Claude sköta **inläggen** i backoffice: lista, skapa, planera, ändra, skicka nu, markera som ute och ta bort.
Servern skriver i samma `musik/innehall.json` som `admin.html` och startar arbetsflödet *Planerade inlägg*
som skickar till Make. Den fungerar också som väckarklocka: var 5:e minut kollar den om ett planerat
inlägg är dags och startar då arbetsflödet direkt.

- Körs på nbm-1 bakom Caddy: `https://mcp.devigtunga.se/<hemlighet>/mcp`
- Installation/uppdatering: `verktyg/installera-mcp.sh` (se kommentaren överst)
- GitHub-nyckeln (fine-grained: Contents + Actions, Read and write, bara detta repo) läggs in på
  `https://mcp.devigtunga.se/<hemlighet>/installera` och sparas bara på servern.
- Inga nycklar i repot. Den hemliga adressen ligger i `/etc/devigtunga-mcp.env` på servern.

Verktyg: `lista_inlagg`, `hamta_inlagg`, `skapa_inlagg`, `andra_inlagg`, `skicka_nu`, `markera_ute`, `ta_bort_inlagg`.
