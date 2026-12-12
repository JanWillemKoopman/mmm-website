/* Marketingmanagerpagina: verdiepingen, inhoudsopgave, het mengpaneel
   met drie budgetscenario's, de directienotitie en de briefing.

   Alles draait in de browser. Er wordt niets verstuurd, opgeslagen of
   gemeten: geen analytics, geen cookies, geen externe diensten. Invoer
   in de briefing wordt alleen als tekst (textContent) getoond. */
(function () {
  'use strict';

  var stil = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Getallen in Nederlandse opmaak ---------- */

  var NBSP = ' ';
  var MIN = '−'; // echte minteken

  function groepeer(n) {
    return String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  // € 48.000 (altijd zonder teken)
  function euro(n) { return '€' + NBSP + groepeer(n); }
  // +€ 48.000, −€ 20.000 of € 0 (nooit een negatieve nul)
  function euroVerschil(n) {
    n = Math.round(n);
    if (n === 0) return euro(0);
    return (n > 0 ? '+' : MIN) + euro(n);
  }

  /* ==========================================================
     Verdiepingen
     ========================================================== */

  var TRIGGERS = '.vd-term, .vd-vraag__knop';

  function triggerVan(paneel) {
    return document.querySelector('[aria-controls="' + paneel.id + '"]');
  }

  function animeer(paneel, open, klaar) {
    if (stil.matches || !paneel.animate) { if (klaar) klaar(); return; }
    var h = paneel.scrollHeight;
    paneel.style.overflow = 'hidden';
    var frames = open
      ? [{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }]
      : [{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }];
    var a = paneel.animate(frames, { duration: open ? 240 : 180, easing: 'cubic-bezier(.2,.7,.2,1)' });
    a.onfinish = a.oncancel = function () { paneel.style.overflow = ''; if (klaar) klaar(); };
  }

  function openPaneel(paneel, metAnimatie) {
    if (!paneel.hidden && !paneel.dataset.sluit) return;
    delete paneel.dataset.sluit;
    paneel.hidden = false;
    var t = triggerVan(paneel);
    if (t) t.setAttribute('aria-expanded', 'true');
    if (metAnimatie !== false) animeer(paneel, true);
  }

  function sluitPaneel(paneel, metAnimatie) {
    if (paneel.hidden) return;
    var t = triggerVan(paneel);
    if (t) t.setAttribute('aria-expanded', 'false');
    if (metAnimatie === false) { paneel.hidden = true; return; }
    paneel.dataset.sluit = '1';
    animeer(paneel, false, function () {
      if (paneel.dataset.sluit) { paneel.hidden = true; delete paneel.dataset.sluit; }
    });
  }

  // Na sluiten: focus terug op de knop, en de lezer blijft bij die plek
  function focusTerug(paneel) {
    var t = triggerVan(paneel);
    if (!t) return;
    t.focus({ preventScroll: true });
    var r = t.getBoundingClientRect();
    if (r.top < 70 || r.bottom > window.innerHeight) {
      t.scrollIntoView({ block: 'center', behavior: stil.matches ? 'auto' : 'smooth' });
    }
  }

  function verdiepingen() {
    document.addEventListener('click', function (ev) {
      var t = ev.target.closest(TRIGGERS);
      if (t) {
        var paneel = document.getElementById(t.getAttribute('aria-controls'));
        if (!paneel) return;
        if (t.getAttribute('aria-expanded') === 'true') sluitPaneel(paneel);
        else openPaneel(paneel);
        return;
      }
      var sluit = ev.target.closest('.vd__sluit');
      if (sluit) {
        var p = sluit.closest('.vd');
        sluitPaneel(p);
        focusTerug(p);
      }
    });

    // Escape sluit de verdieping waarin (of op wiens knop) de focus staat
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape' || document.documentElement.classList.contains('menu-open')) return;
      var el = document.activeElement;
      var paneel = el && el.closest && el.closest('.vd:not([hidden])');
      if (!paneel && el && el.matches && el.matches(TRIGGERS) && el.getAttribute('aria-expanded') === 'true') {
        paneel = document.getElementById(el.getAttribute('aria-controls'));
      }
      if (!paneel || paneel.dataset.sluit) return;
      ev.preventDefault();
      sluitPaneel(paneel);
      focusTerug(paneel);
    });
  }

  /* ---------- Ankers: een doel in een gesloten verdieping eerst openen ---------- */

  function doelVanHash() {
    if (!location.hash || location.hash.length < 2) return null;
    try { return document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { return null; }
  }

  function toonDoel(springen) {
    var doel = doelVanHash();
    if (!doel) return;
    var n = doel, geopend = false;
    while (n && n !== document.body) {
      if (n.classList && n.classList.contains('vd') && n.hidden) { openPaneel(n, false); geopend = true; }
      n = n.parentNode;
    }
    if (geopend || springen) doel.scrollIntoView({ block: 'start' });
  }

  /* ==========================================================
     Inhoudsopgave
     ========================================================== */

  function inhoud() {
    var nav = document.querySelector('.mm-inhoud');
    if (!nav) return;
    var details = nav.querySelector('details');
    var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    var secties = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var breed = window.matchMedia('(min-width: 900px)');

    function stand() {
      nav.classList.toggle('is-breed', breed.matches);
      details.open = breed.matches;
    }
    stand();
    if (breed.addEventListener) breed.addEventListener('change', stand);
    else breed.addListener(stand);

    // Op mobiel klapt de lijst dicht na een keuze
    links.forEach(function (a) {
      a.addEventListener('click', function () { if (!breed.matches) details.open = false; });
    });

    var gepland = false;
    function actief() {
      gepland = false;
      var grens = 140, huidig = -1;
      secties.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= grens) huidig = i; });
      // Na de briefing (vragen, afsluiting) blijft 'Briefing' actief
      links.forEach(function (a, i) {
        var aan = i === huidig;
        a.classList.toggle('is-actief', aan);
        if (aan) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
    }
    window.addEventListener('scroll', function () {
      if (!gepland) { gepland = true; requestAnimationFrame(actief); }
    }, { passive: true });
    actief();
  }

  /* ==========================================================
     Het mengpaneel: drie scenario's en de contributiemarge
     Fictieve invoer; geen live modelberekening.
     Verschil in bijdrage na mediakosten =
       (omzet scenario − omzet huidig) × marge − (media scenario − media huidig)
     ========================================================== */

  var KANALEN = ['zoeken', 'social', 'radio', 'video'];
  var SCENARIO = {
    huidig:      { naam: 'Huidig plan',        zoeken: 400000, social: 250000, radio: 200000, video: 150000, omzet: 8000000 },
    verschuiven: { naam: 'Budget verschuiven', zoeken: 350000, social: 300000, radio: 200000, video: 150000, omzet: 8120000 },
    besparen:    { naam: '10% besparen',       zoeken: 360000, social: 225000, radio: 180000, video: 135000, omzet: 7800000 }
  };
  var SCHAAL = 420000; // volle breedte van een kanaalbalk

  function media(s) { return KANALEN.reduce(function (som, k) { return som + s[k]; }, 0); }

  // Alle bedragen zijn hele euro's; de marge is een heel percentage
  function bereken(sleutel, pct) {
    var s = SCENARIO[sleutel], h = SCENARIO.huidig;
    var dOmzet = s.omzet - h.omzet;
    var dMedia = media(s) - media(h);
    var dMarge = Math.round(dOmzet * pct / 100);   // bijdrage uit verkoop
    return { s: s, dOmzet: dOmzet, dMedia: dMedia, dMarge: dMarge, verschil: dMarge - dMedia };
  }

  function scenarioTekst(sleutel, pct, r) {
    if (sleutel === 'huidig') {
      return 'Je houdt het budget en de verdeling gelijk. Dit is het vertrekpunt voor de vergelijking. Met de andere twee opties zie je wat een verschuiving of besparing financieel kan betekenen.';
    }
    var marge = 'Bij een marge van ' + pct + '%';
    if (sleutel === 'verschuiven') {
      var omzet = r.dOmzet > 0 ? euro(r.dOmzet) + ' extra omzet'
        : r.dOmzet < 0 ? euro(r.dOmzet) + ' minder omzet' : 'geen extra omzet';
      var bijdrage = r.verschil > 0 ? 'stijgt de bijdrage na mediakosten met ' + euro(r.verschil) + '.'
        : r.verschil < 0 ? 'daalt de bijdrage na mediakosten met ' + euro(r.verschil) + '.'
        : 'blijft de bijdrage na mediakosten gelijk.';
      return 'Je verplaatst ' + euro(50000) + ' van betaald zoeken naar social media. In dit voorbeeld levert die verschuiving per saldo ' + omzet + ' op. ' + marge + ' ' + bijdrage;
    }
    // besparen
    var saldo = r.verschil > 0 ? 'Per saldo houd je ' + euro(r.verschil) + ' meer over.'
      : r.verschil < 0 ? 'Per saldo daalt de bijdrage met ' + euro(r.verschil) + '.'
      : 'De besparing compenseert precies de lagere bijdrage uit verkoop.';
    return 'Je bespaart ' + euro(-r.dMedia) + ' aan mediakosten en verwacht ' + euro(-r.dOmzet) + ' minder omzet. ' +
      marge + ' kost de omzetdaling je ' + euro(-r.dMarge) + ' aan bijdrage. ' + saldo;
  }

  function mengpaneel() {
    var paneel = document.getElementById('scenario');
    if (!paneel) return;
    var keuzes = paneel.querySelectorAll('input[name="scenario"]');
    var schuif = document.getElementById('marge');
    var uit = document.getElementById('marge-uit');
    var naam = document.getElementById('scenario-naam');
    var tekst = document.getElementById('scenario-tekst');
    var melding = document.getElementById('paneel-melding');
    var tOmzet = document.getElementById('t-omzet');
    var tOmzetSub = document.getElementById('t-omzet-sub');
    var tMedia = document.getElementById('t-media');
    var tMediaSub = document.getElementById('t-media-sub');
    var tBijdrage = document.getElementById('t-bijdrage');
    var tBijdrageSub = document.getElementById('t-bijdrage-sub');
    var omslagMarge = document.querySelector('[data-omslag="marge"]');
    var omslagGrens = document.querySelector('[data-omslag="grens"]');
    var h = SCENARIO.huidig;
    var meldTimer;

    function gekozen() {
      for (var i = 0; i < keuzes.length; i++) if (keuzes[i].checked) return keuzes[i].value;
      return 'verschuiven';
    }

    function teken(aankondigen) {
      var sleutel = gekozen();
      var pct = Math.min(70, Math.max(20, parseInt(schuif.value, 10) || 40));
      var r = bereken(sleutel, pct);
      var zin = scenarioTekst(sleutel, pct, r);

      uit.textContent = pct + '%';
      schuif.setAttribute('aria-valuetext', pct + ' procent');
      naam.textContent = r.s.naam;
      tekst.textContent = zin;

      tOmzet.textContent = euroVerschil(r.dOmzet);
      tOmzetSub.textContent = sleutel === 'huidig' ? euro(h.omzet) + ', het vertrekpunt' : euro(r.s.omzet) + ' tegen ' + euro(h.omzet);
      tMedia.textContent = euroVerschil(r.dMedia);
      tMediaSub.textContent = sleutel === 'huidig' ? euro(media(h)) + ', het vertrekpunt' : euro(media(r.s)) + ' tegen ' + euro(media(h));
      tBijdrage.textContent = euroVerschil(r.verschil);
      tBijdrageSub.textContent = 'bij ' + pct + '% contributiemarge';

      KANALEN.forEach(function (k) {
        var rij = paneel.querySelector('[data-kanaal="' + k + '"]');
        var nu = r.s[k], was = h[k];
        var spoor = rij.querySelector('.mm-kanaal__spoor');
        spoor.style.setProperty('--huidig', (was / SCHAAL * 100) + '%');
        spoor.style.setProperty('--vast', (Math.min(nu, was) / SCHAAL * 100) + '%');
        spoor.style.setProperty('--verschil', (Math.abs(nu - was) / SCHAAL * 100) + '%');
        rij.classList.toggle('mm-kanaal--meer', nu > was);
        rij.classList.toggle('mm-kanaal--minder', nu < was);
        rij.querySelector('.mm-kanaal__bedrag').textContent = euro(nu);
        var d = rij.querySelector('.mm-kanaal__delta');
        d.textContent = nu === was ? 'gelijk' : euroVerschil(nu - was);
        d.classList.toggle('is-anders', nu !== was);
      });

      // Omslagpunt van de besparing van € 100.000 bij deze marge
      var exact = 10000000 / pct;
      var grens = Math.round(exact);
      omslagMarge.textContent = pct + '%';
      omslagGrens.textContent = (grens === exact ? '' : 'ongeveer ') + euro(grens);

      // Schermlezers: één rustige melding na het schuiven of kiezen
      if (aankondigen) {
        clearTimeout(meldTimer);
        meldTimer = setTimeout(function () {
          melding.textContent = r.s.naam + '. ' + zin + ' Bijdrage na mediakosten ten opzichte van het huidige plan: ' + euroVerschil(r.verschil).replace(MIN, 'min ') + '.';
        }, 450);
      }
    }

    Array.prototype.forEach.call(keuzes, function (k) { k.addEventListener('change', function () { teken(true); }); });
    schuif.addEventListener('input', function () { teken(true); });
    teken(false);
  }

  /* ==========================================================
     Kopiëren (directienotitie en briefing)
     ========================================================== */

  function naarKlembord(tekst) {
    function terugval() {
      var actief = document.activeElement;
      var ta = document.createElement('textarea');
      ta.value = tekst;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (actief && actief.focus) actief.focus({ preventScroll: true });
      return ok;
    }
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      return navigator.clipboard.writeText(tekst).then(function () { return true; }, function () { return terugval(); });
    }
    return Promise.resolve(terugval());
  }

  function tekstVanNotitie(vel) {
    var p = vel.querySelectorAll('p');
    var kop = p[0].textContent.trim() + '\n' + p[1].textContent.trim();
    var rest = Array.prototype.slice.call(p, 2).map(function (x) { return x.textContent.trim(); });
    return [kop].concat(rest).join('\n\n');
  }

  function tekstVanOpdracht(vel) {
    var delen = [];
    Array.prototype.forEach.call(vel.children, function (el) {
      if (el.tagName === 'DL') {
        Array.prototype.forEach.call(el.children, function (rij) {
          delen.push(rij.querySelector('dt').textContent.trim() + '\n' + rij.querySelector('dd').textContent.trim());
        });
      } else {
        delen.push(el.textContent.trim());
      }
    });
    return delen.join('\n\n');
  }

  var MELDING = {
    notitie: 'Het voorbeeld is gekopieerd. De titel, het label en de aannames zijn meegekopieerd.',
    opdracht: 'De briefing is gekopieerd. Je kunt hem nu in een e-mail of projectopdracht plakken.'
  };

  function kopieerknoppen() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-kopieer]'), function (knop) {
      var blok = knop.closest('.mm-kopieer');
      var melding = blok.querySelector('.mm-kopieer__melding');
      var handmatig = blok.querySelector('.mm-kopieer__handmatig');
      var veld = handmatig.querySelector('textarea');
      var timer;
      knop.addEventListener('click', function () {
        var bron = knop.getAttribute('data-kopieer');
        var vel = document.getElementById(bron);
        var tekst = (bron === 'notitie' ? tekstVanNotitie(vel) : tekstVanOpdracht(vel)).replace(/\u00a0/g, ' ');
        clearTimeout(timer);
        melding.textContent = '';
        melding.classList.remove('is-gelukt');
        naarKlembord(tekst).then(function (ok) {
          if (ok) {
            handmatig.hidden = true;
            melding.classList.add('is-gelukt');
            melding.textContent = MELDING[bron];
            timer = setTimeout(function () { melding.textContent = ''; melding.classList.remove('is-gelukt'); }, 8000);
          } else {
            // Geen succesmelding: toon de volledige tekst om zelf te selecteren
            veld.value = tekst;
            handmatig.hidden = false;
            veld.focus();
            veld.select();
          }
        });
      });
    });
  }

  /* ==========================================================
     Briefing: velden direct in de opdracht, alleen als tekst
     ========================================================== */

  function briefing() {
    var groep = document.getElementById('briefing-velden');
    if (!groep) return;
    var velden = groep.querySelectorAll('input, textarea');

    // Tekstvakken groeien mee, zodat de hele tekst zichtbaar blijft
    function maat(veld) {
      if (veld.tagName !== 'TEXTAREA') return;
      veld.style.height = 'auto';
      veld.style.height = (veld.scrollHeight + 2) + 'px';
    }

    function werkBij(veld) {
      maat(veld);
      var dd = document.querySelector('[data-veld="' + veld.id + '"]');
      if (!dd) return;
      var waarde = veld.value.replace(/\r\n?/g, '\n').trim();
      dd.textContent = waarde || 'Nog af te spreken';
      dd.classList.toggle('is-leeg', !waarde);
    }

    window.addEventListener('resize', function () { Array.prototype.forEach.call(velden, maat); });
    Array.prototype.forEach.call(velden, function (v) {
      v.addEventListener('input', function () { werkBij(v); });
      werkBij(v); // ook na terugnavigeren met door de browser bewaarde waarden
    });

    groep.addEventListener('click', function (ev) {
      var knop = ev.target.closest('[data-briefing]');
      if (!knop) return;
      var voorbeeld = knop.getAttribute('data-briefing') === 'voorbeeld';
      Array.prototype.forEach.call(velden, function (v) {
        v.value = voorbeeld ? v.getAttribute('data-voorbeeld') : '';
        werkBij(v);
      });
      if (!voorbeeld && velden[0]) velden[0].focus();
    });
  }

  /* ---------- Start ---------- */

  verdiepingen();
  inhoud();
  mengpaneel();
  kopieerknoppen();
  briefing();
  toonDoel(false);
  window.addEventListener('hashchange', function () { toonDoel(false); });
})();
