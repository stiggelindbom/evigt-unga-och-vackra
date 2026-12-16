// MCP-server för devigtunga.se backoffice – inlägg till Facebook, Instagram och YouTube (via Make).
// Läser och skriver samma data som admin.html (musik/innehall.json på GitHub) och startar arbetsflödet
// "Planerade inlägg" som skickar till Make. Fungerar också som väckarklocka: kollar var 5:e minut om ett
// planerat inlägg är dags och startar då arbetsflödet direkt (GitHubs eget schema är ojämnt).
//
// Miljö (sätts av verktyg/installera-mcp.sh, aldrig i repot):
//   MCP_HEMLIGHET   lång slumpad sträng – adressen blir https://<värd>/<MCP_HEMLIGHET>/mcp
//   PORT            lokal port bakom Caddy (standard 8787)
//   DATA_MAPP       där GitHub-nyckeln sparas (fil github-token, läsbar bara för tjänsten)
//   GITHUB_API      (bara för test) annan adress än https://api.github.com
import http from "node:http";
import { readFileSync, writeFileSync, mkdirSync, existsSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const AGARE = "stiggelindbom", REPO = "evigt-unga-och-vackra", GREN = "main";
const DATAFIL = "musik/innehall.json", ARBETSFLODE = "planerade-inlagg.yml";
const SIDA = "https://devigtunga.se/";
const API = (process.env.GITHUB_API || "https://api.github.com") + `/repos/${AGARE}/${REPO}`;
const HEMLIGHET = process.env.MCP_HEMLIGHET || "";
const PORT = +(process.env.PORT || 8787);
const DATA_MAPP = process.env.DATA_MAPP || "/var/lib/devigtunga-mcp";
const TOKENFIL = join(DATA_MAPP, "github-token");
const KANALER = ["facebook", "instagram", "youtube"];
const MAX_MEDIA = 45 * 1048576;   // samma gräns som backoffice

if (!/^[A-Za-z0-9]{24,}$/.test(HEMLIGHET)) { console.error("MCP_HEMLIGHET saknas eller är för kort."); process.exit(1); }

// ===== GitHub =====
const token = () => { try { return readFileSync(TOKENFIL, "utf8").trim(); } catch { return ""; } };
async function gh(sokvag, opt = {}) {
  const t = token(); if (!t) throw new Error("GitHub-nyckeln är inte inlagd på servern än – öppna installationssidan (se README).");
  const r = await fetch(API + sokvag, { ...opt, headers: { Authorization: `Bearer ${t}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(opt.headers || {}) } });
  if (!r.ok) { const j = await r.json().catch(() => ({})); const e = new Error(`GitHub svarade ${r.status}: ${j.message || r.statusText}`); e.status = r.status; throw e; }
  return r.status === 204 ? null : r.json();
}
const b64 = s => Buffer.from(s, "utf8").toString("base64");
async function lasData() {
  const f = await gh(`/contents/${DATAFIL}?ref=${GREN}`);
  const text = f.content ? Buffer.from(f.content, "base64").toString("utf8")
    : await (await fetch(f.download_url)).text();   // stora filer kommer utan innehåll
  const data = JSON.parse(text); data.inlagg ||= []; data.artister ||= []; data.lankar ||= {};
  return { data, sha: f.sha };
}
// Ändra innehall.json säkert: läs färskt, ändra, spara. Har någon (t.ex. backoffice) sparat emellan – försök igen.
async function andraData(meddelande, andring) {
  for (let forsok = 0; ; forsok++) {
    const { data, sha } = await lasData();
    const svar = await andring(data);
    try {
      await gh(`/contents/${DATAFIL}`, { method: "PUT", body: JSON.stringify({ message: meddelande, content: b64(JSON.stringify(data, null, 2) + "\n"), sha, branch: GREN }) });
      return svar;
    } catch (e) { if ((e.status === 409 || e.status === 422) && forsok < 3) continue; throw e; }
  }
}
async function korArbetsflode() {
  await gh(`/actions/workflows/${ARBETSFLODE}/dispatches`, { method: "POST", body: JSON.stringify({ ref: GREN }) });
}
async function kvitton(ids) {
  const lista = await gh(`/contents/status?ref=${GREN}`).catch(() => []);
  const finns = new Set((Array.isArray(lista) ? lista : []).map(f => f.name.replace(/\.json$/, "")));
  const ut = {};
  await Promise.all(ids.filter(id => finns.has(id)).map(async id => {
    try { const f = await gh(`/contents/status/${encodeURIComponent(id)}.json?ref=${GREN}`); ut[id] = JSON.parse(Buffer.from(f.content, "base64").toString("utf8")); } catch {}
  }));
  return ut;
}

// ===== Tid: svensk tid in, svensk tid ut =====
function stockholmOffsetMin(ts) {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Stockholm", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(ts));
  const g = t => +p.find(x => x.type === t).value;
  return Math.round((Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute")) - Math.floor(ts / 60000) * 60000) / 60000);
}
function tolkaTid(s) {
  const m = String(s).trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})$/);
  if (!m) { const d = new Date(s); if (isNaN(d)) throw new Error(`Förstår inte tiden "${s}" – skriv t.ex. 2026-12-20 15:00 (svensk tid).`); return d; }
  const gissning = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let t = gissning - stockholmOffsetMin(gissning) * 60000;
  t = gissning - stockholmOffsetMin(t) * 60000;   // rätt även runt sommartidsbytet
  return new Date(t);
}
const svTid = d => new Date(d).toLocaleString("sv-SE", { timeZone: "Europe/Stockholm", dateStyle: "medium", timeStyle: "short" });

// ===== Inläggen =====
const slugga = t => String(t).toLowerCase().replace(/[åä]/g, "a").replace(/ö/g, "o").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const mediaUrl = m => /^https?:/.test(m) ? m : SIDA + m.split("/").map(encodeURIComponent).join("/");
function statusFor(p, nu = Date.now()) {
  if (p.typ === "paminnelse") return "påminnelse";
  if (p.planerad && new Date(p.planerad) > nu && p.vantar) return "planerad";
  if (p.vantar) return "väntar på att skickas";
  return "skickad";
}
function prickar(p, kv) {
  if (p.typ === "paminnelse" || !p.skickad) return null;
  return Object.fromEntries((p.kanaler || KANALER).map(k => [k, p.ute || (kv && kv.klar && (kv.kanaler?.[k] ?? "ja") === "ja") ? "ute"
    : Date.now() - new Date(p.skickad) < 2 * 3600e3 ? "väntar på kvitto" : "inget kvitto"]));
}
function visa(p, kv, hel = false) {
  return {
    id: p.id, status: statusFor(p), tid: svTid(p.planerad || p.datum), artist: p.artist || "De Evigt Unga å Vackra",
    kanaler: p.kanaler ?? KANALER, typ: p.typ, format: p.format || null, media: p.media ? mediaUrl(p.media) : null,
    text: hel ? p.text : String(p.text || "").split("\n")[0].slice(0, 120),
    ...(p.skickad ? { skickad: svTid(p.skickad) } : {}), ...(p.aiRealistisk ? { ai_realistisk: true } : {}),
    ...(prickar(p, kv) ? { prickar: prickar(p, kv) } : {}), ...(kv?.lankar && Object.keys(kv.lankar).length ? { lankar: kv.lankar } : {}),
    ...(hel ? { lank: p.lank || SIDA } : {})
  };
}
const svar = obj => ({ content: [{ type: "text", text: typeof obj === "string" ? obj : JSON.stringify(obj, null, 2) }] });
const fel = text => ({ content: [{ type: "text", text }], isError: true });

// Media som ligger på en webbadress (t.ex. från fal eller DeeVid) laddas ner och läggs i inlagg/ på GitHub.
async function laddaUppMedia(id, url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`Kunde inte hämta media (${r.status}).`);
  const mime = (r.headers.get("content-type") || "").split(";")[0].trim();
  if (!/^(image|video)\//.test(mime)) throw new Error(`Adressen gav "${mime || "okänt"}", inte bild eller video.`);
  const bytes = Buffer.from(await r.arrayBuffer());
  if (bytes.length > MAX_MEDIA) throw new Error(`Filen är ${(bytes.length / 1048576).toFixed(0)} MB – max 45 MB.`);
  const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" })[mime] || mime.split("/")[1];
  const sokvag = `inlagg/${id}.${ext}`;
  await gh(`/contents/${sokvag}`, { method: "PUT", body: JSON.stringify({ message: `Inlägg: media ${id} (via MCP)`, content: bytes.toString("base64"), branch: GREN }) });
  return { media: sokvag, mime, storlek: bytes.length, typ: mime.startsWith("video") ? "video" : "bild" };
}
// När media just laddats upp: vänta tills hemsidan visar filen, kör sedan arbetsflödet (det hoppar annars över inlägget).
function skickaNarMedianFinns(media) {
  const start = Date.now();
  const kolla = async () => {
    let ok = false; try { ok = (await fetch(mediaUrl(media), { method: "HEAD" })).ok; } catch {}
    if (ok) return korArbetsflode().catch(e => console.error("Arbetsflödet:", e.message));
    if (Date.now() - start < 15 * 60e3) setTimeout(kolla, 20000); else console.error("Media syntes aldrig på hemsidan:", media);
  };
  setTimeout(kolla, 15000);
}

// ===== Verktygen =====
function byggServer() {
  const s = new McpServer({ name: "devigtunga-backoffice", version: "1.0.0" }, {
    instructions: "Backoffice för devigtunga.se (De Evigt Unga å Vackra och DJ Stigge). Svara Stig på svenska. Tider är svensk tid. " +
      "Visa texten och tiden och be om bekräftelse innan du skapar, skickar, ändrar eller tar bort ett inlägg – det läggs ut på Facebook, Instagram och YouTube. " +
      "Skicka aldrig ett redan skickat inlägg igen utan att Stig uttryckligen ber om det (det blir dubbletter)."
  });

  s.registerTool("lista_inlagg", {
    title: "Lista inlägg",
    description: "Visar inläggen (senaste först) med status (planerad, väntar på att skickas, skickad, påminnelse), tid, kanaler och om de ligger ute (gröna prickar från Make-kvittot).",
    inputSchema: { visa: z.enum(["alla", "planerade", "skickade"]).optional().describe("Vilka inlägg. Standard: alla."), antal: z.number().int().min(1).max(100).optional().describe("Max antal, standard 20.") },
    annotations: { readOnlyHint: true }
  }, async ({ visa: vilka = "alla", antal = 20 }) => {
    const { data } = await lasData();
    let lista = [...data.inlagg].sort((a, b) => String(b.planerad || b.datum).localeCompare(String(a.planerad || a.datum)));
    if (vilka === "planerade") lista = lista.filter(p => p.vantar || p.typ === "paminnelse");
    if (vilka === "skickade") lista = lista.filter(p => p.skickad);
    lista = lista.slice(0, antal);
    const kv = await kvitton(lista.map(p => p.id));
    return svar({ antal: lista.length, inlagg: lista.map(p => visa(p, kv[p.id])) });
  });

  s.registerTool("hamta_inlagg", {
    title: "Visa ett inlägg",
    description: "Hela texten och alla uppgifter för ett inlägg, inklusive status per kanal.",
    inputSchema: { id: z.string().describe("Inläggets id från lista_inlagg.") },
    annotations: { readOnlyHint: true }
  }, async ({ id }) => {
    const { data } = await lasData();
    const p = data.inlagg.find(x => x.id === id); if (!p) return fel(`Hittar inget inlägg med id ${id}.`);
    return svar(visa(p, (await kvitton([id]))[id], true));
  });

  s.registerTool("skapa_inlagg", {
    title: "Skapa inlägg",
    description: "Skapar ett inlägg som läggs ut på hemsidan och via Make på valda kanaler. Med `planerad` skickas det vid den tiden (svensk tid), annars inom några minuter. " +
      "Bild eller video anges som webbadress (`media_url`); för video krävs `format`. Bekräfta text, tid och kanaler med Stig först.",
    inputSchema: {
      text: z.string().min(1).describe("Inläggets text, med radbrytningar och hashtaggar."),
      artist: z.string().optional().describe('"De Evigt Unga å Vackra" (standard) eller "DJ Stigge".'),
      kanaler: z.array(z.enum(["facebook", "instagram", "youtube"])).optional().describe("Standard: alla tre. Tom lista = bara hemsidan."),
      planerad: z.string().optional().describe('Svensk tid, t.ex. "2026-12-20 15:00". Utelämna för att skicka direkt.'),
      lank: z.string().url().optional().describe("Länk som följer med, standard hemsidan."),
      media_url: z.string().url().optional().describe("Webbadress till en bild eller video (max 45 MB). Kopieras till hemsidan."),
      format: z.enum(["staende", "liggande", "kvadrat"]).optional().describe("Krävs för video: staende (Reels/Shorts), liggande (YouTube) eller kvadrat."),
      ai_realistisk: z.boolean().optional().describe("Sant om videon är realistisk AI – märks som AI på YouTube och Meta.")
    },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true }
  }, async (a) => {
    const nu = new Date();
    const tid = a.planerad ? tolkaTid(a.planerad) : nu;
    if (a.planerad && tid < new Date(nu.getTime() - 60e3)) return fel(`Tiden ${svTid(tid)} har redan passerat.`);
    const kanaler = a.kanaler ?? KANALER;
    const id = `${tid.toISOString().slice(0, 10)}-${(slugga(a.text.split("\n")[0]).slice(0, 40) || "inlagg")}-${nu.getTime().toString(36).slice(-4)}`;
    const post = { id, datum: tid.toISOString(), text: a.text.trim(), artist: a.artist || "De Evigt Unga å Vackra", lank: a.lank || SIDA, typ: "text", kanaler };
    if (a.ai_realistisk) post.aiRealistisk = true;
    if (a.media_url) {
      const m = await laddaUppMedia(id, a.media_url);
      if (m.typ === "video" && !a.format) return fel("Ange format för videon: staende, liggande eller kvadrat. (Inget har sparats – men filen ligger kvar i inlagg/.)");
      Object.assign(post, { typ: m.typ, media: m.media, mime: m.mime, storlek: m.storlek, format: m.typ === "bild" ? "bild" : a.format });
    }
    if (a.planerad) post.planerad = tid.toISOString();
    if (kanaler.length) post.vantar = true; else post.skickad = nu.toISOString();   // bara hemsidan
    await andraData(`Inlägg via MCP: ${id}`, d => { d.inlagg.push(post); });
    if (post.vantar && !a.planerad) { if (post.media) skickaNarMedianFinns(post.media); else await korArbetsflode(); }
    return svar({ klart: true, ...visa(post, null, true),
      nasta: !kanaler.length ? "Ligger bara på hemsidan." : a.planerad ? `Skickas till Make ${svTid(tid)}.` : "Skickas till Make inom några minuter." });
  });

  s.registerTool("andra_inlagg", {
    title: "Ändra inlägg",
    description: "Ändrar text, tid, kanaler eller AI-märkning. Tid och kanaler går bara att ändra innan inlägget skickats; på ett skickat inlägg ändras bara texten på hemsidan.",
    inputSchema: {
      id: z.string(), text: z.string().min(1).optional(), planerad: z.string().optional().describe("Ny tid, svensk tid."),
      kanaler: z.array(z.enum(["facebook", "instagram", "youtube"])).optional(), ai_realistisk: z.boolean().optional()
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true }
  }, async ({ id, text, planerad, kanaler, ai_realistisk }) => {
    const ny = planerad ? tolkaTid(planerad) : null;
    if (ny && ny < new Date(Date.now() - 60e3)) return fel(`Tiden ${svTid(ny)} har redan passerat – använd skicka_nu i stället.`);
    const res = await andraData(`Ändra inlägg via MCP: ${id}`, d => {
      const p = d.inlagg.find(x => x.id === id); if (!p) throw new Error(`Hittar inget inlägg med id ${id}.`);
      if (!p.vantar && (ny || kanaler)) throw new Error("Inlägget är redan skickat – tid och kanaler går inte att ändra. Ändra på kanalerna direkt.");
      if (text) p.text = text.trim();
      if (ny) { p.datum = ny.toISOString(); p.planerad = p.datum; }
      if (kanaler) p.kanaler = kanaler;
      if (ai_realistisk !== undefined) { if (ai_realistisk) p.aiRealistisk = true; else delete p.aiRealistisk; }
      return { ...p };
    });
    return svar({ klart: true, ...visa(res, null, true) });
  });

  s.registerTool("skicka_nu", {
    title: "Skicka nu",
    description: "Skickar ett planerat eller väntande inlägg till Make direkt. Ett redan skickat inlägg skickas bara om med `skicka_igen: true` – det ger dubbletter på kanalerna, gör det bara om Stig uttryckligen ber om det.",
    inputSchema: { id: z.string(), skicka_igen: z.boolean().optional() },
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true }
  }, async ({ id, skicka_igen }) => {
    const p = await andraData(`Skicka nu via MCP: ${id}`, d => {
      const p = d.inlagg.find(x => x.id === id); if (!p) throw new Error(`Hittar inget inlägg med id ${id}.`);
      if (p.typ === "paminnelse") throw new Error("Det är en påminnelse – den skickas inte till Make.");
      if (p.skickad && !p.vantar) { if (!skicka_igen) throw new Error(`Inlägget skickades redan ${svTid(p.skickad)}. Skickar du igen blir det dubbletter – sätt skicka_igen om Stig vill det.`); delete p.skickad; }
      const nu = new Date().toISOString(); p.vantar = true; if (p.planerad) { p.planerad = nu; p.datum = nu; }
      return { ...p };
    });
    await korArbetsflode();
    return svar({ klart: true, id, nasta: "Arbetsflödet är startat – inlägget går till Make inom ett par minuter. Kolla prickarna med hamta_inlagg om en stund." });
  });

  s.registerTool("markera_ute", {
    title: "Markera som ute",
    description: "Markerar ett skickat inlägg som ute på kanalerna (gröna prickar) när Make inte skickade något kvitto.",
    inputSchema: { id: z.string() }, annotations: { readOnlyHint: false, idempotentHint: true }
  }, async ({ id }) => {
    await andraData(`Markera som ute via MCP: ${id}`, d => {
      const p = d.inlagg.find(x => x.id === id); if (!p) throw new Error(`Hittar inget inlägg med id ${id}.`);
      if (!p.skickad) throw new Error("Inlägget är inte skickat än."); p.ute = true;
    });
    return svar({ klart: true, id });
  });

  s.registerTool("ta_bort_inlagg", {
    title: "Ta bort inlägg",
    description: "Tar bort ett inlägg från hemsidan (och dess bild/video). Ett redan utlagt inlägg ligger kvar på Facebook/Instagram/YouTube – det tas bort där. Bekräfta med Stig först.",
    inputSchema: { id: z.string() }, annotations: { readOnlyHint: false, destructiveHint: true }
  }, async ({ id }) => {
    const p = await andraData(`Ta bort inlägg via MCP: ${id}`, d => {
      const i = d.inlagg.findIndex(x => x.id === id); if (i < 0) throw new Error(`Hittar inget inlägg med id ${id}.`);
      return d.inlagg.splice(i, 1)[0];
    });
    if (p.media && !/^https?:/.test(p.media)) {
      try { const f = await gh(`/contents/${p.media}?ref=${GREN}`); await gh(`/contents/${p.media}`, { method: "DELETE", body: JSON.stringify({ message: `Ta bort media för ${id} (via MCP)`, sha: f.sha, branch: GREN }) }); } catch (e) { console.error(e.message); }
    }
    await korArbetsflode().catch(() => {});   // bygger om inläggsflödet
    return svar({ klart: true, id, obs: p.skickad ? "Inlägget var redan utlagt – ta bort det på kanalerna också." : undefined });
  });

  return s;
}

// ===== Väckarklockan: planerade inlägg skickas i tid =====
let senastStart = 0;
async function vackarklocka() {
  if (!token()) return;
  try {
    const { data } = await lasData(), nu = Date.now();
    const dags = data.inlagg.some(p => p.vantar && !p.skickad && (!p.planerad || new Date(p.planerad) <= nu));
    if (dags && nu - senastStart > 10 * 60e3) { senastStart = nu; await korArbetsflode(); console.log("Väckarklockan startade arbetsflödet."); }
  } catch (e) { console.error("Väckarklockan:", e.message); }
}
setInterval(vackarklocka, 5 * 60e3); setTimeout(vackarklocka, 30e3);

// ===== Installationssida för GitHub-nyckeln (Hetzners konsol klarar inte att klistra in den) =====
function installationssida(meddelande = "") {
  const har = !!token();
  return `<!doctype html><html lang="sv"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>devigtunga MCP</title><body style="font:16px system-ui;max-width:560px;margin:40px auto;padding:0 16px;background:#0b0b0b;color:#f4ecd6">
<h1 style="color:#f5c518">devigtunga.se – MCP</h1>
<p>GitHub-nyckel: <b>${har ? "✓ inlagd" : "saknas"}</b></p>${meddelande ? `<p><b>${meddelande}</b></p>` : ""}
<form method="post"><p>Klistra in en <i>fine-grained token</i> för repot <b>evigt-unga-och-vackra</b> med <b>Contents: Read and write</b> och <b>Actions: Read and write</b>:</p>
<input name="token" type="password" autocomplete="off" style="width:100%;padding:10px" placeholder="github_pat_…">
<p><button style="padding:10px 18px;background:#f5c518;border:0;border-radius:999px;font-weight:700">${har ? "Byt nyckel" : "Spara"}</button></p></form>
<p style="color:#b9ad8d">Nyckeln sparas bara på servern. Connector-adressen i Claude är den här sidans adress, men med <code>/mcp</code> i stället för <code>/installera</code>.</p></body></html>`;
}
async function lasKropp(req, max = 1e6) {
  let s = ""; for await (const c of req) { s += c; if (s.length > max) throw new Error("för stor"); } return s;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const bas = `/${HEMLIGHET}`;
  try {
    if (url.pathname === `${bas}/installera`) {
      if (req.method === "POST") {
        const t = new URLSearchParams(await lasKropp(req)).get("token")?.trim() || "";
        if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(t)) { res.writeHead(400, { "content-type": "text/html; charset=utf-8" }); return res.end(installationssida("Det där ser inte ut som en GitHub-nyckel.")); }
        // prova nyckeln innan den sparas
        const prov = await fetch(API, { headers: { Authorization: `Bearer ${t}`, Accept: "application/vnd.github+json" } });
        const j = await prov.json().catch(() => ({}));
        if (!prov.ok || !j.permissions?.push) { res.writeHead(400, { "content-type": "text/html; charset=utf-8" }); return res.end(installationssida("Nyckeln fungerar inte för repot (behöver Contents: Read and write).")); }
        mkdirSync(DATA_MAPP, { recursive: true }); writeFileSync(TOKENFIL, t + "\n", { mode: 0o600 }); chmodSync(TOKENFIL, 0o600);
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(installationssida("✓ Sparad och provad."));
      }
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); return res.end(installationssida());
    }
    if (url.pathname === `${bas}/mcp`) {
      if (req.method !== "POST") { res.writeHead(405, { allow: "POST" }); return res.end(); }
      const kropp = JSON.parse(await lasKropp(req, 1e6) || "null");
      const server = byggServer();
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });   // tillståndslös: ny per anrop
      res.on("close", () => { transport.close(); server.close(); });
      await server.connect(transport);
      return await transport.handleRequest(req, res, kropp);
    }
    if (url.pathname === "/halsa") { res.writeHead(200); return res.end("ok"); }
    res.writeHead(404); res.end();
  } catch (e) {
    console.error(e);
    if (!res.headersSent) { res.writeHead(500, { "content-type": "application/json" }); res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32603, message: e.message }, id: null })); }
  }
}).listen(PORT, "127.0.0.1", () => console.log(`devigtunga MCP lyssnar på 127.0.0.1:${PORT}`));
