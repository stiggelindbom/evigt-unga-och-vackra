// Gemensam motor för devigtunga.se och djstigge.se: radion, låtlistorna, nedladdning, delning, inlägg m.m.
// Sidan ställer in sig med window.SIDA före den här filen (se index.html och dj/index.html).
(() => {
  const C = window.SIDA = Object.assign({
    bas: "",                                   // sökväg till webbplatsens rot ("../" från /dj/)
    dj: false,                                 // true = DJ Stigges och Torpa Boys låtar och inlägg, annars bandets
    namn: "De Evigt Unga å Vackra", kortNamn: "Evigt Unga", radio: "Evigt Ung Radio",
    ls: "deu-",                                // förled för det som sparas i besökarens webbläsare
    omslag: "assets/omslag.jpg",
    farg: ["#b8860b", "#f5c518", "#ffe27a"],   // spektrumets färger
    delaText: "Festlåtar, sommarhits och rent guld!",
    rubriker: [["Demos", "Direkt från studion – gilla oss och ladda ner"], ["Kommande å sånt som behöver lite mer kärlek", "Smakprov på framtida släpp"], ["Släppta låtar"]]
  }, window.SIDA || {});
  const SIDTITEL = document.title;

  // 🏠 Nytt släpp överst: egen video (spelas tyst i loop tills man trycker på ljudet) eller YouTube (laddas först vid klick)
  function visaNyttSlapp(F) {
    if (!F || !F.aktiv || !F.video) return;
    const e = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const yt = (String(F.video).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/))([\w-]{11})/) || [])[1];
    const sek = document.createElement("section");
    sek.className = "slapp"; sek.id = "nytt-slapp"; sek.setAttribute("aria-label", "Nytt släpp");
    sek.innerHTML = `<div class="slapp-inner">
      <p class="slapp-etikett">★ Nytt släpp${F.artist ? " · " + e(F.artist) : ""} ★</p>
      ${F.titel ? `<h1 class="slapp-titel">${e(F.titel)}</h1>` : ""}
      <div class="slapp-video">${yt
        ? `<iframe src="https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&mute=1&loop=1&playlist=${yt}&playsinline=1&controls=0&rel=0&modestbranding=1" title="${e(F.titel || "Video")}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe><button class="slapp-ljud" type="button">🔊 Spela med ljud</button>`
        : `<video src="${e(F.video)}" muted autoplay loop playsinline preload="auto"></video><button class="slapp-ljud" type="button">🔊 Spela med ljud</button>`}</div>
      ${F.text ? `<p class="slapp-text">${e(F.text)}</p>` : ""}
      <div class="knappar">${F.lank ? `<a class="knapp" href="${e(F.lank)}"${/^https?:/.test(F.lank) && !/devigtunga\.se/.test(F.lank) ? ' target="_blank" rel="noopener"' : ""}>${e(F.knapp || "🎧 Lyssna nu")}</a>` : ""}<a class="knapp kontur" href="#radio">Starta radion</a></div>
    </div>`;
    document.querySelector("header.hero").before(sek);
    // knappen till en låt här på sidan (#lat-…): ladda om med låten vald, så att den visas och kan laddas ner
    const latLank = (String(F.lank || "").match(/#(lat-[\w-]+)$/) || [])[1];
    if (latLank && (/^#/.test(F.lank) || /devigtunga\.se/.test(F.lank))) sek.querySelector(".knappar a.knapp:not(.kontur)")?.addEventListener("click", ev => {
      ev.preventDefault(); location.hash = latLank; location.reload();
    });
    const knapp = sek.querySelector(".slapp-ljud"), ram = sek.querySelector(".slapp-video");
    knapp.addEventListener("click", () => {
      document.querySelectorAll("audio").forEach(a => { try { a.pause(); } catch {} });   // pausa radion
      if (yt) { ram.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&playsinline=1&rel=0" title="${e(F.titel || "Video")}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`; }
      else { const v = ram.querySelector("video"); v.muted = false; v.currentTime = 0; v.controls = true; v.play().catch(() => {}); knapp.hidden = true; }
      try { window.goatcounter && window.goatcounter.count({ path: "Video: " + (F.titel || "nytt släpp"), title: "Video", event: true }); } catch {}
    });
  }

  // Innehållet (låtar och länkar) ligger i musik/innehall.json och redigeras i admin.html
  fetch(C.bas + "musik/innehall.json", { cache: "no-store" })
    .then(r => r.json())
    .catch(() => ({}))
    .then(DATA => { try { C.fore && C.fore(DATA); } catch (e) { console.error(e); } start(DATA); });

  function start(DATA) {
    const L = C.lankar ? C.lankar(DATA) : (DATA.lankar || {});
    if (!C.dj) visaNyttSlapp(DATA.forstasida);
    // --- Statistik via GoatCounter: inga kakor och inga personuppgifter, så ingen cookie-ruta behövs ---
    const statKod = String(L.statistik || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\.goatcounter\.com.*$/, "");
    if (/^[a-z0-9-]+$/.test(statKod)) {
      const sc = document.createElement("script"); sc.async = true;
      sc.dataset.goatcounter = `https://${statKod}.goatcounter.com/count`; sc.src = "https://gc.zgo.at/count.js";
      document.head.appendChild(sc);
    }
    // händelser (spelad låt, nedladdning, delning …) syns som egna rader i statistiken
    function rakna(handelse, namn) {
      try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: `${handelse}: ${namn}`, title: handelse, event: true }); } catch {}
    }
    // klick vidare till Spotify, Facebook m.fl.
    document.addEventListener("click", e => {
      const a = e.target.closest("a[href]"); if (!a) return;
      const m = a.href.match(/^https?:\/\/(?:[a-z]+\.)?(spotify|facebook|instagram|soundcloud|youtube)\.com/i);
      if (m) rakna("Till " + m[1][0].toUpperCase() + m[1].slice(1), (a.textContent || "").trim().slice(0, 60) || a.href);
    }, true);
    // "Radio Edit" som Spotify lägger till i titeln visas inte
    const rensaTitel = t => String(t || "").replace(/\s*[-–—]\s*radio edit\s*$/i, "").replace(/\s*[([]\s*radio edit\s*[)\]]\s*$/i, "").trim();
    // DJ Stigge och Torpa Boys har egen sida (djstigge.se) – deras låtar visas inte här
    const arDjLat = l => /stigge|torpa/i.test(l.titel || "") || /stigge|torpa/i.test((l.kredit && l.kredit.artist) || "");
    const slugga = t => String(t).toLowerCase().replace(/[åä]/g, "a").replace(/ö/g, "o").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    // varje sida visar sina egna låtar; länken (#lat-…) byggs på bandsidan av den rensade titeln, på DJ-sidan av hela
    const latar = (DATA.latar || []).filter(l => !l.dold && arDjLat(l) === !!C.dj).map(l => {
      const titel = C.titel ? C.titel(rensaTitel(l.titel)) : rensaTitel(l.titel);
      return { ...l, titel, saknas: !l.fil, _artist: C.artist ? C.artist(l) : C.namn, _slug: slugga(C.dj ? l.titel : titel) };
    });
    // Sidorna delar motor men inte alla rutor: finns inte ett element på sidan sväljs anropet tyst
    const TOMT = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => "" : TOMT, set: () => true, apply: () => TOMT });
    const $ = id => document.getElementById(id) || TOMT;
    const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    // --- Egna inlägg från backoffice (video/bild + text) ---
    (() => {
      const mediaSok = m => /^https?:/.test(m) ? m : C.bas + m;
      const poster = (DATA.inlagg || []).filter(p => p.typ !== "paminnelse" && /stigge|torpa/i.test(p.artist || "") === !!C.dj && (!p.planerad || new Date(p.planerad) <= new Date())).slice(0, 6); if (!poster.length) return;   // planerade syns först när det är dags
      const media = p => !p.media ? "" : p.typ === "video"
        ? `<video src="${esc(mediaSok(p.media))}#t=0.1" controls playsinline preload="metadata"></video>`
        : `<img src="${esc(mediaSok(p.media))}" alt="" loading="lazy">`;
      const egen = new RegExp("^https://" + location.hostname.replace(/\./g, "\\.") + "/?$");
      $("inlagg").innerHTML = poster.map(p => `<article class="inlagg">${media(p)}<div><p>${esc(p.text)}</p>
        <small>${new Date(p.datum).toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" })}</small>
        ${p.lank && !egen.test(p.lank) && !/^https:\/\/devigtunga\.se\/?$/.test(p.lank) ? `<a href="${esc(p.lank)}"${/^https:\/\/devigtunga\.se/.test(p.lank) ? "" : ' target="_blank" rel="noopener"'}>Lyssna →</a>` : ""}</div></article>`).join("");
      $("inlagg").hidden = false; $("inlagg").closest("section[hidden]")?.removeAttribute("hidden");
      // en video i taget: när en startar pausas radion och övriga videor
      $("inlagg").addEventListener("play", e => {
        document.querySelectorAll("#inlagg video").forEach(v => { if (v !== e.target) v.pause(); });
        if (typeof spelar === "function" && spelar()) vaxla();
      }, true);
    })();
    // Två spelare så att låtarna kan mixas (den ena tonas ut medan nästa tonas in)
    const spelareEl = [$("ljud"), $("ljud2")];
    // --- Volym: gäller demos (via Web Audio) och vännernas radio. Spotify-rutan har sin egen. ---
    let vol = 1, volFore = 1, huvud = null;
    try { const v = parseFloat(localStorage.getItem(C.ls + "volym")); if (v >= 0 && v <= 1) vol = v; } catch {}
    function sattVolymAlla(v, spara = true) {
      vol = v; $("volym").value = v;
      if (huvud) huvud.gain.value = v; else for (const el of spelareEl) el.volume = v;
      const st = $("stationLjud"); if (!st._tonar) st.volume = st._via ? 1 : v;
      $("volymBild").setAttribute("d", v === 0 ? "M16.5 12A4.5 4.5 0 0 0 14 8v2.2l2.5 2.5V12zM19 12c0 .9-.2 1.8-.5 2.6l1.5 1.5A9 9 0 0 0 14 3.2v2.1a7 7 0 0 1 5 6.7zM4.3 3 3 4.3 7.7 9H3v6h4l5 5v-6.7l4.3 4.3c-.7.5-1.4.9-2.3 1.2v2.1a9 9 0 0 0 3.7-1.8l2 2 1.3-1.3L4.3 3zM12 4 9.9 6.1 12 8.2V4z"
        : "M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z");
      if (spara) try { localStorage.setItem(C.ls + "volym", v); } catch {}
    }
    $("volym").addEventListener("input", e => sattVolymAlla(+e.target.value));
    $("volymIkon").onclick = () => { if (vol > 0) { volFore = vol; sattVolymAlla(0); } else sattVolymAlla(volFore || 1); };
    // iPhone/iPad styr volymen bara med knapparna på sidan av telefonen
    if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) { $("volymRad").hidden = true; $("mixKnapp").hidden = true; }   // ingen Web Audio där: varken volym eller mix
    sattVolymAlla(vol, false);
    let ljud = spelareEl[0];
    const annan = () => spelareEl[0] === ljud ? spelareEl[1] : spelareEl[0];
    const PLAY = "M8 5v14l11-7z", PAUS = "M6 5h4v14H6zm8 0h4v14h-4z";
    let nu = -1, blanda = false, delad = -1;

    // Låtens eget omslag, annars bandets
    const omslagFor = l => !l ? C.omslag : !l.omslag ? (l._spotifyBild || C.omslag) : /^https?:/.test(l.omslag) ? l.omslag : C.bas + "musik/" + encodeURI(l.omslag);
    // Släppta låtar utan eget omslag: hämta omslaget från Spotify (oEmbed, med noembed.com som reserv)
    async function spotifyBild(lank) {
      const ren = String(lank).split("?")[0];
      for (const url of ["https://open.spotify.com/oembed?url=" + encodeURIComponent(ren), "https://noembed.com/embed?url=" + encodeURIComponent(ren)]) {
        try { const r = await fetch(url); if (r.ok) { const j = await r.json(); if (j && j.thumbnail_url) return j.thumbnail_url; } } catch {}
      }
      return null;
    }

    // Spotify-länk -> inbäddningsadress (track/album/artist)
    const spotifyEmbed = url => {
      const m = String(url || "").match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|artist|playlist)\/([A-Za-z0-9]+)/);
      return m ? `https://open.spotify.com/embed/${m[1]}/${m[2]}?theme=0` : "";
    };

    // --- Upphovspersoner (som på Spotify) ---
    const ROLLER = [["kompositor", "Kompositör", "Komposition och låttexter"], ["textforfattare", "Textförfattare", "Komposition och låttexter"],
                    ["producent", "Producent", "Produktion och teknik"], ["mixning", "Mixning", "Produktion och teknik"], ["mastering", "Mastering", "Produktion och teknik"]];
    const namnLista = t => String(t || "").split(",").map(x => x.trim()).filter(Boolean);
    const harKredit = l => l && l.kredit && ROLLER.some(([r]) => namnLista(l.kredit[r]).length);
    function visaKredit(l) {
      const grupper = {};
      for (const [r, roll, grupp] of ROLLER) for (const n of namnLista(l.kredit[r])) {
        grupper[grupp] ||= new Map();
        grupper[grupp].set(n, [...(grupper[grupp].get(n) || []), roll]);
      }
      const rad = (namn, roll) => `<div class="kredit-rad"><b>${esc(namn)}</b><small>${esc(roll)}</small></div>`;
      const folj = L.spotify ? `<a class="folj" href="${esc(L.spotify)}" target="_blank" rel="noopener">Följ</a>` : "";
      $("kreditInnehall").innerHTML = `<p class="kredit-titel">${esc(l.titel)}</p>` +
        `<h4>Artist</h4><div class="kredit-rad med-knapp"><div><b>${esc(l.kredit.artist || C.namn)}</b><small>Huvudartist</small></div>${folj}</div>` +
        Object.entries(grupper).map(([g, folk]) => `<h4>${g}</h4>` + [...folk].map(([n, roller]) => rad(n, roller.join(", "))).join("")).join("") +
        (l.kredit.ar || l.kredit.genre ? `<p class="kredit-fot">${[l.kredit.genre, l.kredit.ar ? "℗ " + l.kredit.ar + " " + (l.kredit.artist || C.namn) : ""].filter(Boolean).map(esc).join(" · ")}</p>` : "");
      $("kreditRuta").showModal();
    }
    $("kreditStang").onclick = $("kreditKryss").onclick = () => $("kreditRuta").close();
    $("kreditRuta").addEventListener("click", e => { if (e.target === $("kreditRuta")) $("kreditRuta").close(); });
    $("nuKredit").onclick = () => latar[nu] && visaKredit(latar[nu]);

    // --- Spellista ---
    const annanArtist = l => l._artist !== C.namn ? esc(l._artist) : "";
    const R = C.rubriker;
    function ritaLista() {
      const ladd = (i, kod) => `<button class="ladda" type="button" data-ladda="${i}">${kod ? "🔒" : `<svg viewBox="0 0 24 24"><path d="M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z"/></svg>`}Ladda ner</button>`;
      const demoRad = (l, i) => `
        <li class="spar${i === nu ? " aktiv" : ""}${l.saknas ? " saknas" : ""}${i === delad ? " delad" : ""}">
          <button class="rund spela" type="button" data-spela="${i}" aria-label="Spela ${esc(l.titel)}" ${l.saknas ? "disabled" : ""}>
            <svg viewBox="0 0 24 24"><path d="${i === nu && spelar() ? PAUS : PLAY}"/></svg>
          </button>
          <div class="namn med-bild"><img class="tumme" src="${omslagFor(l)}" alt="" loading="lazy"><div><b>${esc(l.titel)}</b><small>${l.saknas ? "Kommer snart" : [annanArtist(l), typeof l.klipp === "number" ? `${l.klippLangd || 30} s smakprov` : "", esc(l.info)].filter(Boolean).join(" · ")}</small></div></div>
          <div class="hoger">
            <button class="info-knapp dela-knapp" type="button" data-dela="${i}" aria-label="Dela ${esc(l.titel)}" title="Dela"><svg viewBox="0 0 24 24"><path d="M18 16.1c-.8 0-1.4.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8 1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3c0 .2 0 .5.1.7L8 9.8C7.5 9.3 6.8 9 6 9c-1.7 0-3 1.3-3 3s1.3 3 3 3c.8 0 1.5-.3 2-.8l7.1 4.2c-.1.2-.1.4-.1.6 0 1.6 1.3 2.9 2.9 2.9s2.9-1.3 2.9-2.9-1.2-2.9-2.8-2.9z"/></svg></button>
            ${harKredit(l) ? `<button class="info-knapp" type="button" data-kredit="${i}" aria-label="Upphovspersoner för ${esc(l.titel)}" title="Upphovspersoner">i</button>` : ""}
            ${l.typ ? `<span class="tagg">${esc(l.typ)}</span>` : ""}
            ${l.ladda && !l.saknas && (!arSmakprov(l) || L.kodHash || L.server) ? ladd(i, arSmakprov(l)) : ""}
          </div>
        </li>`;
      // Släppta låtar spelas via Spotify så att lyssningarna räknas där
      const slapptRad = (l, i) => {
        const embed = spotifyEmbed(l.spotify);
        const lank = l.spotify || L.spotify;
        return `
        <li class="spar slappt${i === nu ? " aktiv" : ""}${i === delad ? " delad" : ""}">
          ${embed
            ? `<button class="rund spela sp" type="button" data-spela="${i}" aria-label="Spela ${esc(l.titel)} via Spotify"><svg viewBox="0 0 24 24"><path d="${i === nu && spelar() ? PAUS : PLAY}"/></svg></button>`
            : `<a class="rund spela sp" href="${esc(lank)}" target="_blank" rel="noopener" aria-label="Lyssna på ${esc(l.titel)} på Spotify"><svg viewBox="0 0 24 24"><path d="${PLAY}"/></svg></a>`}
          <div class="namn med-bild"><img class="tumme" src="${omslagFor(l)}" alt="" loading="lazy"><div><b>${esc(l.titel)}</b><small>${[annanArtist(l), esc(l.info)].filter(Boolean).join(" · ")}</small></div></div>
          <div class="hoger">
            <button class="info-knapp dela-knapp" type="button" data-dela="${i}" aria-label="Dela ${esc(l.titel)}" title="Dela"><svg viewBox="0 0 24 24"><path d="M18 16.1c-.8 0-1.4.3-2 .8l-7.1-4.2c.1-.2.1-.5.1-.7s0-.5-.1-.7L16 7.2c.5.5 1.2.8 2 .8 1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3c0 .2 0 .5.1.7L8 9.8C7.5 9.3 6.8 9 6 9c-1.7 0-3 1.3-3 3s1.3 3 3 3c.8 0 1.5-.3 2-.8l7.1 4.2c-.1.2-.1.4-.1.6 0 1.6 1.3 2.9 2.9 2.9s2.9-1.3 2.9-2.9-1.2-2.9-2.8-2.9z"/></svg></button>
            ${harKredit(l) ? `<button class="info-knapp" type="button" data-kredit="${i}" aria-label="Upphovspersoner för ${esc(l.titel)}" title="Upphovspersoner">i</button>` : ""}
            ${l.typ ? `<span class="tagg">${esc(l.typ)}</span>` : ""}
            ${lank ? `<a class="spotify-lank" href="${esc(lank)}" target="_blank" rel="noopener"><span class="mobil-dold">Öppna i </span>Spotify</a>` : ""}
            ${l.ladda && l.fil && !l.saknas ? ladd(i) : ""}
          </div>
        </li>`;
      };
      const grupp = (rubrik, under, filter, rad) => {
        const rader = latar.map((l, i) => [l, i]).filter(([l]) => filter(l));
        return rader.length ? `<div><div class="listrubrik"><h3>${rubrik}</h3><small>${under}</small></div>
          <ol class="lista">${rader.map(([l, i]) => rad(l, i)).join("")}</ol></div>` : "";
      };
      $("lista").innerHTML = grupp(R[0][0], R[0][1], l => !l.slappt && typeof l.klipp !== "number", demoRad)
        + grupp(R[1][0], R[1][1], l => !l.slappt && typeof l.klipp === "number", demoRad)
        || `<div class="tomt">Inga demos uppladdade än.</div>`;
      $("slapptLista").innerHTML = grupp(R[2][0], /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
        ? "Tryck på Spotify-knappen så räknas lyssningen" : "Spelas via Spotify – varje lyssning räknas", l => l.slappt, slapptRad);
    }
    const listKlick = e => {
      const dl = e.target.closest("[data-dela]");
      if (dl) return dela(latar[+dl.dataset.dela]);
      const kr = e.target.closest("[data-kredit]");
      if (kr) return visaKredit(latar[+kr.dataset.kredit]);
      const s = e.target.closest("[data-spela]"), d = e.target.closest("[data-ladda]");
      if (s) { const i = +s.dataset.spela; i === nu ? vaxla() : spela(i); }
      if (d) laddaNer(+d.dataset.ladda);
    };
    $("lista").addEventListener("click", listKlick);
    $("slapptLista").addEventListener("click", listKlick);

    latar.filter(l => l.slappt && !l.omslag && spotifyEmbed(l.spotify)).forEach(l =>
      spotifyBild(l.spotify).then(url => { if (url) { l._spotifyBild = url; uppdatera(); } }));

    // Kolla vilka demofiler som finns på servern
    latar.forEach(l => {
      if (!l.fil) return;
      fetch(C.bas + "musik/" + encodeURI(l.fil), { method: "HEAD" })
        .then(r => { if (!r.ok) throw 0; })
        .catch(() => { l.saknas = true; ritaLista(); });
    });

    // --- Radion: demos spelas här, släppta via Spotifys spelare (iFrame API) så att lyssningarna räknas ---
    const spotifyUri = url => { const m = String(url || "").match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album)\/([A-Za-z0-9]+)/); return m ? `spotify:${m[1]}:${m[2]}` : ""; };
    function tillganglig(i) { const l = latar[i]; return !!l && (l.slappt ? !!spotifyUri(l.spotify) : !l.saknas); }
    // Släppt låt med uppladdad fil kan spelas från vår server i stället för Spotify. Det görs när fliken ligger i
    // bakgrunden: webbläsaren låter inte Spotify-rutan starta en ny låt då, och radion skulle tystna.
    let viaFil = false;
    const harFil = l => !!(l && l.fil && !l.saknas);
    const arSpotify = () => !!(latar[nu] && latar[nu].slappt && !viaFil);
    let klipp = null, klippLen = 30, autoKlipp = false;   // start (sek) och längd för aktuell demos lyssningsklipp, annars null
    let spTipsTimer = null, raknadFor = -1, raknaLat = () => {};
    function kollaRakna(pos) { if (nu >= 0 && raknadFor !== nu && pos >= 30) { raknadFor = nu; raknaLat(); } }
    function visaSpTips() {
      $("spTips").hidden = false; $("spRam").classList.add("blinka");
      $("spRam").scrollIntoView({ behavior: "smooth", block: "center" });   // på mobil ligger rutan ofta under kanten
    }
    let spCtrl = null, spLaddar = null, spPaus = true, spPos = 0, spLang = 0, spStartat = false, spSpelaNarRedo = false;
    const spelar = () => station ? !stationLjud.paused : nu >= 0 && (arSpotify() ? !spPaus : !ljud.paused);

    function laddaSpotify(uri) {
      return spLaddar ||= new Promise((ok, fel) => {
        const tid = setTimeout(() => fel(new Error("Spotify svarade inte")), 12000);
        window.onSpotifyIframeApiReady = api => {
          api.createController($("spMal"), { uri, width: "100%", height: 80 }, c => {
            clearTimeout(tid); spCtrl = c;
            c.addListener("ready", () => { if (spSpelaNarRedo) { spSpelaNarRedo = false; c.play(); } });
            c.addListener("playback_update", e => {
              const d = e.data, varPaus = spPaus; spPaus = d.isPaused; spPos = d.position / 1000; spLang = d.duration / 1000;
              if (!d.isPaused && !arSpotify()) { spSpelaNarRedo = false; c.pause(); return; }   // bara en sak åt gången
              if (!d.isPaused && varPaus) sagTillAndraFlikar();
              if (!d.isPaused && d.position > 0) { spStartat = true; $("spTips").hidden = true; $("spRam").classList.remove("blinka"); }
              // låten slut: spela nästa
              if (spStartat && d.isPaused && d.duration > 0 && (d.position === 0 || d.position >= d.duration - 1000)) { spStartat = false; return latSlut(); }
              if (arSpotify()) { visaTid(spPos, spLang); kollaRakna(spPos); }
              uppdatera();
            });
            ok(c);
          });
        };
        const sc = document.createElement("script");
        sc.src = "https://open.spotify.com/embed/iframe-api/v1"; sc.async = true;
        sc.onerror = () => { clearTimeout(tid); fel(new Error("Spotify kunde inte laddas")); };
        document.head.appendChild(sc);
      });
    }

    // --- Radiostationer från vännerna (live-ström). Spelas i en egen spelare utan analys (annan server). ---
    const stationer = (DATA.vanner || []).filter(v => v.namn && /^https:\/\//.test(v.stream || ""));
    let station = null;
    const PEKPLATTA = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    // iPhone/iPad: HitNet spelas i SAMMA spelare som våra låtar – bara så får radion byta mellan dem med låst skärm
    const stationLjud = PEKPLATTA ? $("ljud") : $("stationLjud");
    const samSpelare = stationLjud === $("ljud");
    const stBas = () => stationLjud._via ? 1 : vol;
    // HitNet bestämmer nivån: går strömmen att läsa (CORS) kopplas den genom Web Audio, mäts och visas i spektrumet.
    // Annars spelas den som vanligt. iPhone använder aldrig Web Audio.
    let corsNej = PEKPLATTA, corsForsok = false;
    function spelaStation(iPass) {
      corsForsok = !corsNej && !stationLjud._via;
      if (!stationLjud._via) stationLjud.crossOrigin = corsNej ? null : "anonymous";
      stationLjud.src = station.stream;
      stationLjud.play().then(() => { corsForsok = false; if (iPass) { passMissar = 0; tona(stationLjud, stBas()); } }).catch(() => {
        if (corsForsok) { corsForsok = false; corsNej = true; return spelaStation(iPass); }   // strömmen tillåter inte läsning: spela utan
        if (iPass) return passFel(); $("nuEtikett").textContent = "STATIONEN SVARAR INTE";
      });
    }
    stationLjud.addEventListener("playing", () => {
      if (stationLjud._via || corsNej || !stationLjud.crossOrigin) return;
      startaAnalys(); if (!ac || !analys) return;
      try {
        const kalla = ac.createMediaElementSource(stationLjud);
        kalla.connect(stationMatare()); kalla.connect(analys);
        stationLjud._via = true; if (!stationLjud._tonar) stationLjud.volume = 1;
      } catch {}
    });
    // byter = nästa låt startar direkt efteråt i samma spelare (iPhone): pausa inte emellan, då tappar låst skärm ljudet
    function valjStation(v, iPass = false, byter = false) {
      if (!iPass) avslutaPass();
      if (!v) {   // tillbaka till Evigt Ung Radio
        station = null;
        if (!(samSpelare && byter)) { stationLjud.pause(); stationLjud.removeAttribute("src"); stationLjud.load(); }
        clearInterval(latinfoTimer); stationTitel = null;
        uppdatera(); ritaStationer(); return;
      }
      if (spCtrl) { spSpelaNarRedo = false; spCtrl.pause(); }
      avbrytMix(); if (!samSpelare && !ljud.paused) ljud.pause();
      $("spRam").hidden = true; $("spTips").hidden = true;
      if (station !== v) stationTitel = null;
      station = v;
      clearInterval(latinfoTimer); latinfoTimer = setInterval(lasLatinfo, 15000); lasLatinfo();
      if (!iPass && vanMixPa && v === vanStation) startaPass();
      stationLjud.volume = iPass ? 0 : stBas();
      spelaStation(iPass);
      uppdatera(); ritaStationer();
    }
    function ritaStationer() {
      if (!stationer.length) return;
      $("stationer").hidden = false;
      const knapp = (namn, aktiv, i) => `<button type="button" class="station${aktiv ? " pa" : ""}" data-station="${i}">${aktiv ? "● " : ""}${esc(namn)}</button>`;
      $("stationer").innerHTML = knapp(C.radio, !station, -1) + stationer.map((v, i) => knapp(v.namn, station === v, i)).join("");
    }
    $("stationer").addEventListener("click", e => {
      const b = e.target.closest("[data-station]"); if (!b) return;
      const i = +b.dataset.station; valjStation(i < 0 ? null : stationer[i]);
      rakna("Station", i < 0 ? C.radio : stationer[i].namn);
    });
    for (const h of ["play", "pause", "playing"]) stationLjud.addEventListener(h, () => uppdatera());
    stationLjud.addEventListener("play", () => { if (!stationLjud.muted && !stationLjud.paused) sagTillAndraFlikar(); });
    // Sidan öppen i flera flikar: när en börjar spela tystnar de andra
    const flikId = Math.random().toString(36).slice(2);
    let flikKanal = null; try { flikKanal = new BroadcastChannel(C.ls + "radio"); } catch {}
    function sagTillAndraFlikar() { try { flikKanal && flikKanal.postMessage({ spelar: flikId }); } catch {} }
    if (flikKanal) flikKanal.onmessage = e => {
      if (!e.data || e.data.spelar === flikId) return;
      for (const el of [...spelareEl, stationLjud]) if (!el.paused) el.pause();
      if (spCtrl && !spPaus) spCtrl.pause();
    };
    stationLjud.addEventListener("error", () => { if (corsForsok) return; if (pass) return passFel(); if (station && stationLjud.getAttribute("src")) { $("nuEtikett").textContent = "STATIONEN SVARAR INTE – FÖRSÖK IGEN"; } });
    ritaStationer();

    // --- Vän-mix: tre låtar från vännens radio (t.ex. HitNet), sedan en av våra, och så vidare ---
    const PASS_LATAR = 3, PASS_MAX = 11 * 60 * 1000;   // utan låtinfo från servern: byt efter ca 3 låtar (11 min)
    const vanStation = stationer.find(v => /hitnet/i.test(v.namn)) || stationer[0];
    let vanMixPa = false, pass = null;
    // vän-mixen sparas inte: varje besök börjar på våra egna låtar, radion väljer man till själv
    function visaVanMix() {
      const b = $("vanMixKnapp"); if (!vanStation) return;
      b.hidden = false; b.classList.toggle("pa", vanMixPa); b.setAttribute("aria-pressed", vanMixPa);
      // på vår radio blandar knappen in vännen; när man lyssnar på vännens station blandar den in oss
      const hosVan = station === vanStation;
      b.textContent = (vanMixPa ? "✓ " : "+ ") + (hosVan ? C.kortNamn : vanStation.namn);
      b.title = `Varva: ${PASS_LATAR} låtar från ${vanStation.namn}, sedan en av ${C.namn}s`;
    }
    $("vanMixKnapp").onclick = () => {
      vanMixPa = !vanMixPa;
      if (vanMixPa) rakna("Vän-mix på", vanStation.namn);
      if (vanMixPa && !upplastStation && !station) {   // iPhone: stationsspelaren måste startas en gång i ett tryck
        upplastStation = true; lasUppStation();
      }
      if (station === vanStation) {
        if (vanMixPa) { lasUppEgen(); startaPass(); } else avslutaPass();   // stannar på vännens radio
      } else if (!vanMixPa && pass) { valjStation(null, false, true); nasta(1); }
      visaVanMix(); uppdatera();
    };
    let upplastStation = false;
    function tona(el, mal, sek = 3, klar) {
      clearInterval(el._tona); el._tonar = true;
      // räkna stegen själv: iPhone låter inte sidan ändra volymen, så el.volume står still där
      const fran = el.volume, antal = Math.max(1, Math.round(sek * 10)); let k = 0;
      el._tona = setInterval(() => {
        k++;
        if (k >= antal) { el.volume = mal; clearInterval(el._tona); el._tonar = false; if (klar) klar(); }
        else el.volume = fran + (mal - fran) * k / antal;
      }, 100);
    }
    // en av våra låtar är slut: med vän-mix på går vi över till vännens radio, annars nästa låt
    function latSlut() {
      // iPhone med låst skärm får inte starta en annan spelare (HitNet): fortsätt med våra låtar så länge
      if (!vanMixPa || !vanStation) return nasta(1);
      startaPass(); valjStation(vanStation, true);
    }
    function startaPass() {
      avslutaPass();
      pass = { latar: 0, titel: station ? stationTitel : null, tid: setTimeout(passSlut, PASS_MAX) };   // låten som går nu räknas som den första
    }
    // iPhone: vår spelare måste ha startats i ett tryck för att kunna ta över efter vännens låtar
    function lasUppEgen() {
      if (ljud.getAttribute("src")) return;
      const d = latar.find((l, i) => !l.slappt && tillganglig(i)); if (!d) return;
      lasUppEl(ljud, C.bas + "musik/" + encodeURI(d.fil), false);
    }
    function passSlut() {
      if (!pass) return;
      tona(stationLjud, 0, 3, () => { avslutaPass(); valjStation(null, false, true); nasta(1); });
    }
    let passMissar = 0;
    function passFel() {
      if (!pass) return;   // både fel-händelsen och play() kan rapportera samma miss
      avslutaPass(); valjStation(null, false, true);
      if (++passMissar >= 2) { vanMixPa = false; visaVanMix(); passMissar = 0; }   // HitNet startar inte: spela våra låtar som vanligt
      nasta(1);
      $("nuEtikett").textContent = vanMixPa ? "HITNET SVARADE INTE – FÖRSÖKER IGEN EFTER NÄSTA" : "HITNET GICK INTE ATT STARTA – TRYCK + HITNET RADIO IGEN";
    }
    function avslutaPass() {
      if (!pass) return;
      clearTimeout(pass.tid); clearInterval(stationLjud._tona); stationLjud._tonar = false; stationLjud.volume = stBas(); pass = null;
    }
    // Icecast-servrar visar vad som spelas: visa låten och, i vän-mixen, räkna låtarna i stället för att gissa på tiden
    let latinfoTimer = null, stationTitel = null;
    async function lasLatinfo() {
      const st = station; if (!st) return;
      try {
        const r = await fetch(new URL("/status-json.xsl", st.stream), { cache: "no-store" });
        const k = [].concat((await r.json()).icestats.source || [])[0] || {};
        const titel = k.title ? (k.artist ? k.artist + " – " + k.title : k.title) : null;
        if (station !== st || !titel) return;
        if (pass) {
          if (pass.titel && titel !== pass.titel && ++pass.latar >= PASS_LATAR) return passSlut();
          pass.titel = titel;
        }
        if (titel !== stationTitel) { stationTitel = titel; uppdatera(); }
      } catch { /* ingen låtinfo: tiden får avgöra */ }
    }

    let spelTur = 0;   // räknas upp vid varje låtbyte, så att en sen Spotify-start kan se att den blivit inaktuell
    // --- Jinglar: en slumpad jingel före varje Kommande-låt (i samma spelare, så det fungerar även med låst iPhone) ---
    const JINGLAR = (DATA.jinglar || []).filter(j => j.fil);
    const arKommande = l => !!l && !l.slappt && typeof l.klipp === "number";
    const kommandeIRadio = () => JINGLAR.length > 0 && !vanMixPa;
    let spelarJingel = false, jingelFor = -1;
    function spelaJingel(i) {
      const j = JINGLAR[Math.floor(Math.random() * JINGLAR.length)];
      if (spCtrl) { spSpelaNarRedo = false; spCtrl.pause(); }
      $("spRam").hidden = true; $("spTips").hidden = true; $("spRam").classList.remove("blinka");
      avbrytMix(); viaFil = false; klipp = null; autoKlipp = false;
      spelarJingel = true; jingelFor = i;
      ljud.src = C.bas + "musik/" + encodeURI(j.fil); startaAnalys(); ljud._utTonad = false; ljud._klippSlut = false; sattVolym(ljud, 1, 0);
      ljud.play().catch(() => { spelarJingel = false; spela(i, true); });
      uppdatera();
    }
    function jingelKlar() { spelarJingel = false; spela(jingelFor, true); }
    async function spela(i, utanJingel = false) {
      spelTur++; spelarJingel = false;
      if (station) valjStation(null, false, true);
      if (!tillganglig(i)) return nasta(1, i);
      if (i !== nu) raknadFor = -1;
      nu = i;
      const l = latar[i];
      if (!utanJingel) raknaKommande(i);
      if (!utanJingel && arKommande(l) && JINGLAR.length) return spelaJingel(i);
      rakna("Spelad", l.titel);
      // iPhone: Spotify-rutan ger bara förhandslyssning och kräver ett tryck per låt – egen fil flyter på även med låst skärm
      // med HitNet-varvet på spelas även släppta låtar från egen fil: Spotify-rutan kan inte starta av sig själv
      viaFil = !!(l.slappt && (document.hidden || PEKPLATTA || vanMixPa) && harFil(l));
      if (l.slappt && !viaFil) {
        avbrytMix(); if (!ljud.paused) ljud.pause();
        $("spRam").hidden = false; spStartat = false; spPaus = true; visaTid(0, 0);
        uppdatera();
        const uri = spotifyUri(l.spotify);
        try {
          const tur = spelTur;
          if (!spCtrl) { spSpelaNarRedo = true; await laddaSpotify(uri); }
          else { spSpelaNarRedo = true; spCtrl.loadUri(uri); }
          if (tur !== spelTur || !arSpotify()) { spSpelaNarRedo = false; spCtrl.pause(); return; }   // annan låt valdes medan Spotify laddade
          spCtrl.play();
          // iOS (och vissa webbläsare) tillåter bara start med ett tryck direkt i Spotify-rutan
          clearTimeout(spTipsTimer);
          spTipsTimer = setTimeout(() => { if (arSpotify() && spPaus) { visaSpTips(); } }, IOS ? 600 : 2000);
        } catch (e) {
          window.open(l.spotify, "_blank", "noopener");   // Spotify gick inte att ladda: öppna låten där i stället
        }
      } else {
        if (spCtrl) { spSpelaNarRedo = false; spCtrl.pause(); }
        $("spRam").hidden = true; $("spTips").hidden = true; $("spRam").classList.remove("blinka");
        // demo med lyssningsklipp: spela bara de utvalda 30 sekunderna (#t= hoppar direkt dit)
        klipp = typeof l.klipp === "number" ? l.klipp : null; klippLen = l.klippLangd || 30;
        autoKlipp = false;   // HitNet-varvet spelar våra låtar hela (inga förlyssningar)
        avbrytMix();
        ljud.src = C.bas + "musik/" + encodeURI(l.fil) + (klipp != null ? "#t=" + klipp : "");
        startaAnalys(); ljud._utTonad = false; ljud._klippSlut = false;
        if (klipp != null || autoKlipp) { sattVolym(ljud, 0, 0); sattVolym(ljud, 1, KLIPP_IN); }   // klippet tonas in
        ljud.play().catch(() => {});
        uppdatera();
      }
    }
    function vaxla() {
      if (station) { if (stationLjud.paused) spelaStation(false); else stationLjud.pause(); return; }
      if (nu < 0 && delad >= 0) return spela(delad);   // kom via en delad länk: spela den låten
      if (nu < 0) {
        // börja med första demon: den spelas från vår server och startar direkt även på iPhone
        const demo = latar.findIndex((l, i) => !l.slappt && tillganglig(i) && !arKommande(l));   // radion börjar alltid med en vanlig demo
        return demo >= 0 ? spela(demo) : nasta(1);
      }
      if (arSpotify()) {
        if (!spCtrl) return spela(nu);
        spCtrl.togglePlay();
        if (spPaus) { clearTimeout(spTipsTimer); spTipsTimer = setTimeout(() => { if (spPaus) { visaSpTips(); } }, IOS ? 600 : 2000); }
        return;
      }
      if (!ljud.getAttribute("src")) return spela(nu);   // iPhone: spelaren användes av HitNet – ladda låten igen
      if (ljud.paused) { startaAnalys(); ljud.play(); } else ljud.pause();
    }
    // Kommande i radion: slumpas in efter 2–3 vanliga låtar (med jingel före), aldrig två i rad och inte samma som förra gången.
    // Bara när det finns jinglar och HitNet inte blandas in – annars spelas de bara när man väljer dem.
    let sedanKommande = 0, kommandeVarje = 2 + Math.floor(Math.random() * 2), senasteVanliga = -1, senasteKommande = -1;
    function raknaKommande(i) {
      if (arKommande(latar[i])) { sedanKommande = 0; kommandeVarje = 2 + Math.floor(Math.random() * 2); senasteKommande = i; }
      else { sedanKommande++; senasteVanliga = i; }
    }
    function nastaIndex(steg = 1, fran = nu) {
      // i bakgrunden: hoppa över Spotify-låtar som saknar egen fil (de kan inte starta där)
      const grund = j => tillganglig(j) && !((document.hidden || vanMixPa) && latar[j].slappt && !harFil(latar[j]));
      if (steg === 1 && kommandeIRadio() && !arKommande(latar[fran]) && sedanKommande >= kommandeVarje) {
        const k = latar.map((_, j) => j).filter(j => grund(j) && arKommande(latar[j]));
        const val = k.length > 1 ? k.filter(j => j !== senasteKommande) : k;
        if (val.length) return val[Math.floor(Math.random() * val.length)];
      }
      if (arKommande(latar[fran]) && senasteVanliga >= 0) fran = senasteVanliga;   // fortsätt där de vanliga låtarna var
      const vanlig = j => grund(j) && !arKommande(latar[j]);
      const ok = latar.some((_, j) => vanlig(j)) ? vanlig : j => tillganglig(j) && !arKommande(latar[j]);
      const n = latar.length, mojliga = latar.map((_, j) => j).filter(ok);
      if (!mojliga.length) return -1;
      let i = fran;
      for (let k = 0; k < n; k++) {
        i = blanda ? mojliga[Math.floor(Math.random() * mojliga.length)] : (i + steg + n) % n;
        if (ok(i) && (i !== nu || mojliga.length === 1)) return i;
      }
      return -1;
    }
    function nasta(steg = 1, fran = nu) {
      const i = nastaIndex(steg, fran);
      if (i < 0) { $("nuTitel").textContent = "Inga låtar att spela än"; return; }
      spela(i);
    }

    // --- Mix: de sista sekunderna tonas den spelande låten ut medan nästa tonas in ---
    const MIX = 5, KLIPP_IN = 1.5, KLIPP_UT = 3;   // sekunder
    let mixPa = true, mixar = false, mixTimer = null;
    try { mixPa = localStorage.getItem(C.ls + "mix") !== "av"; } catch {}
    function visaMixKnapp() { $("mixKnapp").classList.toggle("pa", mixPa); $("mixKnapp").setAttribute("aria-pressed", mixPa); $("mixKnapp").textContent = mixPa ? "⇄ Mix på" : "⇄ Mix av"; }
    $("mixKnapp").onclick = () => { mixPa = !mixPa; try { localStorage.setItem(C.ls + "mix", mixPa ? "pa" : "av"); } catch {} visaMixKnapp(); };
    visaMixKnapp(); visaVanMix();
    function avbrytMix() {
      clearTimeout(mixTimer); mixar = false;
      const o = annan(); if (!o.paused) o.pause();
      sattVolym(ljud, 1, 0); sattVolym(o, 1, 0);
    }
    function startaMix(i) {
      mixar = true; raknaKommande(i);
      const gammal = ljud, ny = annan(), l = latar[i];
      nu = i; raknadFor = -1; viaFil = !!l.slappt; ny._utTonad = false; ny._klippSlut = false; autoKlipp = false; klipp = typeof l.klipp === "number" ? l.klipp : null; klippLen = l.klippLangd || 30;
      sattVolym(ny, 0, 0);
      ny.src = C.bas + "musik/" + encodeURI(l.fil) + (klipp != null ? "#t=" + klipp : "");
      ny.play().catch(() => {});
      sattVolym(ny, 1, MIX); sattVolym(gammal, 0, MIX);
      ljud = ny; uppdatera();
      mixTimer = setTimeout(() => { gammal.pause(); sattVolym(gammal, 1, 0); mixar = false; }, MIX * 1000 + 300);
    }
    let mediaNyckel = "";
    function mediaInfo(titel, artist, bild, pa) {
      if (!("mediaSession" in navigator)) return;
      try {
        navigator.mediaSession.playbackState = pa ? "playing" : "paused";
        if (mediaNyckel === titel + bild) return; mediaNyckel = titel + bild;
        navigator.mediaSession.metadata = new MediaMetadata({ title: titel, artist, album: C.radio, artwork: [{ src: new URL(bild, location.href).href, sizes: "512x512" }] });
      } catch {}
    }
    function uppdatera() {
      const pa = spelar(), viaSpotify = !station && arSpotify();
      $("studio").classList.toggle("via-station", !!station); visaVanMix();
      if (station) {
        $("nuEtikett").textContent = !pa ? "LIVE – TRYCK PLAY" : pass ? `LIVE · ${station.namn.toUpperCase()} · SEN ${C.kortNamn.toUpperCase()}` : "LIVE · DIREKTSÄNDNING";
        $("nuTitel").textContent = stationTitel || station.namn; $("miniTitel").textContent = stationTitel ? `${station.namn} · ${stationTitel}` : station.namn; $("nuKredit").hidden = true;
        const bild = station.logga ? (/^https?:/.test(station.logga) ? station.logga : C.bas + "musik/" + encodeURI(station.logga)) : C.omslag;
        if (!$("studioBild").src.endsWith(bild)) { $("studioBild").src = bild; $("miniBild").src = bild; }
        for (const id of ["studioBild", "miniBild"]) $(id).classList.toggle("som-logga", !!station.logga);
        for (const id of ["spelaIkon", "miniIkon", "heroIkon"]) $(id).setAttribute("d", pa ? PAUS : PLAY);
        $("heroText").textContent = pa ? "Pausa radion" : "Starta radion";
        $("studio").classList.toggle("spelar", pa); $("studio").classList.remove("via-spotify");
        $("ladda").hidden = true;
        document.title = pa ? `▶︎ ${station.namn} – live` : SIDTITEL;
        mediaInfo(stationTitel || station.namn, station.namn, bild, pa);
        ritaLista(); return;
      }
      const l = latar[nu];
      $("nuEtikett").textContent = spelarJingel ? "🎺 SNART PÅ " + C.radio.toUpperCase() : viaSpotify ? "SPELAS VIA SPOTIFY"
        : vanMixPa && vanStation && l && typeof l.klipp !== "number" ? `NU SPELAS · SEN ${vanStation.namn.toUpperCase()}`
        : (l && !l.slappt && typeof l.klipp === "number") ? `${l.klippLangd || 30} S SMAKPROV` : "NU SPELAS";
      $("nuTitel").textContent = l ? l.titel : "Tryck play";
      $("nuKredit").hidden = !harKredit(l);
      if (l) { const bild = omslagFor(l); if (!$("studioBild").src.endsWith(bild)) { $("studioBild").src = bild; $("miniBild").src = bild; } }
      for (const id of ["studioBild", "miniBild"]) $(id).classList.remove("som-logga");
      $("miniTitel").textContent = l ? l.titel : "Tryck play för att starta";
      $("spelaIkon").setAttribute("d", pa ? PAUS : PLAY);
      $("miniIkon").setAttribute("d", pa ? PAUS : PLAY);
      $("heroIkon").setAttribute("d", pa ? PAUS : PLAY);
      $("heroText").textContent = pa ? "Pausa radion" : nu >= 0 ? "Fortsätt radion" : "Starta radion";
      $("studio").classList.toggle("spelar", pa);
      $("studio").classList.toggle("via-spotify", viaSpotify);
      $("ladda").hidden = !(l && l.ladda && l.fil && !l.saknas && (!arSmakprov(l) || L.kodHash || L.server));
      document.title = pa ? `▶︎ ${l.titel} – ${l._artist}` : SIDTITEL;
      if (l) mediaInfo(l.titel, l._artist, omslagFor(l), pa);
      ritaLista();
    }
    // --- Spektrumanalysator: lyssnar på demos via Web Audio. Spotify spelar i en skyddad ruta
    // som sidan inte får lyssna på, så då visas en lugn animation i Spotify-grönt. ---
    let ac = null, analys = null, fdata = null;
    // iPhone/iPad: Web Audio följer ljudlös-knappen. Be Safari behandla sidan som musik (iOS 16.4+);
    // på äldre iOS kopplas analysatorn bort så att ljudet alltid hörs.
    const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    // Safari på Mac: ljud som går genom Web Audio kan inte skickas med AirPlay – spela direkt där också
    const SAFARI = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
    const forstarkning = new Map();
    function sattVolym(el, v, sek) {
      const g = forstarkning.get(el); if (!g) return;
      const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t);
      sek ? g.gain.linearRampToValueAtTime(v, t + sek) : g.gain.setValueAtTime(v, t);
    }
    // iPhone kräver att varje ljudelement startas en gång i ett tryck – "lås upp" den andra spelaren direkt
    let upplast = false;
    function lasUpp() {
      if (upplast || PEKPLATTA) return;   // iPhone mixar inte, så där behövs ingen andra spelare
      if (!ljud.src) return; upplast = true;
      lasUppEl(annan(), ljud.src, false);
    }
    // "Lås upp" en spelare i ett tryck: starta och pausa direkt (iPhone ignorerar ibland muted – då får inget höras)
    // HitNet-spelaren: iPhone godkänner den först när den faktiskt har börjat spela – pausa först då
    function lasUppStation() {
      if (samSpelare || !stationLjud.paused || station) return;
      stationLjud.muted = true; stationLjud.src = vanStation.stream;
      const klar = () => { if (!station) { stationLjud.pause(); stationLjud.removeAttribute("src"); stationLjud.load(); } stationLjud.muted = false; };
      stationLjud.play().then(klar).catch(() => { stationLjud.muted = false; upplastStation = false; });   // försök igen vid nästa tryck
    }
    function lasUppEl(el, src, rensa) {
      if (!el.paused) return;
      el.muted = true; el.src = src;
      const lofte = el.play(); el.pause(); if (lofte) lofte.catch(() => {});
      el.muted = false;
      if (rensa) { el.removeAttribute("src"); el.load(); }
    }
    // --- Nivåanpassning: HitNets ljudnivå mäts när den spelas; våra låtar justeras långsamt mot samma nivå ---
    const STANDARDNIVA = -14;   // dB (RMS) – typisk radionivå, används tills HitNet har mätts
    let lyft = null, egenMatare = null, stMatare = null, egenSnitt = null, matTick = 0;
    let hitnetNiva = null; try { const n = parseFloat(localStorage.getItem(C.ls + "hitnet-niva")); if (n < 0 && n > -40) hitnetNiva = n; } catch {}
    function stationMatare() { if (!stMatare) { stMatare = ac.createAnalyser(); stMatare.fftSize = 2048; } return stMatare; }
    const buf = new Float32Array(2048);
    function rmsDb(m) { m.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; return 10 * Math.log10(s / buf.length + 1e-12); }
    setInterval(() => {
      if (!ac || ac.state !== "running") return;
      if (station && stationLjud._via && stMatare && !stationLjud.paused && !stationLjud._tonar) {
        const db = rmsDb(stMatare); if (db < -50) return;
        hitnetNiva = hitnetNiva == null ? db : hitnetNiva * 0.97 + db * 0.03;
        if (++matTick % 20 === 0) try { localStorage.setItem(C.ls + "hitnet-niva", hitnetNiva.toFixed(1)); } catch {}
      } else if (!station && lyft && egenMatare && nu >= 0 && !arSpotify() && !ljud.paused) {
        const db = rmsDb(egenMatare); if (db < -45) return;   // tyst parti: rör inte nivån
        egenSnitt = egenSnitt == null ? db : egenSnitt * 0.95 + db * 0.05;
        const fel = (hitnetNiva ?? STANDARDNIVA) - egenSnitt;
        if (Math.abs(fel) < 1.5) return;
        const steg = Math.max(-0.3, Math.min(0.3, fel * 0.1));
        const ny = Math.max(0.5, Math.min(1.4, lyft.gain.value * Math.pow(10, steg / 20)));
        lyft.gain.setTargetAtTime(ny, ac.currentTime, 1.5); egenSnitt += steg;
      }
    }, 500);
    function startaAnalys() {
      lasUpp();
      if (navigator.audioSession) { try { navigator.audioSession.type = "playback"; } catch {} }
      // iPhone/iPad: spela utan Web Audio. Annars tystnar musiken när skärmen låses eller man byter app,
      // och volymen följer ljudlös-knappen. Spektrumet visar då en animation i stället.
      if (IOS || SAFARI) return;
      if (!ac) {
        try {
          ac = new (window.AudioContext || window.webkitAudioContext)();
          analys = ac.createAnalyser(); analys.fftSize = 512; analys.smoothingTimeConstant = 0.78;
          // Ingen kompressor: låtarna spelas som de är mastrade. Bara en långsam nivåjustering mot HitNet
          // och en begränsare som skydd mot klippning om en svag låt lyfts.
          lyft = ac.createGain(); lyft.gain.value = 1;
          egenMatare = ac.createAnalyser(); egenMatare.fftSize = 2048; lyft.connect(egenMatare);
          const begr = ac.createDynamicsCompressor();
          begr.threshold.value = -1; begr.knee.value = 0; begr.ratio.value = 20; begr.attack.value = 0.001; begr.release.value = 0.1;
          const komp = lyft; lyft.connect(begr); begr.connect(analys);
          for (const el of spelareEl) {   // varje spelare får en egen volym (för mixen)
            const g = ac.createGain(); ac.createMediaElementSource(el).connect(g); g.connect(komp); forstarkning.set(el, g);
          }
          huvud = ac.createGain(); huvud.gain.value = vol; analys.connect(huvud); huvud.connect(ac.destination);
          for (const el of spelareEl) el.volume = 1;
          fdata = new Uint8Array(analys.frequencyBinCount);
        } catch (e) { ac = null; analys = null; }
      }
      if (ac && ac.state !== "running") ac.resume().catch(() => {});
    }
    (() => {
      const cv = $("spektrum"), cx = cv.getContext("2d"), N = 32, h = new Array(N).fill(0);
      const lugn = matchMedia("(prefers-reduced-motion: reduce)").matches;
      // logaritmisk fördelning av frekvensbanden (ca 40 Hz – 14 kHz)
      const band = k => Math.round(2 * Math.pow(160 / 2, k / N));
      function ram(t) {
        const dpr = window.devicePixelRatio || 1, B = cv.clientWidth, H = cv.clientHeight;
        if (cv.width !== B * dpr) { cv.width = B * dpr; cv.height = H * dpr; }
        cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, B, H);
        const demoSpelar = analys && ac && ac.state === "running" && (station ? stationLjud._via && !stationLjud.paused : !arSpotify() && nu >= 0 && !ljud.paused);
        const viaSp = station ? !stationLjud.paused && !demoSpelar : arSpotify() ? spelar() : (nu >= 0 && !ljud.paused && !demoSpelar);   // animation när analys saknas
        if (demoSpelar) analys.getByteFrequencyData(fdata);
        const farg = cx.createLinearGradient(0, H, 0, 0);
        if (arSpotify()) { farg.addColorStop(0, "#0f7a3a"); farg.addColorStop(1, "#1ed760"); }
        else { farg.addColorStop(0, C.farg[0]); farg.addColorStop(.6, C.farg[1]); farg.addColorStop(1, C.farg[2]); }
        cx.fillStyle = farg;
        const gap = 2, w = (B - gap * (N - 1)) / N;
        for (let k = 0; k < N; k++) {
          let mal = 0.04;
          if (demoSpelar) {
            let max = 0; for (let j = band(k); j <= Math.max(band(k), band(k + 1) - 1); j++) max = Math.max(max, fdata[j]);
            mal = Math.max(0.04, Math.pow(max / 255, 1.4));
          } else if (viaSp && !lugn) {
            mal = 0.18 + 0.22 * Math.abs(Math.sin(t / 380 + k * 0.55) * Math.cos(t / 610 - k * 0.3));
          }
          h[k] += (mal - h[k]) * (mal > h[k] ? 0.55 : 0.12);
          const bh = Math.max(2, h[k] * H);
          cx.beginPath(); cx.roundRect ? cx.roundRect(k * (w + gap), H - bh, w, bh, 2) : cx.rect(k * (w + gap), H - bh, w, bh); cx.fill();
        }
        requestAnimationFrame(ram);
      }
      requestAnimationFrame(ram);
    })();

    const tid = s => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00";
    function visaTid(pos, lang) {
      const p = lang ? pos / lang * 100 : 0;
      $("sok").value = p; $("miniFramsteg").style.width = p + "%";
      $("tidNu").textContent = tid(pos); $("tidTot").textContent = tid(lang);
    }
    const paAktiv = fn => e => { if (e.target === ljud) fn(e); };   // bara den spelare som är "på" räknas
    for (const el of spelareEl) {
      el.addEventListener("loadedmetadata", paAktiv(() => {
        if (station || spelarJingel) return;
        if (autoKlipp && klipp == null && isFinite(ljud.duration)) { klipp = Math.round(Math.max(0, Math.min(ljud.duration * 0.3, ljud.duration - 30))); ljud.currentTime = klipp; return; }
        if (klipp != null && Math.abs(ljud.currentTime - klipp) > 1) ljud.currentTime = klipp; }));
      el.addEventListener("timeupdate", paAktiv(() => {
        if (spelarJingel) return visaTid(ljud.currentTime, ljud.duration);
        if (arSpotify() || station) return;
        const slut = klipp != null ? klipp + klippLen : ljud.duration;
        if (klipp != null) {
          const rel = Math.max(0, ljud.currentTime - klipp); visaTid(rel, klippLen); kollaRakna(rel >= klippLen - 1 ? Math.max(30, rel) : rel);
          // klippet tonas ut de sista sekunderna (mixen sköter övergången själv när den är på)
          if (!mixar && rel >= klippLen - KLIPP_UT && !ljud._utTonad && !ljud.paused) { ljud._utTonad = true; sattVolym(ljud, 0, Math.max(0.2, klippLen - rel)); }
          else if (ljud._utTonad && rel < klippLen - KLIPP_UT - 0.5) { ljud._utTonad = false; sattVolym(ljud, 1, 0.3); }   // spolat tillbaka
        }
        else { visaTid(ljud.currentTime, ljud.duration); kollaRakna(ljud.currentTime); }
        // mixa in nästa demo de sista sekunderna (kräver Web Audio; Spotify-låtar kan inte mixas)
        if (mixPa && !vanMixPa && !mixar && forstarkning.size && isFinite(slut) && slut - ljud.currentTime <= MIX && !ljud.paused) {
          const n = nastaIndex(1);
          if (n >= 0 && n !== nu && !(arKommande(latar[n]) && JINGLAR.length) && (!latar[n].slappt || (document.hidden && harFil(latar[n])))) return startaMix(n);
        }
        if (klipp != null && ljud.currentTime >= klipp + klippLen && !mixar && !ljud._klippSlut) {   // klippet slut: nästa låt
          // iPhone med låst skärm: pausa inte först – då tappar sidan ljudet och får inte starta igen förrän man låser upp
          ljud._klippSlut = true; if (!(PEKPLATTA && document.hidden)) ljud.pause(); latSlut();
        }
      }));
      // aldrig två demos samtidigt (utom under mixens övertoning och den tysta upplåsningen på iPhone)
      el.addEventListener("play", () => {
        if (el.paused) return;   // upplåsning som redan pausats
        const o = el === spelareEl[0] ? spelareEl[1] : spelareEl[0];
        if (!mixar && !el.muted && !o.muted && !o.paused) o.pause();
        if (!el.muted) sagTillAndraFlikar();
      });
      el.addEventListener("play", paAktiv(() => {   // vår spelare startar: se till att inget annat låter samtidigt
        if (ljud.paused) return uppdatera();
        if (spCtrl && !spPaus) spCtrl.pause();
        if (!samSpelare && !station && !stationLjud.paused && !stationLjud.muted) stationLjud.pause();
        uppdatera();
      }));
      el.addEventListener("pause", paAktiv(uppdatera));
      el.addEventListener("ended", paAktiv(() => { if (spelarJingel) return jingelKlar(); if (!mixar && !station) latSlut(); }));   // radion rullar vidare
      el.addEventListener("error", paAktiv(() => { if (spelarJingel) return jingelKlar(); if (!station && nu >= 0 && !arSpotify() && ljud.getAttribute("src")) { latar[nu].saknas = true; nasta(1); } }));
    }
    $("sok").addEventListener("input", e => {
      if (arSpotify()) { if (spCtrl && spLang) spCtrl.seek(e.target.value / 100 * spLang); }
      else if (klipp != null) ljud.currentTime = klipp + e.target.value / 100 * klippLen;
      else if (ljud.duration) ljud.currentTime = e.target.value / 100 * ljud.duration;
    });

    $("spela").onclick = vaxla; $("miniSpela").onclick = vaxla; $("heroSpela").onclick = () => { const startar = !spelar(); vaxla(); if (startar) $("radio").scrollIntoView({ behavior: "smooth" }); };
    const tillbaka = steg => () => { if (station) { valjStation(null, false, true); return vaxla(); } nasta(steg); };
    // tillbaka till sidan (t.ex. efter låst skärm): väck ljudmotorn igen
    document.addEventListener("visibilitychange", () => { if (!document.hidden && ac && ac.state !== "running") ac.resume().catch(() => {}); });
    // Låsskärm, hörlurar och bilens knappar (Media Session)
    if ("mediaSession" in navigator) {
      const ms = navigator.mediaSession, h = (typ, fn) => { try { ms.setActionHandler(typ, fn); } catch {} };
      h("play", () => { if (!spelar()) vaxla(); });
      h("pause", () => { if (spelar()) vaxla(); });
      h("nexttrack", () => tillbaka(1)());
      h("previoustrack", () => tillbaka(-1)());
    }
    // iPhone: med vän-mixen påslagen från ett tidigare besök måste stationens spelare låsas upp i första trycket
    document.addEventListener("click", e => {
      if (!vanMixPa || upplastStation || station || !vanStation || !e.target.closest(".studio, .minispelare, #heroSpela, .spar")) return;
      upplastStation = true; lasUppStation();
    }, true);
    $("nasta").onclick = tillbaka(1); $("miniNasta").onclick = tillbaka(1); $("forra").onclick = tillbaka(-1);
    $("blanda").onclick = e => { blanda = !blanda; e.currentTarget.classList.toggle("pa", blanda); };
    $("ladda").onclick = () => nu >= 0 ? laddaNer(nu) : null;

    // --- Nedladdning bakom "gilla"-grind ---
    // Obs: sidan kan inte kontrollera att man faktiskt följer/gillar – den litar på besökaren.
    const kravs = [
      L.spotify  && { id: "spotify",  text: "Följ oss på Spotify",  url: L.spotify,  klass: "spotify" },
      L.facebook && { id: "facebook", text: "Gilla oss på Facebook", url: L.facebook, klass: "fb" },
      L.instagram && { id: "instagram", text: "Följ oss på Instagram", url: L.instagram, klass: "ig" }
    ].filter(Boolean);
    const las = k => { try { return localStorage.getItem(C.ls + "" + k) === "1"; } catch { return false; } };
    const spara = k => { try { localStorage.setItem(C.ls + "" + k, "1"); } catch {} };

    // --- Efter 3 lyssnade låtar: be om följ/gilla (räknas i besökarens webbläsare, inga IP-adresser) ---
    // En låt räknas efter 30 sekunders lyssning. Rutan visas efter 3 låtar och, om man inte följt, en gång till efter 10.
    const lasTal = k => { try { return +localStorage.getItem(C.ls + "" + k) || 0; } catch { return 0; } };
    const sparaTal = (k, v) => { try { localStorage.setItem(C.ls + "" + k, String(v)); } catch {} };
    raknaLat = () => {
      const antal = lasTal("lyssnade") + 1, visad = lasTal("folj-visad");
      sparaTal("lyssnade", antal);
      if (!kravs.length || kravs.every(k => las(k.id))) return;
      if ((antal >= 3 && visad === 0) || (antal >= 10 && visad === 1)) {
        sparaTal("folj-visad", visad + 1);
        ritaFolj(); $("folj").showModal();
      }
    };
    function ritaFolj() {
      const klara = kravs.every(k => las(k.id));
      $("foljSteg").innerHTML = klara
        ? `<p style="color:var(--guld-ljus);font-size:1.2rem;margin:0">Tack för stödet! 💛</p>`
        : kravs.map(k => `<a class="knapp ${k.klass}${las(k.id) ? " klar" : ""}" href="${esc(k.url)}" target="_blank" rel="noopener" data-krav="${k.id}">${k.text}</a>`).join("");
      if (klara) setTimeout(() => $("folj").open && $("folj").close(), 1800);
    }
    $("foljSteg").addEventListener("click", e => { const k = e.target.closest("[data-krav]"); if (k) { spara(k.dataset.krav); setTimeout(ritaFolj, 300); } });
    $("foljStang").onclick = () => $("folj").close();
    $("folj").addEventListener("click", e => { if (e.target === $("folj")) $("folj").close(); });
    let vantar = null;

    // Smakprov (demo med 30 s klipp) laddas bara ner med kod. Koden jämförs som SHA-256.
    const arSmakprov = l => l && !l.slappt && typeof l.klipp === "number";
    const sha256 = async t => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, "0")).join("");
    const kodOk = () => { try { return !!L.kodHash && localStorage.getItem(C.ls + "kod") === L.kodHash; } catch { return false; } };
    let kodFor = null;
    // Med server (L.server): riktiga engångskoder – servern kontrollerar koden, skickar filen och spärrar koden.
    const serverUrl = L.server ? L.server.replace(/\/?$/, "/") : "";
    async function laddaViaServer(l, kod) {
      const knapp = $("kodForm").querySelector("button"); knapp.disabled = true; knapp.textContent = "Kontrollerar…";
      try {
        const namn = `${l._artist} - ${l.titel}.mp3`;
        const r = await fetch(serverUrl + "ladda.php", { method: "POST", body: new URLSearchParams({ fil: l.fil, kod, namn }) });
        if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.fel || "Det gick inte att ladda ner just nu"); }
        const url = URL.createObjectURL(await r.blob());
        const a = document.createElement("a"); a.href = url; a.download = namn; document.body.appendChild(a); a.click(); a.remove();
        rakna("Nedladdad", l.titel + " (kod)");
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        $("kodRuta").close();
      } catch (e) {
        $("kodFel").textContent = e.message; $("kodFel").hidden = false; $("kodInput").select();
      } finally { knapp.disabled = false; knapp.textContent = "⬇ Ladda ner"; }
    }
    $("kodForm").addEventListener("submit", async e => {
      e.preventDefault();
      if (serverUrl) return laddaViaServer(kodFor, $("kodInput").value.trim());
      $("kodFel").textContent = "Fel kod – försök igen.";
      const h = await sha256($("kodInput").value.trim().toLowerCase());
      if (h === L.kodHash) { try { localStorage.setItem(C.ls + "kod", h); } catch {} $("kodRuta").close(); starta(kodFor); }
      else { $("kodFel").hidden = false; $("kodInput").select(); }
    });
    $("kodStang").onclick = () => $("kodRuta").close();

    function laddaNer(i) {
      const l = latar[i];
      if (!l || !l.ladda || !l.fil || l.saknas) return;
      if (arSmakprov(l)) {
        if (!L.kodHash && !serverUrl) return;
        if (!serverUrl && kodOk()) return starta(l);
        kodFor = l; $("kodInput").value = ""; $("kodFel").hidden = true; $("kodRuta").showModal(); $("kodInput").focus();
        return;
      }
      if (kravs.every(k => las(k.id))) return starta(l);
      vantar = l; ritaGrind(); $("grind").showModal();
    }
    function starta(l) {
      const a = document.createElement("a");
      a.href = C.bas + "musik/" + encodeURI(l.fil);
      a.download = `${l._artist} - ${l.titel}.mp3`;
      document.body.appendChild(a); a.click(); a.remove();
      rakna("Nedladdad", l.titel);
    }
    function ritaGrind() {
      const klara = kravs.every(k => las(k.id));
      $("grindSteg").innerHTML = kravs.map(k =>
        `<a class="knapp ${k.klass}${las(k.id) ? " klar" : ""}" href="${esc(k.url)}" target="_blank" rel="noopener" data-krav="${k.id}">${k.text}</a>`
      ).join("") + `<button class="knapp" type="button" id="grindLadda" aria-disabled="${!klara}">⬇ Ladda ner ${vantar ? esc(vantar.titel) : ""}</button>`;
    }
    $("grindSteg").addEventListener("click", e => {
      const k = e.target.closest("[data-krav]");
      if (k) { spara(k.dataset.krav); setTimeout(ritaGrind, 300); }
      if (e.target.closest("#grindLadda") && kravs.every(k => las(k.id))) { $("grind").close(); starta(vantar); }
    });
    $("grindStang").onclick = () => $("grind").close();

    // --- Spotify & kanaler ---
    const artistEmbed = spotifyEmbed(L.spotify);
    $("spotifyRam").innerHTML = artistEmbed
      ? `<div class="spotify-ram"><iframe src="${artistEmbed}" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" title="${esc(C.namn)} på Spotify"></iframe></div>`
      : C.dj ? "" : `<div class="tomt">Spotify-spelaren visas här när Spotify-länken är inlagd i admin.</div>`;
    if (C.dj && !artistEmbed) $("spotify").hidden = true;
    const kanaler = [
      ["spotify", "Spotify", "spotify"], ["facebook", "Facebook", "fb"],
      ["instagram", "Instagram", "ig"], ["soundcloud", "SoundCloud", "sc"], ["youtube", "YouTube", "kontur"]
    ].filter(([k]) => L[k]);
    $("kanalKnappar").innerHTML = kanaler.map(([k, n, c]) => `<a class="knapp ${c}" href="${esc(L[k])}" target="_blank" rel="noopener">${n}</a>`).join("");
    $("sociala").innerHTML = kanaler.map(([k, n]) => `<a href="${esc(L[k])}" target="_blank" rel="noopener">${n}</a>`).join("");
    $("mejl").innerHTML = L.mejl
      ? `<div class="knappar"><a class="knapp" href="mailto:${esc(L.mejl)}">Skicka ett mejl</a></div><div class="mejltext">${esc(L.mejl)}</div>`
      : "";

    // --- Vänner & projekt (under logon) ---
    const vanner = (C.vanner ? C.vanner(DATA.vanner || []) : (DATA.vanner || [])).filter(v => v.namn);
    if (vanner.length) {
      const logga = v => !v.logga ? "" : /^https?:/.test(v.logga) ? v.logga : C.bas + "musik/" + encodeURI(v.logga);
      $("vannerRad").innerHTML = vanner.map(v => {
        const inner = v.logga ? `<img src="${esc(logga(v))}" alt="${esc(v.namn)}" loading="lazy">` : `<span>${esc(v.namn)}</span>`;
        return v.lank ? `<a class="van" href="${esc(v.lank)}" target="_blank" rel="noopener" title="${esc(v.namn)}">${inner}</a>` : `<span class="van" title="${esc(v.namn)}">${inner}</span>`;
      }).join("");
      $("vanner").hidden = false;
    }

    // --- Senaste nytt: Facebook-flöde och Instagram ---
    // Facebooks inbäddade flöde blockeras ofta (spårningsskydd/kakor) och blir en tom vit ruta – visa ett eget kort i stället
    if (L.facebook) {
      const namn = (L.facebook.match(/facebook\.com\/([^/?#]+)/) || [])[1] || "facebook";
      $("fbFlode").innerHTML = `<div class="ig-kort fb-kort"><img src="${C.omslag}" alt=""><b style="font-family:Oswald,sans-serif;text-transform:uppercase;letter-spacing:.1em;color:var(--guld-ljus)">facebook.com/${esc(namn)}</b><p style="color:var(--dampad)">Nyheter, spelningar och bilder – gilla sidan så missar du inget.</p><a class="knapp fb" href="${esc(L.facebook)}" target="_blank" rel="noopener">Gilla oss på Facebook</a></div>`;
    }
    if (L.youtube) {
      const kanal = (L.youtube.match(/youtube\.com\/(@[^/?#]+)/) || [])[1] || "YouTube";
      $("fbFlode").insertAdjacentHTML("beforeend", `<div class="ig-kort yt-kort"><img src="${C.omslag}" alt=""><b style="font-family:Oswald,sans-serif;text-transform:uppercase;letter-spacing:.1em;color:var(--guld-ljus)">${esc(kanal)}</b><p style="color:var(--dampad)">Videor, klipp och hela låtar – prenumerera!</p><a class="knapp yt" href="${esc(L.youtube)}" target="_blank" rel="noopener">Prenumerera på YouTube</a></div>`);
    }
    if (L.instagramWidget) {
      // Inbäddningskod från en Instagram-flödestjänst (t.ex. Behold), inlagd i admin
      $("igFlode").innerHTML = L.instagramWidget;
      $("igFlode").querySelectorAll("script").forEach(gammal => {
        const ny = document.createElement("script"); [...gammal.attributes].forEach(a => ny.setAttribute(a.name, a.value));
        ny.textContent = gammal.textContent; gammal.replaceWith(ny);
      });
    } else if (L.instagram) {
      $("igFlode").innerHTML = `<div class="ig-kort"><img src="${C.omslag}" alt=""><b style="font-family:Oswald,sans-serif;text-transform:uppercase;letter-spacing:.1em;color:var(--guld-ljus)">@${esc((L.instagram.match(/instagram\.com\/([^/?#]+)/) || [])[1] || "instagram")}</b><p style="color:var(--dampad)">Bilder och klipp från studion och festerna.</p><a class="knapp ig" href="${esc(L.instagram)}" target="_blank" rel="noopener">Följ oss på Instagram</a></div>`;
    }
    if (L.soundcloud) {
      const sc = "https://w.soundcloud.com/player/?" + new URLSearchParams({
        url: L.soundcloud, color: C.farg[1], auto_play: "false", hide_related: "true", show_comments: "false", show_user: "true", show_reposts: "false", visual: "false"
      });
      $("scFlode").innerHTML = `<iframe src="${sc}" loading="lazy" allow="autoplay" title="${esc(C.namn)} på SoundCloud"></iframe>`;
    }
    if (!L.facebook && !L.instagram && !L.soundcloud) $("socialt").hidden = true;

    // --- Övrigt ---
    $("ar").textContent = new Date().getFullYear();
    const visare = $("visare");
    document.querySelectorAll(".galleri img").forEach(img => img.addEventListener("click", () => {
      visare.querySelector("img").src = img.src; visare.showModal();
    }));
    visare.addEventListener("click", () => visare.close());

    // --- Dela: telefonens delningsmeny, annars en ruta med länkar ---
    const latLank = l => (C.lankBas || location.origin + location.pathname) + (l ? "#lat-" + l._slug : "");
    const navEl = document.querySelector("nav");
    const kollaNav = () => navEl.classList.toggle("skrollad", scrollY > 40);
    addEventListener("scroll", kollaNav, { passive: true }); kollaNav();
    $("qrOppna").onclick = () => { rakna("Delad", "QR-rutan"); $("qrRuta").showModal(); };
    $("qrKryss").onclick = () => $("qrRuta").close();
    $("qrRuta").addEventListener("click", e => { if (e.target === $("qrRuta")) $("qrRuta").close(); });   // klick utanför stänger
    $("delaSidan").onclick = () => { $("qrRuta").close(); dela(null); };
    async function dela(l) {
      rakna("Delad", l ? l.titel : "Sidan");
      const url = latLank(l);
      const titel = l ? `${l.titel} – ${l._artist}` : C.namn;
      const text = l ? (l.slappt ? `Lyssna på ${l.titel} med ${l._artist}!` : `Lyssna på ${l.titel} – direkt från studion!`) : C.delaText;
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        try { await navigator.share({ title: titel, text, url }); return; } catch (e) { if (e.name === "AbortError") return; }
      }
      $("delaTitel").textContent = l ? l.titel : C.namn;
      $("delaLank").value = url;
      $("delaFb").href = "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url);
      $("delaWa").href = "https://wa.me/?text=" + encodeURIComponent(text + " " + url);
      $("delaX").href = "https://twitter.com/intent/tweet?text=" + encodeURIComponent(text) + "&url=" + encodeURIComponent(url);
      $("delaMejl").href = "mailto:?subject=" + encodeURIComponent(titel) + "&body=" + encodeURIComponent(text + "\n\n" + url);
      $("delaKopiera").textContent = "🔗 Kopiera länk";
      $("delaRuta").showModal();
    }
    $("delaKopiera").onclick = async () => {
      try { await navigator.clipboard.writeText($("delaLank").value); $("delaKopiera").textContent = "✓ Kopierad!"; }
      catch { $("delaLank").select(); }
    };
    $("delaStang").onclick = () => $("delaRuta").close();
    $("delaRuta").addEventListener("click", e => { if (e.target === $("delaRuta")) $("delaRuta").close(); });
    $("delaNu").onclick = () => dela(latar[nu]);

    ritaLista();

    // Kom man via en delad länk (#lat-…): scrolla till låten, markera den och visa den i spelaren
    function visaLat(slug) {
      const i = latar.findIndex(l => "lat-" + l._slug === slug); if (i < 0) return;
      delad = i; const l = latar[i];
      if (nu < 0) {
        $("nuTitel").textContent = l.titel; $("nuEtikett").textContent = "TRYCK PLAY FÖR ATT LYSSNA";
        $("studioBild").src = omslagFor(l); $("miniBild").src = omslagFor(l); $("miniTitel").textContent = l.titel;
      }
      ritaLista();
      setTimeout(() => document.querySelector(".spar.delad")?.scrollIntoView({ behavior: "smooth", block: "center" }), 400);
    }
    C.visaLat = visaLat;
    if (location.hash.startsWith("#lat-")) visaLat(location.hash.slice(1));
  }
})();
