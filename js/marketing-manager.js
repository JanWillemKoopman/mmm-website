/* Marketingmanagerpagina: de vergelijking van drie budgetplannen.

   Het enige interactieve blok op de pagina. Zonder JavaScript staat in
   de figuur een leesbare opsomming van de drie plannen; dit script
   verbergt die en toont het mengpaneel met drie keuzeknoppen (een
   native radiogroep). De verdiepingsvragen zijn native details/summary
   en hebben geen script nodig.

   Alles draait in de browser. Er wordt niets verstuurd, opgeslagen of
   gemeten: geen analytics, geen cookies, geen externe diensten. */
(function () {
  'use strict';

  var paneel = document.getElementById('plannen');
  if (!paneel) return;
  var console_ = paneel.querySelector('[data-plannen]');
  var lijst = paneel.querySelector('[data-plannen-lijst]');
  if (!console_) return;

  /* ---------- Fictieve jaarbedragen ---------- */

  var MARGE = 0.40;
  var HUIDIG_OMZET = 8000000;
  var HUIDIG_BUDGET = 1000000;
  var SCHAAL = 400000; // volle staaf; dezelfde schaal voor alle kanalen

  // volgorde: Google Ads, social, online video, radio
  var HUIDIG = [400000, 250000, 150000, 200000];
  var PLANNEN = {
    huidig: {
      kanalen: HUIDIG,
      omzet: 8000000,
      tekst: 'Dit is het plan waarmee we de twee alternatieven vergelijken.'
    },
    verschuiven: {
      kanalen: [350000, 300000, 150000, 200000],
      omzet: 8120000,
      tekst: 'Google Ads levert naar schatting € 50.000 minder omzet op. Social levert € 170.000 meer op. Van het verschil van € 120.000 blijft bij 40% marge € 48.000 over.'
    },
    besparen: {
      kanalen: [360000, 225000, 135000, 180000],
      omzet: 7800000,
      tekst: 'Je bespaart € 100.000 aan media. Door de lagere omzet vervalt € 80.000 aan marge. Per saldo houd je € 20.000 meer over.'
    }
  };

  /* ---------- Getallen in Nederlandse opmaak ---------- */

  var NBSP = ' ';
  var MIN = '−'; // echt minteken

  function groepeer(n) {
    return String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function euro(n) { return '€' + NBSP + groepeer(n); }
  // +€ 48.000, −€ 20.000 of € 0
  function euroVerschil(n) {
    n = Math.round(n);
    if (n === 0) return euro(0);
    return (n > 0 ? '+' : MIN) + euro(n);
  }
  function som(rij) { return rij.reduce(function (a, b) { return a + b; }, 0); }
  // vaste spaties tussen € en het bedrag, zodat bedragen niet afbreken
  function vast(tekst) { return tekst.replace(/€ /g, '€' + NBSP); }

  /* ---------- Weergave ---------- */

  var rijen = console_.querySelectorAll('.mm-kanaal');
  var uit = {};
  console_.querySelectorAll('[data-uit]').forEach(function (el) { uit[el.getAttribute('data-uit')] = el; });

  function toon(naam) {
    var plan = PLANNEN[naam];
    if (!plan) return;
    var budget = som(plan.kanalen);
    var omzetVerschil = plan.omzet - HUIDIG_OMZET;
    var bijdrage = omzetVerschil * MARGE - (budget - HUIDIG_BUDGET);

    rijen.forEach(function (rij, i) {
      var bedrag = plan.kanalen[i];
      var verschil = bedrag - HUIDIG[i];
      rij.style.setProperty('--nu', (bedrag / SCHAAL * 100).toFixed(3));
      rij.style.setProperty('--huidig', (HUIDIG[i] / SCHAAL * 100).toFixed(3));
      rij.querySelector('.mm-kanaal__bedrag').textContent = euro(bedrag);
      var v = rij.querySelector('.mm-kanaal__verschil');
      v.textContent = verschil === 0 ? 'gelijk' : euroVerschil(verschil);
      v.classList.toggle('is-anders', verschil !== 0);
    });

    uit.budget.textContent = euro(budget);
    uit.omzet.textContent = euroVerschil(omzetVerschil);
    uit.bijdrage.textContent = euroVerschil(bijdrage);
    uit.tekst.textContent = vast(plan.tekst);
  }

  var knoppen = console_.querySelectorAll('input[name="plan"]');
  knoppen.forEach(function (knop) {
    knop.addEventListener('change', function () {
      if (knop.checked) toon(knop.value);
    });
  });

  // Beginstand: verschuiven (of wat de browser na 'terug' heeft onthouden)
  var gekozen = console_.querySelector('input[name="plan"]:checked');
  toon(gekozen ? gekozen.value : 'verschuiven');

  console_.hidden = false;
  if (lijst) lijst.hidden = true;
})();
