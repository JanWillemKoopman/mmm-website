const test = require('node:test');
const assert = require('node:assert/strict');
const { bereken } = require('../rekenmodel.js');

const basis = {
  startEtf: 5000, startDeposito: 5000, inleg: 200, deelEtf: 50,
  rendementEtf: 6, renteDeposito: 3.5, inflatie: 2.5, metInflatie: false, maanden: 180,
};
const dicht = (a, b, marge = 1e-6) => assert.ok(Math.abs(a - b) <= marge, `${a} is niet gelijk aan ${b}`);

test('twaalf maanden samen zijn precies het jaarpercentage', () => {
  dicht(bereken({ ...basis, startEtf: 1000, startDeposito: 0, inleg: 0 }).totaal[12], 1060);
  dicht(bereken({ ...basis, startEtf: 0, startDeposito: 2000, inleg: 0 }).totaal[12], 2070);
});

test('eindbedrag klopt met de formule voor een maandelijkse inleg', () => {
  const r = bereken({ ...basis, startEtf: 0, startDeposito: 0, deelEtf: 100 });
  const g = Math.pow(1.06, 1 / 12) - 1;
  dicht(r.totaal[180], (200 * (Math.pow(1 + g, 180) - 1)) / g);
});

test('de verdeling telt op tot twee losse potten', () => {
  const samen = bereken(basis).totaal[180];
  const etf = bereken({ ...basis, startDeposito: 0, inleg: 100, deelEtf: 100 }).totaal[180];
  const dep = bereken({ ...basis, startEtf: 0, inleg: 100, deelEtf: 0 }).totaal[180];
  dicht(samen, etf + dep);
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
  let koopkracht = 5000;
  for (let m = 1; m <= 180; m++) koopkracht += 200 / Math.pow(1.025, m / 12);
  dicht(r.totaal[180], koopkracht);
});

test('ingelegd is het echte bedrag, ook met inflatie aan', () => {
  assert.equal(bereken({ ...basis, metInflatie: true }).ingelegd[180], 46000);
});

test('een bankrekening zonder rente verliest koopkracht door inflatie', () => {
  const r = bereken({ ...basis, metInflatie: true, rendementEtf: 0, renteDeposito: 0 });
  dicht(r.nominaal[180], 46000);
  dicht(r.totaal[180], 46000 / Math.pow(1.025, 15));
});
