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
  const verschilPct = (v) => (Math.round(v * 10) ? plus(v, fD.format(Math.abs(v)) + '%') : '0%');
  const eurInleg = (v) => (Number.isInteger(v) ? eur(v) : '€\u00a0' + v.toFixed(2).replace('.', ','));
  const nu = new Date(), BEGIN = nu.getFullYear() * 12 + nu.getMonth();
  const datum = (k) => MND[(BEGIN + k) % 12] + ' ' + Math.floor((BEGIN + k) / 12);

  const VELD = {
    startEtf: { lab: 'Startbedrag', euro: 1, tot: 100000, stap: 500, std: 5000 },
    rendementEtf: { lab: 'Rendement', tot: 12, stap: 0.1, std: 6, min: -50, max: 50 },
    startDeposito: { lab: 'Startbedrag', euro: 1, tot: 100000, stap: 500, std: 5000 },
    renteDeposito: { lab: 'Rente', tot: 12, stap: 0.1, std: 3.5, min: -20, max: 50 },
    inleg: { lab: 'Eerste bedrag', euro: 1, tot: 1000, stap: 10, std: 50 },
    inleg2: { lab: 'Tweede bedrag', euro: 1, tot: 1000, stap: 10, std: 100 },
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
    if (!Number.isFinite(d?.inleg2) && uit.inleg && uit.inleg !== VELD.inleg.std) uit.inleg2 = grens('inleg2', uit.inleg * 2);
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

  $('jaren').addEventListener('input', (e) => wijzig({ jaren: +e.target.value }));
  function tekenLooptijd() {
    const n = S.jaren * 12, balk = $('jaren');
    balk.value = S.jaren; balk.style.setProperty('--p', ((S.jaren - 1) / 29) * 100 + '%');
    balk.setAttribute('aria-valuetext', `${S.jaren} jaar, tot ${datum(n)}`);
    $('jaren-uit').textContent = S.jaren + ' jaar'; $('jaren-tot').textContent = 'tot ' + datum(n);
  }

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
    const smal = W < 560, n = S.jaren * 12, P = (v) => v.toFixed(1), h = smal ? 270 : 320;
    const ts = stappen(Math.max(1, ...lijnen.map((l) => Math.max(...l.reeks))), smal ? 4 : 5), hi = ts.at(-1);
    const as = (v) => (smal ? fG.format(v) : eur(v));
    const L = Math.max(...ts.map((t) => as(t).length)) * 8 + 14, R = smal ? 84 : 212, T = 14, B = T + h;
    const x = (k) => L + (k / n) * (W - L - R), y = (v) => B - (v / hi) * h;
    let s = ts.map((t) => `<line x1="${L}" x2="${W - R}" y1="${P(y(t))}" y2="${P(y(t))}" stroke="#c2cbc5"/><text class="as" x="${L - 8}" y="${P(y(t) + 5)}" text-anchor="end">${as(t)}</text>`).join('');
    const perM = (W - L - R) / n;
    if (n <= 24) { const st = Math.ceil(50 / perM); for (let k = 0; k <= n; k += st) s += `<text x="${P(x(k))}" y="${B + 23}" text-anchor="middle">${datum(k).slice(0, 3)}</text>`; }
    else {
      const st = [1, 2, 3, 5, 10].find((j) => j * 12 * perM >= 48) || 10;
      for (let j = Math.ceil(Math.ceil(BEGIN / 12) / st) * st; j * 12 - BEGIN <= n; j += st) { const px = P(x(j * 12 - BEGIN)); s += `<line x1="${px}" x2="${px}" y1="${B}" y2="${B + 5}" stroke="#8b9690"/><text x="${px}" y="${B + 23}" text-anchor="middle">${j}</text>`; }
    }
    for (const l of [...lijnen].reverse()) s += `<path d="M${l.reeks.map((v, k) => P(x(k)) + ' ' + P(y(v))).join('L')}" fill="none" stroke="${l.kleur}" stroke-width="${l.hoofd ? 4 : 2}"${l.soort ? ` stroke-dasharray="${l.soort === 'stippel' ? '2 6' : '9 7'}"` : ''} stroke-linejoin="round" stroke-linecap="round"/><circle cx="${P(x(n))}" cy="${P(y(l.reeks[n]))}" r="${l.hoofd ? 7 : 5}" fill="${l.kleur}" stroke="${RAND}" stroke-width="2"/>`;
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
    tip.innerHTML = `<b>${datum(k)}</b><div>${G.lijnen.map((l) => `<span class="${l.soort || ''}" style="--c:${l.kleur}"></span><b>${eur(l.reeks[k])}</b><i>${l.naam}</i>`).join('')}</div>`;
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
    const etf = { startEtf: start, startDeposito: 0, deelEtf: 100 }, dep = { startEtf: 0, startDeposito: start, deelEtf: 0 }, geen = { rendementEtf: 0, renteDeposito: 0 };
    const een = `${eurInleg(S.inleg)}`, twee = `${eurInleg(S.inleg2)}`;
    const mijn = bereken(basis), tot = mijn.totaal[n];
    const reeksen = [{ naam: 'Jouw verdeling', kort: 'Jij', extra: {}, kleur: ORANJE, hoofd: true },
      { naam: "Alles in ETF's", kort: "ETF's", extra: etf, kleur: '#39443f' },
      { naam: 'Alles op deposito', kort: 'Deposito', extra: dep, kleur: '#7d8983' },
      { naam: 'Bank zonder rente', kort: 'Bank', extra: geen, kleur: '#525d57', soort: 'stippel' }]
      .map((l) => ({ ...l, reeks: bereken({ ...basis, ...l.extra }).totaal, reeks2: bereken({ ...basis, ...l.extra, inleg: S.inleg2 }).totaal }));
    const bank = reeksen[3].reeks[n], verschil = tot - bank, extra = reeksen[0].reeks2[n] - tot;
    const tweede = { naam: `Jouw verdeling met ${twee}`, kort: 'Met ' + fG.format(S.inleg2), reeks: reeksen[0].reeks2, kleur: ORANJE, soort: 'streepjes' };
    /* Een lijn die precies op de jouwe ligt voegt niets toe. */
    const lijnen = [reeksen[0], tweede, ...reeksen.slice(1)].filter((l) => l.hoofd || Math.abs(l.reeks[n] - tot) >= 1);

    $('kop-boven').textContent = `Met ${een} per maand heb je in ${datum(n)}`;
    $('kop').textContent = eur(tot);
    $('kop-onder').textContent = S.metInflatie ? `in euro's van nu, ${eur(mijn.nominaal[n])} op de rekening` : 'op de rekening, zonder inflatie';
    $('ingelegd').textContent = eur(mijn.ingelegd[n]);
    $('verschil').textContent = eur(Math.abs(verschil)); $('verschil-naam').textContent = verschil < 0 ? 'Minder dan de bank' : 'Meer dan de bank';
    $('extra').textContent = eur(Math.abs(extra)); $('extra-naam').textContent = `${extra < 0 ? 'Minder' : 'Extra'} bij ${twee} per maand`;
    $('plak').innerHTML = [[een, tot], [twee, reeksen[0].reeks2[n]]].slice(0, S.inleg === S.inleg2 ? 1 : 2).map(([i, v]) => `<span>Met ${i}<b>${eur(v)}</b></span>`).join('');
    $('opnieuw').textContent = eerder ? 'Zet mijn bedragen terug' : 'Begin opnieuw';

    const waarde = `in ${datum(n)}` + (S.metInflatie ? ", in euro's van nu" : ''), rij = (l, cellen) => `<tr${l.hoofd ? ' class="mijn"' : ''}><th scope="row"><span class="streep ${l.soort || ''}" style="--c:${l.kleur}"></span>${l.naam}</th>${cellen.map((c) => `<td>${c}</td>`).join('')}</tr>`;
    $('uitleg-bank').textContent = `Met ${een} per maand, ${waarde}.`;
    $('rijen-bank').innerHTML = reeksen.map((l) => { const v = l.reeks[n], d = v - bank; return rij(l, [eur(v), verschilEur(d), bank ? verschilPct((d / bank) * 100) : '0%']); }).join('');
    const meer = (S.inleg2 - S.inleg) * n;
    $('h-inleg').textContent = `Verschil tussen ${een} en ${twee} per maand`;
    $('uitleg-inleg').textContent = meer ? `Je legt in totaal ${eur(Math.abs(meer))} ${meer < 0 ? 'minder' : 'meer'} in. Bedragen ${waarde}.` : 'Vul twee verschillende bedragen in om het verschil te zien.';
    $('kol-1').textContent = een; $('kol-2').textContent = twee;
    $('rijen-inleg').innerHTML = reeksen.map((l) => rij(l, [eur(l.reeks[n]), eur(l.reeks2[n]), verschilEur(l.reeks2[n] - l.reeks[n])])).join('');
    tekenVelden(); tekenLooptijd(); tekenGrafiek(lijnen);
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
