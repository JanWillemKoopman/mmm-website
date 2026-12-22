"use strict";
const $ = (id) => document.getElementById(id);
const DAG = 86400000;
const MND = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const ZEKER = { bevestigd: "staat op de pagina of in de voorwaarden", gemeten: "doorgegeven door het advertentieplatform", gezien: "eerste of laatste keer dat wij het zagen" };
let D = null, tab = "overzicht";
const stand = { dagen: 180, adMerk: "", adActief: true, adZoek: "", adSort: "nieuw", adMax: 24, pgMerk: "", pgWat: "", prMerk: "" };

/* Alle tekst gaat via textContent: verzamelde pagina's en advertenties zijn onbetrouwbare invoer. */
function el(tag, eig = {}, ...kind) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(eig)) {
    if (v == null || v === false) continue;
    if (k === "op") for (const [e, f] of Object.entries(v)) n.addEventListener(e, f);
    else if (k === "stijl") Object.assign(n.style, v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kind.flat(3)) if (c != null && c !== false) n.append(c);
  return n;
}
const link = (url, tekst) => /^https:\/\//.test(url || "") ? el("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, tekst) : el("span", {}, tekst);
const naam = (id) => (D.merken.find((m) => m.id === id) || {}).naam || id;
const ms = (d) => Date.parse(d + "T00:00:00Z");
const datum = (d, jaar) => { if (!d) return "onbekend"; const x = new Date(ms(d)); return `${x.getUTCDate()} ${MND[x.getUTCMonth()]}${jaar || d.slice(0, 4) !== D.meetdag.slice(0, 4) ? " " + x.getUTCFullYear() : ""}`; };
const getal = (n) => n == null ? "–" : Number(n).toLocaleString("nl-NL");
const euro = (n) => "€ " + Number(n).toLocaleString("nl-NL", { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
const pad = (u) => { try { const x = new URL(u); return decodeURIComponent(x.pathname) || "/"; } catch { return u; } };
const loopt = (c) => (!c.start || c.start <= D.meetdag) && (!c.eind || c.eind >= D.meetdag) && c.laatste_analyse === laatsteAnalyse();
const laatsteAnalyse = () => Math.max(...D.analyses.map((a) => a.id));

function tip(e, regels) {
  const t = $("tip"); t.replaceChildren(el("strong", {}, regels[0]), ...regels.slice(1).filter(Boolean).map((r) => el("div", {}, r)));
  t.hidden = false;
  const b = e.currentTarget.getBoundingClientRect(), x = e.clientX || b.left + 12, y = e.clientY || b.bottom;
  t.style.left = Math.max(8, Math.min(x + 12, innerWidth - t.offsetWidth - 8)) + "px";
  t.style.top = (y + 16 + t.offsetHeight > innerHeight ? y - t.offsetHeight - 12 : y + 16) + "px";
}
const tipUit = () => { $("tip").hidden = true; };
const metTip = (regels) => ({ pointermove: (e) => tip(e, regels), pointerleave: tipUit, focus: (e) => tip(e, regels), blur: tipUit });

const sectie = (titel, uitleg, ...rest) => el("section", {}, el("h2", {}, titel), uitleg && el("p", { class: "uitleg" }, uitleg), rest);
const bewijs = (b) => b && b.length ? el("p", { class: "bewijs" }, "Bewijs:", b.map((x) => link(x.url, x.label))) : null;
const keuze = (opties, huidig, zet) => el("div", { class: "keuze", role: "group" }, opties.map(([w, t]) =>
  el("button", { type: "button", "aria-pressed": String(w === huidig), op: { click: () => { zet(w); teken(); } } }, t)));
function merkKeuze(huidig, zet, ids) {
  const s = el("select", { "aria-label": "Merk", op: { change: (e) => { zet(e.target.value); teken(); } } }, el("option", { value: "" }, "Alle merken"),
    D.merken.filter((m) => !ids || ids.has(m.id)).map((m) => el("option", { value: m.id }, m.naam)));
  s.value = huidig; return s;
}
function tabel(koppen, rijen) {
  return el("div", { class: "scroll" }, el("table", {}, el("thead", {}, el("tr", {}, koppen.map(([t, k]) => el("th", { class: k, scope: "col" }, t)))),
    el("tbody", {}, rijen.map((r) => el("tr", {}, r.map((c, i) => el("td", { class: koppen[i][1] }, c)))))));
}

function tijdlijn(camps, dagen) {
  const nu = ms(D.meetdag), van = nu - dagen * DAG, tot = nu + Math.max(21, dagen * .2) * DAG, pct = (t) => (t - van) / (tot - van) * 100;
  const maanden = [];
  for (let d = new Date(van), m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)); m < tot; m = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1))) maanden.push(m);
  const zicht = camps.filter((c) => (!c.eind || ms(c.eind) >= van) && (!c.start || ms(c.start) <= tot));
  if (!zicht.length) return el("p", { class: "leeg" }, "Geen campagnes in deze periode.");
  const as = el("div", { class: "tijd-as", "aria-hidden": "true" }, maanden.map((m) => pct(+m) < 96 && el("span", { stijl: { left: pct(+m) + "%" } }, MND[m.getUTCMonth()])));
  const groepen = D.merken.map((m) => [m, zicht.filter((c) => c.merk === m.id)]).filter(([, l]) => l.length).map(([m, l]) => [
    el("p", { class: "tijd-merk" }, m.naam),
    l.map((c) => {
      const actief = loopt(c), eindeOnbekend = !c.eind;
      const e = c.eind ? Math.min(100, pct(ms(c.eind) + DAG)) : Math.min(100, pct(nu) + 6);
      // Onbekende start: alleen een korte vervaagde aanloop, zodat de balk geen looptijd suggereert.
      const s = c.start ? Math.max(0, pct(ms(c.start))) : Math.max(0, Math.min(pct(nu), e) - 8);
      const uitleg = [c.naam, `Start: ${datum(c.start)}${c.start_zekerheid ? ` (${c.start_zekerheid})` : ""}`, `Einde: ${datum(c.eind)}${c.eind_zekerheid ? ` (${c.eind_zekerheid})` : ""}`, c.korting, (c.kanalen || []).join(", ")];
      return el("div", { class: "rij" }, el("div", { class: "rij-naam" }, c.naam), el("div", { class: "baan" },
        maanden.map((m) => el("i", { stijl: { left: pct(+m) + "%" } })), el("i", { class: "nu", stijl: { left: pct(nu) + "%" } }),
        el("button", { type: "button", class: `balk${actief ? "" : " voorbij"}${eindeOnbekend ? " open" : ""}${!c.start ? " vaag" : ""}`, "aria-label": uitleg.filter(Boolean).join(". "),
          stijl: { left: s + "%", width: Math.max(e - s, .5) + "%" }, op: metTip(uitleg) })));
    })]);
  return el("div", { class: "tijd" }, as, groepen, el("p", { class: "legenda" }, el("span", {}, "Loopt nu"), el("span", { class: "l-voorbij" }, "Voorbij"), el("span", { class: "l-open" }, "Begin- of einddatum onbekend")));
}

/* Producten waarvan de winkel zelf de oude prijs en de einddatum noemt, gegroepeerd per einddatum. */
function kortingen() {
  const l = D.prijzen.filter((p) => p.was && p.geldig_tot);
  if (!l.length) return null;
  const pct = (p) => Math.round((1 - p.prijs / p.was) * 100), groepen = {};
  for (const p of l) (groepen[p.merk + "|" + p.geldig_tot] ||= []).push(p);
  const rijen = Object.entries(groepen).map(([k, v]) => [...k.split("|"), v.sort((a, b) => pct(b) - pct(a))]).sort((a, b) => a[1].localeCompare(b[1]));
  return sectie("Hoelang kortingen nog lopen", "Deze winkels zetten zelf de einddatum van de korting op de productpagina.", el("div", { class: "kaart" }, tabel([["Loopt tot en met", "kort"], ["Winkel", "kort"], ["Korting", "kort"], ["Producten"]],
    rijen.map(([m, d, v]) => { const a = pct(v[0]), b = pct(v[v.length - 1]); return [datum(d, true), naam(m), a === b ? `${a}%` : `${b} tot ${a}%`,
      el("details", {}, el("summary", {}, `${v.length} ${v.length === 1 ? "product" : "producten"}`), el("ul", {}, v.map((p) => el("li", {}, link(p.url, p.product), ` van ${euro(p.was)} voor ${euro(p.prijs)}`))))]; }))));
}

const TABS = {
  overzicht: ["Overzicht", () => {
    const a = D.analyse; if (!a) return [el("p", { class: "leeg" }, "Er is nog geen analyse. Start de skill concurrentie-analyse in Claude Code.")];
    const conc = new Set(D.merken.filter((m) => !m.is_eigen).map((m) => m.id));
    const lopend = D.campagnes.filter(loopt).filter((c) => conc.has(c.merk));
    const eind = lopend.filter((c) => c.eind && c.eind_zekerheid === "bevestigd" && ms(c.eind) - ms(D.meetdag) <= 14 * DAG).length;
    const ads = D.advertenties.filter((x) => x.actief && conc.has(x.merk)).length, nulmeting = D.eerste_meetdag === D.meetdag;
    return [
      el("section", { class: "briefing" }, el("h1", {}, a.titel), el("p", {}, a.samenvatting)),
      el("div", { class: "tegels" }, [[lopend.length, "lopende campagnes van concurrenten"], [eind, "eindigen binnen 14 dagen"], [ads, "actieve advertenties gemeten"],
        nulmeting ? [Object.values(D.aantal_paginas || {}).reduce((x, y) => x + y, 0), "pagina's onder bewaking"] : [D.paginas.filter((p) => p.wat === "nieuw" && conc.has(p.merk)).length, "nieuwe pagina's in 60 dagen"]].map(([n, t]) => el("div", { class: "kaart tegel" }, el("strong", {}, getal(n)), el("span", {}, t)))),
      sectie("Wat nu opvalt", null, el("div", { class: "punten" }, a.belangrijkste.map((p) => el("article", { class: "kaart punt" }, el("p", { class: "merk" }, naam(p.merk)),
        el("div", {}, el("h3", {}, p.kop), el("p", {}, p.wat), p.betekenis && el("p", { class: "gevolg" }, p.betekenis), bewijs(p.bewijs)))))),
      sectie("Wat Swiss Sense kan doen", null, el("ol", { class: "kaart acties" }, a.acties.map((x, i) => el("li", {}, el("span", { class: "nr" }, i + 1), el("div", {}, el("strong", {}, x.actie), el("p", {}, x.waarom)))))),
      sectie("Lopende campagnes", null, el("div", { class: "kaart" }, tijdlijn(lopend, 90))),
      sectie("Per concurrent", null, el("div", { class: "merkkaarten" }, D.merken.filter((m) => a.merken[m.id]).map((m) => el("article", { class: "kaart merkkaart" }, el("h3", {}, m.naam),
        el("dl", {}, [["boodschap", "Boodschap"], ["aanbod", "Aanbod nu"], ["kanalen", "Kanalen"], ["ritme", "Ritme"], ["opvallend", "Opvallend"]].filter(([k]) => a.merken[m.id][k]).map(([k, t]) => el("div", {}, el("dt", {}, t), el("dd", {}, a.merken[m.id][k])))))))),
      sectie("Wat we nog niet meten", null, el("ul", { class: "kaart lijst" }, a.niet_gemeten.map((t) => el("li", {}, t)))),
    ];
  }],
  campagnes: ["Campagnes", () => [
    sectie("Campagnekalender", "Een campagne bundelt advertenties, pagina's en video's over dezelfde actie. Beweeg over een balk voor de details.",
      el("div", { class: "filters" }, keuze([[90, "3 maanden"], [180, "6 maanden"], [365, "1 jaar"]], stand.dagen, (v) => { stand.dagen = v; })),
      el("div", { class: "kaart" }, tijdlijn(D.campagnes, stand.dagen))),
    sectie("Alle campagnes", "Bevestigd: de datum staat op de pagina. Gemeten: het platform geeft de datum door. Gezien: wij zagen het die dag voor het eerst of laatst.",
      el("div", { class: "kaart" }, tabel([["Merk", "kort"], ["Campagne"], ["Aanbod"], ["Start", "kort"], ["Einde", "kort"], ["Bewijs"]], D.campagnes.map((c) => [naam(c.merk), [el("strong", {}, c.naam), c.boodschap && el("div", { class: "leeg" }, c.boodschap)], c.korting || "–",
        [datum(c.start), c.start_zekerheid && el("div", { class: "leeg", title: ZEKER[c.start_zekerheid] }, c.start_zekerheid)], [datum(c.eind), c.eind_zekerheid && el("div", { class: "leeg", title: ZEKER[c.eind_zekerheid] }, c.eind_zekerheid)],
        c.bewijs.map((b) => el("div", {}, link(b.url, b.label)))])))),
  ]],
  advertenties: ["Advertenties", () => {
    const q = stand.adZoek.toLowerCase(), looptijd = (a) => a.start ? (ms(a.eind || D.meetdag) - ms(a.start)) / DAG + 1 : 0;
    const ids = new Set(D.advertenties.map((a) => a.merk));
    const lijst = D.advertenties.filter((a) => (!stand.adMerk || a.merk === stand.adMerk) && (!stand.adActief || a.actief) && (!q || `${a.titel} ${a.tekst} ${a.url}`.toLowerCase().includes(q)))
      .sort((a, b) => stand.adSort === "lang" ? looptijd(b) - looptijd(a) : (b.start || "").localeCompare(a.start || ""));
    const tel = D.merken.map((m) => [m, D.advertenties.filter((a) => a.merk === m.id && a.actief).length]).filter(([m]) => ids.has(m.id)), max = Math.max(...tel.map(([, n]) => n), 1);
    const zoek = el("input", { type: "search", id: "adzoek", placeholder: "Zoek in tekst of link", "aria-label": "Zoek in advertenties", value: stand.adZoek, op: { input: (e) => { stand.adZoek = e.target.value; stand.adMax = 24; clearTimeout(zoek.t); zoek.t = setTimeout(() => { teken(); const n = $("adzoek"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); } } });
    const sort = el("select", { "aria-label": "Volgorde", op: { change: (e) => { stand.adSort = e.target.value; teken(); } } }, el("option", { value: "nieuw" }, "Nieuwste eerst"), el("option", { value: "lang" }, "Langst lopend eerst")); sort.value = stand.adSort;
    const kanalen = [...new Set(D.advertenties.map((a) => ({ bing: "Bing", meta: "Meta" })[a.platform] || a.platform))].join(" en ");
    return [
      sectie("Actieve advertenties per merk", `Gemeten op ${kanalen}. Actief betekent: vertoond in de laatste drie dagen.`, el("div", { class: "kaart staven" }, tel.map(([m, n]) => el("div", { class: "staaf" }, el("span", {}, m.naam), el("div", {}, el("b", { stijl: { width: n / max * 88 + "%" } }), getal(n)))))),
      sectie("Alle advertenties", "Een advertentie die maanden doorloopt, werkt waarschijnlijk goed.",
        el("div", { class: "filters" }, merkKeuze(stand.adMerk, (v) => { stand.adMerk = v; stand.adMax = 24; }, ids), keuze([[true, "Actief"], [false, "Alles"]], stand.adActief, (v) => { stand.adActief = v; }), sort, zoek, el("span", { class: "telling" }, `${getal(lijst.length)} gevonden`)),
        lijst.length ? el("div", { class: "advertenties" }, lijst.slice(0, stand.adMax).map((a) => el("article", { class: "kaart ad" }, el("span", { class: "leeg" }, naam(a.merk)), el("h3", {}, a.titel || "Zonder titel"), a.tekst && el("p", {}, a.tekst),
          el("div", { class: "onder" }, a.start ? `${datum(a.start, true)} t/m ${datum(a.eind, true)}, ${getal(looptijd(a))} dagen` : "Looptijd niet doorgegeven", a.vertoningen && el("div", {}, a.platform === "bing" ? `${a.vertoningen} vertoningen` : a.vertoningen), el("div", {}, link(a.url, "Bekijk landingspagina")))))) : el("p", { class: "leeg" }, "Geen advertenties met deze filters."),
        lijst.length > stand.adMax && el("button", { class: "meer", type: "button", op: { click: () => { stand.adMax += 48; teken(); } } }, "Toon meer")),
    ];
  }],
  website: ["Website", () => {
    const l = D.paginas.filter((p) => (!stand.pgMerk || p.merk === stand.pgMerk) && (!stand.pgWat || p.wat === stand.pgWat));
    const eerste = D.eerste_meetdag === D.meetdag;
    return [sectie("Nieuwe en gewijzigde pagina's", eerste ? `De nulmeting is van ${datum(D.meetdag, true)}. Nieuwe en verdwenen pagina's verschijnen vanaf de volgende meting. Hieronder staan actiepagina's en blogs die de site zelf als gewijzigd doorgeeft.` : "De laatste 60 dagen. Van gewijzigde pagina's tonen we alleen actiepagina's en blogs.",
      el("div", { class: "filters" }, merkKeuze(stand.pgMerk, (v) => { stand.pgMerk = v; }), keuze([["", "Alles"], ["nieuw", "Nieuw"], ["gewijzigd", "Gewijzigd"], ["verdwenen", "Verdwenen"]], stand.pgWat, (v) => { stand.pgWat = v; }), el("span", { class: "telling" }, `${getal(l.length)} pagina's`)),
      l.length ? el("div", { class: "kaart" }, tabel([["Datum", "kort"], ["Merk", "kort"], ["Wat", "kort"], ["Pagina"]], l.slice(0, 200).map((p) => [datum(p.dag), naam(p.merk), p.wat, link(p.url, pad(p.url))]))) : el("p", { class: "leeg" }, "Niets gevonden met deze filters.")),
      sectie("Omvang van de websites", null, el("div", { class: "kaart" }, tabel([["Merk"], ["Pagina's in de sitemap", "getal"]], D.merken.filter((m) => (D.aantal_paginas || {})[m.id]).map((m) => [m.naam, getal(D.aantal_paginas[m.id])]))))];
  }],
  prijzen: ["Prijzen", () => {
    const ids = new Set(D.prijzen.map((p) => p.merk)), l = D.prijzen.filter((p) => !stand.prMerk || p.merk === stand.prMerk);
    return [sectie("Prijswijzigingen", "Verschil met de vorige meting van hetzelfde product.", D.prijswijzigingen.length ? el("div", { class: "kaart" }, tabel([["Datum", "kort"], ["Merk", "kort"], ["Product"], ["Was", "getal"], ["Nu", "getal"], ["Verschil", "getal"]], D.prijswijzigingen.slice(0, 200).map((p) => [datum(p.dag), naam(p.merk), link(p.url, p.product), euro(p.vorige), euro(p.prijs), `${p.prijs > p.vorige ? "+" : "−"}${Math.abs(Math.round((p.prijs / p.vorige - 1) * 100))}%`]))) : el("p", { class: "leeg" }, "Nog geen wijzigingen gemeten. Die verschijnen zodra er minstens twee metingen zijn.")),
      kortingen(),
      sectie("Alle prijzen", `Vanafprijzen zoals ze op de site staan, gemeten op ${datum(D.meetdag, true)}.`, el("div", { class: "filters" }, merkKeuze(stand.prMerk, (v) => { stand.prMerk = v; }, ids), el("span", { class: "telling" }, `${getal(l.length)} producten`)),
        el("div", { class: "kaart" }, tabel([["Merk", "kort"], ["Product"], ["Prijs", "getal"]], l.slice(0, 250).map((p) => [naam(p.merk), link(p.url, p.product), euro(p.prijs)]))))];
  }],
  media: ["Video en nieuws", () => [
    sectie("Video's op YouTube", "Van de laatste twee jaar. Hoge aantallen komen meestal door betaalde vertoningen.", D.videos.length ? el("div", { class: "kaart" }, tabel([["Datum", "kort"], ["Merk", "kort"], ["Video"], ["Weergaven", "getal"], ["In 7 dagen", "getal"]], D.videos.map((v) => [datum(v.gepubliceerd), naam(v.merk), link(v.url, v.titel), getal(v.weergaven), v.weergaven_week_terug == null ? "–" : "+" + getal(v.weergaven - v.weergaven_week_terug)]))) : el("p", { class: "leeg" }, "Geen recente video's.")),
    sectie("In het nieuws", null, el("div", { class: "kaart" }, tabel([["Datum", "kort"], ["Merk", "kort"], ["Bericht"], ["Bron"]], D.nieuws.map((n) => [datum(n.dag), naam(n.merk), link(n.url, n.titel), n.bron || "–"])))),
  ]],
  bronnen: ["Bronnen", () => {
    const N = { website: "Website", bing: "Bing-advertenties", meta: "Meta-advertenties", youtube: "YouTube", nieuws: "Nieuws", prijzen: "Prijzen", actiepaginas: "Actiepagina's" };
    return [sectie("Status van de bronnen", `Laatste meting: ${datum(D.meetdag, true)}. Een bron met een driehoek is niet of niet volledig gelukt, dus daar kun je geen conclusies uit trekken.`, el("div", { class: "kaart" }, tabel([["Merk", "kort"], ["Bron", "kort"], ["Resultaten", "getal"], ["Status"]],
      [...(D.bronnen || [])].sort((a, b) => D.merken.findIndex((m) => m.id === a.merk) - D.merken.findIndex((m) => m.id === b.merk)).map((b) => [naam(b.merk), N[b.bron] || b.bron, getal(b.aantal), el("span", { class: "status" + (b.reden ? " let-op" : "") }, b.reden || "Gelukt")]))))];
  }],
};

function teken() {
  tipUit();
  $("tabs").replaceChildren(...Object.entries(TABS).map(([k, [t]]) => el("button", { type: "button", "aria-current": k === tab ? "page" : null, op: { click: () => { tab = k; history.replaceState(null, "", "#" + k); teken(); scrollTo(0, 0); } } }, t)));
  $("inhoud").replaceChildren(...TABS[tab][1]());
}

async function laad(code, analyse) {
  const r = await fetch(`${CONFIG.url}/rest/v1/rpc/concurrentie_lees`, { method: "POST", headers: { apikey: CONFIG.sleutel, "Content-Type": "application/json" }, body: JSON.stringify({ p_code: code, p_analyse: analyse || null }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).code === "28000" ? "Deze toegangscode klopt niet." : "Het dashboard kon de gegevens niet laden. Probeer het later opnieuw.");
  D = await r.json();
  $("meta").textContent = D.meetdag ? `Nederland, gemeten op ${datum(D.meetdag, true)}` : "Nog niets gemeten";
  $("versie").replaceChildren(...(D.analyses || []).map((a) => el("option", { value: a.id }, `${datum(a.dag, true)} (nr. ${a.id})`)));
  if (D.analyse) $("versie").value = D.analyse.id;
  $("toegang").hidden = true; $("app").hidden = false;
  teken();
}

const opslag = { lees: () => { try { return localStorage.getItem("concurrentie-code"); } catch { return null; } }, zet: (c) => { try { c ? localStorage.setItem("concurrentie-code", c) : localStorage.removeItem("concurrentie-code"); } catch { /* privévenster */ } } };
let code = opslag.lees();
const hash = location.hash.slice(1);
if (hash.startsWith("code=")) { code = decodeURIComponent(hash.slice(5)); history.replaceState(null, "", location.pathname); }
else if (TABS[hash]) tab = hash;

const probeer = (c) => laad(c).then(() => { code = c; opslag.zet(c); }).catch((e) => { if (/klopt niet/.test(e.message)) opslag.zet(null); $("toegang").hidden = false; $("toegang-fout").textContent = e.message; });
$("toegang").addEventListener("submit", (e) => { e.preventDefault(); $("toegang-fout").textContent = ""; probeer($("code").value.trim()); });
$("versie").addEventListener("change", (e) => laad(code, Number(e.target.value)).catch((f) => alert(f.message)));
code ? probeer(code) : ($("toegang").hidden = false);
