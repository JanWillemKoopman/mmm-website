/* Scherm van het spaarplan. Alle berekeningen staan in rekenmodel.js. */
{
  const { bereken, benodigdeInleg, eersteMaand } = Rekenmodel;
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const klem = (v, a, b) => Math.min(b, Math.max(a, v));
  const rust = matchMedia('(prefers-reduced-motion:reduce)');

  const MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  const KORT = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const ORANJE = '#d95214', PERZIK = '#f2ad7f', INKT = '#1b211e';
  const TINT = ['#39443f', '#6a766f', '#8b9690', '#505c56'];
  const SLEUTEL = 'spaarplan-kinderen-v1', MAXSC = 4, MAXKIND = 6, MAXMND = 360;

  const fE = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const fG = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 });
  const fP = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 2 });
  const eur = (v) => fE.format(Math.round(v) || 0);
  const pct = (v) => fP.format(v) + '%';

  /* toestand */
  const nu = new Date(), DEZE = { jaar: nu.getFullYear(), mnd: nu.getMonth() };
  let teller = 1;
  const id = () => 'x' + Date.now().toString(36) + teller++;
  const scenario = (naam, kleur, startEtf, startDeposito, deelEtf) => ({ id: id(), naam, kleur, startEtf, startDeposito, inleg: 200, inlegGroei: 0, deelEtf, eigen: false, rendementEtf: 6, renteDeposito: 3.5 });
  const voorbeeld = () => ({
    start: { ...DEZE }, metInflatie: true, inflatie: 2.5, rendementEtf: 6, renteDeposito: 3.5, leeftijd: 18, doel: 50000, voorbeeld: true,
    kinderen: [{ id: id(), naam: 'Kind 1', jaar: DEZE.jaar - 5, mnd: 3 }, { id: id(), naam: 'Kind 2', jaar: DEZE.jaar - 2, mnd: 8 }],
    maanden: (16 * 12) + 8 - DEZE.mnd,
    sc: [scenario("Alles in ETF's", 0, 10000, 0, 100), scenario('Half om half', 1, 5000, 5000, 50), scenario('Alles op deposito', 2, 0, 10000, 0)],
  });
  const beginScherm = () => ({ act: 1, beeld: 'vergelijk', bereik: 0, tabel: 'maand' });

  /* Opgeslagen gegevens kunnen oud of beschadigd zijn. Alles wat niet klopt valt terug op het voorbeeld. */
  const getal = (v, std, a, b) => (Number.isFinite(v) ? klem(v, a, b) : std);
  function herstel(d) {
    const v = voorbeeld();
    if (!d || !Array.isArray(d.sc) || !d.sc.length) return v;
    const gebruikt = new Set();
    return {
      start: { jaar: getal(d.start?.jaar, DEZE.jaar, 2000, 2200), mnd: getal(d.start?.mnd, DEZE.mnd, 0, 11) },
      metInflatie: !!d.metInflatie, inflatie: getal(d.inflatie, 2.5, -20, 50),
      rendementEtf: getal(d.rendementEtf, 6, -50, 50), renteDeposito: getal(d.renteDeposito, 3.5, -20, 50),
      leeftijd: getal(d.leeftijd, 18, 12, 30), doel: getal(d.doel, 50000, 0, 1e8), voorbeeld: !!d.voorbeeld,
      maanden: Math.round(getal(d.maanden, v.maanden, 12, MAXMND)),
      kinderen: (Array.isArray(d.kinderen) ? d.kinderen : []).slice(0, MAXKIND).map((k) => ({ id: id(), naam: String(k.naam ?? '').slice(0, 20), jaar: getal(k.jaar, DEZE.jaar, 1990, 2100), mnd: getal(k.mnd, 0, 0, 11) })),
      sc: d.sc.slice(0, MAXSC).map((s) => {
        let kleur = [0, 1, 2, 3].includes(s.kleur) && !gebruikt.has(s.kleur) ? s.kleur : [0, 1, 2, 3].find((c) => !gebruikt.has(c));
        gebruikt.add(kleur);
        return { id: id(), naam: String(s.naam ?? 'Scenario').slice(0, 28), kleur, eigen: !!s.eigen,
          startEtf: getal(s.startEtf, 0, 0, 1e8), startDeposito: getal(s.startDeposito, 0, 0, 1e8), inleg: getal(s.inleg, 0, 0, 1e6),
          inlegGroei: getal(s.inlegGroei, 0, -20, 50), deelEtf: getal(s.deelEtf, 50, 0, 100),
          rendementEtf: getal(s.rendementEtf, 6, -50, 50), renteDeposito: getal(s.renteDeposito, 3.5, -20, 50) };
      }),
    };
  }

  let S = voorbeeld(), U = beginScherm();
  let vorige = [], volgende = [], laatst = '';
  const act = () => S.sc[klem(U.act, 0, S.sc.length - 1)];

  function bewaar() { try { localStorage.setItem(SLEUTEL, JSON.stringify({ S, U })); } catch { /* opslag is niet beschikbaar */ } }
  function leg() {
    const s = JSON.stringify(S);
    if (s !== laatst) { vorige.push(laatst); if (vorige.length > 60) vorige.shift(); volgende = []; laatst = s; }
    bewaar(); teken();
  }
  function stap(van, naar) {
    if (!van.length) return;
    naar.push(laatst); laatst = van.pop(); S = JSON.parse(laatst);
    U.act = klem(U.act, 0, S.sc.length - 1); bewaar(); teken(true);
  }
  const eigenInvoer = () => { S.voorbeeld = false; };

  /* datums en omschrijvingen */
  const maandIdx = (k) => S.start.jaar * 12 + S.start.mnd + k;
  const datum = (k, kort) => { const i = maandIdx(k), m = ((i % 12) + 12) % 12; return (kort ? KORT : MND)[m] + ' ' + Math.floor(i / 12); };
  const duur = (m) => { const j = Math.floor(m / 12), r = m % 12; return [j ? j + ' jaar' : '', r ? r + (r === 1 ? ' maand' : ' maanden') : ''].filter(Boolean).join(' en ') || '0 maanden'; };
  const vrijOp = (k) => (k.jaar + S.leeftijd) * 12 + k.mnd - maandIdx(0);
  const leeftijdOp = (k, m) => Math.floor((maandIdx(m) - (k.jaar * 12 + k.mnd)) / 12);
  const kindnaam = (k, i) => k.naam.trim() || 'Kind ' + (i + 1);

  const kleur = (s) => (s === act() ? ORANJE : TINT[s.kleur]);
  const invoerVoor = (s, extra) => {
    const b = s.eigen ? s : S;
    return { startEtf: s.startEtf, startDeposito: s.startDeposito, inleg: s.inleg, inlegGroei: s.inlegGroei, deelEtf: s.deelEtf,
      rendementEtf: b.rendementEtf, renteDeposito: b.renteDeposito, inflatie: S.inflatie, metInflatie: S.metInflatie, maanden: S.maanden, ...extra };
  };

  /* invoervelden */
  const tarief = () => (act().eigen ? act() : S);
  const VELD = {
    startEtf: { lab: "In ETF's", euro: 1, tot: 100000, stap: 500, bron: act },
    startDeposito: { lab: 'Op deposito', euro: 1, tot: 100000, stap: 500, bron: act },
    inleg: { lab: 'Inleg', euro: 1, tot: 1500, stap: 10, bron: act },
    deelEtf: { lab: "Deel naar ETF's", tot: 100, stap: 5, bron: act, max: 100 },
    inlegGroei: { lab: 'Inleg elk jaar verhogen', tot: 10, stap: 0.5, bron: act, max: 50 },
    rendementEtf: { lab: "Rendement op ETF's", tot: 12, stap: 0.1, bron: tarief, max: 50, min: -50, hint: 'Ontwikkelde landen haalden van 1900 tot en met 2025 gemiddeld <a href="https://www.ubs.com/content/dam/assets/wm/static/cio/documents/giry2026-summary-public.pdf">8,5% in dollars</a>.' },
    renteDeposito: { lab: 'Rente op deposito', tot: 8, stap: 0.05, bron: tarief, max: 50, min: -20, hint: 'De hoogste rente voor 10 jaar vast was <a href="https://www.actuelerentestanden.nl/sparen/overzicht-termijn-deposito-sparen.asp?savings_months=120">3,75%</a> op 29 december 2026.' },
    inflatie: { lab: 'Gemiddelde inflatie', tot: 8, stap: 0.1, bron: () => S, max: 50, min: -20, hint: 'In november 2026 was dat volgens het CBS <a href="https://www.cbs.nl/nl-nl/nieuws/2026/50/inflatie-daalt-naar-3-4-procent-in-november">3,4%</a>.' },
    doel: { lab: 'Doelbedrag voor alle kinderen samen', euro: 1, tot: 250000, stap: 1000, bron: () => S },
  };
  const opmaak = (f, v) => fP.format(v);
  /* Een punt is bij euro's een scheiding voor duizendtallen en bij procenten een komma. */
  function lees(f, t) {
    t = t.replace(/[€%\s\u00a0]/g, '');
    if (f.euro && !t.includes(',') && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    else if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    if (!/^-?\d*\.?\d*$/.test(t) || !/\d/.test(t)) return null;
    return klem(parseFloat(t), f.min ?? 0, f.max ?? 1e8);
  }
  for (const vak of document.querySelectorAll('[data-veld]')) {
    const n = vak.dataset.veld, f = VELD[n];
    vak.innerHTML = `<div class="veld"><div class="regel"><label for="${n}">${f.lab}</label><div class="getal">${f.euro ? '<span>€</span>' : ''}<input id="${n}" type="text" inputmode="decimal">${f.euro ? '' : '<span>%</span>'}</div></div>
      <input id="${n}-schuif" type="range" min="0" max="${f.tot}" step="${f.stap}" aria-label="${f.lab}">${f.hint ? `<small>${f.hint}</small>` : ''}</div>`;
    const veld = $(n), schuif = $(n + '-schuif');
    const zet = (v) => { f.bron()[n] = v; eigenInvoer(); teken(); };
    veld.addEventListener('input', () => { const v = lees(f, veld.value); veld.parentNode.classList.toggle('fout', v === null); if (v !== null) zet(v); });
    veld.addEventListener('focus', () => veld.select());
    veld.addEventListener('blur', () => { veld.parentNode.classList.remove('fout'); veld.value = opmaak(f, f.bron()[n]); });
    veld.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); veld.blur(); }
      const d = { ArrowUp: 1, ArrowDown: -1 }[e.key];
      if (d) { e.preventDefault(); zet(klem(+(f.bron()[n] + d * f.stap).toFixed(4), f.min ?? 0, f.max ?? 1e8)); veld.value = opmaak(f, f.bron()[n]); leg(); }
    });
    veld.addEventListener('change', leg);
    schuif.addEventListener('input', () => zet(+schuif.value));
    schuif.addEventListener('change', leg);
  }
  function tekenVelden() {
    for (const n in VELD) {
      const f = VELD[n], v = f.bron()[n], veld = $(n), schuif = $(n + '-schuif');
      if (document.activeElement !== veld) veld.value = opmaak(f, v);
      schuif.max = Math.max(f.tot, v); schuif.min = Math.min(0, v); schuif.value = v;
      schuif.style.setProperty('--p', ((v - schuif.min) / (schuif.max - schuif.min || 1)) * 100 + '%');
      schuif.setAttribute('aria-valuetext', f.euro ? eur(v) : pct(v));
    }
  }

  /* innerHTML alleen vervangen als er iets verandert, en de focus daarbij vasthouden */
  function zetHtml(el, html) {
    if (el._h === html) return;
    const f = el.contains(document.activeElement) ? document.activeElement.id : '';
    el._h = html; el.innerHTML = html;
    if (f) $(f)?.focus({ preventScroll: true });
  }

  /* grafieken */
  const GR = {};
  function ticks(lo, hi, n) {
    const ruw = (hi - lo) / n || 1, m = 10 ** Math.floor(Math.log10(ruw));
    const st = [1, 2, 2.5, 5, 10].map((x) => x * m).find((x) => x >= ruw);
    const uit = [];
    for (let v = Math.floor(lo / st) * st; v < hi + st * 0.999; v += st) uit.push(+v.toFixed(6));
    return uit;
  }
  function spreid(ls, gat, lo, hi) {
    ls.sort((a, b) => a.doelY - b.doelY);
    ls.forEach((l, i) => { l.ly = Math.max(l.doelY, i ? ls[i - 1].ly + gat : lo); });
    for (let i = ls.length - 1; i >= 0; i--) ls[i].ly = Math.min(ls[i].ly, i === ls.length - 1 ? hi : ls[i + 1].ly - gat);
  }
  function breek(t, max) {
    const r = [''];
    for (const w of t.split(' ')) { if (r.at(-1) && (r.at(-1) + ' ' + w).length > max) r.push(w); else r[r.length - 1] = (r.at(-1) + ' ' + w).trim(); }
    if (r.length > 2) { r.length = 2; r[1] += '…'; }
    return r.map((x) => (x.length > max + 1 ? x.slice(0, max) + '…' : x));
  }

  /* o: n, h, lijnen, vlakken, doel, kinderen, punt, strak, tip(k) */
  function grafiek(sleutel, o) {
    const svg = $(sleutel), W = svg.clientWidth;
    if (!W) return;
    const smal = W < 560, n = o.n;
    let lo = 0, hi = 0, laag = Infinity;
    for (const l of [...o.lijnen, ...(o.vlakken || [])]) for (let k = o.van || 0; k <= n; k++) { const v = (l.boven || l.reeks)[k]; if (v > hi) hi = v; if (v < laag) laag = v; }
    if (o.strak && laag > hi * 0.4) { lo = laag; } else lo = Math.min(0, laag);
    const doelZicht = o.doel && o.doel <= hi * 1.5 && o.doel >= lo;
    if (doelZicht) hi = Math.max(hi, o.doel);
    if (hi - lo < 1) hi = lo + 1;
    const ts = ticks(lo, hi, smal ? 4 : 5); lo = ts[0]; hi = ts.at(-1);
    const as = (v) => (smal ? fG.format(v) : eur(v));
    const L = Math.max(...ts.map((t) => as(t).length)) * 7.4 + 14, R = smal ? 88 : 142, T = 14, B = T + o.h;
    const kids = o.kinderen || [], H = B + 28 + kids.length * 36 + (kids.length ? 8 : 0);
    const x = (k) => L + (k / n) * (W - L - R), y = (v) => B - ((v - lo) / (hi - lo)) * o.h;
    const P = (v) => v.toFixed(1);
    const pad = (r) => { let d = ''; for (let k = o.van || 0; k <= n; k++) d += (d ? 'L' : 'M') + P(x(k)) + ' ' + P(y(r[k])); return d; };
    let s = '';
    for (const t of ts) s += `<line x1="${L}" x2="${W - R}" y1="${P(y(t))}" y2="${P(y(t))}" stroke="${t === 0 && lo < 0 ? '#8b9690' : '#c2cbc5'}"/><text class="as" x="${L - 8}" y="${P(y(t) + 4.5)}" text-anchor="end">${as(t)}</text>`;
    /* maanden of jaren op de as, afhankelijk van de ruimte */
    const perM = (W - L - R) / n;
    if (n <= 24) { const st = Math.ceil(46 / perM); for (let k = 0; k <= n; k += st) s += `<text x="${P(x(k))}" y="${B + 20}" text-anchor="middle">${datum(k, 1).slice(0, 3)}${((maandIdx(k) % 12) < st) || !k ? " '" + String(Math.floor(maandIdx(k) / 12)).slice(2) : ''}</text>`; }
    else { const st = [1, 2, 3, 5, 10].find((j) => j * 12 * perM >= 46) || 10; const j0 = Math.ceil(maandIdx(0) / 12); for (let j = Math.ceil(j0 / st) * st; (j * 12 - maandIdx(0)) <= n; j += st) { const k = j * 12 - maandIdx(0); s += `<line x1="${P(x(k))}" x2="${P(x(k))}" y1="${B}" y2="${B + 5}" stroke="#8b9690"/><text x="${P(x(k))}" y="${B + 20}" text-anchor="middle">${j}</text>`; } }
    for (const g of o.vlakken || []) {
      let d = pad(g.boven); for (let k = n; k >= 0; k--) d += 'L' + P(x(k)) + ' ' + P(y(g.onder ? g.onder[k] : 0));
      s += `<path d="${d}Z" fill="${g.kleur}"/><path d="${pad(g.boven)}" fill="none" stroke="#d6dcd8" stroke-width="2"/>`;
    }
    kids.forEach((k, i) => {
      const ky = B + 28 + i * 36 + 26, eind = klem(k.m, 0, n), kx = x(eind), klaar = k.m <= 0, na = k.m > n;
      const tekst = klaar ? `al ${S.leeftijd}` : `${S.leeftijd} in ${datum(k.m, 1)}`;
      s += `<line x1="${L}" x2="${W - R}" y1="${ky}" y2="${ky}" stroke="#c2cbc5" stroke-width="6" stroke-linecap="round"/>`;
      if (!klaar) s += `<line x1="${L}" x2="${P(kx)}" y1="${ky}" y2="${ky}" stroke="${INKT}" stroke-width="6" stroke-linecap="round"/>`;
      if (!klaar && !na) s += `<line x1="${P(kx)}" x2="${P(kx)}" y1="${T}" y2="${ky}" stroke="${INKT}" stroke-opacity=".35"/><circle cx="${P(kx)}" cy="${ky}" r="8" fill="${INKT}" stroke="#d6dcd8" stroke-width="2"/>`;
      s += `<text class="nm" x="${L}" y="${ky - 9}">${esc(k.naam.length > 14 ? k.naam.slice(0, 13) + '…' : k.naam)}</text>${smal ? `<text x="${W - 6}" y="${ky - 9}" text-anchor="end">${tekst}</text>` : `<text x="${W - R + 12}" y="${ky + 4.5}">${tekst}</text>`}`;
    });
    for (const l of [...o.lijnen].sort((a, b) => !!a.hoofd - !!b.hoofd)) s += `<path d="${pad(l.reeks)}" fill="none" stroke="${l.kleur}" stroke-width="${l.hoofd ? 3.5 : 2}" stroke-linejoin="round" stroke-linecap="round"/>`;
    if (doelZicht) s += `<line x1="${L}" x2="${W - R}" y1="${P(y(o.doel))}" y2="${P(y(o.doel))}" stroke="#525d57" stroke-width="1.5" stroke-dasharray="6 4"/><text class="nm" x="${L + 6}" y="${P(y(o.doel) - 7)}">Doel ${eur(o.doel)}</text>`;
    if (o.punt) { const px = x(o.punt.k), py = y(o.punt.v); s += `<circle cx="${P(px)}" cy="${P(py)}" r="6" fill="${INKT}" stroke="#d6dcd8" stroke-width="2"/>`; }
    const ends = [];
    for (const l of o.lijnen) { s += `<circle cx="${P(x(n))}" cy="${P(y(l.reeks[n]))}" r="${l.hoofd ? 6 : 4.5}" fill="${l.kleur}" stroke="#d6dcd8" stroke-width="2"/>`; ends.push({ naam: l.naam, v: l.reeks[n], doelY: y(l.reeks[n]) }); }
    for (const g of o.vlakken || []) { const a = g.onder ? g.onder[n] : 0; if (g.boven[n] - a > 0.5) ends.push({ naam: g.naam, v: g.boven[n] - a, doelY: y((g.boven[n] + a) / 2) }); }
    spreid(ends, smal ? 32 : 38, T + 14, B - 10);
    for (const e of ends) {
      const xe = x(n), tx = xe + 20;
      if (Math.abs(e.ly - e.doelY) > 5) s += `<path d="M${P(xe + 7)} ${P(e.doelY)}L${P(tx - 4)} ${P(e.ly)}" stroke="#8b9690" fill="none"/>`;
      const r = smal ? breek(e.naam, 9) : [breek(e.naam, 17).join(' ').slice(0, 19)];
      s += r.map((t, i) => `<text class="nm" x="${tx}" y="${P(e.ly + (smal ? (r.length > 1 ? -2 + i * 14 : 4) : -2))}">${esc(t)}</text>`).join('');
      if (!smal) s += `<text class="as" x="${tx}" y="${P(e.ly + 15)}">${eur(e.v)}</text>`;
    }
    svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = s + '<g></g>';
    GR[sleutel] = { ...o, x, y, T, B, L, W, k: GR[sleutel]?.k ?? null };
    wijs(sleutel, GR[sleutel].k);
  }

  function wijs(sleutel, k) {
    const g = GR[sleutel], svg = $(sleutel), tip = $('tip-' + sleutel);
    if (!g) return;
    if (k === null) { g.k = null; tip.hidden = true; svg.lastElementChild.innerHTML = ''; return; }
    k = g.k = klem(k, g.van || 0, g.n);
    const px = g.x(k), rij = g.tip(k);
    svg.lastElementChild.innerHTML = `<line x1="${px}" x2="${px}" y1="${g.T}" y2="${g.B}" stroke="${INKT}"/>` + g.lijnen.map((l) => `<circle cx="${px}" cy="${g.y(l.reeks[k])}" r="5" fill="${l.kleur}" stroke="#d6dcd8" stroke-width="2"/>`).join('');
    tip.innerHTML = `<b>${datum(k)}</b><div class="t">${rij.rijen.map((r) => `<span class="streep" style="--c:${r[2]}"></span><b>${eur(r[1])}</b><i>${esc(r[0])}</i>`).join('')}</div>${rij.voet ? `<p>${esc(rij.voet)}</p>` : ''}`;
    tip.hidden = false;
    /* Het venster komt waar het de lijnen niet afdekt. Op een telefoon is dat onder de grafiek. */
    const vak = svg.parentNode, rv = vak.getBoundingClientRect(), rs = svg.getBoundingClientRect(), x0 = rs.left - rv.left + px, y0 = rs.top - rv.top, b = tip.offsetWidth, h = tip.offsetHeight;
    const diepst = Math.max(...g.lijnen.map((l) => g.y(l.reeks[k]))), onder = g.B - diepst > h + 20, rechts = x0 + b + 20 < vak.clientWidth;
    tip.style.left = klem(g.W < 560 ? x0 - b / 2 : onder ? (rechts ? x0 + 16 : x0 - b - 16) : x0 - b - 16 > 0 ? x0 - b - 16 : x0 + 16, 4, Math.max(4, vak.clientWidth - b - 4)) + 'px';
    tip.style.top = (g.W < 560 ? y0 + g.B + 8 : onder ? y0 + g.B - h - 8 : y0 + g.T) + 'px';
    svg.setAttribute('aria-label', `${datum(k)}. ` + rij.rijen.map((r) => `${r[0]} ${eur(r[1])}`).join(', '));
  }
  for (const sl of ['hoofd', 'maand']) {
    const svg = $(sl), opX = (e) => { const g = GR[sl], r = svg.getBoundingClientRect(); if (g) wijs(sl, Math.round(((e.clientX - r.left - g.L) / (g.x(g.n) - g.L)) * g.n)); };
    svg.addEventListener('pointermove', opX);
    svg.addEventListener('pointerdown', (e) => { svg.classList.add('aanraak'); opX(e); });
    svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') wijs(sl, null); });
    svg.addEventListener('blur', () => wijs(sl, null));
    svg.addEventListener('keydown', (e) => {
      svg.classList.remove('aanraak');
      const g = GR[sl], k = g.k ?? (g.van || 0);
      const naar = { ArrowRight: g.k === null ? k : k + 1, ArrowLeft: k - 1, PageUp: k + 12, PageDown: k - 12, Home: 0, End: g.n }[e.key];
      if (naar !== undefined) { e.preventDefault(); wijs(sl, naar); }
      if (e.key === 'Escape') wijs(sl, null);
    });
  }
  document.addEventListener('pointerdown', (e) => { for (const sl of ['hoofd', 'maand']) if (!$(sl).contains(e.target) && GR[sl]?.k != null) wijs(sl, null); });

  /* draaiknop voor de looptijd, een graad is een maand */
  const klok = $('klok'), KR = 100;
  const opRing = (g, r) => [130 + r * Math.sin((g * Math.PI) / 180), 130 - r * Math.cos((g * Math.PI) / 180)].map((v) => v.toFixed(2));
  const boog = (g) => { if (g >= 360) return `M130 ${130 - KR}A${KR} ${KR} 0 1 1 129.99 ${130 - KR}`; const [a, b] = opRing(g, KR); return `M130 ${130 - KR}A${KR} ${KR} 0 ${g > 180 ? 1 : 0} 1 ${a} ${b}`; };
  klok.innerHTML = `<defs><linearGradient id="kv" x2="0" y2="1"><stop stop-color="#ff965f"/><stop offset="1" stop-color="#f66a2e"/></linearGradient></defs>
    <circle cx="130" cy="130" r="${KR}" fill="none" stroke="#cdd4cf" stroke-width="7"/>
    ${[0, 90, 180, 270].map((g) => { const [a, b] = opRing(g, 92), [c, d] = opRing(g, 108); return `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${INKT}" stroke-width="1.5"/>`; }).join('')}
    <path id="k-boog" fill="none" stroke="url(#kv)" stroke-width="7" stroke-linecap="round"/><g id="k-kind"></g>
    <line id="k-wijzer" stroke="${INKT}" stroke-width="2" stroke-linecap="round"/>
    <circle class="greep" cx="130" cy="130" r="${KR}" fill="none" stroke="transparent" stroke-width="52" pointer-events="stroke"/>
    <circle class="greep" id="k-knop" r="11" fill="#d95214" stroke="#e6ebe7" stroke-width="4"/>
    <text x="130" y="128" font-size="38" font-weight="500" letter-spacing="-1.5" id="k-jaar"></text><text x="130" y="152" font-size="16" id="k-rest"></text><text x="130" y="174" font-size="14" style="fill:#525d57" id="k-tot"></text>`;
  function tekenKlok() {
    const g = S.maanden, j = Math.floor(g / 12), r = g % 12;
    $('k-boog').setAttribute('d', boog(g));
    const [a, b] = opRing(g, KR), [c, d] = opRing(g, 62), [e, f] = opRing(g, 84);
    $('k-knop').setAttribute('cx', a); $('k-knop').setAttribute('cy', b);
    for (const [n, v] of [['x1', c], ['y1', d], ['x2', e], ['y2', f]]) $('k-wijzer').setAttribute(n, v);
    $('k-jaar').textContent = j + ' jaar';
    $('k-rest').textContent = r ? 'en ' + r + (r === 1 ? ' maand' : ' maanden') : 'precies';
    $('k-tot').textContent = 'tot ' + datum(g, 1);
    $('k-kind').innerHTML = S.kinderen.map((k, i) => { const m = vrijOp(k); if (m < 1 || m > 360) return ''; const [x1, y1] = opRing(m, 119); return `<circle cx="${x1}" cy="${y1}" r="4.5" fill="${INKT}"><title>${esc(kindnaam(k, i))} wordt ${S.leeftijd} in ${datum(m)}</title></circle>`; }).join('');
    klok.setAttribute('aria-valuenow', g); klok.setAttribute('aria-valuetext', `${duur(g)}, tot ${datum(g)}`);
  }
  const zetMaanden = (m) => { m = klem(Math.round(m), 12, MAXMND); if (m === S.maanden) return; S.maanden = m; eigenInvoer(); teken(); };
  let sleep = false;
  const vanMuis = (e) => { const r = klok.getBoundingClientRect(); let g = (Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180) / Math.PI; return g < 0 ? g + 360 : g; };
  klok.addEventListener('pointerdown', (e) => { if (!e.target.classList.contains('greep')) return; sleep = true; klok.setPointerCapture(e.pointerId); klok.focus({ preventScroll: true }); zetMaanden(vanMuis(e)); });
  /* Voorbij de twaalf uur mag de knop niet doorspringen van dertig jaar naar een jaar. */
  klok.addEventListener('pointermove', (e) => { if (!sleep) return; const g = vanMuis(e); zetMaanden(Math.abs(g - S.maanden) > 180 ? (S.maanden > 180 ? MAXMND : 12) : g); });
  for (const t of ['pointerup', 'pointercancel']) klok.addEventListener(t, () => { if (sleep) { sleep = false; leg(); } });
  klok.addEventListener('keydown', (e) => {
    const m = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12, Home: -MAXMND, End: MAXMND }[e.key];
    if (m) { e.preventDefault(); zetMaanden(S.maanden + m); leg(); }
  });
  $('korter').onclick = () => { zetMaanden(S.maanden - 1); leg(); };
  $('langer').onclick = () => { zetMaanden(S.maanden + 1); leg(); };

  /* twee druppels die in elkaar overlopen */
  function druppels(x1, y1, r1, x2, y2, r2) {
    const cirkel = (x, y, r) => (r > 0 ? `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z` : '');
    let uit = cirkel(x1, y1, r1) + cirkel(x2, y2, r2);
    const d = Math.hypot(x2 - x1, y2 - y1);
    if (!r1 || !r2 || d <= Math.abs(r1 - r2) || d > (r1 + r2) * 1.7) return uit;
    const v = 0.5, h = Math.PI / 2, raak = d < r1 + r2;
    const u1 = raak ? Math.acos((r1 * r1 + d * d - r2 * r2) / (2 * r1 * d)) : 0, u2 = raak ? Math.acos((r2 * r2 + d * d - r1 * r1) / (2 * r2 * d)) : 0;
    const a = Math.atan2(y2 - y1, x2 - x1), t = Math.acos((r1 - r2) / d);
    const A = a + u1 + (t - u1) * v, B = a - u1 - (t - u1) * v, C = a + Math.PI - u2 - (Math.PI - u2 - t) * v, D = a - Math.PI + u2 + (Math.PI - u2 - t) * v;
    const p = (x, y, hoek, r) => [x + Math.cos(hoek) * r, y + Math.sin(hoek) * r];
    const a1 = p(x1, y1, A, r1), b1 = p(x1, y1, B, r1), a2 = p(x2, y2, C, r2), b2 = p(x2, y2, D, r2);
    const f = Math.min(v * 2.4, Math.hypot(a1[0] - a2[0], a1[1] - a2[1]) / (r1 + r2)) * Math.min(1, (d * 2) / (r1 + r2));
    const punten = [p(...a1, A - h, r1 * f), p(...a2, C + h, r2 * f), a2, b2, p(...b2, D - h, r2 * f), p(...b1, B + h, r1 * f), b1].map((q) => q.map((z) => z.toFixed(1)).join(' '));
    return uit + `M${a1.map((z) => z.toFixed(1)).join(' ')}C${punten[0]} ${punten[1]} ${punten[2]}L${punten[3]}C${punten[4]} ${punten[5]} ${punten[6]}Z`;
  }
  $('duo-vorm').setAttribute('d', druppels(28, 28, 28, 88, 28, 28));
  $('blob').innerHTML = `<defs><linearGradient id="bv" gradientUnits="userSpaceOnUse"><stop offset=".25" stop-color="#ff8449"/><stop offset=".78" stop-color="#ffcfa9"/></linearGradient></defs><path id="blob-vorm" fill="url(#bv)"/>`;
  const veer = { nu: 0.5, v: 0, doel: 0.5 };
  let blobZicht = true, blobLoopt = 0;
  function tekenBlob(t) {
    const h = -0.62 + (rust.matches ? 0 : 0.22 * Math.sin(t / 1900)), d = klem(veer.nu, 0, 1);
    const r1 = 66 * Math.sqrt(d), r2 = 66 * Math.sqrt(1 - d), af = d < 0.004 || d > 0.996 ? 0 : (r1 + r2) * (1.02 + (rust.matches ? 0 : 0.07 * Math.sin(t / 1300)));
    const kx = 100 - (af * (r1 * r1 - r2 * r2)) / (r1 * r1 + r2 * r2) / 2 * Math.cos(h) * 0.4, ky = 100;
    const x1 = kx - (af / 2) * Math.cos(h), y1 = ky - (af / 2) * Math.sin(h), x2 = kx + (af / 2) * Math.cos(h), y2 = ky + (af / 2) * Math.sin(h);
    $('blob-vorm').setAttribute('d', druppels(x1, y1, r1 < 5 ? 0 : r1, x2, y2, r2 < 5 ? 0 : r2));
    const g = $('bv'), u = (r) => r * 0.7;
    const [gx1, gy1, gx2, gy2] = d > 0.996 ? [0, 0, 420, 0] : d < 0.004 ? [-420, 0, 200, 0] : [x1 - u(r1) * Math.cos(h), y1 - u(r1) * Math.sin(h), x2 + u(r2) * Math.cos(h), y2 + u(r2) * Math.sin(h)];
    g.setAttribute('x1', gx1); g.setAttribute('y1', gy1); g.setAttribute('x2', gx2); g.setAttribute('y2', gy2);
  }
  function blobLus(t) {
    veer.v = (veer.v + (veer.doel - veer.nu) * 0.05) * 0.86; veer.nu += veer.v;
    tekenBlob(t);
    blobLoopt = blobZicht && !rust.matches ? requestAnimationFrame(blobLus) : 0;
  }
  const blobKijk = new IntersectionObserver((e) => { blobZicht = e[0].isIntersecting; if (blobZicht && !blobLoopt && !rust.matches) blobLoopt = requestAnimationFrame(blobLus); });

  /* onderdelen van het scherm */
  let R = [];
  const eind = (r) => r.totaal[S.maanden];
  const golf = '<svg viewBox="0 0 120 9" preserveAspectRatio="none" aria-hidden="true"><path d="M0 9V5C10 0 20 0 30 5S50 10 60 5 80 0 90 5s20 5 30 0v4z"/></svg>';

  function tekenHeld() {
    const s = act(), r = R[S.sc.indexOf(s)], m = S.maanden, tot = eind(r), n = S.kinderen.length;
    $('kop-boven').textContent = `Vandaag ${eur(r.totaal[0])}, in ${datum(m)}`;
    $('kop').textContent = eur(tot);
    const rek = eur(r.nominaal[m]);
    $('kop-onder').textContent = S.metInflatie
      ? `Dat is de waarde in euro's van nu. Op de rekening staat dan ${rek}.`
      : `Zoveel staat er dan op de rekening. Met ${pct(S.inflatie)} inflatie koop je daar nu ${eur(r.nominaal[m] / Math.pow(1 + S.inflatie / 100, m / 12))} voor.`;
    $('blok-naam').textContent = s.naam || 'Zonder naam';
    $('blok-kind').textContent = n ? eur(tot / n) : 'geen kind';
    const d = tot > 0 ? r.etf[m] / tot : 0;
    veer.doel = d; if (rust.matches) { veer.nu = d; tekenBlob(0); }
    zetHtml($('blob-tekst'), `<span><i class="stip" style="--c:#ff7a3d"></i>ETF's ${Math.round(d * 100)}%</span><span><i class="stip" style="--c:${PERZIK}"></i>Deposito ${100 - Math.round(d * 100)}%</span>`);
    const kies = S.kinderen.map((k, i) => ({ m: vrijOp(k), t: `${kindnaam(k, i)} wordt ${S.leeftijd}` })).filter((k) => k.m >= 12 && k.m <= MAXMND).slice(0, 3);
    if (!kies.length) kies.push({ m: 120, t: '10 jaar' }, { m: 216, t: '18 jaar' });
    zetHtml($('snel'), kies.map((k, i) => `<button type="button" id="snel-${i}" data-m="${k.m}" aria-pressed="${k.m === m}">${esc(k.t)}</button>`).join(''));
  }

  function tekenBuizen() {
    const vak = $('buizen'), sl = S.sc.map((s) => s.id).join();
    if (vak._s !== sl) {
      vak._s = sl;
      vak.innerHTML = S.sc.map((s, i) => `<button type="button" class="buis" id="buis-${i}" data-i="${i}"><span class="naam"></span><span class="som"></span><small></small><span class="glas"><span class="vocht">${golf}</span></span></button>`).join('')
        + (S.sc.length < MAXSC ? '<button type="button" class="buis erbij" id="erbij"><i aria-hidden="true">+</i><span>Nieuw scenario</span></button>' : '');
    }
    const top = Math.max(...R.map(eind), 1);
    S.sc.forEach((s, i) => {
      const b = vak.children[i], v = eind(R[i]);
      b.setAttribute('aria-pressed', s === act());
      b.children[0].textContent = s.naam || 'Zonder naam'; b.children[1].textContent = eur(v);
      b.children[2].textContent = eur(s.inleg) + ' p/m';
      const vocht = b.querySelector('.vocht'); vocht.style.setProperty('--h', klem((v / top) * 86, 3, 86) + '%'); vocht.style.setProperty('--c', TINT[s.kleur]);
    });
    $('voorbeeld').hidden = !S.voorbeeld;
  }

  function tekenInvoer() {
    const s = act();
    if (document.activeElement !== $('naam')) $('naam').value = s.naam;
    $('verwijder').disabled = S.sc.length < 2; $('kopieer').disabled = S.sc.length >= MAXSC;
    $('eigen').checked = s.eigen; $('metInflatie').checked = S.metInflatie;
    $('inflatie-stand').textContent = S.metInflatie ? 'Aan, bedragen in euro\'s van nu' : 'Uit, bedragen zoals op de rekening';
    $('inflatie-uitleg').textContent = S.metInflatie ? `Wat nu € 100 kost, kost in ${datum(S.maanden)} ${eur(100 * Math.pow(1 + S.inflatie / 100, S.maanden / 12))}.` : 'Zet inflatie aan om te zien wat het geld straks echt waard is.';
    document.querySelector('[data-veld=inflatie]').classList.toggle('uit', !S.metInflatie);
    const d = s.deelEtf, deel = [["ETF's", d, "#ff8449"], ['Deposito', 100 - d, PERZIK]].filter((x) => x[1] > 0);
    zetHtml($('verdeling'), deel.map(([n, p, c]) => `<div style="flex:${p} 1 0;--c:${c}" title="${n} ${eur((s.inleg * p) / 100)}">${p >= 34 ? `<span>${n} ${eur((s.inleg * p) / 100)}</span>` : ''}</div>`).join(''));
    const oud = maandIdx(0) !== DEZE.jaar * 12 + DEZE.mnd;
    zetHtml($('stand'), `Samen ${eur(s.startEtf + s.startDeposito)} in ${datum(0)}.` + (oud ? ` <button type="button" id="ververs">Reken vanaf ${MND[DEZE.mnd]} ${DEZE.jaar}</button>` : ''));
    tekenVelden();
  }

  function tekenHoofd() {
    const n = U.bereik ? Math.min(U.bereik, S.maanden) : S.maanden, s = act(), r = R[S.sc.indexOf(s)];
    const kinderen = S.kinderen.map((k, i) => ({ naam: kindnaam(k, i), m: vrijOp(k) }));
    const voet = (k) => S.kinderen.map((c, i) => { const l = leeftijdOp(c, k); return l >= 0 ? `${kindnaam(c, i)} is dan ${l}` : ''; }).filter(Boolean).join(', ');
    const waarde = S.metInflatie ? `In euro's van nu met ${pct(S.inflatie)} inflatie.` : 'Zonder correctie voor inflatie.';
    const basis = { n, h: innerWidth < 560 ? 250 : 330, kinderen, doel: S.doel || 0 };
    if (U.beeld === 'vergelijk') {
      $('grafiek-uitleg').textContent = `Alle scenario's naast elkaar. ${waarde}`;
      const lijnen = S.sc.map((x, i) => ({ naam: x.naam || 'Zonder naam', reeks: R[i].totaal, kleur: kleur(x), hoofd: x === s }));
      grafiek('hoofd', { ...basis, lijnen, strak: n <= 60, tip: (k) => ({ rijen: lijnen.map((l) => [l.naam, l.reeks[k], l.kleur]), voet: voet(k) }) });
      zetHtml($('legenda'), lijnen.map((l) => `<span><i class="streep" style="--c:${l.kleur}"></i>${esc(l.naam)}</span>`).join(''));
    } else {
      $('grafiek-uitleg').textContent = `Waar het geld van ${s.naam} staat. ${waarde}`;
      const etf = '#ff8449';
      grafiek('hoofd', { ...basis, vlakken: [{ naam: 'Deposito', boven: r.deposito, kleur: PERZIK }, { naam: "ETF's", boven: r.totaal, onder: r.deposito, kleur: etf }],
        lijnen: [{ naam: 'Zelf ingelegd', reeks: r.ingelegd, kleur: INKT, hoofd: false }],
        tip: (k) => ({ rijen: [["ETF's", r.etf[k], etf], ['Deposito', r.deposito[k], PERZIK], ['Samen', r.totaal[k], 'transparent'], ['Zelf ingelegd', r.ingelegd[k], INKT]], voet: voet(k) }) });
      zetHtml($('legenda'), `<span><i class="stip" style="--c:${etf}"></i>ETF's</span><span><i class="stip" style="--c:${PERZIK}"></i>Deposito</span><span><i class="streep" style="--c:${INKT}"></i>Zelf ingelegd</span>`);
    }
    /* tweede grafiek, zelfde periode */
    const kr = (() => { for (let k = 1; k <= S.maanden; k++) if (r.inleg[k] > 0 && r.opbrengst[k] >= r.inleg[k]) return k; return null; })();
    $('maand-uitleg').textContent = !act().inleg ? 'Je legt niets in, dus alles wat erbij komt is rente en rendement.'
      : kr === 1 ? 'Rente en rendement zijn vanaf het begin hoger dan je inleg.'
      : kr ? `Vanaf ${datum(kr)} brengen rente en rendement elke maand meer op dan je zelf inlegt.` : 'Je eigen inleg blijft de hele looptijd groter dan rente en rendement samen.';
    if (S.metInflatie && S.inflatie > act().inlegGroei && act().inleg) $('maand-uitleg').textContent += ` De lijn van je inleg daalt omdat ${eur(act().inleg)} elk jaar minder waard wordt.`;
    grafiek('maand', { n, van: 1, h: 200, lijnen: [{ naam: 'Inleg', reeks: r.inleg, kleur: TINT[0] }, { naam: 'Opbrengst', reeks: r.opbrengst, kleur: ORANJE, hoofd: true }],
      punt: kr > 1 && kr <= n ? { k: kr, v: r.opbrengst[kr] } : null,
      tip: (k) => ({ rijen: [['Inleg', r.inleg[k], TINT[0]], ['Opbrengst', r.opbrengst[k], ORANJE], ['Samen', r.inleg[k] + r.opbrengst[k], 'transparent']] }) });
    zetHtml($('legenda-maand'), `<span><i class="streep" style="--c:${TINT[0]}"></i>Inleg</span><span><i class="streep" style="--c:${ORANJE}"></i>Rente en rendement</span>`);
  }

  function tekenCijfers() {
    const r = R[S.sc.indexOf(act())], m = S.maanden;
    const kost = r.nominaal[m] - r.nominaal[m] / Math.pow(1 + S.inflatie / 100, m / 12);
    const rijen = [['Zelf ingelegd', r.ingelegd[m]], ["Winst op ETF's", r.winstEtf[m]], ['Rente op deposito', r.winstDeposito[m]], [S.metInflatie ? 'Al afgetrokken door inflatie' : 'Nog niet afgetrokken inflatie', kost]];
    zetHtml($('cijfers'), rijen.map(([n, v]) => `<div><dt>${n}</dt><dd>${eur(v)}</dd></div>`).join(''));
  }

  function tekenKinderen(L) {
    const vak = $('kinderen'), sl = S.kinderen.map((k) => k.id).join() + '|';
    if (vak._s !== sl) {
      vak._s = sl;
      const mnd = KORT.map((m, i) => `<option value="${i}">${m}</option>`).join('');
      const jr = Array.from({ length: 32 }, (_, i) => DEZE.jaar + 1 - i).map((j) => `<option>${j}</option>`).join('');
      vak.innerHTML = S.kinderen.map((k, i) => `<article class="paneel kind" data-i="${i}"><div class="ring"></div><div class="uitkomst"><small></small><span class="som"></span><small></small></div><ul></ul>
        <div class="wie"><label>Naam<input id="kind-${i}" type="text" maxlength="20" data-k="naam"></label><label>Maand<select id="kindmnd-${i}" data-k="mnd">${mnd}</select></label><label>Geboren<select id="kindjaar-${i}" data-k="jaar">${jr}</select></label></div>
        <button type="button" class="weg" data-weg="${i}">Verwijder kind</button></article>`).join('')
        + (S.kinderen.length < MAXKIND ? '<button type="button" class="nieuwkind" id="kind-erbij"><i aria-hidden="true">+</i>Kind toevoegen</button>' : '');
    }
    const a = act(), deel = S.kinderen.length;
    S.kinderen.forEach((k, i) => {
      const el = vak.children[i], m = klem(vrijOp(k), 0, L[0].maanden), nuL = Math.max(0, leeftijdOp(k, 0)), al = vrijOp(k) <= 0;
      const f = klem(1 - vrijOp(k) / (S.leeftijd * 12), 0, 1), om = 2 * Math.PI * 50;
      zetHtml(el.querySelector('.ring'), `<svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="50" fill="none" stroke="#c5cdc8" stroke-width="9"/><circle cx="66" cy="66" r="50" fill="none" stroke="#f66a2e" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(f * om).toFixed(1)} 400" transform="rotate(-90 66 66)"/><text x="66" y="70" font-size="30" font-weight="500">${nuL}</text><text x="66" y="89" font-size="14">jaar nu</text></svg>`);
      const [t1, som, t2] = el.querySelector('.uitkomst').children;
      t1.textContent = al ? `Is al ${S.leeftijd}` : `Wordt ${S.leeftijd} in ${datum(vrijOp(k))}`;
      som.textContent = eur(L[S.sc.indexOf(a)].totaal[m] / deel);
      t2.textContent = `met ${a.naam || 'dit scenario'}`;
      zetHtml(el.querySelector('ul'), S.sc.filter((s) => s !== a).map((s) => `<li><i class="streep" style="--c:${TINT[s.kleur]}"></i><span>${esc(s.naam || 'Zonder naam')}</span><b>${eur(L[S.sc.indexOf(s)].totaal[m] / deel)}</b></li>`).join(''));
      for (const v of el.querySelectorAll('[data-k]')) if (document.activeElement !== v) v.value = k[v.dataset.k];
    });
    $('leeftijd').value = S.leeftijd;
  }

  function tekenAnders() {
    const klap = (r) => r.totaal[S.maanden] - 0.34 * r.etf[S.maanden];
    const schuif = (d) => S.sc.map((s) => { const p = invoerVoor(s); return eind(bereken({ ...p, rendementEtf: p.rendementEtf + d })); });
    const gevallen = [["ETF's leveren elk jaar 3 procentpunt minder op", schuif(-3)], ['Het loopt zoals je hebt ingevuld', R.map(eind)], ["ETF's leveren elk jaar 3 procentpunt meer op", schuif(3)], ["ETF's zakken 34% vlak voor het einde", R.map(klap)]];
    const top = Math.max(1, ...gevallen.flatMap((g) => g[1])), beste = (v) => S.sc[v.indexOf(Math.max(...v))];
    const b1 = beste(gevallen[0][1]), b2 = beste(gevallen[1][1]);
    $('anders-uitleg').textContent = S.sc.length < 2 ? 'Voeg een tweede scenario toe om de gevoeligheid te vergelijken.'
      : b1 === b2 ? `${b2.naam} eindigt het hoogst, ook als ETF's 3 procentpunt minder opleveren.`
      : `${b2.naam} eindigt het hoogst als alles loopt zoals verwacht. Vallen ETF's 3 procentpunt tegen, dan wint ${b1.naam}.`;
    zetHtml($('anders'), gevallen.map(([n, v]) => `<div><h3>${n}</h3>${S.sc.map((s, i) => `<div class="staaf"><div title="${esc(s.naam)}"><i style="width:${klem((v[i] / top) * 100, 0, 100).toFixed(1)}%;--c:${kleur(s)}"></i></div><b>${eur(v[i])}</b></div>`).join('')}</div>`).join('')
      + `<div class="legenda">${S.sc.map((s) => `<span><i class="streep" style="--c:${kleur(s)}"></i>${esc(s.naam)}</span>`).join('')}</div>`);
  }

  function tekenDoel() {
    zetHtml($('doelen'), S.sc.map((s, i) => {
      const k = eersteMaand(R[i].totaal, S.doel), te = S.doel - eind(R[i]), nodig = benodigdeInleg(invoerVoor(s), S.doel);
      const stand = te <= 0 ? (k ? `Gehaald in ${datum(k)}` : 'Nu al gehaald') : `Komt ${eur(te)} tekort`;
      const af = nodig === null ? null : Math.ceil(nodig);
      return `<div><i class="streep" style="--c:${kleur(s)}"></i><b>${esc(s.naam || 'Zonder naam')}</b><p>${stand}. ${af === null ? '' : af ? `Nodig is ${eur(af)} per maand.` : 'Zonder inleg lukt het ook.'}</p>${S.doel ? `<div class="voortgang"><div><i style="width:${klem((eind(R[i]) / S.doel) * 100, 0, 100).toFixed(1)}%;--c:${kleur(s)}"></i></div><span>${Math.floor((eind(R[i]) / S.doel) * 100)}% van het doel</span></div>` : ''}${af !== null && af !== Math.round(s.inleg) ? `<button type="button" class="pil" id="neem-${i}" data-neem="${i}" data-v="${af}">Neem over</button>` : ''}</div>`;
    }).join(''));
  }

  let tabelKlok = 0;
  const tabelRijen = () => {
    const r = R[S.sc.indexOf(act())], uit = [];
    if (U.tabel === 'maand') for (let k = 0; k <= S.maanden; k++) uit.push([datum(k), r.inleg[k], r.opbrengst[k], r.etf[k], r.deposito[k], r.totaal[k]]);
    else { let a = 0, b = 0; for (let k = 0; k <= S.maanden; k++) { a += r.inleg[k]; b += r.opbrengst[k]; if (maandIdx(k) % 12 === 11 || k === S.maanden) { uit.push([maandIdx(k) % 12 === 11 ? String(Math.floor(maandIdx(k) / 12)) : 'tot ' + datum(k), a, b, r.etf[k], r.deposito[k], r.totaal[k]]); a = b = 0; } } }
    return uit;
  };
  function tekenTabel() {
    clearTimeout(tabelKlok);
    tabelKlok = setTimeout(() => {
      $('tabel-uitleg').textContent = `${act().naam}, ${S.metInflatie ? "in euro's van nu" : 'zonder correctie voor inflatie'}.`;
      zetHtml($('rijen'), tabelRijen().map((r) => `<tr>${r.map((v, i) => `<td>${i ? eur(v) : v}</td>`).join('')}</tr>`).join(''));
    }, 120);
  }

  function tekenPlak() {
    $('plak-tekst').textContent = `${act().naam}, ${datum(S.maanden, 1)}`;
    $('plak-som').textContent = eur(eind(R[S.sc.indexOf(act())]));
  }

  let wacht = 0;
  function teken(direct) { if (direct === true) { cancelAnimationFrame(wacht); wacht = 0; return alles(); } if (!wacht) wacht = requestAnimationFrame(() => { wacht = 0; alles(); }); }
  function alles() {
    R = S.sc.map((s) => bereken(invoerVoor(s)));
    const ver = Math.max(S.maanden, ...S.kinderen.map(vrijOp));
    const L = S.sc.map((s, i) => (ver > S.maanden ? bereken(invoerVoor(s, { maanden: ver })) : R[i]));
    tekenHeld(); tekenKlok(); tekenBuizen(); tekenInvoer(); tekenHoofd(); tekenCijfers(); tekenKinderen(L); tekenAnders(); tekenDoel(); tekenTabel(); tekenPlak();
    for (const [n, k] of [['k-beeld', 'beeld'], ['k-bereik', 'bereik'], ['k-tabel', 'tabel']]) for (const b of $(n).children) b.setAttribute('aria-pressed', b.dataset.v === String(U[k]));
    $('terug').disabled = !vorige.length; $('vooruit').disabled = !volgende.length;
  }

  /* handelingen */
  for (const [n, k] of [['k-beeld', 'beeld'], ['k-bereik', 'bereik'], ['k-tabel', 'tabel']]) $(n).addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; U[k] = k === 'bereik' ? +b.dataset.v : b.dataset.v; bewaar(); teken(); });
  $('terug').onclick = () => stap(vorige, volgende);
  $('vooruit').onclick = () => stap(volgende, vorige);
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || /text/.test(e.target.type || '')) return;
    e.preventDefault(); e.shiftKey ? stap(volgende, vorige) : stap(vorige, volgende);
  });
  $('opnieuw').onclick = () => { S = voorbeeld(); U = beginScherm(); leg(); };
  const kopie = () => {
    if (S.sc.length >= MAXSC) return;
    const vrij = [0, 1, 2, 3].find((c) => !S.sc.some((s) => s.kleur === c));
    let n = S.sc.length + 1; while (S.sc.some((s) => s.naam === 'Scenario ' + n)) n++;
    S.sc.push({ ...act(), id: id(), kleur: vrij, naam: 'Scenario ' + n }); U.act = S.sc.length - 1; eigenInvoer(); leg();
  };
  $('kopieer').onclick = kopie;
  $('verwijder').onclick = () => { if (S.sc.length < 2) return; S.sc.splice(S.sc.indexOf(act()), 1); U.act = klem(U.act, 0, S.sc.length - 1); eigenInvoer(); leg(); };
  $('buizen').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'erbij') return kopie(); U.act = +b.dataset.i; if (document.activeElement === $('naam')) $('naam').blur(); bewaar(); teken(); });
  $('naam').addEventListener('input', (e) => { act().naam = e.target.value; eigenInvoer(); teken(); });
  $('naam').addEventListener('change', leg);
  $('invoer').addEventListener('submit', (e) => e.preventDefault());
  $('eigen').onchange = (e) => { const s = act(); if (e.target.checked) { s.rendementEtf = S.rendementEtf; s.renteDeposito = S.renteDeposito; } s.eigen = e.target.checked; eigenInvoer(); leg(); };
  $('metInflatie').onchange = (e) => { S.metInflatie = e.target.checked; leg(); };
  $('stand').addEventListener('click', (e) => {
    if (e.target.id !== 'ververs') return;
    /* De einddatum blijft staan, alleen het beginpunt schuift op. */
    S.maanden = klem(S.maanden - (DEZE.jaar * 12 + DEZE.mnd - maandIdx(0)), 12, MAXMND); S.start = { ...DEZE }; leg();
  });
  $('snel').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { zetMaanden(+b.dataset.m); leg(); } });
  $('leeftijd').innerHTML = [16, 17, 18, 19, 20, 21, 23, 25, 30].map((l) => `<option value="${l}">${l} jaar</option>`).join('');
  $('leeftijd').onchange = (e) => { S.leeftijd = +e.target.value; eigenInvoer(); leg(); };
  $('kinderen').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'kind-erbij') S.kinderen.push({ id: id(), naam: 'Kind ' + (S.kinderen.length + 1), jaar: DEZE.jaar, mnd: DEZE.mnd });
    else S.kinderen.splice(+b.dataset.weg, 1);
    eigenInvoer(); leg();
  });
  $('kinderen').addEventListener('input', (e) => { const v = e.target, k = S.kinderen[+v.closest('.kind').dataset.i]; k[v.dataset.k] = v.dataset.k === 'naam' ? v.value : +v.value; eigenInvoer(); teken(); });
  $('kinderen').addEventListener('change', leg);
  $('doelen').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.sc[+b.dataset.neem].inleg = +b.dataset.v; U.act = +b.dataset.neem; eigenInvoer(); leg(); });
  $('kopieer-tabel').onclick = async (e) => {
    const b = e.currentTarget, kop = ['Maand', 'Inleg', 'Opbrengst', "ETF's", 'Deposito', 'Totaal'];
    const t = [kop, ...tabelRijen().map((r) => r.map((v, i) => (i ? v.toFixed(2).replace('.', ',') : v)))].map((r) => r.join('\t')).join('\n');
    try { await navigator.clipboard.writeText(t); b.textContent = 'Gekopieerd'; } catch { b.textContent = 'Kopiëren lukt niet'; }
    setTimeout(() => { b.textContent = 'Kopieer tabel'; }, 1800);
  };

  /* start */
  const hot = window.claude?.hot;
  function start(d) {
    let bron = d?.S ? d : null;
    if (!bron) try { bron = JSON.parse(localStorage.getItem(SLEUTEL)); } catch { /* geen opgeslagen plan */ }
    if (bron?.S) { S = herstel(bron.S); U = { ...U, ...bron.U }; if (!['vergelijk', 'opbouw'].includes(U.beeld)) U.beeld = 'vergelijk'; if (![0, 12, 60, 120].includes(U.bereik)) U.bereik = 0; U.act = klem(U.act | 0, 0, S.sc.length - 1); }
    laatst = JSON.stringify(S);
    teken(true);
    veer.nu = veer.doel; tekenBlob(0); blobKijk.observe($('blob'));
  }
  hot?.snapshot?.(() => ({ S, U }));
  if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});

  let breed = 0;
  const maat = new ResizeObserver(() => { const w = $('hoofd').clientWidth; if (w !== breed) { breed = w; tekenHoofd(); } });
  maat.observe($('hoofd'));
  /* Kleine balk met de uitkomst zodra de kop en de grafiek uit beeld zijn. */
  const zicht = new Map();
  const kijk = new IntersectionObserver((es) => { for (const e of es) zicht.set(e.target, e.isIntersecting); $('plak').hidden = [...zicht.values()].some(Boolean); });
  kijk.observe($('kop')); kijk.observe($('hoofd'));
}
