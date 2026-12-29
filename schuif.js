/* Schuifbalk en schakelaar. Onder de tekening ligt een gewone input, dus toetsen en
   schermlezers werken zoals altijd. */
const Bediening = (() => {
  const { Veer, motionValue, hover, naar, loop, tekenNa, klem } = Beweging;
  const R = 15; /* straal van de knop */

  class Schuif {
    /* bereik(v) geeft het laagste en hoogste punt van de balk, opWaarde krijgt de nieuwe waarde
       en de soort wijziging, opLos volgt na het loslaten. */
    constructor(vak, { stap, bereik, waarde, opWaarde, opLos, houder = vak }) {
      Object.assign(this, { vak, houder, stapgrootte: stap, bereik, waarde, opWaarde, opLos });
      this.invoer = vak.querySelector('input');
      vak.insertAdjacentHTML('beforeend', '<div class="baan"><i class="vulling"></i></div><div class="knop"><i class="gloed"></i><i class="bol"></i></div>');
      [this.baan, this.vulling, this.knop, this.bol] = ['.baan', '.vulling', '.knop', '.bol'].map((s) => vak.querySelector(s));
      this.kaart = vak.closest('fieldset');
      this.breed = vak.clientWidth; this.deel = 0; this.ruw = 0; this.over = 0; this.snel = 0; this.vorig = null; this.actief = false; this.greepAf = null;
      this.greep = motionValue(0);          /* 0 is los, 0,4 is zweven, 1 is vast */
      this.glij = motionValue(0);           /* afstand in pixels tot de plek waar de knop hoort */
      this.rek = new Veer(0, 'elastisch', 5e-4);
      this.beeld = this.beeld.bind(this); this.stap = this.stap.bind(this);
      this.greep.on('change', () => tekenNa(this.beeld)); this.glij.on('change', () => tekenNa(this.beeld));

      vak.addEventListener('pointerdown', (e) => this.neer(e));
      vak.addEventListener('pointermove', (e) => this.beweeg(e));
      vak.addEventListener('pointerup', (e) => this.op(e, false));
      vak.addEventListener('pointercancel', (e) => this.op(e, true));
      vak.addEventListener('lostpointercapture', (e) => this.op(e, false));
      hover(vak, () => { this.boven = true; this.pak(); return () => { this.boven = false; this.pak(); }; });
      for (const n of ['keydown', 'blur']) this.invoer.addEventListener(n, () => vak.classList.remove('wijzer')); /* de rand is er alleen voor toetsen */
      this.invoer.addEventListener('input', () => { this.opWaarde(+this.invoer.value, 'toets'); this.opLos(); });
      new ResizeObserver(() => { if (vak.clientWidth !== this.breed) { this.breed = vak.clientWidth; tekenNa(this.beeld); } }).observe(vak);
    }
    pak() {
      const doel = this.greepAf ? 1 : this.boven ? 0.4 : 0;
      this.vak.classList.toggle('actief', !!this.greepAf); this.houder.classList.toggle('bezig', !!this.greepAf); this.kaart?.classList.toggle('bezig', !!this.greepAf);
      naar(this.greep, doel, this.greepAf ? 'snap' : 'elastisch');
    }
    /* de getoonde waarde, die tijdens een overgang tussen twee instellingen in kan liggen */
    zet(v) {
      const [lo, hi] = this.bereik(v), deel = hi > lo ? klem((v - lo) / (hi - lo), 0, 1) : 0;
      if (deel === this.deel) return;
      this.deel = deel;
      if (!this.actief) loop(this.stap);
    }
    plek() { return R + (this.breed - 2 * R) * (this.actief ? this.ruw : this.deel) + this.glij.get(); }
    /* Wissel van wat de knop volgt zonder dat hij verspringt. Het verschil glijdt daarna weg. */
    wissel(f) {
      const voor = this.plek(); f();
      this.glij.jump(this.glij.get() + voor - this.plek());
      naar(this.glij, 0, 'snap', { restDelta: 0.05, restSpeed: 1 });
    }

    neer(e) {
      if (e.button || !e.isPrimary || this.greepAf) return;
      const links = this.vak.getBoundingClientRect().left, px = e.clientX - links, plek = this.plek(), opKnop = Math.abs(px - plek) <= 28;
      this.greepAf = { id: e.pointerId, links, x: e.clientX, begin: this.waarde(), opKnop, grip: opKnop ? plek - px : 0, bereik: this.bereik(this.waarde()) };
      /* Een vastgepakte knop ligt meteen stil onder de aanwijzer, ook als hij nog onderweg was. */
      if (opKnop) { this.actief = true; this.ruw = (plek - R) / (this.breed - 2 * R); this.glij.jump(0); this.vorig = plek; loop(this.stap); }
      this.vak.setPointerCapture(e.pointerId);
      this.vak.classList.add('wijzer'); this.invoer.focus({ preventScroll: true });
      this.pak();
      /* Een vinger kan ook willen scrollen. Dan begint het slepen pas bij een zijwaartse beweging. */
      if (e.pointerType !== 'touch') { e.preventDefault(); if (opKnop) this.greepAf.stil = true; else this.volg(e); }
      else this.greepAf.wacht = true;
    }
    beweeg(e) {
      const g = this.greepAf; if (!g || e.pointerId !== g.id) return;
      if (g.wacht) {
        if (Math.abs(e.clientX - g.x) < 4) return;
        g.wacht = false; if (g.opKnop) g.grip = this.plek() - (e.clientX - g.links);
      }
      if (g.stil && e.clientX === g.x) return;
      g.stil = false;
      this.volg(e);
    }
    /* De knop zit een op een vast aan de vinger. De waarde springt per stap. */
    volg(e) {
      const g = this.greepAf, ruimte = this.breed - 2 * R, px = e.clientX - g.links + g.grip - R;
      this.over = Math.max(0, -px, px - ruimte);
      const ruw = klem(px / ruimte, 0, 1);
      if (this.actief) this.ruw = ruw;
      else { this.wissel(() => { this.actief = true; this.ruw = ruw; }); this.vorig = this.plek(); }
      loop(this.stap); tekenNa(this.beeld);
      this.kies(ruw, 'sleep');
    }
    kies(ruw, soort) {
      const [lo, hi] = this.greepAf.bereik, st = this.stapgrootte;
      const v = klem(+(lo + Math.round((ruw * (hi - lo)) / st) * st).toFixed(4), lo, hi);
      if (v !== this.waarde()) this.opWaarde(v, soort);
    }
    op(e, afgebroken) {
      const g = this.greepAf; if (!g || e.pointerId !== g.id) return;
      if (g.wacht && !afgebroken && !g.opKnop) this.kies(klem((e.clientX - g.links - R) / (this.breed - 2 * R), 0, 1), 'stap');
      if (this.actief && afgebroken && this.waarde() !== g.begin) this.opWaarde(g.begin, 'stap');
      this.greepAf = null; this.over = 0;
      if (this.actief) { this.wissel(() => { this.actief = false; }); this.rek.v -= 1.6; loop(this.stap); }
      this.pak(); this.opLos();
    }
    laatLos() { if (this.greepAf) this.op({ pointerId: this.greepAf.id }, false); }

    /* Snelheid rekt de knop uit in de richting van de beweging. Aan het einde van de balk drukt hij iets in. */
    stap(dt) {
      const x = this.plek(), v = this.vorig === null ? 0 : (x - this.vorig) / dt;
      this.vorig = x; this.snel += (v - this.snel) * (1 - Math.exp(-dt / 0.028));
      const stil = Math.abs(this.snel) < 2;
      this.rek.naar(stil && !this.over ? 0 : klem(Math.abs(this.snel) / 2400, 0, 1) * 0.24 - klem(this.over / 140, 0, 1) * 0.08);
      const beweegt = this.rek.stap(dt);
      tekenNa(this.beeld);
      if (this.actief || beweegt || !stil) return true;
      this.snel = 0; this.vorig = null; return false;
    }
    beeld() {
      if (!this.breed) return;
      const g = this.greep.get(), x = this.plek(), r = this.rek.x, s = 1 + 0.25 * g;
      const nu = `${x.toFixed(2)} ${g.toFixed(3)} ${r.toFixed(4)} ${this.breed}`;
      if (nu === this.laatst) return; this.laatst = nu;
      this.knop.style.transform = `translate3d(${(x - R).toFixed(2)}px,0,0)`;
      this.vulling.style.transform = `scaleX(${(x / this.breed).toFixed(5)})`;
      this.bol.style.transform = `scale(${(s * (1 + r)).toFixed(4)},${(s * (1 - 0.7 * r)).toFixed(4)})`;
      if (g !== this.vorigeGreep) {
        this.vorigeGreep = g;
        this.baan.style.transform = g ? `scaleY(${(1 + 0.26 * g).toFixed(4)})` : '';
        this.houder.style.setProperty('--g', g.toFixed(3));
      }
    }
  }

  class Schakelaar {
    constructor(vak, opWissel) {
      const invoer = vak.querySelector('input'), spoor = vak.querySelector('i');
      spoor.innerHTML = '<b class="aan"></b><b class="bol"></b>';
      const [aan, bol] = spoor.children;
      this.stand = motionValue(+invoer.checked); this.druk = motionValue(0); this.invoer = invoer;
      const beeld = () => {
        const s = this.stand.get(), d = this.druk.get(), breder = 0.15 * d + Math.min(0.2, Math.abs(this.stand.getVelocity()) * 0.017);
        /* Bij indrukken groeit de knop naar het midden, zodat de buitenrand op zijn plek blijft. */
        bol.style.transform = `translate3d(${(s * 40 + (0.5 - klem(s, 0, 1)) * 34 * 0.15 * d).toFixed(2)}px,0,0) scale(${(1 + breder).toFixed(4)},${(1 - breder * 0.45).toFixed(4)})`;
        aan.style.opacity = klem(s, 0, 1).toFixed(3);
      };
      this.stand.on('change', () => tekenNa(beeld)); this.druk.on('change', () => tekenNa(beeld));
      const los = () => naar(this.druk, 0, 'elastisch');
      vak.addEventListener('pointerdown', (e) => { if (!e.button) naar(this.druk, 1, 'snap'); });
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) vak.addEventListener(n, los);
      invoer.addEventListener('change', () => opWissel(invoer.checked));
      beeld();
    }
    zet(aan, soort) {
      this.invoer.checked = aan;
      if (this.doel === +aan) return;
      const eerst = this.doel === undefined; this.doel = +aan;
      if (eerst) this.stand.jump(+aan); else naar(this.stand, +aan, soort === 'samen' ? 'samen' : 'elastisch');
    }
  }
  return { Schuif, Schakelaar };
})();
