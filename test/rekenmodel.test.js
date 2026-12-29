const test = require('node:test');
const assert = require('node:assert/strict');
const { bereken, benodigdeInleg, eersteMaand } = require('../rekenmodel.js');

const basis = {
  startEtf: 5000, startDeposito: 5000, inleg: 200, inlegGroei: 0, deelEtf: 50,
  rendementEtf: 6, renteDeposito: 3.5, inflatie: 2.5, metInflatie: false, maanden: 180,
};
const dicht = (a, b, marge = 1e-6) => assert.ok(Math.abs(a - b) <= marge, `${a} is niet gelijk aan ${b}`);

test('twaalf maanden samen zijn precies het jaarpercentage', () => {
  const r = bereken({ ...basis, startEtf: 1000, startDeposito: 2000, inleg: 0, maanden: 12 });
  dicht(r.etf[12], 1060);
  dicht(r.deposito[12], 2070);
});

test('eindbedrag klopt met de formule voor een maandelijkse inleg', () => {
  const r = bereken({ ...basis, startEtf: 0, startDeposito: 0, deelEtf: 100 });
  const g = Math.pow(1.06, 1 / 12) - 1;
  dicht(r.totaal[180], (200 * (Math.pow(1 + g, 180) - 1)) / g);
});

test('zonder rente en rendement blijft precies de inleg over', () => {
  const r = bereken({ ...basis, rendementEtf: 0, renteDeposito: 0 });
  dicht(r.totaal[180], 10000 + 200 * 180);
  dicht(r.ingelegd[180], r.totaal[180]);
});

test('inflatie rekent het bedrag terug naar koopkracht van nu', () => {
  const uit = bereken(basis), aan = bereken({ ...basis, metInflatie: true });
  dicht(aan.totaal[120], uit.totaal[120] / Math.pow(1.025, 10));
  dicht(aan.nominaal[120], uit.totaal[120]);
});

test('rente gelijk aan inflatie levert geen koopkracht op', () => {
  const r = bereken({ ...basis, metInflatie: true, renteDeposito: 2.5, deelEtf: 0, startEtf: 0 });
  dicht(r.winstDeposito[180], 0);
});

test('onderdelen tellen op tot het totaal', () => {
  for (const metInflatie of [true, false]) {
    const r = bereken({ ...basis, metInflatie, inlegGroei: 2 });
    let som = r.totaal[0];
    for (let m = 1; m <= 180; m++) som += r.inleg[m] + r.opbrengst[m];
    dicht(som, r.totaal[180]);
    dicht(r.ingelegd[180] + r.winstEtf[180] + r.winstDeposito[180], r.totaal[180]);
  }
});

test('inleg groeit een keer per jaar', () => {
  const r = bereken({ ...basis, inlegGroei: 10 });
  dicht(r.inleg[12], 200);
  dicht(r.inleg[13], 220);
});

test('benodigde inleg komt precies op het doel uit', () => {
  const p = { ...basis, metInflatie: true, inlegGroei: 2 };
  const inleg = benodigdeInleg(p, 90000);
  dicht(bereken({ ...p, inleg }).totaal[180], 90000, 1e-4);
  assert.equal(benodigdeInleg(p, 100), 0);
  assert.equal(benodigdeInleg({ ...p, maanden: 0 }, 90000), null);
});

test('eerste maand waarin het doel gehaald is', () => {
  assert.equal(eersteMaand([1, 5, 9], 5), 1);
  assert.equal(eersteMaand([1, 5, 9], 10), null);
});
