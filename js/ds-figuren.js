/* ==========================================================
   Werkt Mijn Marketing? — figuren op de dataspecialistpagina

   - Figuur 1  adstock (illustratief, exacte geometrische adstock)
   - Figuur 2  saturation (illustratief, logistische functie)
   - Figuur 3  omzetdecompositie (demomodel)
   - Figuur 4  responscurves (demomodel)
   - Figuur 7  cross-validation (demomodel)
   - inhoudsopgave, kopieerknop en geschiktheidscheck

   Alles wordt als SVG op de echte breedte getekend, zodat tekst
   niet meeschaalt. De getallen van het demomodel komen uit
   js/mmm-demo-data.js (window.MMM_DEMO). Elke figuur heeft een
   tabel of tekst met dezelfde informatie.
   ========================================================== */

(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var D = window.MMM_DEMO || null;

  var KANALEN = [
    { id: 'paid_search', naam: 'Paid search', kleur: 'var(--c-ps)' },
    { id: 'social', naam: 'Social', kleur: 'var(--c-so)' },
    { id: 'email', naam: 'E-mail', kleur: 'var(--c-em)' }
  ];
  var MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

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

  function euro(x, dec) { return '€\u00a0' + getal(x, dec); }

  function euroKort(x) {
    var a = Math.abs(x);
    if (a >= 1e6) return '€\u00a0' + getal(x / 1e6, a >= 1e7 ? 1 : 2) + ' mln';
    if (a >= 1e3) return '€\u00a0' + getal(x / 1e3, 0) + 'k';
    return '€\u00a0' + getal(x, 0);
  }

  function asLabel(x) {
    if (x === 0) return '€ 0';
    if (Math.abs(x) >= 1e6) return '€\u00a0' + getal(x / 1e6, (x / 1e6) % 1 ? 1 : 0) + ' mln';
    return euroKort(x);
  }

  function datum(iso, kort) {
    var p = iso.split('-');
    var m = MAANDEN[+p[1] - 1];
    return kort ? m + ' ’' + p[0].slice(2) : (+p[2]) + ' ' + m + ' ' + p[0];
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

  /* Tekent opnieuw zodra de breedte verandert */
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

  /* ---------- Figuur 1: adstock ---------- */

  function adstock() {
    var vlak = document.getElementById('adstock-vlak');
    var schuif = document.getElementById('adstock-alpha');
    if (!vlak || !schuif) return;
    var uit = document.getElementById('adstock-alpha-uit');
    var uitleg = document.getElementById('adstock-uitleg');

    var BESTEDING = [0, 10, 10, 0, 0, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0]; // × € 1.000, fictief
    var LMAX = 8;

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
      var alpha = +schuif.value;
      var reeks = transformeer(alpha);
      var smal = b < 520;
      var h = smal ? 220 : 260;
      var m = { l: smal ? 40 : 52, r: 10, t: 14, b: 30 };
      var svg = svgIn(vlak, b, h);
      var n = BESTEDING.length;
      var bw = (b - m.l - m.r) / n;
      var y = function (v) { return h - m.b - (v / 10) * (h - m.t - m.b); };
      var xm = function (i) { return m.l + bw * (i + 0.5); };

      [0, 5, 10].forEach(function (v) {
        el('line', { x1: m.l, x2: b - m.r, y1: y(v), y2: y(v), class: 'fg-raster' }, svg);
        tekst(svg, m.l - 8, y(v) + 4, v === 0 ? '€ 0' : '€\u00a0' + v + 'k', 'fg-as', 'end');
      });
      BESTEDING.forEach(function (v, i) {
        if (v > 0) el('rect', { x: xm(i) - bw * 0.32, y: y(v), width: bw * 0.64, height: y(0) - y(v), class: 'fg-staaf', rx: 1.5 }, svg);
        if (i % (smal ? 3 : 2) === 0) tekst(svg, xm(i), h - 10, 'wk ' + (i + 1), 'fg-as', 'middle');
      });
      el('path', { d: lijn(reeks.map(function (v, i) { return [xm(i), y(v)]; })), class: 'fg-lijn' }, svg);
      reeks.forEach(function (v, i) { if (v > 0.05) el('circle', { cx: xm(i), cy: y(v), r: 3, class: 'fg-lijnpunt' }, svg); });
    }

    var herteken = responsief(vlak, teken);
    function bij() {
      var a = +schuif.value;
      uit.textContent = getal(a, 2);
      if (a === 0) uitleg.textContent = 'Zonder adstock valt het hele effect in de week van de besteding.';
      else {
        var hl = Math.log(0.5) / Math.log(a);
        uitleg.textContent = 'Na ' + getal(hl, 1) + (hl === 1 ? ' week' : ' weken') + ' is de helft van het effect uitgewerkt.';
      }
      herteken();
    }
    schuif.addEventListener('input', bij);
    bij();
  }

  /* ---------- Figuur 2: saturation ---------- */

  function saturation() {
    var vlak = document.getElementById('sat-vlak');
    var schuif = document.getElementById('sat-budget');
    if (!vlak || !schuif) return;

    // Logistische saturation van PyMC-Marketing: (1 − e^(−λu)) / (1 + e^(−λu)), u = x / schaal
    var BETA = 120000, LAMBDA = 2, SCHAAL = 20000, XMAX = 50000;
    function f(x) { var u = LAMBDA * x / SCHAAL; return BETA * (1 - Math.exp(-u)) / (1 + Math.exp(-u)); }
    function fa(x) { var u = LAMBDA * x / SCHAAL, e = Math.exp(-u); return BETA * (LAMBDA / SCHAAL) * 2 * e / Math.pow(1 + e, 2); }

    function teken(b) {
      var x0 = +schuif.value;
      var smal = b < 420;
      var h = smal ? 230 : 270;
      var m = { l: smal ? 46 : 58, r: 12, t: 14, b: 30 };
      var svg = svgIn(vlak, b, h);
      var X = function (v) { return m.l + (v / XMAX) * (b - m.l - m.r); };
      var Y = function (v) { return h - m.b - (v / BETA) * (h - m.t - m.b); };

      [0, 40000, 80000, 120000].forEach(function (v) {
        el('line', { x1: m.l, x2: b - m.r, y1: Y(v), y2: Y(v), class: 'fg-raster' }, svg);
        tekst(svg, m.l - 8, Y(v) + 4, euroKort(v), 'fg-as', 'end');
      });
      [0, 10000, 20000, 30000, 40000, 50000].forEach(function (v) {
        if (smal && v % 20000) return;
        tekst(svg, X(v), h - 10, euroKort(v), 'fg-as', 'middle');
      });

      var curve = [];
      for (var i = 0; i <= 100; i++) { var xv = XMAX * i / 100; curve.push([X(xv), Y(f(xv))]); }
      el('path', { d: lijn(curve), class: 'fg-lijn' }, svg);

      var y0 = f(x0), sl = fa(x0);
      // Gemiddeld rendement: lijn vanuit de oorsprong
      el('line', { x1: X(0), y1: Y(0), x2: X(x0), y2: Y(y0), class: 'fg-streep' }, svg);
      // Marginaal rendement: raaklijn rond het punt
      var d = XMAX * 0.14;
      var xa = Math.max(0, x0 - d), xb = Math.min(XMAX, x0 + d);
      el('line', { x1: X(xa), y1: Y(y0 + sl * (xa - x0)), x2: X(xb), y2: Y(y0 + sl * (xb - x0)), class: 'fg-raak' }, svg);
      el('circle', { cx: X(x0), cy: Y(y0), r: 5.5, class: 'fg-punt' }, svg);
    }

    var herteken = responsief(vlak, teken);
    function bij() {
      var x0 = +schuif.value;
      document.getElementById('sat-budget-uit').textContent = euro(x0);
      document.getElementById('sat-effect').textContent = euro(Math.round(f(x0) / 100) * 100);
      document.getElementById('sat-gem').textContent = euro(f(x0) / x0, 2) + ' per euro';
      document.getElementById('sat-marg').textContent = euro(fa(x0), 2) + ' per euro';
      herteken();
    }
    schuif.addEventListener('input', bij);
    bij();
  }

  /* ---------- Gedeelde as voor weekreeksen ---------- */

  function tijdAs(svg, weken, X, h, m, smal) {
    weken.forEach(function (w, i) {
      var p = w.split('-');
      var dag = +p[2];
      if (dag > 7) return;
      var maand = +p[1];
      if ([1, 7].indexOf(maand) === -1 && !(maand % 3 === 1 && !smal)) return;
      el('line', { x1: X(i), x2: X(i), y1: h - m.b, y2: h - m.b + 5, class: 'fg-tik' }, svg);
      tekst(svg, X(i), h - m.b + 18, datum(w, true), 'fg-as', 'middle');
    });
  }

  function hoverLaag(svg, vlak, opties) {
    // opties: n, X(i), boven, onder, links, rechts, toon(i) -> html
    var tip = vlak.parentNode.querySelector('.fg-tip');
    if (!tip) {
      tip = document.createElement('div');
      tip.className = 'fg-tip';
      tip.hidden = true;
      vlak.parentNode.appendChild(tip);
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
      var b = vlak.clientWidth;
      var px = x + 14;
      if (px + tip.offsetWidth > b) px = x - 14 - tip.offsetWidth;
      tip.style.left = (vlak.offsetLeft + Math.max(0, px)) + 'px';
      tip.style.top = (vlak.offsetTop + opties.boven) + 'px';
    }
    function weg() { cursor.setAttribute('visibility', 'hidden'); tip.hidden = true; }
    function vanMuis(ev) {
      var r = svg.getBoundingClientRect();
      var px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left;
      var best = 0, afst = Infinity;
      for (var i = 0; i < opties.n; i++) { var d = Math.abs(opties.X(i) - px); if (d < afst) { afst = d; best = i; } }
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

  /* ---------- Figuur 3: decompositie ---------- */

  function decompositie() {
    var vlak = document.getElementById('decomp-vlak');
    if (!vlak || !D) return;
    vlak.parentNode.classList.add('fg-houder');

    var n = D.weken.length;
    var lagen = [{ naam: 'Baseline', kleur: 'var(--c-basis)', reeks: D.basis }].concat(KANALEN.map(function (k) {
      return { naam: k.naam, kleur: k.kleur, reeks: D.bijdrage[k.id] };
    }));

    responsief(vlak, function (b) {
      var smal = b < 560;
      var h = smal ? 280 : 360;
      var m = { l: smal ? 44 : 56, r: 10, t: 12, b: 32 };
      var svg = svgIn(vlak, b, h);
      var X = function (i) { return m.l + (i / (n - 1)) * (b - m.l - m.r); };
      var top = Math.max.apply(null, D.werkelijk.concat(D.verwacht));
      var as = nette(top, 4);
      var Y = function (v) { return h - m.b - (v / as.max) * (h - m.t - m.b); };

      for (var v = 0; v <= as.max; v += as.stap) {
        el('line', { x1: m.l, x2: b - m.r, y1: Y(v), y2: Y(v), class: 'fg-raster' }, svg);
        tekst(svg, m.l - 8, Y(v) + 4, euroKort(v), 'fg-as', 'end');
      }

      var onder = D.weken.map(function () { return 0; });
      lagen.forEach(function (laag) {
        var bovenkant = onder.map(function (o, i) { return o + laag.reeks[i]; });
        el('path', {
          d: vlakPad(bovenkant.map(function (v, i) { return [X(i), Y(v)]; }), onder.map(function (v, i) { return [X(i), Y(v)]; })),
          class: 'fg-laag', style: 'fill:' + laag.kleur
        }, svg);
        onder = bovenkant;
      });
      el('path', { d: lijn(D.werkelijk.map(function (v, i) { return [X(i), Y(v)]; })), class: 'fg-werkelijk' }, svg);
      tijdAs(svg, D.weken, X, h, m, smal);

      hoverLaag(svg, vlak, {
        n: n, X: X, boven: m.t, onder: h - m.b, links: m.l, rechts: b - m.r,
        toon: function (i) {
          var html = '<strong>Week van ' + datum(D.weken[i]) + '</strong>';
          for (var j = lagen.length - 1; j >= 0; j--) {
            html += '<span><i class="sw sw--vlak" style="--c:' + lagen[j].kleur + '"></i>' + lagen[j].naam + ': ' + euro(lagen[j].reeks[i]) + '</span>';
          }
          html += '<span><i class="sw sw--werkelijk"></i>Werkelijk: ' + euro(D.werkelijk[i]) + '</span>';
          html += '<span class="fg-tip__klein">Verwacht: ' + euro(D.verwacht[i]) + '</span>';
          return html;
        }
      });
    });
  }

  /* ---------- Figuur 4: responscurves ---------- */

  function curves() {
    var vlak = document.getElementById('curve-vlak');
    var schuif = document.getElementById('curve-factor');
    if (!vlak || !schuif || !D) return;
    var factoren = D.curves.factor;
    var uitleg = document.getElementById('curve-uitleg');
    var uit = document.getElementById('curve-factor-uit');

    var panelen = KANALEN.map(function (k) {
      var fig = document.createElement('div');
      fig.className = 'fg-paneel';
      fig.innerHTML = '<p class="fg-paneel__naam">' + k.naam + '</p><div class="fg-paneel__vlak"></div><p class="fg-paneel__waarde" aria-live="polite"></p>';
      vlak.appendChild(fig);
      return { k: k, c: D.curves.kanalen[k.id], vlak: fig.querySelector('.fg-paneel__vlak'), waarde: fig.querySelector('.fg-paneel__waarde') };
    });

    function tekenPaneel(p, b) {
      var idx = +schuif.value;
      var c = p.c;
      var h = 190;
      var m = { l: 58, r: 10, t: 10, b: 28 };
      var svg = svgIn(p.vlak, b, h);
      var xmax = c.spend[c.spend.length - 1];
      var ymax = nette(Math.max.apply(null, c.p95), 3);
      var X = function (v) { return m.l + (v / xmax) * (b - m.l - m.r); };
      var Y = function (v) { return h - m.b - (v / ymax.max) * (h - m.t - m.b); };
      var huidig = c.spend[factoren.indexOf(1)];

      // Extrapolatiegebied boven 1,5× de huidige besteding
      el('rect', { x: X(huidig * 1.5), y: m.t, width: X(xmax) - X(huidig * 1.5), height: h - m.t - m.b, class: 'fg-extrapolatie' }, svg);
      for (var v = 0; v <= ymax.max; v += ymax.stap) {
        el('line', { x1: m.l, x2: b - m.r, y1: Y(v), y2: Y(v), class: 'fg-raster' }, svg);
        tekst(svg, m.l - 6, Y(v) + 4, asLabel(v), 'fg-as', 'end');
      }
      [0, 1, 2, 3].forEach(function (f) {
        tekst(svg, X(huidig * f), h - 9, f + '×', 'fg-as', f === 0 ? 'start' : (f === 3 ? 'end' : 'middle'));
      });
      el('line', { x1: X(huidig), x2: X(huidig), y1: m.t, y2: h - m.b, class: 'fg-nu' }, svg);

      var boven = c.spend.map(function (s, i) { return [X(s), Y(c.p95[i])]; });
      var onder = c.spend.map(function (s, i) { return [X(s), Y(c.p05[i])]; });
      el('path', { d: vlakPad(boven, onder), class: 'fg-band', style: 'fill:' + p.k.kleur }, svg);
      el('path', { d: lijn(c.spend.map(function (s, i) { return [X(s), Y(c.gem[i])]; })), class: 'fg-lijn', style: 'stroke:' + p.k.kleur }, svg);
      c.spend.forEach(function (s, i) { el('circle', { cx: X(s), cy: Y(c.gem[i]), r: 2, class: 'fg-knoop', style: 'fill:' + p.k.kleur }, svg); });
      el('circle', { cx: X(c.spend[idx]), cy: Y(c.gem[idx]), r: 6, class: 'fg-punt', style: 'fill:' + p.k.kleur }, svg);

      p.waarde.innerHTML = euroKort(c.spend[idx]) + ' besteding → <strong>' + euroKort(c.gem[idx]) + '</strong> extra omzet <span>(' + euroKort(c.p05[idx]) + ' – ' + euroKort(c.p95[idx]) + ')</span>';
    }

    var hertekenaars = panelen.map(function (p) {
      return responsief(p.vlak, function (b) { tekenPaneel(p, b); });
    });

    function bij() {
      var f = factoren[+schuif.value];
      uit.textContent = (f === 0 ? '0' : f.toFixed(2).replace(/0$/, '').replace('.', ',')) + '×';
      schuif.setAttribute('aria-valuetext', getal(f, 2) + ' keer de huidige besteding');
      uitleg.textContent = f === 1 ? 'De huidige besteding over 104 weken.'
        : f === 0 ? 'Zonder besteding is de incrementele omzet per definitie nul.'
        : f > 1.5 ? 'Boven 1,5 keer de huidige besteding: extrapolatie, met toenemende onzekerheid.'
        : (f < 1 ? 'Minder' : 'Meer') + ' besteding dan nu, binnen het bereik dat de budgetmodule als ondersteund door de data beschouwt.';
      hertekenaars.forEach(function (h) { h(); });
    }
    schuif.addEventListener('input', bij);
    bij();
  }

  /* ---------- Figuur 7: cross-validation ---------- */

  function crossValidation() {
    var vlak = document.getElementById('cv-vlak');
    if (!vlak || !D) return;
    vlak.parentNode.classList.add('fg-houder');
    var n = D.weken.length;
    var index = {};
    D.weken.forEach(function (w, i) { index[w] = i; });
    var foldVan = {};
    D.cv.forEach(function (f) { f.weken.forEach(function (w, j) { foldVan[index[w]] = { f: f, j: j }; }); });

    responsief(vlak, function (b) {
      var smal = b < 560;
      var h = smal ? 260 : 330;
      var m = { l: smal ? 44 : 56, r: 10, t: 22, b: 32 };
      var svg = svgIn(vlak, b, h);
      var X = function (i) { return m.l + (i / (n - 1)) * (b - m.l - m.r); };
      var alle = D.werkelijk.slice();
      D.cv.forEach(function (f) { alle = alle.concat(f.p95, f.p05); });
      var ymin = Math.floor(Math.min.apply(null, alle) * 0.92 / 20000) * 20000;
      var as = nette(Math.max.apply(null, alle) - ymin, 4);
      var ymax = ymin + as.max;
      var Y = function (v) { return h - m.b - ((v - ymin) / (ymax - ymin)) * (h - m.t - m.b); };

      for (var v = ymin; v <= ymax + 1; v += as.stap) {
        el('line', { x1: m.l, x2: b - m.r, y1: Y(v), y2: Y(v), class: 'fg-raster' }, svg);
        tekst(svg, m.l - 8, Y(v) + 4, euroKort(v), 'fg-as', 'end');
      }

      D.cv.forEach(function (f) {
        var i0 = index[f.weken[0]], i1 = index[f.weken[f.weken.length - 1]];
        el('rect', { x: X(i0) - 2, y: m.t, width: X(i1) - X(i0) + 4, height: h - m.t - m.b, class: 'fg-testvlak' }, svg);
        tekst(svg, X(i0) + 2, m.t - 7, (smal ? '' : 'Fold ') + f.fold, 'fg-as fg-as--sterk', 'start');
        var boven = f.weken.map(function (w, j) { return [X(index[w]), Y(f.p95[j])]; });
        var onder = f.weken.map(function (w, j) { return [X(index[w]), Y(f.p05[j])]; });
        el('path', { d: vlakPad(boven, onder), class: 'fg-band', style: 'fill:var(--groen)' }, svg);
        el('path', { d: lijn(f.weken.map(function (w, j) { return [X(index[w]), Y(f.verwacht[j])]; })), class: 'fg-lijn' }, svg);
      });
      el('path', { d: lijn(D.werkelijk.map(function (v, i) { return [X(i), Y(v)]; })), class: 'fg-werkelijk' }, svg);
      tijdAs(svg, D.weken, X, h, m, smal);

      hoverLaag(svg, vlak, {
        n: n, X: X, boven: m.t, onder: h - m.b, links: m.l, rechts: b - m.r,
        toon: function (i) {
          var html = '<strong>Week van ' + datum(D.weken[i]) + '</strong>';
          html += '<span><i class="sw sw--werkelijk"></i>Werkelijk: ' + euro(D.werkelijk[i]) + '</span>';
          var fv = foldVan[i];
          if (fv) {
            html += '<span><i class="sw sw--lijn"></i>Voorspeld (fold ' + fv.f.fold + '): ' + euro(fv.f.verwacht[fv.j]) + '</span>';
            html += '<span class="fg-tip__klein">90%-interval ' + euro(fv.f.p05[fv.j]) + ' – ' + euro(fv.f.p95[fv.j]) + '</span>';
          } else {
            html += '<span class="fg-tip__klein">Geen testweek</span>';
          }
          return html;
        }
      });
    });
  }

  /* ---------- Inhoudsopgave ---------- */

  function inhoud() {
    var nav = document.querySelector('.ds-inhoud');
    if (!nav) return;
    var det = nav.querySelector('details');
    var mq = window.matchMedia('(min-width: 1080px)');
    function pas() { det.open = mq.matches; nav.classList.toggle('is-breed', mq.matches); }
    pas();
    if (mq.addEventListener) mq.addEventListener('change', pas); else mq.addListener(pas);

    var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    links.forEach(function (a) {
      a.addEventListener('click', function () { if (!mq.matches) det.open = false; });
    });

    if (!('IntersectionObserver' in window)) return;
    var secties = links.map(function (a) { return document.querySelector(a.getAttribute('href')); }).filter(Boolean);
    var zichtbaar = {};
    var io = new IntersectionObserver(function (items) {
      items.forEach(function (it) { zichtbaar[it.target.id] = it.isIntersecting; });
      var actief = null;
      secties.forEach(function (s) { if (zichtbaar[s.id] && !actief) actief = s.id; });
      links.forEach(function (a) {
        var aan = a.getAttribute('href') === '#' + actief;
        a.classList.toggle('is-actief', aan);
        if (aan) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    }, { rootMargin: '-20% 0px -70% 0px' });
    secties.forEach(function (s) { io.observe(s); });
  }

  /* ---------- Kopieerknop ---------- */

  function kopieer() {
    Array.prototype.forEach.call(document.querySelectorAll('.ds-kopieer'), function (knop) {
      var bron = document.querySelector(knop.getAttribute('data-kopieer'));
      if (!bron) return;
      knop.addEventListener('click', function () {
        var t = bron.textContent.trim();
        function klaar(ok) {
          knop.textContent = ok ? 'Gekopieerd' : 'Selecteer en kopieer';
          setTimeout(function () { knop.textContent = 'Kopieer'; }, 2000);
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

  /* ---------- Geschiktheidscheck ---------- */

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

    function vraagTekst(naam) {
      return form.querySelector('[data-vraag="' + naam + '"] legend').textContent;
    }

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
    });
  }

  /* Bij een gedeelde link met #anker: na het laden van letters en
     figuren opnieuw op het anker uitlijnen, want de hoogtes verschuiven */
  function anker() {
    if (!location.hash || location.hash.length < 2) return;
    var doel;
    try { doel = document.querySelector(location.hash); } catch (e) { return; }
    if (!doel) return;
    var verplaatst = false;
    window.addEventListener('wheel', function () { verplaatst = true; }, { once: true, passive: true });
    window.addEventListener('touchmove', function () { verplaatst = true; }, { once: true, passive: true });
    var klaar = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    window.addEventListener('keydown', function () { verplaatst = true; }, { once: true });
    function zet() { if (!verplaatst) doel.scrollIntoView({ behavior: 'instant', block: 'start' }); }
    window.addEventListener('load', function () {
      klaar.then(function () {
        zet();
        // Grafieken tekenen zich na het laden opnieuw; houd het anker even vast.
        if (!('ResizeObserver' in window)) return;
        var ro = new ResizeObserver(zet);
        ro.observe(document.body);
        setTimeout(function () { ro.disconnect(); }, 2500);
      });
    });
  }

  function start() {
    anker();
    inhoud();
    kopieer();
    adstock();
    saturation();
    decompositie();
    curves();
    crossValidation();
    check();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
