/* Lijngrafiek met een punt per maand. De svg wordt een keer opgebouwd. Daarna schuiven dezelfde
   lijnen, assen en namen mee met de uitkomsten die het dashboard per beeldje aanlevert. */
const Grafiek = (() => {
  const { Veer, Getal, loop, tekenNa, klem, rustig } = Beweging;
  const NS = 'http://www.w3.org/2000/svg', T = 14;
  const maak = (naam, eig, ouder) => { const e = document.createElementNS(NS, naam); for (const k in eig) e.setAttribute(k, eig[k]); ouder?.append(e); return e; };
  /* Schrijft een eigenschap alleen als die echt verandert. */
  const at = (e, naam, v) => { const k = '$' + naam; if (e[k] !== v) { e[k] = v; e.setAttribute(naam, v); } };
  const r1 = (v) => Math.round(v * 10) / 10;
  /* waarde op maand k, ook tussen twee maanden in. Dat punt ligt precies op de getekende lijn. */
  const op = (reeks, k) => { const i = klem(Math.floor(k + 1e-7), 0, reeks.length - 1), f = k - i; return f > 1e-6 && i + 1 < reeks.length ? reeks[i] + (reeks[i + 1] - reeks[i]) * f : reeks[i]; };

  function stappen(hi, n) {
    const ruw = hi / n || 1, m = 10 ** Math.floor(Math.log10(ruw)), st = [1, 2, 2.5, 5, 10].map((x) => x * m).find((x) => x >= ruw), uit = [];
    for (let v = 0; v < hi + st * 0.999; v += st) uit.push(v);
    return uit;
  }

  class Grafiek {
    /* lijnen: [{ naam, kort, kleur, soort, hoofd }], tekst: { eur, getal, datum, begin }, opWijs(tekst), opFocus(lijn of null) */
    constructor(svg, tip, lijnen, tekst, { opWijs, opFocus }) {
      Object.assign(this, { svg, tip, tekst, opWijs, opFocus });
      this.n = 0; this.k = null; this.eerst = true; this.volgorde = lijnen.map((_, i) => i);
      this.hi = new Veer(1); this.links = new Veer(90, 'vloei', 0.02);
      this.kx = new Veer(0, 'direct', 5e-3); this.toon = new Veer(0, 'snap', 4e-3);
      this.tx = new Veer(0, 'snap', 0.05); this.ty = new Veer(0, 'snap', 0.05);
      this.onthul = new Veer(1, 'samen', 2e-3);
      this.y = new Map(); this.x = new Map();

      const kader = maak('rect', { x: 0, y: 0, height: 700 }, maak('clipPath', { id: 'onthul' }, svg)); this.kader = kader;
      this.gY = maak('g', {}, svg); this.gX = maak('g', {}, svg);
      const gL = maak('g', { 'clip-path': 'url(#onthul)' }, svg), gE = maak('g', {}, svg);
      this.gK = maak('g', { class: 'kruis' }, svg); this.streep = maak('line', { y1: T }, this.gK);
      tip.innerHTML = '<b></b><div></div>'; this.tipDatum = tip.firstChild;
      this.lijnen = lijnen.map((l) => {
        const u = { ...l, zicht: true, uit: new Veer(0, 'snap', 0.05), eind: 0, reeks: [0, 0] };
        u.groep = maak('g', { class: 'eind' });
        u.draad = maak('path', { class: 'draad' }, u.groep);
        u.stip = maak('circle', { r: l.hoofd ? 7 : 5, fill: l.kleur }, u.groep);
        u.label = maak('g', {}, u.groep);
        u.nm = maak('text', { class: 'nm', y: -2 }, u.label); u.bedrag = new Getal(maak('text', { class: 'as', y: 15 }, u.label), (v) => (this.smal ? tekst.getal(Math.round(v)) : tekst.eur(v)));
        u.pad = maak('path', { class: 'lijn' + (l.hoofd ? ' hoofd' : ''), stroke: l.kleur, ...(l.soort && { 'stroke-dasharray': l.soort === 'stippel' ? '2 6' : '9 7' }) });
        u.punt = maak('circle', { r: 5.5, fill: l.kleur }, this.gK);
        const vak = tip.lastChild; vak.insertAdjacentHTML('beforeend', `<span class="${l.soort || ''}" style="--c:${l.kleur}"></span><b></b><i></i>`);
        u.rij = [...vak.children].slice(-3); u.tipBedrag = new Getal(u.rij[1], tekst.eur);
        return u;
      });
      for (const u of [...this.lijnen].reverse()) { gL.append(u.pad); gE.append(u.groep); }

      this.beeld = this.beeld.bind(this); this.stap = this.stap.bind(this);
      this.meet(svg.clientWidth);
      new ResizeObserver(() => { if (svg.clientWidth !== this.W) { this.meet(svg.clientWidth); this.eerst = true; this.doel(this.d); this.vraag(); } }).observe(svg);
      this.tipB = tip.offsetWidth; this.tipH = tip.offsetHeight;
      new ResizeObserver(() => { this.tipB = tip.offsetWidth; this.tipH = tip.offsetHeight; }).observe(tip);
      this.luister();
    }
    meet(W) {
      this.W = W; this.smal = W < 560; this.B = T + (this.smal ? 270 : 320); this.R = this.smal ? 84 : 212;
      this.svg.setAttribute('height', this.B + 34); this.svg.setAttribute('viewBox', `0 0 ${W || 1} ${this.B + 34}`);
      at(this.streep, 'y2', this.B); at(this.kader, 'width', W); this.vorigO = null;
      for (const u of this.lijnen || []) { u.bedrag.tekst = null; }
      for (const p of [this.x, this.y]) { for (const t of p.values()) t.g.remove(); p.clear(); }
    }
    vraag() { this.vuil = true; tekenNa(this.beeld); }

    /* Nieuwe instelling. Bepaalt waar de as naartoe gaat en welke lijnen meedoen. */
    doel(d) {
      if (!d) return; this.d = d;
      d.namen.forEach(([naam, kort], i) => {
        const u = this.lijnen[i], t = this.smal ? kort : naam;
        if (u.nm.textContent !== t) u.nm.textContent = t;
        if (u.rij[2].textContent !== naam) u.rij[2].textContent = naam;
        if (u.zicht !== d.zicht[i] || this.eerst) {
          u.zicht = d.zicht[i];
          for (const e of [u.pad, u.groep, u.punt]) e.classList.toggle('weg', !u.zicht);
          for (const e of u.rij) e.hidden = !u.zicht;
          if (u.zicht) u.nieuw = true;
        }
      });
      /* Tijdens het slepen blijft de schaal staan zolang de lijnen er goed op passen, zodat je de lijnen
         ziet bewegen en niet de as. Na het loslaten komt de best passende schaal. */
      const max = Math.max(1, d.max), kies = (m) => stappen(m, this.smal ? 4 : 5);
      if (!this.ticks || !d.sleept || max > this.top || max < this.top * 0.4) { this.ticks = kies(d.sleept && this.ticks ? max * 1.2 : max); this.top = this.ticks.at(-1); }
      const lang = Math.max(...this.ticks.map((t) => this.as(t).length));
      this.hi.marge = this.top * 1e-5;
      this.hi.naar(this.top); this.links.naar(lang * 8 + 14);
      if (this.eerst) { this.hi.zet(this.top); this.links.zet(lang * 8 + 14); }
      if (!this.hi.rust || !this.links.rust) loop(this.stap);
    }
    as(v) { return this.smal ? this.tekst.getal(v) : this.tekst.eur(v); }

    /* Uitkomsten voor dit beeldje. n mag tussen twee maanden in liggen. */
    data(n, reeksen, einden) {
      this.n = n; let max = 0;
      reeksen.forEach((r, i) => { const u = this.lijnen[i]; u.reeks = r; u.eind = einden[i]; if (u.zicht) max = Math.max(max, u.eind, r[0], r[r.length >> 1]); });
      this.max = max; this.vraag();
    }

    stap(dt) {
      let beweegt = false;
      for (const v of [this.hi, this.links, this.kx, this.toon, this.tx, this.ty, this.onthul]) beweegt = v.stap(dt) || beweegt;
      for (const u of this.lijnen) beweegt = u.uit.stap(dt) || beweegt;
      for (const p of [this.y, this.x]) for (const [k, t] of p) {
        if (t.wil && t.op < 1) { t.op = Math.min(1, t.op + dt / 0.2); beweegt = true; }
        else if (!t.wil) { t.op -= rustig() ? 1 : dt / 0.14; if (t.op <= 0) { t.g.remove(); p.delete(k); } else beweegt = true; }
      }
      this.vraag();
      return beweegt;
    }
    /* Zorgt dat precies deze aslabels bestaan. Nieuwe komen langzaam op, oude vervagen. */
    asdelen(pot, ouder, wil, bouw) {
      let bezig = false;
      for (const [k, t] of pot) t.wil = wil.has(k);
      for (const [k, tekst] of wil) if (!pot.has(k)) { const g = maak('g', {}, ouder); bouw(g, tekst); pot.set(k, { g, op: this.eerst || rustig() ? 1 : 0, wil: true }); }
      for (const t of pot.values()) if (!t.wil || t.op < 1) bezig = true;
      if (bezig) loop(this.stap);
    }

    beeld() {
      if (!this.vuil || !this.W || !this.d) return; this.vuil = false;
      const { W, B, R, n, smal, tekst, lijnen } = this, h = B - T, L = this.links.x, xe = W - R, breed = xe - L, hi = Math.max(this.hi.x, this.max);
      const x = (k) => L + (k / n) * breed, y = (v) => B - (v / hi) * h;
      Object.assign(this, { fx: x, fy: y });

      this.asdelen(this.y, this.gY, new Map(this.ticks.map((t) => [t, this.as(t)])), (g, t) => { maak('line', { class: 'raster' }, g); maak('text', { class: 'as', y: 5, 'text-anchor': 'end' }, g).textContent = t; });
      for (const [v, t] of this.y) {
        const py = y(v), a = t.op * klem((py - T + 26) / 20, 0, 1);
        at(t.g, 'transform', `translate(0 ${r1(py)})`); at(t.g, 'opacity', r1(a * 10) / 10);
        if (t.L !== L) { t.L = L; at(t.g.firstChild, 'x1', r1(L)); at(t.g.firstChild, 'x2', xe); at(t.g.lastChild, 'x', r1(L - 8)); }
      }
      const perM = breed / n, wilX = new Map();
      if (n <= 24.01) { const st = Math.ceil(50 / perM); for (let k = 0; k <= n + 0.01; k += st) wilX.set(k, tekst.datum(k).slice(0, 3)); }
      else {
        const st = [1, 2, 3, 5, 10].find((j) => j * 12 * perM >= 48) || 10;
        for (let j = Math.ceil(Math.ceil(tekst.begin / 12) / st) * st; j * 12 - tekst.begin <= n + 0.01; j += st) wilX.set('j' + j, String(j));
      }
      this.asdelen(this.x, this.gX, wilX, (g, t) => { if (t.length === 4) maak('line', { class: 'tik', y1: B, y2: B + 5 }, g); maak('text', { y: B + 23, 'text-anchor': 'middle' }, g).textContent = t; });
      for (const [k, t] of this.x) {
        const px = x(typeof k === 'string' ? k.slice(1) * 12 - tekst.begin : k);
        at(t.g, 'transform', `translate(${r1(px)} 0)`); at(t.g, 'opacity', px > xe + 1 ? 0 : r1(t.op * 10) / 10);
      }

      /* lijnen, met niet meer punten dan er pixels zijn */
      const st = Math.max(1, Math.floor((1.5 * n) / breed));
      for (const u of lijnen) {
        if (!u.zicht && !this.eerst) continue;
        let d = `M${r1(L)} ${r1(y(u.reeks[0]))}`;
        for (let k = st; k < n - 1e-6; k += st) d += `L${r1(x(k))} ${r1(y(u.reeks[k]))}`;
        at(u.pad, 'd', d + `L${xe} ${r1(y(u.eind))}`);
        u.py = y(u.eind);
      }

      /* Namen aan het einde van elke lijn, uit elkaar geschoven als ze te dicht op elkaar staan. Alleen het
         uitwijken veert, zodat de naam verder vast aan zijn lijn zit. */
      const gat = smal ? 36 : 42, marge = this.d.sleept ? 3 : 0;
      for (let i = 1; i < 5; i++) for (let j = i; j > 0 && lijnen[this.volgorde[j - 1]].py > lijnen[this.volgorde[j]].py + marge; j--) [this.volgorde[j - 1], this.volgorde[j]] = [this.volgorde[j], this.volgorde[j - 1]];
      const e = this.volgorde.map((i) => lijnen[i]).filter((u) => u.zicht);
      e.forEach((u, i) => { u.ly = Math.max(u.py, i ? e[i - 1].ly + gat : T + 14); });
      for (let i = e.length - 1; i >= 0; i--) e[i].ly = Math.min(e[i].ly, i === e.length - 1 ? B - 14 : e[i + 1].ly - gat);
      const klaar = klem((this.onthul.x - 0.86) / 0.14, 0, 1);
      for (const u of e) {
        if (this.eerst || u.nieuw) { u.uit.zet(u.ly - u.py); u.nieuw = false; } else { u.uit.naar(u.ly - u.py); if (!u.uit.rust) loop(this.stap); }
        const uit = u.uit.x;
        at(u.stip, 'transform', `translate(${xe} ${r1(u.py)})`);
        at(u.label, 'transform', `translate(${xe + 20} ${r1(u.py + uit)})`);
        at(u.draad, 'd', `M${xe + 8} ${r1(u.py)}L${xe + 16} ${r1(u.py + uit)}`); at(u.draad, 'opacity', r1(klem((Math.abs(uit) - 3) / 4, 0, 1) * 10) / 10);
        at(u.groep, 'opacity', klaar);
        u.bedrag.zet(u.eind);
      }
      const o = this.onthul.x; if (o !== this.vorigO) { this.vorigO = o; at(this.kader, 'width', o >= 1 ? W : r1(L + breed * o)); }
      this.eerst = false;
      this.beeldKruis();
    }

    /* aanwijzen van een maand */
    beeldKruis() {
      const a = this.toon.x; if (!a && this.kruisWeg) return; this.kruisWeg = !a;
      const k = klem(this.kx.x, 0, this.n), px = r1(this.fx(k));
      at(this.gK, 'opacity', a); at(this.streep, 'x1', px); at(this.streep, 'x2', px);
      for (const u of this.lijnen) if (u.zicht) at(u.punt, 'transform', `translate(${px} ${r1(this.fy(op(u.reeks, k)))}) scale(${r1((0.6 + 0.4 * a) * 100) / 100})`);
      this.tip.style.opacity = a; this.tip.style.transform = `translate3d(${this.tx.x.toFixed(1)}px,${this.ty.x.toFixed(1)}px,0) scale(${(0.96 + 0.04 * a).toFixed(3)})`;
      if (this.k !== null) {
        const m = klem(this.k, 0, Math.round(this.n)), t = this.tekst.datum(m);
        if (this.tipDatum.textContent !== t) this.tipDatum.textContent = t;
        for (const u of this.lijnen) if (u.zicht) u.tipBedrag.zet(op(u.reeks, m));
        this.plaatsTip(this.fx(klem(this.kx.doel, 0, this.n)));
      }
    }
    /* Het venster staat naast de streep en dekt zo nooit een aangewezen punt af. Op een telefoon staat het
       onder of boven de grafiek, waar je vinger het niet bedekt. */
    plaatsTip(px) {
      if (this.sprong) { this.tipB = this.tip.offsetWidth; this.tipH = this.tip.offsetHeight; }
      const b = this.tipB, h = this.tipH, W = this.W; let tx, ty = T;
      if (W < 640) { tx = px - b / 2; ty = this.boven ? -h - 10 : this.B + 32; }
      else {
        const ruim = px - b - 18; this.kant = this.kant === 'l' ? (ruim < 0 ? 'r' : 'l') : ruim > 40 ? 'l' : 'r';
        tx = this.kant === 'l' ? ruim : px + 18;
      }
      this.tx.naar(klem(tx, 0, Math.max(0, W - b))); this.ty.naar(ty);
      if (this.sprong) { this.tx.zet(this.tx.doel); this.ty.zet(ty); this.sprong = false; this.tip.style.transform = `translate3d(${this.tx.x}px,${ty}px,0) scale(.96)`; }
      if (!this.tx.rust || !this.ty.rust) loop(this.stap);
    }
    wijs(k) {
      if (k === null) { if (this.k === null) return; this.k = null; this.toon.naar(0); this.opFocus(null); }
      else {
        k = klem(k, 0, Math.round(this.d.n));
        if (this.k === null) {
          const r = this.svg.getBoundingClientRect(), onder = innerHeight - r.top - this.B - 32, boven = r.top;
          this.boven = onder < this.tipH + 8 && boven > onder;
          if (this.toon.x < 0.05) { this.kx.zet(k); this.sprong = true; }
        }
        this.k = k; this.kx.naar(k); this.toon.naar(1);
        this.svg.setAttribute('aria-label', this.leesvoor());
      }
      this.vraag(); loop(this.stap);
    }
    leesvoor() { return `${this.tekst.datum(this.k)}. ` + this.lijnen.map((u, i) => (u.zicht ? `${this.d.namen[i][0]} ${this.tekst.eur(op(this.d.reeksen[i], this.k))}` : '')).filter(Boolean).join(', '); }

    /* Welke lijn ligt onder de aanwijzer. Alleen als dat er duidelijk een is. */
    bijLijn(px, py) {
      const naam = px > this.W - this.R + 12, k = klem(((px - this.links.x) / (this.W - this.R - this.links.x)) * this.n, 0, this.n);
      const a = this.lijnen.map((u, i) => ({ i, d: u.zicht ? Math.abs(py - (naam ? u.py + u.uit.x + 4 : this.fy(op(u.reeks, k)))) : 1e9 })).sort((p, q) => p.d - q.d);
      return a[0].d < (naam ? 20 : 16) && a[1].d - a[0].d > 3 ? a[0].i : null;
    }
    focus(keuze) {
      this.svg.classList.toggle('gericht', !!keuze);
      this.lijnen.forEach((u, i) => { for (const e of [u.pad, u.groep, u.punt, u.rij[0], u.rij[2]]) e.classList.toggle('op', !!keuze?.includes(i)); });
    }
    luister() {
      const { svg } = this;
      const opX = (e) => {
        if (!this.fx) return; const r = svg.getBoundingClientRect(), px = e.clientX - r.left, L = this.links.x;
        this.wijs(Math.round(((px - L) / (this.W - this.R - L)) * this.n));
        this.opFocus(this.bijLijn(px, e.clientY - r.top));
      };
      svg.addEventListener('pointermove', opX);
      svg.addEventListener('pointerdown', (e) => { svg.classList.add('aanraak'); opX(e); });
      svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') this.wijs(null); });
      svg.addEventListener('pointercancel', () => this.wijs(null));
      svg.addEventListener('blur', () => this.wijs(null));
      svg.addEventListener('keydown', (e) => {
        svg.classList.remove('aanraak');
        const k = this.k ?? -1, naar = { ArrowRight: k + 1, ArrowLeft: k - 1, PageUp: k + 12, PageDown: k - 12, Home: 0, End: this.d.n }[e.key];
        if (naar !== undefined) { e.preventDefault(); this.wijs(naar); this.opWijs(this.leesvoor()); }
        if (e.key === 'Escape') this.wijs(null);
      });
      document.addEventListener('pointerdown', (e) => { if (!svg.contains(e.target)) this.wijs(null); });
    }
  }
  Grafiek.op = op;
  return Grafiek;
})();
