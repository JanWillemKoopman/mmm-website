/* Rekenmodel van het spaarplan. Geen DOM, werkt in de browser en in Node.

   Afspraken
   - Maand 0 is de startmaand. Daar staan alleen de startbedragen.
   - In elke volgende maand groeit eerst het bestaande geld, daarna komt de inleg erbij.
   - Jaarpercentages worden omgerekend naar een maandpercentage met samengestelde rente,
     zodat twaalf maanden samen precies het opgegeven jaarpercentage zijn.
   - Met inflatie aan staat elk bedrag in koopkracht van de startmaand. */
(function (root) {
  const perMaand = (jaarPct) => Math.pow(1 + Math.max(jaarPct, -99) / 100, 1 / 12) - 1;

  function bereken(p) {
    const n = Math.max(0, Math.round(p.maanden));
    const gEtf = perMaand(p.rendementEtf);
    const gDep = perMaand(p.renteDeposito);
    const gInf = p.metInflatie ? perMaand(p.inflatie) : 0;
    const deel = Math.min(100, Math.max(0, p.deelEtf)) / 100;
    const kolom = () => new Float64Array(n + 1);
    const r = {
      maanden: n, etf: kolom(), deposito: kolom(), totaal: kolom(), ingelegd: kolom(),
      inleg: kolom(), opbrengst: kolom(), winstEtf: kolom(), winstDeposito: kolom(),
      nominaal: kolom(), prijspeil: kolom(),
    };
    let etf = p.startEtf, dep = p.startDeposito, inEtf = etf, inDep = dep;
    r.etf[0] = etf; r.deposito[0] = dep; r.totaal[0] = r.nominaal[0] = r.ingelegd[0] = etf + dep;
    r.prijspeil[0] = 1;
    for (let m = 1; m <= n; m++) {
      const c = p.inleg * Math.pow(1 + p.inlegGroei / 100, Math.floor((m - 1) / 12));
      const d = Math.pow(1 + gInf, m);
      etf = etf * (1 + gEtf) + c * deel;
      dep = dep * (1 + gDep) + c * (1 - deel);
      inEtf += (c * deel) / d;
      inDep += (c * (1 - deel)) / d;
      r.prijspeil[m] = d;
      r.nominaal[m] = etf + dep;
      r.etf[m] = etf / d;
      r.deposito[m] = dep / d;
      r.totaal[m] = r.etf[m] + r.deposito[m];
      r.ingelegd[m] = inEtf + inDep;
      r.inleg[m] = c / d;
      r.opbrengst[m] = r.totaal[m] - r.totaal[m - 1] - r.inleg[m];
      r.winstEtf[m] = r.etf[m] - inEtf;
      r.winstDeposito[m] = r.deposito[m] - inDep;
    }
    return r;
  }

  /* Het eindbedrag hangt lineair af van de inleg. Twee berekeningen zijn dus genoeg
     om de inleg te vinden die precies op het doel uitkomt. Geen oplossing geeft null. */
  function benodigdeInleg(p, doel) {
    const eind = (inleg) => { const r = bereken({ ...p, inleg }); return r.totaal[r.maanden]; };
    const basis = eind(0), helling = eind(1) - basis;
    if (doel <= basis) return 0;
    return helling > 0 ? (doel - basis) / helling : null;
  }

  const eersteMaand = (reeks, doel) => { const i = reeks.findIndex((v) => v >= doel); return i < 0 ? null : i; };

  const api = { bereken, benodigdeInleg, eersteMaand, perMaand };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rekenmodel = api;
})(typeof self !== 'undefined' ? self : this);
