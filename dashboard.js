/* Scherm van het spaarplan. De berekening staat in rekenmodel.js, de beweging in beweging.js.

   Elke instelling heeft een veer. Per beeldje rekenen we met de getoonde instellingen alles een keer
   door, dus bedragen, lijnen, assen en tabellen horen altijd bij elkaar. In rust zijn de getoonde
   instellingen precies de ingestelde en staat overal de exacte uitkomst. */
{
  const { bereken } = Rekenmodel;
  const $ = (id) => document.getElementById(id);
  const { klem, Veer, Getal, loop, teken, naar, motionValue } = Beweging;
  const ORANJE = '#d95214';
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
  let S = standaard(), eerder = null, mee = false; /* mee: de velden lopen zichtbaar mee, alleen bij opnieuw beginnen */
  let bewaart = 0;
  function bewaar() { clearTimeout(bewaart); bewaart = 0; try { localStorage.setItem(SLEUTEL, JSON.stringify(S)); } catch { /* opslag is niet beschikbaar */ } }
  addEventListener('pagehide', () => bewaart && bewaar());
  document.addEventListener('visibilitychange', () => document.hidden && bewaart && bewaar());

  /* ---------- getoonde instellingen ---------- */
  const punt = (s) => ({ ...Object.fromEntries(Object.keys(VELD).map((n) => [n, s[n]])), aan: +s.metInflatie, jaren: s.jaren });
  const toon = Object.fromEntries(Object.entries(punt(S)).map(([n, v]) => [n, new Veer(v, 'vloei', (VELD[n]?.tot ?? 30) * 5e-5)]));
  const getoond = () => Object.fromEntries(Object.entries(toon).map(([n, v]) => [n, v.x]));
  function stap(dt) {
    let beweegt = !!overgang && overgang.s.stap(dt);
    for (const n in toon) beweegt = toon[n].stap(dt) || beweegt;
    teken(beeld); return beweegt;
  }
  /* Bij opnieuw beginnen veranderen alle instellingen tegelijk. Zou elke instelling dan los bewegen, dan kan
     een bedrag eerst stijgen en daarna pas dalen. Daarom gaat de oude uitkomst rechtstreeks over in de nieuwe.
     Wat je tijdens die overgang zelf verandert doet meteen mee. */
  let overgang = null, laatste = null;

  const TEMPO = { sleep: 'direct', toets: 'snap', stap: 'vloei', samen: 'samen' };
  let nieuw = true; /* er is een instelling veranderd sinds het vorige beeldje */
  function ga(soort) {
    const p = punt(S);
    if (soort === 'samen') { overgang = { van: laatste, s: new Veer(0, 'samen', 5e-5).naar(1), zelf: new Set() }; mee = true; }
    for (const n in p) if (p[n] !== toon[n].doel) {
      if (overgang && soort !== 'samen' && !overgang.zelf.has(n)) {
        overgang.zelf.add(n); toon[n].zet(toon[n].doel);
        schuiven[n]?.wissel(() => schuiven[n].zet(toon[n].x));
      }
      toon[n].naar(p[n], TEMPO[soort]);
    }
    nieuw = true;
    if (soort !== 'sleep') tikAan = true;
    clearTimeout(bewaart); bewaart = setTimeout(bewaar, 250);
    loop(stap);
  }
  function wijzig(n, soort = 'stap') { Object.assign(S, n); eerder = null; ga(soort); }

  /* ---------- uitkomsten ---------- */
  const SCENARIO = [
    { naam: 'Jouw verdeling', kort: 'Jij', kleur: ORANJE, hoofd: true, extra: () => ({}) },
    { naam: "Alles in ETF's", kort: "ETF's", kleur: '#39443f', extra: (start) => ({ startEtf: start, startDeposito: 0, deelEtf: 100 }) },
    { naam: 'Alles op deposito', kort: 'Deposito', kleur: '#7d8983', extra: (start) => ({ startEtf: 0, startDeposito: start, deelEtf: 0 }) },
    { naam: 'Bank zonder rente', kort: 'Bank', kleur: '#525d57', soort: 'stippel', extra: () => ({ rendementEtf: 0, renteDeposito: 0 }) },
  ];
  /* Rekent alle scenario's door voor beide bedragen. jaren mag tijdens een overgang gebroken zijn. */
  function reken(p) {
    const n = Math.round(p.jaren * 12 * 1e6) / 1e6, start = p.startEtf + p.startDeposito;
    const basis = { ...p, inflatie: p.inflatie * p.aan, metInflatie: p.aan > 0, maanden: Math.ceil(n) };
    const rij = SCENARIO.map((s) => {
      const q = { ...basis, ...s.extra(start) }, a = bereken(q), b = bereken({ ...q, inleg: p.inleg2 });
      return { a, b, een: Grafiek.op(a.totaal, n), twee: Grafiek.op(b.totaal, n) };
    });
    return { n, rij, nominaal: Grafiek.op(rij[0].a.nominaal, n), ingelegd: Grafiek.op(rij[0].a.ingelegd, n), reeksen: [rij[0].a, rij[0].b, rij[1].a, rij[2].a, rij[3].a].map((r) => r.totaal) };
  }

  /* Van de oude naar de nieuwe uitkomst. De lijnen worden vergeleken op hetzelfde deel van de looptijd,
     dus het eindpunt van een lijn is altijd het bedrag dat ernaast staat. */
  function meng(van, naar, f) {
    if (f >= 1) return naar;
    const l = (a, b) => a + (b - a) * f, n = l(van.n, naar.n), N = Math.max(1, Math.ceil(n));
    return {
      n, nominaal: l(van.nominaal, naar.nominaal), ingelegd: l(van.ingelegd, naar.ingelegd),
      rij: naar.rij.map((r, i) => ({ een: l(van.rij[i].een, r.een), twee: l(van.rij[i].twee, r.twee) })),
      reeksen: naar.reeksen.map((r, i) => Array.from({ length: N + 1 }, (_, k) => { const q = Math.min(1, k / n); return l(Grafiek.op(van.reeksen[i], q * van.n), Grafiek.op(r, q * naar.n)); })),
    };
  }

  /* ---------- invoervelden ---------- */
  /* Een punt is bij euro's een scheiding voor duizendtallen en bij procenten een komma. */
  function lees(n, t) {
    t = t.replace(/[€%\s\u00a0]/g, '');
    if (VELD[n].euro && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    else if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    return /^-?\d*\.?\d*$/.test(t) && /\d/.test(t) ? grens(n, parseFloat(t)) : null;
  }
  const schuiven = {}, bezig = () => Object.values(schuiven).some((s) => s.actief), los = () => { nieuw = true; teken(beeld); };
  for (const vak of document.querySelectorAll('[data-veld]')) {
    const n = vak.dataset.veld, f = VELD[n];
    vak.innerHTML = `<div class="regel"><label for="${n}">${f.lab}</label><div class="getal">${f.euro ? '<span>€</span>' : ''}<input id="${n}" type="text" inputmode="decimal">${f.euro ? '' : '<span>%</span>'}</div></div><div class="schuif"><input id="${n}-schuif" type="range" step="${f.stap}" aria-label="${f.lab}"></div>`;
    const veld = $(n);
    veld.addEventListener('input', () => { const v = lees(n, veld.value); veld.parentNode.classList.toggle('fout', v === null); if (v !== null) wijzig({ [n]: v }); });
    veld.addEventListener('focus', () => veld.select());
    veld.addEventListener('blur', () => { veld.parentNode.classList.remove('fout'); veld.value = fG.format(S[n]); });
    veld.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); veld.blur(); }
      const d = { ArrowUp: 1, ArrowDown: -1 }[e.key];
      if (d) { e.preventDefault(); wijzig({ [n]: grens(n, +(S[n] + d * f.stap).toFixed(4)) }, 'toets'); veld.value = fG.format(S[n]); }
    });
    schuiven[n] = new Bediening.Schuif(vak.querySelector('.schuif'), {
      stap: f.stap, houder: vak, bereik: (v) => [Math.min(0, v), Math.max(f.tot, v)],
      waarde: () => S[n], opWaarde: (v, soort) => wijzig({ [n]: v }, soort), opLos: los,
    });
  }
  schuiven.jaren = new Bediening.Schuif($('jaren').parentNode, {
    stap: 1, bereik: () => [1, 30], waarde: () => S.jaren, opWaarde: (v, soort) => wijzig({ jaren: v }, soort), opLos: los,
  });
  const schakelaar = new Bediening.Schakelaar(document.querySelector('.schakel'), (aan) => wijzig({ metInflatie: aan }));

  /* ---------- vaste onderdelen die per beeldje een ander getal krijgen ---------- */
  const zetTekst = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const bedrag = (v) => eur(Math.abs(v));
  $('kop').textContent = '';
  const G = { kop: new Getal($('kop'), eur), rekening: new Getal($('rekening'), eur), ingelegd: new Getal($('ingelegd'), eur), verschil: new Getal($('verschil'), bedrag), extra: new Getal($('extra'), bedrag), plak1: new Getal($('plak-1'), eur), plak2: new Getal($('plak-2'), eur) };

  /* lijnen in de grafiek: jouw verdeling, dezelfde met het tweede bedrag, en de drie vergelijkingen */
  const LIJNEN = [SCENARIO[0], { ...SCENARIO[0], hoofd: false, soort: 'streepjes' }, ...SCENARIO.slice(1)];
  const grafiek = new Grafiek($('grafiek'), $('tip'), LIJNEN, { eur, getal: (v) => fG.format(v), datum, begin: BEGIN }, { opWijs: meld, opFocus: (i) => gericht(i === null ? null : [i], 'grafiek') });

  /* tabellen, de rijen blijven staan */
  function tabel(id, kolommen, lijnenVan) {
    const lijf = $(id), vak = lijf.closest('.tabel'), vlak = vak.appendChild(document.createElement('div'));
    vlak.className = 'markering';
    const rijen = SCENARIO.map((s, i) => {
      const tr = lijf.insertRow(); if (s.hoofd) tr.className = 'mijn';
      tr.innerHTML = `<th scope="row"><button type="button" class="naam" aria-pressed="false"><span class="streep ${s.soort || ''}" style="--c:${s.kleur}"></span><span>${s.naam}</span></button></th>`;
      const lijnen = lijnenVan(i), knop = tr.querySelector('button');
      tr.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && gericht(lijnen, id));
      tr.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && gericht(null, id));
      knop.addEventListener('focus', () => knop.matches(':focus-visible') && gericht(lijnen, id));
      knop.addEventListener('blur', () => gericht(null, id));
      tr.addEventListener('click', () => { vast = vast && String(vast) === String(lijnen) ? null : lijnen; toonFocus(); });
      return { tr, knop, lijnen, cel: kolommen.map((f) => new Getal(tr.insertCell(), f)) };
    });
    const y = motionValue(0); y.on('change', (v) => { vlak.style.transform = `translate3d(0,${v}px,0)`; });
    return { rijen, vlak, y };
  }
  let vast = null; const wijst = {};
  const tabelBank = tabel('rijen-bank', [eur, verschilEur, verschilPct], (i) => [i ? i + 1 : 0]);
  const tabelInleg = tabel('rijen-inleg', [eur, eur, verschilEur], (i) => (i ? [i + 1] : [0, 1]));

  /* ---------- een scenario uitlichten, in de grafiek en in beide tabellen tegelijk ---------- */
  function gericht(lijnen, bron) {
    if (String(wijst[bron] || '') === String(lijnen || '')) return;
    wijst[bron] = lijnen; toonFocus();
  }
  function toonFocus() {
    const keuze = Object.values(wijst).find(Boolean) || vast;
    grafiek.focus(keuze);
    for (const t of [tabelBank, tabelInleg]) {
      const raak = keuze && t.rijen.find((r) => r.lijnen.some((l) => keuze.includes(l)));
      for (const r of t.rijen) { r.tr.classList.toggle('op', r === raak); r.knop.setAttribute('aria-pressed', String(!!vast && String(vast) === String(r.lijnen))); }
      if (raak) {
        t.vlak.style.height = raak.tr.offsetHeight + 'px';
        if (t.aan) naar(t.y, raak.tr.offsetTop, 'snap', { restDelta: 0.1 }); else t.y.jump(raak.tr.offsetTop);
      }
      t.aan = !!raak; t.vlak.classList.toggle('aan', t.aan);
    }
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && vast) { vast = null; toonFocus(); } });

  /* ---------- tekenen ---------- */
  /* Alles wat bij de ingestelde waarden hoort. Dit verandert alleen als er iets is ingesteld. */
  let doel = null; const gezet = {};
  /* Lengte van het langste bedrag. De opmaak maakt de letters kleiner als het anders niet past. */
  function breedte(naam, n) { if (gezet[naam] !== n) { gezet[naam] = n; document.documentElement.style.setProperty(naam, n); } }
  function instellingen() {
    doel = reken(punt(S));
    const n = doel.n, een = eurInleg(S.inleg), twee = eurInleg(S.inleg2), wanneer = datum(n), tot = doel.rij[0].een, meer = (S.inleg2 - S.inleg) * n;
    zetTekst($('kop-boven'), `Met ${een} per maand in ${wanneer}`);
    $('kop-onder').classList.toggle('kaal', !S.metInflatie);
    const waarde = `in ${wanneer}` + (S.metInflatie ? ", in euro's van nu" : '');
    zetTekst($('uitleg-bank'), `Met ${een} per maand, ${waarde}.`);
    zetTekst($('h-inleg'), `Verschil tussen ${een} en ${twee} per maand`);
    zetTekst($('uitleg-inleg'), meer ? `Je legt in totaal ${eur(Math.abs(meer))} ${meer < 0 ? 'minder' : 'meer'} in.${S.metInflatie ? " Bedragen in euro's van nu." : ''}` : 'Vul twee verschillende bedragen in om het verschil te zien.');
    const lang = doel.rij.flatMap((r) => [eur(r.een), eur(r.twee), verschilEur(r.een - doel.rij[3].een), verschilEur(r.twee - r.een)]);
    breedte('--tekens', Math.max(10, ...lang.map((t) => t.length))); breedte('--k', Math.max(8, eur(tot).length, eur(doel.rij[0].twee).length));
    zetTekst($('kol-1'), een); zetTekst($('kol-2'), twee);
    zetTekst($('plak-n1'), `Met ${een}`); zetTekst($('plak-n2'), `Met ${twee}`); $('plak-n2').parentNode.hidden = S.inleg === S.inleg2;
    zetTekst($('jaren-tot'), 'tot ' + wanneer);
    $('opnieuw').classList.toggle('terug', !!eerder);
    zetTekst($('inflatie-stand'), S.metInflatie ? 'Telt mee' : 'Telt niet mee');
    document.querySelector('[data-veld=inflatie]').classList.toggle('uit', !S.metInflatie);
    schakelaar.zet(S.metInflatie, mee ? 'samen' : 'stap');

    for (const v in VELD) {
      if (gezet[v] === S[v]) continue; gezet[v] = S[v];
      const f = VELD[v], w = S[v], [lo, hi] = schuiven[v].bereik(w), balk = schuiven[v].invoer;
      balk.min = lo; balk.max = hi; balk.value = w; balk.setAttribute('aria-valuetext', f.euro ? eurInleg(w) : fG.format(w) + '%');
    }
    if (+$('jaren').value !== S.jaren) $('jaren').value = S.jaren;
    $('jaren').setAttribute('aria-valuetext', `${S.jaren} jaar, tot ${wanneer}`);

    /* Een lijn die precies op de jouwe ligt voegt niets toe. */
    const naam = (l, i) => (i === 1 ? [`Jouw verdeling met ${twee}`, 'Met ' + fG.format(S.inleg2)] : [l.naam, l.kort]);
    const zicht = doel.reeksen.map((r, i) => !i || Math.abs(r[n] - tot) >= 1);
    grafiek.doel({ n, reeksen: doel.reeksen, zicht, sleept: bezig(), namen: LIJNEN.map(naam), max: Math.max(...doel.reeksen.filter((_, i) => zicht[i]).map((r) => Math.max(...r))) });
    straks(`Met ${een} per maand heb je in ${wanneer} ${eur(tot)}${S.metInflatie ? " in euro's van nu" : ''}. ${twee} per maand geeft ${eur(doel.rij[0].twee)}.`);
  }
  let tikAan = false, vorigTot = null;
  function beeld() {
    if (nieuw) { nieuw = false; instellingen(); }
    const p = getoond(), rust = Object.values(toon).every((v) => v.rust);
    if (rust && (!overgang || overgang.s.rust)) { mee = false; overgang = null; }
    const u = overgang ? meng(overgang.van, overgang.zelf.size ? reken({ ...punt(S), ...Object.fromEntries([...overgang.zelf].map((n) => [n, p[n]])) }) : doel, overgang.s.x) : rust ? doel : reken(p);
    const [ik, , , bank] = u.rij, tot = ik.een; laatste = u;
    G.kop.zet(tot); G.rekening.zet(u.nominaal); G.ingelegd.zet(u.ingelegd);
    const verschil = tot - bank.een, extra = ik.twee - tot;
    G.verschil.zet(verschil); zetTekst($('verschil-naam'), verschil < 0 ? 'Minder dan de bank' : 'Meer dan de bank');
    G.extra.zet(extra); zetTekst($('extra-naam'), `${extra < 0 ? 'Minder' : 'Extra'} bij ${eurInleg(S.inleg2)}`);
    G.plak1.zet(tot); G.plak2.zet(ik.twee);
    u.rij.forEach((r, i) => {
      const d = i === 3 ? 0 : r.een - bank.een, a = tabelBank.rijen[i].cel, b = tabelInleg.rijen[i].cel;
      a[0].zet(r.een); a[1].zet(d); a[2].zet(bank.een ? (d / bank.een) * 100 : 0);
      b[0].zet(r.een); b[1].zet(r.twee); b[2].zet(r.twee - r.een);
    });
    for (const n in VELD) {
      const st = VELD[n].stap, w = mee && !toon[n].rust ? +(Math.round(p[n] / Math.min(st, 1)) * Math.min(st, 1)).toFixed(4) : S[n], t = fG.format(w), veld = $(n);
      if (veld !== document.activeElement && veld.value !== t) veld.value = t;
      schuiven[n].zet(p[n]);
    }
    schuiven.jaren.zet(p.jaren);
    zetTekst($('jaren-uit'), (mee ? Math.round(p.jaren) : S.jaren) + ' jaar');
    grafiek.data(u.n, u.reeksen, [ik.een, ik.twee, u.rij[1].een, u.rij[2].een, bank.een]);

    /* Het grote bedrag ademt heel licht mee bij een losse wijziging die ertoe doet. */
    if (tikAan) { tikAan = false; const t = doel.rij[0].een; if (vorigTot && Math.abs(t - vorigTot) / vorigTot > 0.02 && !Beweging.rustig()) naar(adem, 0, 'vloei', { velocity: 40, restDelta: 0.005 }); }
    vorigTot = doel.rij[0].een;
  }
  const adem = motionValue(0); /* 1 is de grootste uitslag */
  adem.on('change', (v) => { $('kop').style.transform = v > 0.004 ? `scale(${(1 + 0.012 * klem(v, 0, 1.25)).toFixed(4)})` : ''; });

  /* ---------- voor schermlezers: alleen de einduitkomst, als het beeld weer stil staat ---------- */
  let wachtMelding = 0;
  function meld(t) { clearTimeout(wachtMelding); $('melding').textContent = t; }
  function straks(t) { clearTimeout(wachtMelding); if (eersteKeer) return; wachtMelding = setTimeout(() => meld(t), 900); }

  $('invoer').addEventListener('submit', (e) => e.preventDefault());
  $('opnieuw').onclick = () => {
    for (const n in schuiven) schuiven[n].laatLos();
    if (document.activeElement?.matches('.getal input')) document.activeElement.blur();
    const oud = S; S = eerder || standaard(); eerder = eerder ? null : oud; ga('samen');
  };

  /* ---------- start ---------- */
  let eersteKeer = true;
  const hot = window.claude?.hot;
  function start(d) {
    let bron = d && Object.keys(d).length ? d : null; const vers = !bron && eersteKeer;
    if (!bron) try {
      bron = JSON.parse(localStorage.getItem(SLEUTEL) || localStorage.getItem(OUD));
    } catch { /* geen bruikbaar opgeslagen plan */ }
    S = herstel(bron); bewaar();
    try { localStorage.removeItem(OUD); } catch { /* opslag is niet beschikbaar */ }
    const p = punt(S); for (const n in p) toon[n].zet(p[n]);
    nieuw = true;
    if (vers && !Beweging.rustig()) {
      /* Eerste weergave: de scenario's waaieren uit vanaf een gelijke lijn zonder rente. */
      for (const n of ['rendementEtf', 'renteDeposito']) { toon[n].zet(0); toon[n].naar(p[n], 'samen'); }
      grafiek.onthul.zet(0).naar(1); loop(grafiek.stap); loop(stap);
    } else document.documentElement.classList.add('meteen');
    beeld(); eersteKeer = false;
  }
  hot?.snapshot?.(() => S);
  if (hot?.ready) hot.ready(start); else start(hot?.data);

  /* Kleine balk met de uitkomst zodra het bedrag en de grafiek uit beeld zijn. */
  const zicht = new Map();
  const kijk = new IntersectionObserver((es) => { for (const e of es) zicht.set(e.target, e.isIntersecting); $('plak').classList.toggle('aan', ![...zicht.values()].some(Boolean)); });
  kijk.observe($('kop')); kijk.observe($('grafiek'));
}
