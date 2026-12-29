/* Scherm van het spaarplan. De berekening staat in rekenmodel.js. */
{
  const { bereken } = Rekenmodel;
  const $ = (id) => document.getElementById(id);
  const klem = (v, a, b) => Math.min(b, Math.max(a, v));
  const INKT = '#1b211e', RAND = '#d6dcd8', ORANJE = '#d95214';
  const MND = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  const SLEUTEL = 'spaarplan-v2', OUD = 'spaarplan-kinderen-v1';

  const fE = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const fG = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 2 });
  const fD = new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const eur = (v) => fE.format(Math.round(v) || 0);
  const plus = (v, t) => (Math.round(v * 10) > 0 ? '+' : Math.round(v * 10) < 0 ? '−' : '') + t;
  const verschilEur = (v) => { v = Math.round(v); return plus(v, eur(Math.abs(v))); };
  const verschilPct = (v) => plus(v, fD.format(Math.abs(v)) + '%');
  const nu = new Date(), BEGIN = nu.getFullYear() * 12 + nu.getMonth();
  const datum = (k) => MND[(BEGIN + k) % 12] + ' ' + Math.floor((BEGIN + k) / 12);

  const VELD = {
    startEtf: { lab: 'Startbedrag', euro: 1, tot: 100000, stap: 500, std: 5000 },
    rendementEtf: { lab: 'Rendement', tot: 12, stap: 0.1, std: 6, min: -50, max: 50 },
    startDeposito: { lab: 'Startbedrag', euro: 1, tot: 100000, stap: 500, std: 5000 },
    renteDeposito: { lab: 'Rente', tot: 12, stap: 0.1, std: 3.5, min: -20, max: 50 },
    inleg: { lab: 'Bedrag', euro: 1, tot: 1500, stap: 10, std: 50 },
    deelEtf: { lab: "Naar ETF's", tot: 100, stap: 5, std: 75, max: 100 },
    inflatie: { lab: 'Gemiddeld', tot: 12, stap: 0.1, std: 2.5, min: -20, max: 50 },
  };
  const grens = (n, v) => klem(v, VELD[n].min ?? 0, VELD[n].max ?? 1e8);
  const standaard = () => ({ ...Object.fromEntries(Object.keys(VELD).map((n) => [n, VELD[n].std])), metInflatie: true, jaren: 15, versie: 3 });

  /* Opgeslagen gegevens kunnen oud of beschadigd zijn. Wat niet klopt valt terug op de standaard. */
  function herstel(d) {
    const uit = standaard();
    if (d?.S?.sc?.length) { /* eerste versie met losse scenario's, daarvan nemen we het gekozen scenario over */
      const s = d.S.sc[klem(d.U?.act | 0, 0, d.S.sc.length - 1)] || {}, t = s.eigen ? s : d.S;
      d = { ...s, rendementEtf: t.rendementEtf, renteDeposito: t.renteDeposito, inflatie: d.S.inflatie, metInflatie: d.S.metInflatie, jaren: d.S.maanden / 12 };
    }
    /* Wie de vorige standaard van 200 euro en 50% nooit heeft aangepast krijgt de nieuwe. */
    if (d && d.versie !== 3 && d.inleg === 200 && d.deelEtf === 50) d = { ...d, inleg: undefined, deelEtf: undefined };
    for (const n in VELD) if (Number.isFinite(d?.[n])) uit[n] = grens(n, d[n]);
    if (Number.isFinite(d?.jaren)) uit.jaren = klem(Math.round(d.jaren), 1, 30);
    if (typeof d?.metInflatie === 'boolean') uit.metInflatie = d.metInflatie;
    return uit;
  }
  let S = standaard(), eerder = null;
  function bewaar() { try { localStorage.setItem(SLEUTEL, JSON.stringify(S)); } catch { /* opslag is niet beschikbaar */ } }
  function wijzig(nieuw) { Object.assign(S, nieuw); eerder = null; bewaar(); teken(); }

  /* invoervelden */
  /* Een punt is bij euro's een scheiding voor duizendtallen en bij procenten een komma. */
  function lees(n, t) {
    t = t.replace(/[€%\s\u00a0]/g, '');
    if (VELD[n].euro && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    else if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    return /^-?\d*\.?\d*$/.test(t) && /\d/.test(t) ? grens(n, parseFloat(t)) : null;
  }
  for (const vak of document.querySelectorAll('[data-veld]')) {
    const n = vak.dataset.veld, f = VELD[n];
    vak.innerHTML = `<div class="regel"><label for="${n}">${f.lab}</label><div class="getal">${f.euro ? '<span>€</span>' : ''}<input id="${n}" type="text" inputmode="decimal">${f.euro ? '' : '<span>%</span>'}</div></div><input id="${n}-schuif" type="range" step="${f.stap}" aria-label="${f.lab}">`;
    const veld = $(n), schuif = $(n + '-schuif');
    veld.addEventListener('input', () => { const v = lees(n, veld.value); veld.parentNode.classList.toggle('fout', v === null); if (v !== null) wijzig({ [n]: v }); });
    veld.addEventListener('focus', () => veld.select());
    veld.addEventListener('blur', () => { veld.parentNode.classList.remove('fout'); veld.value = fG.format(S[n]); });
    veld.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); veld.blur(); }
      const d = { ArrowUp: 1, ArrowDown: -1 }[e.key];
      if (d) { e.preventDefault(); wijzig({ [n]: grens(n, +(S[n] + d * f.stap).toFixed(4)) }); veld.value = fG.format(S[n]); }
    });
    schuif.addEventListener('input', () => wijzig({ [n]: +schuif.value }));
  }
  function tekenVelden() {
    for (const n in VELD) {
      const f = VELD[n], v = S[n], veld = $(n), schuif = $(n + '-schuif');
      if (document.activeElement !== veld) veld.value = fG.format(v);
      schuif.min = Math.min(0, v); schuif.max = Math.max(f.tot, v); schuif.value = v;
      schuif.style.setProperty('--p', ((v - schuif.min) / (schuif.max - schuif.min)) * 100 + '%');
      schuif.setAttribute('aria-valuetext', f.euro ? eur(v) : fG.format(v) + '%');
    }
    $('metInflatie').checked = S.metInflatie;
    $('inflatie-stand').textContent = S.metInflatie ? 'Telt mee' : 'Telt niet mee';
    document.querySelector('[data-veld=inflatie]').classList.toggle('uit', !S.metInflatie);
  }

  /* draaiknop, een rondje is dertig jaar */
  const klok = $('klok'), KR = 100;
  const ring = (g, r) => [130 + r * Math.sin((g * Math.PI) / 180), 130 - r * Math.cos((g * Math.PI) / 180)].map((v) => v.toFixed(2));
  klok.innerHTML = `<defs><linearGradient id="kv" x2="0" y2="1"><stop stop-color="#ff965f"/><stop offset="1" stop-color="#f66a2e"/></linearGradient></defs>
    <circle cx="130" cy="130" r="${KR}" fill="none" stroke="#cdd4cf" stroke-width="8"/>
    ${[0, 90, 180, 270].map((g) => { const [a, b] = ring(g, 91), [c, d] = ring(g, 109); return `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${INKT}" stroke-width="1.5"/>`; }).join('')}
    <path id="k-boog" fill="none" stroke="url(#kv)" stroke-width="8" stroke-linecap="round"/>
    <circle class="greep" cx="130" cy="130" r="${KR}" fill="none" stroke="transparent" stroke-width="54" pointer-events="stroke"/>
    <circle class="greep" id="k-knop" r="13" fill="${ORANJE}" stroke="#e6ebe7" stroke-width="5"/>
    <text x="130" y="137" font-size="42" font-weight="500" letter-spacing="-1.5" id="k-jaar"></text><text x="130" y="161" font-size="15" style="fill:#525d57" id="k-tot"></text>`;
  function tekenKlok() {
    const g = S.jaren * 12, [a, b] = ring(g, KR);
    $('k-boog').setAttribute('d', g >= 360 ? `M130 30A100 100 0 1 1 129.99 30` : `M130 30A100 100 0 ${g > 180 ? 1 : 0} 1 ${a} ${b}`);
    $('k-knop').setAttribute('cx', a); $('k-knop').setAttribute('cy', b);
    $('k-jaar').textContent = S.jaren + ' jaar'; $('k-tot').textContent = 'tot ' + Math.floor((BEGIN + g) / 12);
    klok.setAttribute('aria-valuenow', S.jaren); klok.setAttribute('aria-valuetext', `${S.jaren} jaar, tot ${datum(g)}`);
  }
  const zetJaren = (j) => { j = klem(Math.round(j), 1, 30); if (j !== S.jaren) wijzig({ jaren: j }); };
  let sleep = false;
  const vanMuis = (e) => { const r = klok.getBoundingClientRect(), g = (Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 6) / Math.PI * 2.5; return g < 0 ? g + 30 : g; };
  klok.addEventListener('pointerdown', (e) => { if (!e.target.classList.contains('greep')) return; sleep = true; klok.setPointerCapture(e.pointerId); klok.focus({ preventScroll: true }); zetJaren(vanMuis(e) < 0.5 ? 30 : vanMuis(e)); });
  /* Voorbij de top mag de knop niet doorspringen van dertig jaar naar een jaar. */
  klok.addEventListener('pointermove', (e) => { if (!sleep) return; const j = vanMuis(e); zetJaren(Math.abs(j - S.jaren) > 15 ? (S.jaren > 15 ? 30 : 1) : j); });
  for (const t of ['pointerup', 'pointercancel']) klok.addEventListener(t, () => { sleep = false; });
  klok.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5, Home: -30, End: 30 }[e.key];
    if (d) { e.preventDefault(); zetJaren(S.jaren + d); }
  });

  /* grafiek met een punt per maand */
  const svg = $('grafiek'), tip = $('tip');
  let G = null, wijst = null;
  function stappen(hi, n) {
    const ruw = hi / n || 1, m = 10 ** Math.floor(Math.log10(ruw)), st = [1, 2, 2.5, 5, 10].map((x) => x * m).find((x) => x >= ruw), uit = [];
    for (let v = 0; v < hi + st * 0.999; v += st) uit.push(v);
    return uit;
  }
  function tekenGrafiek(lijnen) {
    const W = svg.clientWidth; if (!W) return;
    const smal = W < 560, n = S.jaren * 12, P = (v) => v.toFixed(1), h = smal ? 270 : 264;
    const ts = stappen(Math.max(1, ...lijnen.map((l) => Math.max(...l.reeks))), smal ? 4 : 5), hi = ts.at(-1);
    const as = (v) => (smal ? fG.format(v) : eur(v));
    const L = Math.max(...ts.map((t) => as(t).length)) * 8 + 14, R = smal ? 84 : 150, T = 14, B = T + h;
    const x = (k) => L + (k / n) * (W - L - R), y = (v) => B - (v / hi) * h;
    let s = ts.map((t) => `<line x1="${L}" x2="${W - R}" y1="${P(y(t))}" y2="${P(y(t))}" stroke="#c2cbc5"/><text class="as" x="${L - 8}" y="${P(y(t) + 5)}" text-anchor="end">${as(t)}</text>`).join('');
    const perM = (W - L - R) / n;
    if (n <= 24) { const st = Math.ceil(50 / perM); for (let k = 0; k <= n; k += st) s += `<text x="${P(x(k))}" y="${B + 23}" text-anchor="middle">${datum(k).slice(0, 3)}</text>`; }
    else {
      const st = [1, 2, 3, 5, 10].find((j) => j * 12 * perM >= 48) || 10;
      for (let j = Math.ceil(Math.ceil(BEGIN / 12) / st) * st; j * 12 - BEGIN <= n; j += st) { const px = P(x(j * 12 - BEGIN)); s += `<line x1="${px}" x2="${px}" y1="${B}" y2="${B + 5}" stroke="#8b9690"/><text x="${px}" y="${B + 23}" text-anchor="middle">${j}</text>`; }
    }
    for (const l of [...lijnen].reverse()) s += `<path d="M${l.reeks.map((v, k) => P(x(k)) + ' ' + P(y(v))).join('L')}" fill="none" stroke="${l.kleur}" stroke-width="${l.hoofd ? 4 : 2}"${l.stippel ? ' stroke-dasharray="2 6"' : ''} stroke-linejoin="round" stroke-linecap="round"/><circle cx="${P(x(n))}" cy="${P(y(l.reeks[n]))}" r="${l.hoofd ? 7 : 5}" fill="${l.kleur}" stroke="${RAND}" stroke-width="2"/>`;
    /* namen aan het einde van elke lijn, uit elkaar geschoven als ze te dicht op elkaar staan */
    const ends = lijnen.map((l) => ({ l, y: y(l.reeks[n]) })).sort((a, b) => a.y - b.y), gat = smal ? 36 : 42;
    ends.forEach((e, i) => { e.ly = Math.max(e.y, i ? ends[i - 1].ly + gat : T + 14); });
    for (let i = ends.length - 1; i >= 0; i--) ends[i].ly = Math.min(ends[i].ly, i === ends.length - 1 ? B - 14 : ends[i + 1].ly - gat);
    for (const e of ends) {
      const xe = x(n), tx = xe + 20;
      if (Math.abs(e.ly - e.y) > 5) s += `<path d="M${P(xe + 8)} ${P(e.y)}L${P(tx - 4)} ${P(e.ly)}" stroke="#8b9690"/>`;
      s += `<text class="nm" x="${tx}" y="${P(e.ly - 2)}">${smal ? e.l.kort : e.l.naam}</text><text class="as" x="${tx}" y="${P(e.ly + 15)}">${smal ? fG.format(Math.round(e.l.reeks[n])) : eur(e.l.reeks[n])}</text>`;
    }
    svg.setAttribute('height', B + 34); svg.setAttribute('viewBox', `0 0 ${W} ${B + 34}`);
    svg.innerHTML = s + '<g></g>';
    G = { lijnen, x, y, n, L, T, B, W };
    wijs(wijst);
  }
  function wijs(k) {
    if (!G) return;
    if (k === null) { wijst = null; tip.hidden = true; svg.lastElementChild.innerHTML = ''; return; }
    k = wijst = klem(k, 0, G.n);
    const px = G.x(k);
    svg.lastElementChild.innerHTML = `<line x1="${px}" x2="${px}" y1="${G.T}" y2="${G.B}" stroke="${INKT}"/>` + G.lijnen.map((l) => `<circle cx="${px}" cy="${G.y(l.reeks[k])}" r="5" fill="${l.kleur}" stroke="${RAND}" stroke-width="2"/>`).join('');
    tip.innerHTML = `<b>${datum(k)}</b><div>${G.lijnen.map((l) => `<span${l.stippel ? ' class="stippel"' : ''} style="--c:${l.kleur}"></span><b>${eur(l.reeks[k])}</b><i>${l.naam}</i>`).join('')}</div>`;
    tip.hidden = false;
    /* Het venster komt waar het de lijnen niet afdekt. Op een telefoon is dat onder de grafiek. */
    const vak = svg.parentNode, rv = vak.getBoundingClientRect(), rs = svg.getBoundingClientRect(), b = tip.offsetWidth, h = tip.offsetHeight;
    const x0 = rs.left - rv.left + px, y0 = rs.top - rv.top, diepst = Math.max(...G.lijnen.map((l) => G.y(l.reeks[k]))), onder = G.B - diepst > h + 20;
    const smal = G.W < 560, rechts = x0 + b + 20 < vak.clientWidth;
    tip.style.left = klem(smal ? x0 - b / 2 : onder ? (rechts ? x0 + 16 : x0 - b - 16) : x0 - b - 16 > 0 ? x0 - b - 16 : x0 + 16, 4, Math.max(4, vak.clientWidth - b - 4)) + 'px';
    tip.style.top = (smal ? y0 + G.B + 8 : onder ? y0 + G.B - h - 8 : y0 + G.T) + 'px';
    svg.setAttribute('aria-label', `${datum(k)}. ` + G.lijnen.map((l) => `${l.naam} ${eur(l.reeks[k])}`).join(', '));
  }
  const opX = (e) => { if (G) wijs(Math.round(((e.clientX - svg.getBoundingClientRect().left - G.L) / (G.x(G.n) - G.L)) * G.n)); };
  svg.addEventListener('pointermove', opX);
  svg.addEventListener('pointerdown', (e) => { svg.classList.add('aanraak'); opX(e); });
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') wijs(null); });
  svg.addEventListener('blur', () => wijs(null));
  svg.addEventListener('keydown', (e) => {
    svg.classList.remove('aanraak');
    const k = wijst ?? -1, naar = { ArrowRight: k + 1, ArrowLeft: k - 1, PageUp: k + 12, PageDown: k - 12, Home: 0, End: G.n }[e.key];
    if (naar !== undefined) { e.preventDefault(); wijs(naar); }
    if (e.key === 'Escape') wijs(null);
  });
  document.addEventListener('pointerdown', (e) => { if (!svg.contains(e.target) && wijst !== null) wijs(null); });

  /* alles tekenen */
  function alles() {
    const n = S.jaren * 12, start = S.startEtf + S.startDeposito, basis = { ...S, maanden: n };
    const mijn = bereken(basis), tot = mijn.totaal[n];
    const bank = bereken({ ...basis, rendementEtf: 0, renteDeposito: 0 }).totaal, verschil = tot - bank[n];
    const reeksen = [{ naam: 'Jouw verdeling', kort: 'Jij', reeks: mijn.totaal, kleur: ORANJE, hoofd: true },
      { naam: "Alles in ETF's", kort: "ETF's", reeks: bereken({ ...basis, startEtf: start, startDeposito: 0, deelEtf: 100 }).totaal, kleur: '#39443f' },
      { naam: 'Alles op deposito', kort: 'Deposito', reeks: bereken({ ...basis, startEtf: 0, startDeposito: start, deelEtf: 0 }).totaal, kleur: '#7d8983' },
      { naam: 'Bank zonder rente', kort: 'Bank', reeks: bank, kleur: '#525d57', stippel: true }];
    const lijnen = reeksen.filter((l) => l.hoofd || Math.abs(l.reeks[n] - tot) >= 1);
    $('tabel-uitleg').textContent = `In ${datum(n)}` + (S.metInflatie ? ", in euro's van nu" : '');
    $('rijen').innerHTML = reeksen.map((l) => {
      const v = l.reeks[n], d = v - bank[n];
      return `<tr${l.hoofd ? ' class="mijn"' : ''}><th scope="row"><span class="streep${l.stippel ? ' stippel' : ''}" style="--c:${l.kleur}"></span>${l.naam}</th><td>${eur(v)}</td>`
        + (l.reeks === bank ? '<td>€ 0</td><td>0%</td></tr>' : `<td>${verschilEur(d)}</td><td>${bank[n] ? verschilPct((d / bank[n]) * 100) : '0%'}</td></tr>`);
    }).join('');
    $('kop-boven').textContent = `In ${datum(n)} heb je`;
    $('kop').textContent = eur(tot);
    $('kop-onder').textContent = S.metInflatie ? `in euro's van nu, ${eur(mijn.nominaal[n])} op de rekening` : 'op de rekening, zonder inflatie';
    $('ingelegd').textContent = eur(mijn.ingelegd[n]); $('verschil').textContent = eur(Math.abs(verschil));
    $('verschil-naam').textContent = verschil < 0 ? 'Minder dan de bank' : 'Meer dan de bank';
    $('plak-tekst').textContent = `In ${datum(n)}`; $('plak-som').textContent = eur(tot);
    $('opnieuw').textContent = eerder ? 'Zet mijn bedragen terug' : 'Begin opnieuw';
    tekenVelden(); tekenKlok(); tekenGrafiek(lijnen);
  }
  let wacht = 0;
  const teken = () => { if (!wacht) wacht = requestAnimationFrame(() => { wacht = 0; alles(); }); };

  $('metInflatie').onchange = (e) => wijzig({ metInflatie: e.target.checked });
  $('invoer').addEventListener('submit', (e) => e.preventDefault());
  $('opnieuw').onclick = () => { const oud = S; S = eerder || standaard(); eerder = eerder ? null : oud; bewaar(); teken(); };

  /* start */
  const hot = window.claude?.hot;
  function start(d) {
    let bron = d && Object.keys(d).length ? d : null;
    if (!bron) try {
      bron = JSON.parse(localStorage.getItem(SLEUTEL) || localStorage.getItem(OUD));
    } catch { /* geen bruikbaar opgeslagen plan */ }
    S = herstel(bron); bewaar();
    try { localStorage.removeItem(OUD); } catch { /* opslag is niet beschikbaar */ }
    alles();
  }
  hot?.snapshot?.(() => S);
  if (hot?.ready) hot.ready(start); else start(hot?.data);

  let breed = svg.clientWidth;
  const maat = new ResizeObserver(() => { if (svg.clientWidth !== breed) { breed = svg.clientWidth; teken(); } });
  maat.observe(svg);
  /* Kleine balk met de uitkomst zodra het bedrag en de grafiek uit beeld zijn. */
  const zicht = new Map();
  const kijk = new IntersectionObserver((es) => { for (const e of es) zicht.set(e.target, e.isIntersecting); $('plak').hidden = [...zicht.values()].some(Boolean); });
  kijk.observe($('kop')); kijk.observe(svg);
}
