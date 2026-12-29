/* Rekenmodel van het spaarplan. Geen DOM, werkt in de browser en in Node.

   Afspraken
   - Maand 0 is deze maand. Daar staan alleen de startbedragen.
   - In elke volgende maand groeit eerst het bestaande geld, daarna komt de inleg erbij.
   - Jaarpercentages worden omgerekend naar een maandpercentage met samengestelde rente,
     zodat twaalf maanden samen precies het opgegeven jaarpercentage zijn.
   - Met inflatie aan staat totaal in koopkracht van deze maand. nominaal en ingelegd
     blijven de echte bedragen. */
(function (root) {
  const perMaand = (jaarPct) => Math.pow(1 + Math.max(jaarPct, -99) / 100, 1 / 12) - 1;

  function bereken(p) {
    const n = Math.max(0, Math.round(p.maanden));
    const gEtf = perMaand(p.rendementEtf), gDep = perMaand(p.renteDeposito);
    const gInf = p.metInflatie ? perMaand(p.inflatie) : 0;
    const deel = Math.min(100, Math.max(0, p.deelEtf)) / 100;
    let etf = p.startEtf, dep = p.startDeposito, ingelegd = etf + dep;
    const r = { totaal: [ingelegd], ingelegd: [ingelegd], nominaal: [ingelegd] };
    for (let m = 1; m <= n; m++) {
      const prijs = Math.pow(1 + gInf, m);
      etf = etf * (1 + gEtf) + p.inleg * deel;
      dep = dep * (1 + gDep) + p.inleg * (1 - deel);
      ingelegd += p.inleg;
      r.nominaal.push(etf + dep);
      r.totaal.push((etf + dep) / prijs);
      r.ingelegd.push(ingelegd);
    }
    return r;
  }

  const api = { bereken };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rekenmodel = api;
})(typeof self !== 'undefined' ? self : this);
