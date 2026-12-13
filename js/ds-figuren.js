/* ==========================================================
   Werkt Mijn Marketing? — dataspecialistpagina (mmm-ai)

   1. Verdiepingen: begrippen (A), vragen (B), documentatie (C)
      en de fasen van het stappenplan. Eén systeem met
      aria-expanded/aria-controls, Escape, sluitknop en deeplinks.
   2. Figuren, als SVG op de echte breedte getekend:
      01 adstock en 02 saturation (rekenvoorbeelden),
      03 decompositie, 04 responscurves, 08 reconstructie,
      09 cross-validation, 10 modelvergelijking (demomodel),
      en prior/posterior in een verdieping.
   3. Inhoudsopgave, kopieerknop, geschiktheidscheck, ankers.
   4. meet(): stuurt gebeurtenissen alleen door als de site al
      een window.dataLayer heeft. Er wordt niets nieuws geladen.

   De getallen van het demomodel komen uit js/mmm-demo-data.js
   (window.MMM_DEMO) en uit examples/demo-workspace in de
   mmm-repository. Elke figuur heeft een tabel of tekst met
   dezelfde informatie.
   ========================================================== */

(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var D = window.MMM_DEMO || null;
  var RUSTIG = window.matchMedia('(prefers-reduced-motion: reduce)');

  var KANALEN = [
    { id: 'paid_search', naam: 'Paid search', kleur: 'var(--c-ps)' },
    { id: 'social', naam: 'Social', kleur: 'var(--c-so)' },
    { id: 'email', naam: 'E-mail', kleur: 'var(--c-em)' }
  ];
  var MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

  /* ---------- Meten: alleen als er al een dataLayer is ---------- */

  function meet(naam, gegevens) {
    if (!Array.isArray(window.dataLayer)) return;
    var item = { event: naam };
    if (gegevens) for (var k in gegevens) item[k] = gegevens[k];
    window.dataLayer.push(item);
  }

  /* ---------- Hulpjes ---------- */

  function el(naam, attrs, ouder) {
    var e = document.createElementNS(NS, naam);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (ouder) ouder.appendChild(e);
    return e;
  }

  function tekst(ouder, x, y, inhoud, cls, anker) {
    var t = el('text', { x: x, y: y, class: cls || 'fg-as', 'text-anchor': anker || 'start' }, ouder);
    t.textContent = inhoud;
    return t;
  }

  function getal(x, dec) {
    var s = Math.abs(x).toFixed(dec || 0).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (x < 0 ? '−' : '') + s.join(',');
  }

  function euro(x, dec) { return '€ ' + getal(x, dec); }

  function euroKort(x) {
    var a = Math.abs(x);
    if (a >= 1e6) return '€ ' + getal(x / 1e6, a >= 1e7 ? 1 : 2) + ' mln';
    if (a >= 1e3) return '€ ' + getal(x / 1e3, 0) + 'k';
    return '€ ' + getal(x, 0);
  }

  function datum(iso) {
    var p = iso.split('-');
    return (+p[2]) + ' ' + MAANDEN[+p[1] - 1] + ' ' + p[0];
  }

  function lijn(punten) {
    return punten.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join('');
  }

  function vlakPad(boven, onder) {
    return lijn(boven) + 'L' + onder.slice().reverse().map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join('L') + 'Z';
  }

  function nette(max, n) {
    var ruw = max / (n || 4);
    var macht = Math.pow(10, Math.floor(Math.log10(ruw)));
    var stap = [1, 2, 2.5, 5, 10].map(function (f) { return f * macht; }).filter(function (s) { return s >= ruw; })[0];
    return { stap: stap, max: Math.ceil(max / stap) * stap };
  }

  /* Tekent opnieuw zodra de breedte verandert, ook wanneer een
     figuur in een dichte verdieping pas later zichtbaar wordt. */
  function responsief(vlak, teken) {
    var laatste = 0;
    function opnieuw(forceer) {
      var b = vlak.clientWidth;
      if (!b || (b === laatste && forceer !== true)) return;
      laatste = b;
      teken(b);
    }
    opnieuw();
    if (window.ResizeObserver) new ResizeObserver(function () { opnieuw(); }).observe(vlak);
    else window.addEventListener('resize', function () { opnieuw(); });
    return function () { opnieuw(true); };
  }

  function svgIn(vlak, b, h) {
    vlak.innerHTML = '';
    return el('svg', { width: b, height: h, viewBox: '0 0 ' + b + ' ' + h, 'aria-hidden': 'true', focusable: 'false' }, vlak);
  }

  /* Handgeschreven aantekening met een gebogen pijl */
  function aantekening(svg, tx, ty, inhoud, px, py, anker) {
    tekst(svg, tx, ty, inhoud, 'fg-hand', anker || 'start');
    var sx = tx + (anker === 'end' ? -6 : anker === 'middle' ? 0 : 6);
    var sy = ty + 6;
    var cx = (sx + px) / 2 + (py > sy ? -18 : 18);
    var cy = (sy + py) / 2;
    el('path', { d: 'M' + sx + ',' + sy + ' Q' + cx + ',' + cy + ' ' + px + ',' + py, class: 'fg-handpijl' }, svg);
    var hoek = Math.atan2(py - cy, px - cx);
    var l = 8;
    el('path', {
      d: 'M' + (px - l * Math.cos(hoek - 0.45)) + ',' + (py - l * Math.sin(hoek - 0.45)) + ' L' + px + ',' + py +
        ' L' + (px - l * Math.cos(hoek + 0.45)) + ',' + (py - l * Math.sin(hoek + 0.45)),
      class: 'fg-handpijl'
    }, svg);
  }

  function arceerPatroon(svg, id) {
    var defs = el('defs', null, svg);
    var p = el('pattern', { id: id, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    el('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: 'rgba(21,18,15,.24)', 'stroke-width': 1.2 }, p);
    return 'url(#' + id + ')';
  }

  function grafiekMeting(naam, invoer, soort) {
    invoer.addEventListener('change', function () { meet('mmm_chart_interaction', { chart: naam, control: soort, value: invoer.value }); });
  }

  /* ==========================================================
     1. Verdiepingen
     ========================================================== */

  var TRIGGERS = '.vd-term, .vd-vraag__knop, .ds-fase__knop';

  function triggersVoor(id) {
    return Array.prototype.filter.call(document.querySelectorAll(TRIGGERS), function (t) {
      return (t.getAttribute('aria-controls') || '').split(/\s+/).indexOf(id) > -1;
    });
  }

  function hoofdTrigger(id) {
    var t = triggersVoor(id).filter(function (t) { return !t.hasAttribute('data-alle'); });
    return t[0] || null;
  }

  function soortVan(trigger) {
    if (!trigger) return 'onbekend';
    if (trigger.classList.contains('vd-term')) return 'begrip';
    if (trigger.classList.contains('ds-fase__knop')) return 'fase';
    if (trigger.closest('.vd-vraag--tech')) return 'documentatie';
    return 'vraag';
  }

  function hoofdstukVan(n) {
    var h = n.closest('[data-chapter]');
    return h ? h.getAttribute('data-chapter') : '';
  }

  /* Zet aria-expanded goed op elke knop die dit paneel bedient */
  function werkStatusBij(id, open) {
    var paneel = document.getElementById(id);
    if (open === undefined) open = paneel && !paneel.hidden;
    triggersVoor(id).forEach(function (t) {
      if (t.hasAttribute('data-alle')) {
        var ids = t.getAttribute('aria-controls').split(/\s+/);
        var alle = ids.every(function (i) {
          var p = document.getElementById(i);
          return p && (i === id ? open : !p.hidden);
        });
        t.setAttribute('aria-expanded', alle ? 'true' : 'false');
        var label = t.querySelector('.vd-vraag__tekst');
        if (label) label.textContent = alle ? 'Sluit alle analysestappen' : 'Bekijk alle vijftien analysestappen';
      } else {
        t.setAttribute('aria-expanded', open ? 'true' : 'false');
      }
    });
  }

  function animeer(paneel, open, klaar) {
    if (RUSTIG.matches || !paneel.animate) { if (klaar) klaar(); return; }
    var h = paneel.scrollHeight;
    var frames = open
      ? [{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }]
      : [{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }];
    paneel.style.overflow = 'hidden';
    var a = paneel.animate(frames, { duration: 220, easing: 'cubic-bezier(.2,.7,.2,1)' });
    a.onfinish = a.oncancel = function () { paneel.style.overflow = ''; if (klaar) klaar(); };
  }

  function openPaneel(paneel, metAnimatie) {
    if (!paneel || !paneel.hidden) return;
    paneel.hidden = false;
    werkStatusBij(paneel.id, true);
    if (metAnimatie !== false) animeer(paneel, true);
    meet('mmm_depth_open', {
      depth_id: paneel.id,
      depth_type: soortVan(hoofdTrigger(paneel.id)),
      topic: paneel.getAttribute('data-topic') || '',
      chapter: hoofdstukVan(paneel)
    });
  }

  function sluitPaneel(paneel, metAnimatie) {
    if (!paneel || paneel.hidden || paneel.dataset.sluit) return;
    werkStatusBij(paneel.id, false);
    meet('mmm_depth_close', {
      depth_id: paneel.id,
      depth_type: soortVan(hoofdTrigger(paneel.id)),
      topic: paneel.getAttribute('data-topic') || '',
      chapter: hoofdstukVan(paneel)
    });
    if (metAnimatie === false) { paneel.hidden = true; return; }
    paneel.dataset.sluit = '1';
    animeer(paneel, false, function () { paneel.hidden = true; delete paneel.dataset.sluit; });
  }

  function verdiepingen() {
    document.addEventListener('click', function (ev) {
      var t = ev.target.closest(TRIGGERS);
      if (t) {
        var ids = (t.getAttribute('aria-controls') || '').split(/\s+/).filter(Boolean);
        var panelen = ids.map(function (i) { return document.getElementById(i); }).filter(Boolean);
        if (t.hasAttribute('data-alle')) {
          var allemaalOpen = panelen.every(function (p) { return !p.hidden; });
          panelen.forEach(function (p) { if (allemaalOpen) sluitPaneel(p); else openPaneel(p); });
        } else {
          panelen.forEach(function (p) { if (p.hidden) openPaneel(p); else sluitPaneel(p); });
        }
        return;
      }
      var sluit = ev.target.closest('.vd__sluit');
      if (sluit) {
        var paneel = sluit.closest('.vd');
        var tr = paneel && hoofdTrigger(paneel.id);
        sluitPaneel(paneel);
        if (tr) {
          tr.focus({ preventScroll: true });
          var r = tr.getBoundingClientRect();
          if (r.top < 70 || r.bottom > window.innerHeight) tr.scrollIntoView({ block: 'center', behavior: RUSTIG.matches ? 'auto' : 'smooth' });
        }
      }
    });

    // Escape sluit de binnenste open verdieping waar de focus in staat
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      var paneel = ev.target.closest && ev.target.closest('.vd:not([hidden])');
      if (!paneel) return;
      var tr = hoofdTrigger(paneel.id);
      sluitPaneel(paneel);
      if (tr) tr.focus();
      ev.stopPropagation();
    });
  }

  /* Opent alle dichte verdiepingen rond een element */
  function openRond(doel) {
    var lijst = [];
    var n = doel;
    while (n && n !== document.body) {
      if (n.classList && n.classList.contains('vd') && n.hidden) lijst.unshift(n);
      n = n.parentNode;
    }
    lijst.forEach(function (p) { openPaneel(p, false); });
    return lijst.length > 0;
  }

  function doelVanHash() {
    if (!location.hash || location.hash.length < 2) return null;
    try { return document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { return null; }
  }

  /* Bij een gedeelde link met #anker: eerst de verdieping openen,
     dan na het laden van letters en figuren opnieuw uitlijnen. */
  function anker() {
    var doel = doelVanHash();
    if (!doel) return;
    openRond(doel);
    var verplaatst = false;
    function stop() { verplaatst = true; }
    window.addEventListener('wheel', stop, { once: true, passive: true });
    window.addEventListener('touchmove', stop, { once: true, passive: true });
    window.addEventListener('keydown', stop, { once: true });
    var klaar = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    function zet() { if (!verplaatst) doel.scrollIntoView({ behavior: 'instant', block: 'start' }); }
    zet();
    window.addEventListener('load', function () {
      klaar.then(function () {
        zet();
        if (!('ResizeObserver' in window)) return;
        var ro = new ResizeObserver(zet);
        ro.observe(document.body);
        setTimeout(function () { ro.disconnect(); }, 2500);
      });
    });
  }

  function hashWissel() {
    window.addEventListener('hashchange', function () {
      var doel = doelVanHash();
      if (doel && openRond(doel)) doel.scrollIntoView({ block: 'start' });
    });
    // Interne links naar een anker binnen een dichte verdieping
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest('a[href^="#"]');
      if (!a || a.getAttribute('href').length < 2) return;
      var doel = document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)));
      if (doel && openRond(doel)) {
        ev.preventDefault();
        history.pushState(null, '', a.getAttribute('href'));
        doel.scrollIntoView({ block: 'start', behavior: RUSTIG.matches ? 'auto' : 'smooth' });
      }
    });
  }

  /* ==========================================================
     2. Figuren
     ========================================================== */

  /* ---------- 01 · Adstock (rekenvoorbeeld) ---------- */

  function adstock() {
    var vlak = document.getElementById('adstock-vlak');
    var schuif = document.getElementById('adstock-alpha');
    if (!vlak || !schuif) return;
    var uit = document.getElementById('adstock-alpha-uit');
    var uitleg = document.getElementById('adstock-uitleg');

    // Fictieve campagne in week 2 tot en met 5, × € 1.000
    var BESTEDING = [0, 5, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    var LMAX = 8;

    // Genormaliseerde geometrische adstock, zoals GeometricAdstock(normalize=True)
    function transformeer(alpha) {
      var w = [], som = 0;
      for (var i = 0; i < LMAX; i++) { w.push(Math.pow(alpha, i)); som += w[i]; }
      w = w.map(function (v) { return v / som; });
      return BESTEDING.map(function (_, t) {
        var y = 0;
        for (var i = 0; i < LMAX && t - i >= 0; i++) y += w[i] * BESTEDING[t - i];
        return y;
      });
    }

    function teken(b) {
      var reeks = transformeer(+schuif.value);
      var smal = b < 520;
      var h = smal ? 230 : 280;
      var m = { l: smal ? 40 : 50, r: 8, t: 16, b: 34 };
      var svg = svgIn(vlak, b, h);
      var n = BESTEDING.length;
      var bw = (b - m.l - m.r) / n;
      var Y = function (v) { return h - m.b - (v / 10) * (h - m.t - m.b); };
      var Xm = function (i) { return m.l + bw * (i + 0.5); };

      [0, 2.5, 5, 7.5, 10].forEach(function (v) {
        el('line', { x1: m.l, x2: b - m.r, y1: Y(v), y2: Y(v), class: v ? 'fg-raster' : 'fg-nul' }, svg);
        if (v % 5 === 0) tekst(svg, m.l - 8, Y(v) + 4, v === 0 ? '€ 0' : '€ ' + v + 'k', 'fg-as', 'end');
      });
      BESTEDING.forEach(function (v, i) {
        if (v > 0) el('rect', { x: Xm(i) - bw * 0.34, y: Y(v), width: bw * 0.68, height: Y(0) - Y(v), class: 'fg-staaf' }, svg);
        if (!smal || i % 2 === 0) tekst(svg, Xm(i), h - m.b + 18, String(i + 1), 'fg-as', 'middle');
      });
      tekst(svg, b - m.r, h - 2, 'week', 'fg-as', 'end');
      el('path', { d: lijn(reeks.map(function (v, i) { return [Xm(i), Y(v)]; })), class: 'fg-lijn' }, svg);
      reeks.forEach(function (v, i) { if (v > 0.03) el('circle', { cx: Xm(i), cy: Y(v), r: 3.2, class: 'fg-lijnpunt' }, svg); });

      // Aantekening bij de eerste week na de campagne
      var wk = 5;
      if (reeks[wk] > 0.05) {
        var tx = Math.min(b - m.r - (smal ? 96 : 120), Xm(wk) + bw * 1.6);
        aantekening(svg, tx, Math.max(m.t + 18, Y(7.6)), 'na de campagne', Xm(wk) + 7, Y(reeks[wk]) - 6, 'start');
      }
    }

    var herteken = responsief(vlak, teken);
    function bij() {
      var a = +schuif.value;
      uit.textContent = getal(a, 2);
      if (a === 0) uitleg.textContent = 'Zonder adstock valt het hele effect in de week van de besteding.';
      else {
        var hl = Math.log(0.5) / Math.log(a);
        uitleg.textContent = 'Bij α = ' + getal(a, 2) + ' halveert het effect van een besteding elke ' + getal(hl, 1) + (Math.abs(hl - 1) < 0.05 ? ' week' : ' weken') + ' (halfwaardetijd).';
      }
      herteken();
    }
    schuif.addEventListener('input', bij);
    grafiekMeting('adstock', schuif, 'vervalfactor');
    bij();
  }

  /* ---------- 02 · Saturation (rekenvoorbeeld) ---------- */

  function saturation() {
    var vlak = document.getElementById('sat-vlak');
    var schuif = document.getElementById('sat-budget');
    if (!vlak || !schuif) return;

    // Logistische saturation zoals in PyMC-Marketing: β · (1 − e^(−λu)) / (1 + e^(−λu)), u = x / schaal
    var BETA = 120000, LAMBDA = 2, SCHAAL = 20000, XMAX = 50000;
    function f(x) { var u = LAMBDA * x / SCHAAL; return BETA * (1 - Math.exp(-u)) / (1 + Math.exp(-u)); }
    function fa(x) { var u = LAMBDA * x / SCHAAL, e = Math.exp(-u); return BETA * (LAMBDA / SCHAAL) * 2 * e / Math.pow(1 + e, 2); }

    function teken(b) {
      var x0 = +schuif.value;
      var smal = b < 460;
      var h = smal ? 240 : 290;
      var m = { l: smal ? 48 : 58, r: 12, t: 16, b: 34 };
      var svg = svgIn(vlak, b, h);
      var X = function (v) { return m.l + (v / XMAX) * (b - m.l - m.r); };
      var Y = function (v) { return h - m.b - (v / BETA) * (h - m.t - m.b); };

      [0, 30000, 60000, 90000, 120000].forEach(function (v) {
        el('line', { x1: m.l, x2: b - m.r, y1: Y(v), y2: Y(v), class: v ? 'fg-raster' : 'fg-nul' }, svg);
        tekst(svg, m.l - 8, Y(v) + 4, euroKort(v), 'fg-as', 'end');
      });
      [0, 10000, 20000, 30000, 40000, 50000].forEach(function (v) {
        if (smal && v % 20000) return;
        tekst(svg, X(v), h - m.b + 18, euroKort(v), 'fg-as', v === 0 ? 'start' : (v === XMAX ? 'end' : 'middle'));
      });

      var curve = [];
      for (var i = 0; i <= 120; i++) { var xv = XMAX * i / 120; curve.push([X(xv), Y(f(xv))]); }
      el('path', { d: lijn(curve), class: 'fg-lijn' }, svg);

      var y0 = f(x0), sl = fa(x0);
      el('line', { x1: X(0), y1: Y(0), x2: X(x0), y2: Y(y0), class: 'fg-streep' }, svg);
      var d = XMAX * 0.13;
      var xa = Math.max(0, x0 - d), xb = Math.min(XMAX, x0 + d);
      el('line', { x1: X(xa), y1: Y(y0 + sl * (xa - x0)), x2: X(xb), y2: Y(y0 + sl * (xb - x0)), class: 'fg-raak' }, svg);
      el('circle', { cx: X(x0), cy: Y(y0), r: 6, class: 'fg-punt' }, svg);

      var rechts = X(x0) + 130 < b - m.r;
      var tx = rechts ? X(x0) + 34 : X(x0) - 34;
      var ty = Math.min(h - m.b - 14, Y(y0) + 46);
      aantekening(svg, tx, ty, 'huidig budget', X(x0) + (rechts ? 6 : -6), Y(y0) + 8, rechts ? 'start' : 'end');
    }

    var herteken = responsief(vlak, teken);
    function bij() {
      var x0 = +schuif.value;
      var gem = f(x0) / x0, marg = fa(x0);
      document.getElementById('sat-budget-uit').textContent = euro(x0);
      document.getElementById('sat-x').textContent = euro(x0);
      document.getElementById('sat-effect').textContent = euro(Math.round(f(x0)));
      document.getElementById('sat-gem').textContent = getal(gem, 2);
      document.getElementById('sat-marg').textContent = getal(marg, 2);
      document.getElementById('sat-conclusie').textContent = 'Bij ' + euro(x0) + ' per week is de gemiddelde ROAS ' + getal(gem, 2) + '. De marginale ROAS is dan ' + getal(marg, 2) + '.';
      herteken();
    }
    schuif.addEventListener('input', bij);
    grafiekMeting('saturation', schuif, 'weekbudget');
    bij();
  }

  /* ---------- Prior en posterior (verdieping, rekenvoorbeeld) ---------- */

  function priorPosterior() {
    var vlak = document.getElementById('prior-vlak');
    if (!vlak) return;
    // Conjugaat normaal: prior N(2, 1) en meting N(4, 0,7) geven posterior N(3,34; 0,57)
    var M0 = 2, S0 = 1, OBS = 4, SE = 0.7;
    var prec = 1 / (S0 * S0) + 1 / (SE * SE);
    var MP = (M0 / (S0 * S0) + OBS / (SE * SE)) / prec, SP = Math.sqrt(1 / prec);
    function dn(x, mm, s) { return Math.exp(-0.5 * Math.pow((x - mm) / s, 2)) / (s * Math.sqrt(2 * Math.PI)); }

    responsief(vlak, function (b) {
      var smal = b < 460;
      var h = smal ? 210 : 240;
      var m = { l: 12, r: 12, t: 22, b: 30 };
      var svg = svgIn(vlak, b, h);
      var X = function (v) { return m.l + (v / 6) * (b - m.l - m.r); };
      var top = dn(MP, MP, SP) * 1.08;
      var Y = function (v) { return h - m.b - (v / top) * (h - m.t - m.b); };
      el('line', { x1: m.l, x2: b - m.r, y1: Y(0), y2: Y(0), class: 'fg-nul' }, svg);
      for (var t = 0; t <= 6; t++) tekst(svg, X(t), h - m.b + 18, String(t), 'fg-as', t === 0 ? 'start' : (t === 6 ? 'end' : 'middle'));

      function curve(mm, s, cls, stijl) {
        var pts = [];
        for (var i = 0; i <= 150; i++) { var x = 6 * i / 150; pts.push([X(x), Y(dn(x, mm, s))]); }
        var p = el('path', { d: lijn(pts), class: cls }, svg);
        if (stijl) p.setAttribute('style', stijl);
      }
      curve(M0, S0, 'fg-streep');
      curve(OBS, SE, 'fg-lijn', 'stroke:var(--c-so);stroke-width:2.4;stroke-dasharray:2 4');
      curve(MP, SP, 'fg-lijn');
      aantekening(svg, X(MP) - (smal ? 50 : 80), m.t - 2, 'na de meting', X(MP) - 12, Y(dn(MP - 0.25, MP, SP)) - 2, 'end');
    });
  }

  /* ---------- Gedeelde tooltip voor weekreeksen ---------- */

  function hoverLaag(svg, vlak, opties) {
    var houder = vlak.parentNode;
    var tip = houder.querySelector(':scope > .fg-tip');
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'fg-tip';
      tip.hidden = true;
      houder.appendChild(tip);
    }
    var cursor = el('line', { class: 'fg-cursor', y1: opties.boven, y2: opties.onder, visibility: 'hidden' }, svg);
    var vang = el('rect', { x: opties.links, y: opties.boven, width: opties.rechts - opties.links, height: opties.onder - opties.boven, fill: 'transparent' }, svg);
    var huidig = -1;

    function zet(i) {
      i = Math.max(0, Math.min(opties.n - 1, i));
      huidig = i;
      var x = opties.X(i);
      cursor.setAttribute('x1', x); cursor.setAttribute('x2', x);
      cursor.setAttribute('visibility', 'visible');
      tip.innerHTML = opties.toon(i);
      tip.hidden = false;
      var b = houder.clientWidth;
      var px = vlak.offsetLeft + x + 14;
      if (px + tip.offsetWidth > b) px = vlak.offsetLeft + x - 14 - tip.offsetWidth;
      tip.style.left = Math.max(0, px) + 'px';
      tip.style.top = (vlak.offsetTop + opties.boven) + 'px';
    }
    function weg() { cursor.setAttribute('visibility', 'hidden'); tip.hidden = true; }
    function vanMuis(ev) {
      var r = svg.getBoundingClientRect();
      var px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
      var best = 0, afst = Infinity;
      for (var i = 0; i < opties.n; i++) { var dd = Math.abs(opties.X(i) - px); if (dd < afst) { afst = dd; best = i; } }
      zet(best);
    }
    vang.addEventListener('mousemove', vanMuis);
    vang.addEventListener('touchstart', vanMuis, { passive: true });
    vang.addEventListener('touchmove', vanMuis, { passive: true });
    vang.addEventListener('mouseleave', weg);

    vlak.tabIndex = 0;
    vlak.onkeydown = function (ev) {
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
        ev.preventDefault();
        zet(huidig < 0 ? 0 : huidig + (ev.key === 'ArrowRight' ? 1 : -1));
      } else if (ev.key === 'Escape') weg();
    };
    vlak.onblur = weg;
  }

  /* ---------- 03 · Decompositie (demomodel) ---------- */

  function decompositie() {
    var vlak = document.getElementById('decomp-vlak');
    if (!vlak || !D) return;
    vlak.parentNode.classList.add('fg-houder');
    var n = D.weken.length;
    var lagen = [{ naam: 'Baseline', kleur: 'var(--c-basis)', reeks: D.basis }].concat(KANALEN.map(function (k) {
      return { naam: k.naam, kleur: k.kleur, reeks: D.bijdrage[k.id] };
    }));
    var aan = lagen.map(function () { return true; });
    var paden = [];

    function pasToe() {
      var iets = aan.some(Boolean);
      paden.forEach(function (p, i) { p.style.opacity = (!iets || aan[i]) ? 1 : 0.16; });
    }

    Array.prototype.forEach.call(document.querySelectorAll('#decomp-legenda button'), function (knop) {
      knop.addEventListener('click', function () {
        var i = +knop.getAttribute('data-laag');
        aan[i] = !aan[i];
        knop.setAttribute('aria-pressed', aan[i] ? 'true' : 'false');
        pasToe();
        meet('mmm_chart_interaction', { chart: 'decompositie', control: 'legenda', value: lagen[i].naam + (aan[i] ? ' aan' : ' uit') });
      });
    });

    responsief(vlak, function (b) {
      var smal = b < 560;
      var h = smal ? 280 : 360;
      var m = { l: smal ? 44 : 56, r: 10, t: 12, b: 32 };
      var svg = svgIn(vlak, b, h);
      var X = function (i) { return m.l + (i / (n - 1)) * (b - m.l - m.r); };
      var as = nette(Math.max.apply(null, D.werkelijk.concat(D.verwacht)), 4);
      var Y = function (v) { return h - m.b - (v / as.max) * (h - m.t - m.b); };

      for (var v = 0; v <= as.max; v += as.stap) {
        el('line', { x1: m.l, x2: b - m.r, y1: Y(v), y2: Y(v), class: v ? 'fg-raster' : 'fg-nul' }, svg);
        tekst(svg, m.l - 8, Y(v) + 4, euroKort(v), 'fg-as', 'end');
      }
      var onder = D.weken.map(function () { return 0; });
      paden = lagen.map(function (laag) {
        var bovenkant = onder.map(function (o, i) { return o + laag.reeks[i]; });
        var p = el('path', {
          d: vlakPad(bovenkant.map(function (vv, i) { return [X(i), Y(vv)]; }), onder.map(function (vv, i) { return [X(i), Y(vv)]; })),
          class: 'fg-laag', style: 'fill:' + laag.kleur
        }, svg);
        onder = bovenkant;
        return p;
      });
      pasToe();
      el('path', { d: lijn(D.werkelijk.map(function (vv, i) { return [X(i), Y(vv)]; })), class: 'fg-werkelijk' }, svg);
      D.weken.forEach(function (w, i) {
        var p = w.split('-');
        if (+p[2] > 7) return;
        var maand = +p[1];
        if (smal ? [1, 7].indexOf(maand) === -1 : maand % 3 !== 1) return;
        el('line', { x1: X(i), x2: X(i), y1: h - m.b, y2: h - m.b + 5, class: 'fg-tik' }, svg);
        tekst(svg, X(i), h - m.b + 18, MAANDEN[maand - 1] + ' ’' + p[0].slice(2), 'fg-as', 'middle');
      });

      hoverLaag(svg, vlak, {
        n: n, X: X, boven: m.t, onder: h - m.b, links: m.l, rechts: b - m.r,
        toon: function (i) {
          var html = '<strong>Week van ' + datum(D.weken[i]) + '</strong>';
          for (var j = lagen.length - 1; j >= 0; j--) {
            html += '<span><i class="sw sw--vlak" style="--c:' + lagen[j].kleur + '"></i>' + lagen[j].naam + ': ' + euro(lagen[j].reeks[i]) + '</span>';
          }
          html += '<span><i class="sw sw--werkelijk"></i>Werkelijk: ' + euro(D.werkelijk[i]) + '</span>';
          return html;
        }
      });
    });
  }

  /* ---------- 04 · Responscurves (demomodel) ---------- */

  function curves() {
    var vlak = document.getElementById('curve-vlak');
    var schuif = document.getElementById('curve-factor');
    if (!vlak || !schuif || !D) return;
    var factoren = D.curves.factor;
    var uitleg = document.getElementById('curve-uitleg');
    var uit = document.getElementById('curve-factor-uit');
    var YMAX = nette(Math.max.apply(null, KANALEN.map(function (k) { return Math.max.apply(null, D.curves.kanalen[k.id].p95); })), 4);
    vlak.innerHTML = '';

    var panelen = KANALEN.map(function (k) {
      var fig = document.createElement('div');
      fig.className = 'fg-paneel';
      fig.innerHTML = '<p class="fg-paneel__naam">' + k.naam + '</p><div class="fg-paneel__vlak" role="img"></div><p class="fg-paneel__onder"></p>';
      vlak.appendChild(fig);
      return { k: k, c: D.curves.kanalen[k.id], vlak: fig.querySelector('.fg-paneel__vlak'), onder: fig.querySelector('.fg-paneel__onder') };
    });

    function tekenPaneel(p, b) {
      var i0 = +schuif.value;
      var c = p.c;
      var h = 200;
      var m = { l: 34, r: 10, t: 8, b: 26 };
      var svg = svgIn(p.vlak, b, h);
      var X = function (f) { return m.l + (f / 3) * (b - m.l - m.r); };
      var Y = function (v) { return h - m.b - (v / YMAX.max) * (h - m.t - m.b); };
      var arc = arceerPatroon(svg, 'arcering-' + p.k.id);

      el('rect', { x: X(1.5), y: m.t, width: X(3) - X(1.5), height: h - m.t - m.b, fill: arc }, svg);
      for (var v = 0; v <= YMAX.max + 1; v += YMAX.stap) {
        el('line', { x1: m.l, x2: b - m.r, y1: Y(v), y2: Y(v), class: v ? 'fg-raster' : 'fg-nul' }, svg);
        tekst(svg, m.l - 6, Y(v) + 4, getal(v / 1e6, YMAX.stap < 1e6 ? 1 : 0), 'fg-as', 'end');
      }
      [0, 1, 2, 3].forEach(function (f) { tekst(svg, X(f), h - 7, f + '×', 'fg-as', f === 0 ? 'start' : (f === 3 ? 'end' : 'middle')); });
      el('line', { x1: X(1), x2: X(1), y1: m.t, y2: h - m.b, class: 'fg-cursor' }, svg);

      var boven = factoren.map(function (f, i) { return [X(f), Y(c.p95[i])]; });
      var onder = factoren.map(function (f, i) { return [X(f), Y(c.p05[i])]; });
      el('path', { d: vlakPad(boven, onder), class: 'fg-band', style: 'fill:' + p.k.kleur }, svg);
      el('path', { d: lijn(factoren.map(function (f, i) { return [X(f), Y(c.gem[i])]; })), class: 'fg-lijn', style: 'stroke:' + p.k.kleur }, svg);
      el('circle', { cx: X(factoren[i0]), cy: Y(c.gem[i0]), r: 6, class: 'fg-punt', style: 'fill:' + p.k.kleur }, svg);
      p.vlak.setAttribute('aria-label', p.k.naam + ': bij ' + getal(factoren[i0], 2) + ' keer de huidige besteding naar schatting ' + euroKort(c.gem[i0]) + ' extra omzet, 90%-interval ' + euroKort(c.p05[i0]) + ' tot ' + euroKort(c.p95[i0]) + '.');
      p.onder.innerHTML = euroKort(c.spend[i0]) + ' besteding → <strong>' + euroKort(c.gem[i0]) + '</strong> <span>(' + euroKort(c.p05[i0]) + ' – ' + euroKort(c.p95[i0]) + ')</span>';
    }

    var hertekenaars = panelen.map(function (p) { return responsief(p.vlak, function (b) { tekenPaneel(p, b); }); });

    function bij() {
      var f = factoren[+schuif.value];
      var label = getal(f, 2).replace(/,00$/, '').replace(/(,\d)0$/, '$1');
      uit.textContent = label + '×';
      schuif.setAttribute('aria-valuetext', label + ' keer de huidige besteding');
      uitleg.textContent = f === 1 ? 'De huidige besteding over 104 weken.'
        : f === 0 ? 'Zonder besteding is de extra omzet per definitie nul.'
        : f > 1.5 ? 'Boven 1,5 keer de huidige besteding: extrapolatie, met toenemende onzekerheid.'
        : (f < 1 ? 'Minder' : 'Meer') + ' besteding dan nu, binnen het waargenomen bereik.';
      hertekenaars.forEach(function (hh) { hh(); });
    }
    schuif.addEventListener('input', bij);
    grafiekMeting('responscurves', schuif, 'bestedingsfactor');
    bij();
  }

  /* ---------- Intervalrijen: reconstructie en modelvergelijking ---------- */

  function intervalAs(svg, X, m, hOnder, max, label) {
    for (var v = 0; v <= max; v += 2) {
      el('line', { x1: X(v), x2: X(v), y1: m.t, y2: hOnder, class: v ? 'fg-raster' : 'fg-nul' }, svg);
      tekst(svg, X(v), hOnder + 18, String(v), 'fg-as', 'middle');
    }
    if (label) tekst(svg, X(max), hOnder + 32, label, 'fg-as', 'end');
  }

  function interval(svg, X, y, lo, hi, gem, kleur, dik) {
    el('line', { x1: X(lo), x2: X(hi), y1: y, y2: y, stroke: kleur, 'stroke-width': dik, 'stroke-linecap': 'round', opacity: 0.38 }, svg);
    el('circle', { cx: X(gem), cy: y, r: dik * 0.55, fill: kleur, stroke: 'var(--raster)', 'stroke-width': 2 }, svg);
  }

  function ruit(svg, x, y, r) {
    el('path', { d: 'M' + x + ',' + (y - r) + ' L' + (x + r) + ',' + y + ' L' + x + ',' + (y + r) + ' L' + (x - r) + ',' + y + 'Z', class: 'fg-ruit' }, svg);
  }

  /* ---------- 08 · Reconstructie (demomodel) ---------- */

  function reconstructie() {
    var vlak = document.getElementById('rec-vlak');
    if (!vlak) return;
    // Bron: examples/demo-workspace, eindmodel op 104 weken
    var R = [
      { naam: 'Paid search', kleur: 'var(--c-ps)', gem: 2.0029, lo: 1.740, hi: 2.334, echt: 2.0 },
      { naam: 'Social', kleur: 'var(--c-so)', gem: 3.4614, lo: 3.342, hi: 3.587, echt: 3.5 },
      { naam: 'E-mail', kleur: 'var(--c-em)', gem: 7.5402, lo: 5.229, hi: 10.633, echt: 6.0 }
    ];
    responsief(vlak, function (b) {
      var smal = b < 520;
      var rij = smal ? 52 : 58;
      var m = { l: smal ? 84 : 104, r: smal ? 78 : 104, t: 26, b: 42 };
      var h = m.t + rij * R.length + m.b;
      var svg = svgIn(vlak, b, h);
      var X = function (v) { return m.l + (v / 12) * (b - m.l - m.r); };
      intervalAs(svg, X, m, h - m.b, 12, 'extra omzet per euro');
      tekst(svg, b, m.t - 10, smal ? 'geschat / echt' : 'geschat / werkelijk', 'fg-as', 'end');
      R.forEach(function (r, i) {
        var y = m.t + rij * (i + 0.5);
        tekst(svg, 0, y + 5, r.naam, 'fg-label');
        interval(svg, X, y, r.lo, r.hi, r.gem, r.kleur, 12);
        ruit(svg, X(r.echt), y, 6);
        tekst(svg, b, y + 5, getal(r.gem, 2) + ' / ' + getal(r.echt, 2), 'fg-label', 'end');
      });
      if (!smal) {
        var y3 = m.t + rij * 2.5;
        aantekening(svg, X(8.5), y3 - 26, '+25,7% te hoog', X(7.54) + 6, y3 - 9, 'start');
      }
    });
  }

  /* ---------- 09 · Cross-validation in drie panelen ---------- */

  function crossValidation() {
    var vlak = document.getElementById('cv-vlak');
    if (!vlak || !D) return;
    vlak.innerHTML = '';
    var alle = [];
    D.cv.forEach(function (f) { alle = alle.concat(f.p05, f.p95, f.werkelijk); });
    var ymin = Math.floor(Math.min.apply(null, alle) / 10000) * 10000;
    var ymax = Math.ceil(Math.max.apply(null, alle) / 10000) * 10000;

    D.cv.forEach(function (f) {
      var periode = datum(f.weken[0]) + ' – ' + datum(f.weken[f.weken.length - 1]);
      var fig = document.createElement('div');
      fig.className = 'fg-paneel fg-houder';
      fig.innerHTML = '<p class="fg-paneel__naam">' + f.n_train + ' weken training</p>' +
        '<div class="fg-paneel__vlak" role="img" aria-label="' + f.n_train + ' weken training: werkelijke en voorspelde weekomzet in de dertien testweken van ' + periode + ', met 90%-interval. MAPE ' + getal(f.mape * 100, 2) + ' procent."></div>' +
        '<p class="fg-paneel__onder">MAPE <strong>' + getal(f.mape * 100, 2) + '%</strong> · ' + periode + '</p>';
      vlak.appendChild(fig);
      var pv = fig.querySelector('.fg-paneel__vlak');
      responsief(pv, function (b) {
        var h = 190;
        var m = { l: 34, r: 6, t: 8, b: 26 };
        var svg = svgIn(pv, b, h);
        var n = f.weken.length;
        var X = function (i) { return m.l + (i / (n - 1)) * (b - m.l - m.r); };
        var Y = function (v) { return h - m.b - ((v - ymin) / (ymax - ymin)) * (h - m.t - m.b); };
        for (var v = ymin; v <= ymax; v += 10000) {
          el('line', { x1: m.l, x2: b - m.r, y1: Y(v), y2: Y(v), class: 'fg-raster' }, svg);
          tekst(svg, m.l - 5, Y(v) + 4, getal(v / 1000, 0) + 'k', 'fg-as', 'end');
        }
        [0, 4, 8, 12].forEach(function (i) { tekst(svg, X(i), h - 7, 'wk ' + (i + 1), 'fg-as', i === 0 ? 'start' : (i === 12 ? 'end' : 'middle')); });
        var boven = f.p95.map(function (vv, i) { return [X(i), Y(vv)]; });
        var onder = f.p05.map(function (vv, i) { return [X(i), Y(vv)]; });
        el('path', { d: vlakPad(boven, onder), class: 'fg-band', style: 'fill:var(--c-basis);fill-opacity:.55' }, svg);
        el('path', { d: lijn(f.verwacht.map(function (vv, i) { return [X(i), Y(vv)]; })), class: 'fg-lijn', style: 'stroke:var(--c-so);stroke-width:2.4' }, svg);
        el('path', { d: lijn(f.werkelijk.map(function (vv, i) { return [X(i), Y(vv)]; })), class: 'fg-werkelijk', style: 'stroke-width:2' }, svg);
        hoverLaag(svg, pv, {
          n: n, X: X, boven: m.t, onder: h - m.b, links: m.l, rechts: b - m.r,
          toon: function (i) {
            return '<strong>Week van ' + datum(f.weken[i]) + '</strong>' +
              '<span><i class="sw sw--werkelijk"></i>Werkelijk: ' + euro(f.werkelijk[i]) + '</span>' +
              '<span><i class="sw sw--lijn" style="--c:var(--c-so)"></i>Voorspeld: ' + euro(f.verwacht[i]) + '</span>' +
              '<span class="fg-tip__klein">90%-interval ' + euro(f.p05[i]) + ' – ' + euro(f.p95[i]) + '</span>';
          }
        });
      });
    });
  }

  /* ---------- 10 · Modelvergelijking PyMC-Marketing en Meridian ---------- */

  function vergelijking() {
    var vlak = document.getElementById('verg-vlak');
    if (!vlak) return;
    // Bron: examples/demo-workspace/models/comparison, 91 weken training, 13 weken holdout
    var R = [
      { naam: 'Paid search', echt: 2.0, p: [2.02, 1.70, 2.45], g: [2.64, 2.13, 3.42] },
      { naam: 'Social', echt: 3.5, p: [3.47, 3.34, 3.60], g: [3.91, 3.74, 4.10] },
      { naam: 'E-mail', echt: 6.0, p: [7.63, 5.24, 10.90], g: [7.69, 5.32, 11.24] }
    ];
    var BASIS = [
      { naam: 'PyMC-Marketing', kleur: 'var(--c-pymc)', w: [26, 17, 34] },
      { naam: 'Meridian', kleur: 'var(--c-meridian)', w: [13, -1, 23] }
    ];

    responsief(vlak, function (b) {
      var naast = b >= 680;
      var smal = b < 520;
      var rij = smal ? 62 : 70;
      var bLinks = naast ? Math.round(b * 0.66) : b;
      var m = { l: smal ? 84 : 104, r: 14, t: 18, b: 42 };
      var hRoas = m.t + rij * R.length + m.b;
      var hBasis = 140;
      var h = naast ? Math.max(hRoas, hBasis + 20) : hRoas + 28 + hBasis;
      var svg = svgIn(vlak, b, h);
      var X = function (v) { return m.l + (v / 12) * (bLinks - m.l - m.r); };
      intervalAs(svg, X, m, hRoas - m.b, 12, 'ROAS');
      R.forEach(function (r, i) {
        var y = m.t + rij * (i + 0.5);
        if (r.naam === 'Social') el('rect', { x: m.l, y: y - rij / 2 + 4, width: bLinks - m.l - m.r, height: rij - 8, class: 'fg-markering' }, svg);
        tekst(svg, 0, y + 5, r.naam, 'fg-label');
        interval(svg, X, y - 10, r.p[1], r.p[2], r.p[0], 'var(--c-pymc)', 9);
        interval(svg, X, y + 10, r.g[1], r.g[2], r.g[0], 'var(--c-meridian)', 9);
        ruit(svg, X(r.echt), y, 5.5);
      });
      if (!smal) {
        var ys = m.t + rij * 1.5;
        aantekening(svg, X(6.2), ys - 14, 'geen overlap', X(4.15), ys - 2, 'start');
      }

      // Aandeel baseline met 90%-interval
      var bx = naast ? bLinks + 28 : m.l;
      var bb = naast ? b - bx - 34 : b - m.l - m.r - 34;
      var by = naast ? m.t : hRoas + 28;
      tekst(svg, naast ? bx : 0, by + 4, 'Aandeel baseline', 'fg-label');
      var bh = hBasis - 48;
      var XB = function (v) { return bx + ((v + 5) / 45) * bb; };
      [0, 20, 40].forEach(function (v) {
        el('line', { x1: XB(v), x2: XB(v), y1: by + 16, y2: by + 16 + bh, class: v ? 'fg-raster' : 'fg-nul' }, svg);
        tekst(svg, XB(v), by + 16 + bh + 16, v + '%', 'fg-as', 'middle');
      });
      BASIS.forEach(function (s, i) {
        var y = by + 16 + bh * (i + 0.5) / 2;
        if (!naast) tekst(svg, 0, y + 4, s.naam, 'fg-as');
        el('rect', { x: XB(0), y: y - 10, width: XB(s.w[0]) - XB(0), height: 20, fill: s.kleur, opacity: 0.8 }, svg);
        el('line', { x1: XB(s.w[1]), x2: XB(s.w[2]), y1: y, y2: y, stroke: 'var(--ink)', 'stroke-width': 1.4 }, svg);
        [s.w[1], s.w[2]].forEach(function (v) { el('line', { x1: XB(v), x2: XB(v), y1: y - 6, y2: y + 6, stroke: 'var(--ink)', 'stroke-width': 1.4 }, svg); });
        tekst(svg, XB(s.w[2]) + 6, y + 5, s.w[0] + '%', 'fg-label');
      });
    });
  }

  /* ==========================================================
     3. Overige onderdelen
     ========================================================== */

  function inhoud() {
    var nav = document.querySelector('.ds-inhoud');
    if (!nav) return;
    var det = nav.querySelector('details');
    var mq = window.matchMedia('(min-width: 1080px)');
    function pas() { if (det) det.open = mq.matches; nav.classList.toggle('is-breed', mq.matches); }
    pas();
    if (mq.addEventListener) mq.addEventListener('change', pas); else mq.addListener(pas);

    var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    links.forEach(function (a) {
      a.addEventListener('click', function () {
        if (!mq.matches && det) det.open = false;
        meet('mmm_chapter_click', { chapter: a.textContent.trim(), target: a.getAttribute('href') });
      });
    });

    if (!('IntersectionObserver' in window)) return;
    var secties = links.map(function (a) { return document.querySelector(a.getAttribute('href')); }).filter(Boolean);
    var zichtbaar = {};
    var io = new IntersectionObserver(function (items) {
      items.forEach(function (it) { zichtbaar[it.target.id] = it.isIntersecting; });
      var actief = null;
      secties.forEach(function (s) { if (zichtbaar[s.id]) actief = s.id; });
      if (!actief) return;
      links.forEach(function (a) {
        var is = a.getAttribute('href') === '#' + actief;
        a.classList.toggle('is-actief', is);
        if (is) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    }, { rootMargin: '-15% 0px -60% 0px' });
    secties.forEach(function (s) { io.observe(s); });
  }

  function kopieer() {
    Array.prototype.forEach.call(document.querySelectorAll('.ds-kopieer'), function (knop) {
      var bron = document.querySelector(knop.getAttribute('data-kopieer'));
      if (!bron) return;
      var standaard = knop.textContent;
      knop.addEventListener('click', function () {
        var t = bron.textContent.trim();
        meet('mmm_command_copy', { command: t });
        function klaar(ok) {
          knop.textContent = ok ? 'Gekopieerd' : 'Selecteer en kopieer';
          setTimeout(function () { knop.textContent = standaard; }, 2000);
        }
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(t).then(function () { klaar(true); }, function () { klaar(false); });
        } else {
          var r = document.createRange();
          r.selectNodeContents(bron);
          var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
          var ok = false;
          try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
          klaar(ok);
        }
      });
    });
  }

  function klikMetingen() {
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest('[data-meet]');
      if (a) meet(a.getAttribute('data-meet'), { location: a.getAttribute('data-plek') || '', href: a.getAttribute('href') || '' });
    });
  }

  var TERUG = {
    historie: {
      deels: 'Met één tot twee jaar schat je het seizoen, maar valideer je het nauwelijks. Verzamel langer, of steun meer op priors uit experimenten of benchmarks.',
      nee: 'Onder de 52 weken blokkeert de data-audit. Gebruik de tijd om historie op te bouwen, of begin met een experiment.'
    },
    spend: {
      deels: 'Maandbudgetten kun je over weken verdelen, maar elke verdeelaanname kost precisie. Leg vast hoe je verdeelt.',
      nee: 'Zonder bestedingen per kanaal is een MMM niet mogelijk. Reconstrueer ze uit facturen of platformexports.'
    },
    kpi: {
      deels: 'Een definitiewijziging verschijnt als breuk in de reeks. Harmoniseer de reeks of neem de breuk expliciet op.',
      nee: 'Platformconversies bevatten de attributie die je juist wilt vermijden. Zoek een KPI uit eigen systemen, zoals kassa, CRM of boekhouding.'
    },
    variatie: {
      deels: 'Kanalen met een vlak budget krijgen brede intervallen. Voeg ze samen of plan bewust variatie in.',
      nee: 'Zonder variatie leert het model weinig over budgeteffecten. Een geplande pauze of geo-test levert meer op dan extra historie.'
    },
    samenhang: {
      deels: 'Kanalen die altijd samen worden ingezet, kun je beter samenvoegen of afzonderlijk testen.',
      nee: 'Als alles tegelijk wordt ingezet, kan het model de kanalen niet scheiden. Modelleer op een hoger niveau of test één kanaal.'
    },
    promoties: {
      deels: 'Ontbrekende promoties worden snel als mediaeffect gelezen. Vul de actiekalender aan als controlevariabele.',
      nee: 'Ontbrekende promoties worden snel als mediaeffect gelezen. Reconstrueer een actiekalender als controlevariabele.'
    },
    extern: {
      deels: 'Prijs en distributie zijn veelvoorkomende confounders. Waar ze ontbreken, is extra voorzichtigheid bij de interpretatie nodig.',
      nee: 'Prijs en distributie zijn veelvoorkomende confounders. Waar ze ontbreken, is extra voorzichtigheid bij de interpretatie nodig.'
    },
    beslissing: {
      deels: 'Stap 0 begint hier. Hoe concreter de beslissing, hoe beter je precisie en kanaalindeling kunt afstemmen.',
      nee: 'Stap 0 begint hier. Een concrete beslissing bepaalt welke precisie en kanaalindeling nodig zijn, en of een MMM het juiste middel is.'
    }
  };

  function check() {
    var form = document.getElementById('geschiktheid');
    if (!form) return;
    var uit = document.getElementById('check-uitkomst');
    var namen = Object.keys(TERUG);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    function vraagTekst(naam) { return form.querySelector('[data-vraag="' + naam + '"] legend').textContent; }

    form.addEventListener('change', function () {
      var antw = {}, n = 0, punten = [];
      namen.forEach(function (naam) {
        var gekozen = form.querySelector('input[name="' + naam + '"]:checked');
        if (gekozen) { antw[naam] = gekozen.value; n++; }
        if (gekozen && gekozen.value !== 'ja') punten.push({ naam: naam, niveau: gekozen.value });
      });
      var oordeel;
      if (n < namen.length) {
        oordeel = 'Nog ' + (namen.length - n) + (namen.length - n === 1 ? ' vraag' : ' vragen') + ' te gaan.';
      } else if (antw.historie === 'nee' || antw.spend === 'nee') {
        oordeel = 'Eerste indicatie: de basis ontbreekt nog. Begin met de demodata om de werkwijze te leren, en gebruik de aandachtspunten om je data op orde te brengen.';
      } else if (punten.filter(function (p) { return p.niveau === 'nee'; }).length >= 2 || punten.length >= 4) {
        oordeel = 'Eerste indicatie: een analyse is mogelijk, met duidelijke kanttekeningen. Verwacht brede intervallen voor een deel van de kanalen en plan een experiment voor de belangrijkste.';
      } else if (punten.length) {
        oordeel = 'Eerste indicatie: je data lijken bruikbaar. Werk de aandachtspunten hieronder uit voordat je conclusies trekt.';
      } else {
        oordeel = 'Eerste indicatie: je data lijken geschikt voor een eerste analyse. Het echte oordeel volgt uit de data-audit in stap 4.';
      }
      var html = '<p class="ds-check__oordeel">' + oordeel + '</p>';
      if (punten.length) {
        html += '<ul class="ds-check__punten">' + punten.map(function (p) {
          return '<li><strong>' + vraagTekst(p.naam) + '</strong> ' + TERUG[p.naam][p.niveau] + '</li>';
        }).join('') + '</ul>';
      }
      uit.innerHTML = html;
      if (n === namen.length) meet('mmm_chart_interaction', { chart: 'geschiktheidscheck', control: 'afgerond', value: String(punten.length) });
    });
  }

  function start() {
    verdiepingen();
    hashWissel();
    inhoud();
    kopieer();
    klikMetingen();
    adstock();
    saturation();
    priorPosterior();
    decompositie();
    curves();
    reconstructie();
    crossValidation();
    vergelijking();
    check();
    anker();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
