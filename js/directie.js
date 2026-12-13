/* Directiepagina: de opdracht kopiëren.
   Kopieert uitsluitend de twee alinea's van de opdracht, meldt het
   resultaat kort via een live-regio en selecteert bij een fout de
   tekst, zodat je hem met de hand kunt kopiëren. Er wordt niets
   verstuurd, opgeslagen of gemeten. */
(function () {
  var knop = document.querySelector('[data-kopieer]');
  if (!knop) return;
  var bron = document.getElementById(knop.getAttribute('data-kopieer'));
  var status = document.getElementById('kopieer-status');
  if (!bron || !status) return;
  var timer;

  function tekst() {
    return Array.prototype.map.call(bron.querySelectorAll('p'), function (p) {
      return p.textContent.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
    }).join('\n\n');
  }

  function meld(bericht, blijft) {
    clearTimeout(timer);
    status.textContent = '';
    // Leeg en opnieuw vullen, zodat een tweede klik ook wordt voorgelezen
    window.setTimeout(function () { status.textContent = bericht; }, 60);
    if (!blijft) timer = window.setTimeout(function () { status.textContent = ''; }, 3000);
  }

  function selecteer() {
    var bereik = document.createRange();
    bereik.selectNodeContents(bron);
    var selectie = window.getSelection();
    selectie.removeAllRanges();
    selectie.addRange(bereik);
  }

  // Terugval zonder Clipboard API (bijvoorbeeld via file:// of oudere browsers)
  function terugval(t) {
    var veld = document.createElement('textarea');
    veld.value = t;
    veld.setAttribute('readonly', '');
    veld.style.position = 'fixed';
    veld.style.top = '0';
    veld.style.left = '0';
    veld.style.opacity = '0';
    document.body.appendChild(veld);
    veld.select();
    var gelukt = false;
    try { gelukt = document.execCommand('copy'); } catch (e) { gelukt = false; }
    document.body.removeChild(veld);
    knop.focus({ preventScroll: true });
    return gelukt;
  }

  function gelukt() { meld('Gekopieerd'); }
  function mislukt() {
    selecteer();
    meld('Kopiëren lukte niet. De tekst is geselecteerd: kopieer hem met Ctrl+C of ⌘C.', true);
  }

  knop.addEventListener('click', function () {
    var t = tekst();
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(t).then(gelukt, function () {
        if (terugval(t)) gelukt(); else mislukt();
      });
    } else if (terugval(t)) {
      gelukt();
    } else {
      mislukt();
    }
  });
})();
