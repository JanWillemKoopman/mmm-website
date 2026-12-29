/* Bewegingssysteem. Alle beweging op de pagina gebruikt de veren en de klok uit dit bestand.

   Er zijn twee soorten beweging.
   - Een gebaar heeft een vast doel, zoals vastpakken, loslaten of omschakelen. Dat doet Motion.
   - Een waarde die elk beeldje een nieuw doel kan krijgen, zoals een bedrag tijdens het slepen,
     volgt met Veer. Motion begint bij elk nieuw doel een nieuwe animatie en loopt dan achter.
     Veer onthoudt plaats en snelheid en rekent de veer exact uit, op 60 en op 120 Hz gelijk. */
const Beweging = (() => {
  const { motionValue, animate, frame, cancelFrame, spring, hover } = Motion;

  const VEER = {
    direct: { stiffness: 2200, damping: 66, mass: 0.5 },  /* uitkomsten tijdens slepen */
    snap: { stiffness: 500, damping: 35, mass: 0.6 },     /* vastpakken, indrukken, toetsen */
    vloei: { stiffness: 280, damping: 30, mass: 0.8 },    /* een losse wijziging, assen */
    zacht: { stiffness: 180, damping: 24, mass: 1 },      /* kaarten */
    elastisch: { stiffness: 350, damping: 22, mass: 0.7 },/* loslaten, schakelaar */
    samen: { stiffness: 170, damping: 26.1, mass: 1 },    /* opnieuw beginnen en eerste weergave */
  };
  const wet = {};
  for (const n in VEER) {
    const { stiffness: k, damping: c, mass: m } = VEER[n], w = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m));
    wet[n] = { w, z, wd: z < 0.98 ? w * Math.sqrt(1 - z * z) : 0 };
    /* dezelfde veren voor css, als linear() met de bijbehorende duur */
    document.documentElement.style.setProperty('--veer-' + n, String(spring({ keyframes: [0, 1], ...VEER[n] })));
  }

  const minder = matchMedia('(prefers-reduced-motion: reduce)');
  const rustig = () => minder.matches;

  class Veer {
    constructor(x = 0, soort = 'vloei', marge = 1e-3) { this.x = this.doel = x; this.v = 0; this.soort = soort; this.marge = marge; }
    naar(doel, soort) { this.doel = doel; if (soort) this.soort = soort; return this; }
    zet(x) { this.x = this.doel = x; this.v = 0; return this; }
    get rust() { return this.x === this.doel && this.v === 0; }
    /* Een stap van dt seconden. Geeft terug of er nog beweging is. */
    stap(dt) {
      if (this.rust) return false;
      if (rustig()) { this.zet(this.doel); return false; }
      const { w, z, wd } = wet[this.soort], d = this.x - this.doel;
      if (wd) {
        const e = Math.exp(-z * w * dt), c = Math.cos(wd * dt), s = Math.sin(wd * dt);
        this.x = this.doel + e * (d * c + ((this.v + z * w * d) / wd) * s);
        this.v = e * (this.v * c - ((z * w * this.v + w * w * d) / wd) * s);
      } else {
        const e = Math.exp(-w * dt), t = (this.v + w * d) * dt;
        this.x = this.doel + (d + t) * e;
        this.v = (this.v - w * t) * e;
        /* Een kritisch gedempte veer schiet hier nooit door, ook niet met een flinke beginsnelheid. */
        if (d * (this.x - this.doel) < 0) { this.zet(this.doel); return false; }
      }
      if (Math.abs(this.x - this.doel) < this.marge && Math.abs(this.v) < this.marge * w) { this.zet(this.doel); return false; }
      return true;
    }
  }

  /* Een klok voor alles. Een loper krijgt elk beeldje de verstreken tijd en stopt zodra hij false teruggeeft. */
  const lopers = new Set();
  let loopt = false;
  function tik({ delta }) {
    for (const l of lopers) if (!l(delta / 1000)) lopers.delete(l);
    if (!lopers.size) { loopt = false; cancelFrame(tik); }
  }
  function loop(l) {
    lopers.add(l);
    if (!loopt) { loopt = true; frame.update(tik, true); }
  }

  /* Laat een MotionValue naar een doel veren, vanaf waar hij nu is en met de snelheid die hij heeft. */
  function naar(mv, doel, soort = 'snap', extra) {
    if (rustig()) { mv.jump(doel); return; }
    animate(mv, doel, { type: 'spring', ...VEER[soort], ...extra });
  }

  /* Getal in beeld. Schrijft alleen naar de pagina als de tekst echt verandert. */
  class Getal {
    constructor(el, opmaak) { this.knoop = el.appendChild(document.createTextNode('')); this.opmaak = opmaak; this.tekst = ''; }
    zet(v) { const t = this.opmaak(v); if (t !== this.tekst) this.knoop.nodeValue = this.tekst = t; }
  }

  return {
    VEER, Veer, Getal, motionValue, hover, naar, loop, rustig,
    teken: (f) => frame.render(f),         /* eerst de uitkomsten */
    tekenNa: (f) => frame.postRender(f),   /* daarna in hetzelfde beeldje de schuiven en de grafiek */
    klem: (v, a, b) => Math.min(b, Math.max(a, v)),
  };
})();
