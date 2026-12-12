/* ==========================================================
   Werkt Mijn Marketing? — intervalgrafiek (dataspecialist)

   Per kanaal: het 90%-interval van het model (balk), het
   gemiddelde (rondje) en de werkelijke ROAS (ruit). Getekend
   als SVG op de echte breedte, zodat tekst niet meeschaalt.
   De tabel eronder bevat dezelfde getallen (toegankelijk).
   Bron: examples/demo-workspace/runs/2026-12-06_final_alldata
   ========================================================== */

(function () {
  var DATA = [
    { naam: 'Paid search', laag: 1.74, gem: 2.00, hoog: 2.33, echt: 2.0 },
    { naam: 'Social',      laag: 3.34, gem: 3.46, hoog: 3.59, echt: 3.5 },
    { naam: 'E-mail',      laag: 5.23, gem: 7.54, hoog: 10.63, echt: 6.0 }
  ];
  var MAX = 12;
  var NS = 'http://www.w3.org/2000/svg';

  function nl(x, d) { return x.toFixed(d).replace('.', ','); }

  function el(naam, attrs, ouder) {
    var e = document.createElementNS(NS, naam);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (ouder) ouder.appendChild(e);
    return e;
  }

  function teken(vlak, tip) {
    var b = vlak.clientWidth;
    if (!b) return;
    var smal = b < 520;
    var links = smal ? 12 : 116;
    var rechts = 16;
    var rij = smal ? 70 : 58;
    var boven = smal ? 26 : 8;
    var h = boven + DATA.length * rij + 34;
    var x = function (v) { return links + (v / MAX) * (b - links - rechts); };

    vlak.innerHTML = '';
    var svg = el('svg', { width: b, height: h, viewBox: '0 0 ' + b + ' ' + h, 'aria-hidden': 'true' }, vlak);

    // Raster en as (terughoudend)
    for (var t = 0; t <= MAX; t += 2) {
      el('line', { x1: x(t), x2: x(t), y1: boven - 4, y2: h - 26, class: 'iv-raster' }, svg);
      var lab = el('text', { x: x(t), y: h - 8, class: 'iv-as', 'text-anchor': 'middle' }, svg);
      lab.textContent = t === 0 ? '€ 0' : '€ ' + t;
    }

    DATA.forEach(function (d, i) {
      var y = boven + i * rij + rij / 2 + (smal ? 8 : 0);
      var g = el('g', { class: 'iv-rij', tabindex: '0' }, svg);

      // Raakvlak groter dan de markering
      el('rect', { x: 0, y: y - rij / 2 + (smal ? -8 : 0), width: b, height: rij, class: 'iv-raak' }, g);

      var naam = el('text', {
        x: smal ? links : links - 14,
        y: smal ? y - 16 : y + 5,
        class: 'iv-naam',
        'text-anchor': smal ? 'start' : 'end'
      }, g);
      naam.textContent = d.naam;

      el('line', { x1: x(d.laag), x2: x(d.hoog), y1: y, y2: y, class: 'iv-balk' }, g);
      // Werkelijke waarde: verticaal streepje; het rondje ligt erop
      el('line', { x1: x(d.echt), x2: x(d.echt), y1: y - 14, y2: y + 14, class: 'iv-echt-ring' }, g);
      el('line', { x1: x(d.echt), x2: x(d.echt), y1: y - 14, y2: y + 14, class: 'iv-echt' }, g);
      el('circle', { cx: x(d.gem), cy: y, r: 6, class: 'iv-punt' }, g);

      function toon() {
        tip.innerHTML =
          '<strong>' + d.naam + '</strong>' +
          '<span><i class="sw sw--punt"></i>Model: € ' + nl(d.gem, 2) + ' per euro</span>' +
          '<span><i class="sw sw--interval"></i>90%-interval: € ' + nl(d.laag, 2) + ' – € ' + nl(d.hoog, 2) + '</span>' +
          '<span><i class="sw sw--echt"></i>Werkelijk: € ' + nl(d.echt, 1) + '</span>';
        tip.hidden = false;
        var px = Math.min(Math.max(x(d.gem) - tip.offsetWidth / 2, 0), b - tip.offsetWidth);
        var py = y - rij / 2 - tip.offsetHeight + (smal ? -6 : 6);
        if (py < -tip.offsetHeight / 2) py = y + rij / 2;
        tip.style.left = px + 'px';
        tip.style.top = py + 'px';
        g.classList.add('is-actief');
      }
      function verberg() {
        tip.hidden = true;
        g.classList.remove('is-actief');
      }
      g.addEventListener('mouseenter', toon);
      g.addEventListener('mouseleave', verberg);
      g.addEventListener('focus', toon);
      g.addEventListener('blur', verberg);
      g.addEventListener('touchstart', toon, { passive: true });
    });
  }

  function start() {
    var vlak = document.getElementById('interval-grafiek');
    if (!vlak) return;
    var houder = document.createElement('div');
    houder.className = 'iv-houder';
    vlak.parentNode.insertBefore(houder, vlak);
    houder.appendChild(vlak);
    var tip = document.createElement('div');
    tip.className = 'iv-tip';
    tip.hidden = true;
    houder.appendChild(tip);

    var laatste = 0;
    var herteken = function () {
      if (vlak.clientWidth === laatste) return;
      laatste = vlak.clientWidth;
      teken(vlak, tip);
    };
    herteken();
    if (window.ResizeObserver) new ResizeObserver(herteken).observe(vlak);
    else window.addEventListener('resize', herteken);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
