/* ==========================================================
   Werkt Mijn Marketing? — posters op de homepage

   1. Tikken/klikken: de gekozen kaart houdt zijn
      'aangeraakt'-pijltje vast tot de vervolgpagina er is.
   2. Overgang naar de vervolgpagina (cross-document view
      transitions): het uitgeknipte collage-element van de
      gekozen kaart beweegt naar zijn plek bovenaan de
      vervolgpagina, en terug bij 'vorige'. Browsers zonder
      ondersteuning, of bezoekers die minder beweging hebben
      ingesteld, krijgen direct de nieuwe pagina (zie CSS).
   ========================================================== */

(function () {
  var NAAM = 'rol-beeld';

  function kaarten() {
    return Array.prototype.slice.call(document.querySelectorAll('.role'));
  }

  function kaartVoor(url) {
    if (!url) return null;
    try {
      var pad = new URL(url, location.href).pathname;
      return kaarten().filter(function (k) {
        return new URL(k.href, location.href).pathname === pad;
      })[0] || null;
    } catch (e) {
      return null;
    }
  }

  function geefNaam(kaart) {
    var el = kaart && kaart.querySelector('.role-cut');
    if (el) el.style.viewTransitionName = NAAM;
    return el;
  }

  function wisToestand() {
    kaarten().forEach(function (k) {
      k.classList.remove('is-chosen');
      var el = k.querySelector('.role-cut');
      if (el) el.style.viewTransitionName = '';
    });
  }

  // 1. Gekozen kaart vasthouden
  document.addEventListener('click', function (e) {
    var kaart = e.target.closest && e.target.closest('.role');
    if (kaart) kaart.classList.add('is-chosen');
  });
  // iOS Safari past :active alleen toe met een touch-listener
  document.addEventListener('touchstart', function () {}, { passive: true });

  // Terug via de knop 'vorige' (bfcache): schone lei
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) wisToestand();
  });

  // 2a. Weggaan: het element van de gekozen kaart krijgt de naam
  window.addEventListener('pageswap', function (e) {
    if (!e.viewTransition || !e.activation || !e.activation.entry) return;
    geefNaam(kaartVoor(e.activation.entry.url));
  });

  // 2b. Terugkomen van een vervolgpagina
  window.addEventListener('pagereveal', function (e) {
    if (!e.viewTransition) return;
    var van = window.navigation && navigation.activation && navigation.activation.from;
    var el = geefNaam(kaartVoor(van && van.url));
    if (el) {
      e.viewTransition.finished.finally(function () {
        el.style.viewTransitionName = '';
      });
    }
  });
})();
