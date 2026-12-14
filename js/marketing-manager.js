/* ==========================================================
   Werkt Mijn Marketing? — marketingmanagerpagina

   De enige interactieve figuur (#fig5): drie jaarplannen voor de
   fictieve woonwinkel. Drie echte knoppen met aria-pressed (één
   tegelijk actief), start bij '€ 50.000 verschuiven'. Alle standen
   gebruiken hetzelfde vlak, dezelfde volgorde en dezelfde schaal;
   de witte streepjes blijven op het huidige budget staan.

   Rekenregel (marge 40% vast, vaste kosten gelijk):
     verschil in bijdrage = (omzet − 8.000.000) × 0,40
                            − (mediabudget − 1.000.000)
   Bedragen per kanaal in de volgorde Google Ads, social, online
   video, radio; zie img/bron/marketing-manager-rekenvoorbeeld.json.

   Zonder JavaScript blijft de statische vergelijking (#fallback)
   staan en is het knoppenvlak verborgen.
   ========================================================== */
(function () {
  'use strict';

  var root = document.querySelector('.mm #fig5');
  if (!root) return;

  function q(s) { return root.querySelector(s); }
  var buttons = Array.prototype.slice.call(root.querySelectorAll('.controls button'));
  var scenario = q('.scenario');
  var fallback = q('#fallback');
  if (!scenario || buttons.length !== 3) return;

  var KANALEN = ['Google Ads', 'Social', 'Online video', 'Radio'];
  var SCHAAL = 4200; // € 420.000 = 100% van de balk, gelijk voor alle standen

  var plans = [
    [[400000, 250000, 150000, 200000], 8000000, 'Dit is het plan waarmee we de twee alternatieven vergelijken.'],
    [[350000, 300000, 150000, 200000], 8120000, 'Google Ads levert naar schatting € 50.000 minder omzet op. Social levert € 170.000 meer op. Van het verschil van € 120.000 blijft bij 40% marge € 48.000 over.'],
    [[360000, 225000, 135000, 180000], 7800000, 'Je bespaart € 100.000 aan media. Door de lagere omzet vervalt € 80.000 aan marge. Per saldo houd je € 20.000 meer over.']
  ];

  // Nederlandse notatie voor de lezer; CSS-breedtes blijven getallen met een punt
  function euro(v, sign) {
    var teken = v < 0 ? '−' : (v > 0 && sign ? '+' : '');
    return teken + '€ ' + Math.abs(v).toLocaleString('nl-NL');
  }
  function nbsp(t) { return t.replace(/€ /g, '€ '); }

  // De vier rijen één keer opbouwen; daarna alleen breedtes en bedragen aanpassen
  var alloc = q('#alloc');
  var rijen = KANALEN.map(function (naam, j) {
    var rij = document.createElement('div');
    var label = document.createElement('span');
    var balk = document.createElement('div');
    var vul = document.createElement('i');
    var streep = document.createElement('b');
    var bedrag = document.createElement('strong');
    label.textContent = naam;
    balk.setAttribute('aria-hidden', 'true');
    streep.style.left = (plans[0][0][j] / SCHAAL) + '%';
    balk.appendChild(vul);
    balk.appendChild(streep);
    rij.appendChild(label);
    rij.appendChild(balk);
    rij.appendChild(bedrag);
    alloc.appendChild(rij);
    return { vul: vul, bedrag: bedrag };
  });

  function show(i) {
    var plan = plans[i];
    var mix = plan[0];
    var cost = mix.reduce(function (a, b) { return a + b; }, 0);
    var diff = plan[1] - plans[0][1];

    buttons.forEach(function (b, j) { b.setAttribute('aria-pressed', String(j === i)); });
    q('#total').textContent = euro(cost);
    rijen.forEach(function (r, j) {
      r.vul.style.width = (mix[j] / SCHAAL) + '%';
      r.bedrag.textContent = euro(mix[j]);
    });
    q('#revenue').textContent = euro(diff, true);
    q('#gain').textContent = euro(Math.round(0.4 * diff) - (cost - 1000000), true);
    q('#readout').textContent = nbsp(plan[2]);
  }

  buttons.forEach(function (b, i) {
    b.addEventListener('click', function () { show(i); });
  });

  show(1);
  scenario.hidden = false;
  if (fallback) fallback.hidden = true;
})();

/* ==========================================================
   Figuur 1: omzet per week — weekdetails (aangeleverde logica)

   De figuur is zonder JavaScript volledig leesbaar. Dit voegt
   alleen de weekaanwijzer toe: muis aanwijzen, tikken (scrollen
   blijft werken: een veegbeweging opent niets), pijltjestoetsen,
   Home/End en Escape. De data staat vast in #weekomzet-data
   (kopie van img/bron/marketing-manager-weekomzet.json).
   Alle handlers hangen aan de figuur; alleen zolang de details
   open staan luistert één handler op het document naar een tik
   buiten de grafiek, en die wordt bij sluiten weer verwijderd.
   ========================================================== */
(function () {
  'use strict';

  var bron = document.getElementById('weekomzet-data');
  var fig = document.getElementById('fig1');
  if (!bron || !fig) return;
  var graf = fig.querySelector('.wk-graf');
  var groot = fig.querySelector('.wk-groot svg');
  var klein = fig.querySelector('.wk-klein svg');
  var tip = fig.querySelector('.wk-tip');
  var haar = fig.querySelector('.wk-haar');
  var hint = fig.querySelector('.wk-hint');
  var data;
  try { data = JSON.parse(bron.textContent); } catch (e) { return; }
  if (!graf || !groot || !klein || !tip || !haar || data.length !== 104) return;

  /* [breedte, hoogte, links, rechts, boven, nullijn, onderkant] van het
     weekvlak in viewBox-eenheden, per SVG (uit het aangeleverde ontwerp). */
  var MATEN = {
    groot: [1240, 1050, 111, 1189, 234, 570, 841],
    klein: [390, 1010, 50, 372, 257, 491, 712]
  };
  var SCHAAL = 300000; /* bovenkant van de y-as in beide SVG's */
  var KLEUR = {
    basis: '#d9cbb5', google: '#506e60', social: '#cd5b40',
    video: '#887091', radio: '#e3a736', acties: '#527c93'
  };

  var actief = 'groot';
  var i = 99;
  var open = false;

  function euro(n) {
    return (n < 0 ? '−' : '') + '€ ' + Math.abs(n).toLocaleString('nl-NL');
  }

  function bepaalActief() {
    actief = klein.getBoundingClientRect().width > 0 ? 'klein' : 'groot';
  }

  function svg() { return actief === 'klein' ? klein : groot; }

  function buitenTik(e) { if (!fig.contains(e.target)) sluit(); }

  function sluit() {
    tip.hidden = true;
    haar.hidden = true;
    if (open) document.removeEventListener('pointerdown', buitenTik);
    open = false;
  }

  function rij(naam, waarde, kleur, klasse) {
    return '<div' + (klasse ? ' class="' + klasse + '"' : '') + '><span>' +
      (kleur ? '<i style="background:' + kleur + '"></i>' : '') + naam +
      '</span><b>' + euro(waarde) + '</b></div>';
  }

  function toon(j) {
    var m = MATEN[actief];
    var w = m[0], h = m[1], l = m[2], r = m[3], t = m[4], b = m[5], z = m[6];
    i = Math.max(0, Math.min(103, j));
    var a = data[i];
    var g = graf.getBoundingClientRect();
    var s = svg().getBoundingClientRect();
    var k = s.width / w; /* px per viewBox-eenheid */
    var x = s.left - g.left + (l + (r - l) * i / 103) * k;
    var boven = s.top - g.top;

    tip.innerHTML =
      '<h4>' + (a.jaar === 1 ? 'Vorig jaar' : 'Huidig jaar') + ' · week ' + a.week + '</h4>' +
      rij('Basisomzet', a.baseline, KLEUR.basis) +
      rij('Onderliggende trend', a.trend, '', 'dun') +
      rij('Seizoenseffect', a.seizoen, '', 'dun') +
      rij('Google Ads', a.google_ads, KLEUR.google) +
      rij('Social', a.social, KLEUR.social) +
      rij('Online video', a.online_video, KLEUR.video) +
      rij('Radio', a.radio, KLEUR.radio) +
      rij('Prijsacties', a.promoties, KLEUR.acties) +
      rij('Geschat', a.geschat, '', 'som') +
      rij('Geboekt', a.geboekt) +
      rij('Afwijking', a.afwijking);

    haar.style.left = x + 'px';
    haar.style.top = boven + t * k + 'px';
    haar.style.height = (z - t) * k + 'px';
    haar.firstChild.style.top = (b - t) * k * (1 - a.geboekt / SCHAAL) - 5 + 'px';

    tip.style.top = boven + s.height * (actief === 'klein' ? 0.5 : 0.2) + 'px';
    var rechtsHelft = x > g.width / 2;
    tip.style.left = rechtsHelft ? '4%' : 'auto';
    tip.style.right = rechtsHelft ? 'auto' : '4%';

    haar.hidden = false;
    tip.hidden = false;
    if (!open) document.addEventListener('pointerdown', buitenTik);
    open = true;
  }

  function kies(e) {
    var m = MATEN[actief];
    var s = svg().getBoundingClientRect();
    if (!s.width) return;
    var x = (e.clientX - s.left) / s.width * m[0];
    var y = (e.clientY - s.top) / s.height * m[1];
    if (x >= m[2] - 4 && x <= m[3] + 4 && y >= m[4] - 12 && y <= m[6]) {
      toon(Math.round((x - m[2]) * 103 / (m[3] - m[2])));
    } else {
      sluit();
    }
  }

  graf.classList.add('is-actief');
  graf.tabIndex = 0;
  graf.setAttribute('role', 'group');
  graf.setAttribute('aria-label', 'Omzet per week. Gebruik de pijltjestoetsen om een week te bekijken en Escape om te sluiten.');
  if (hint) {
    graf.setAttribute('aria-describedby', hint.id);
    hint.hidden = false;
  }

  graf.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse') kies(e);
  });
  /* Muis: direct bij indrukken. Aanraken: pas bij een tik (click),
     zodat een veegbeweging over de grafiek gewoon de pagina scrolt. */
  var laatsteType = 'mouse';
  graf.addEventListener('pointerdown', function (e) {
    laatsteType = e.pointerType;
    if (e.pointerType === 'mouse') kies(e);
  });
  graf.addEventListener('click', function (e) {
    if (laatsteType !== 'mouse') kies(e);
  });
  graf.addEventListener('pointerleave', function (e) {
    if (e.pointerType === 'mouse') sluit();
  });
  graf.addEventListener('blur', sluit);
  graf.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (open) e.preventDefault();
      sluit();
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      toon(e.key === 'Home' ? 0 : e.key === 'End' ? 103 :
        i + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });

  bepaalActief();
  if ('ResizeObserver' in window) {
    new ResizeObserver(function () {
      var was = actief;
      bepaalActief();
      if (was !== actief) sluit();
      else if (open) toon(i);
    }).observe(graf);
  }
})();
