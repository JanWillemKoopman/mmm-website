/* ==========================================================
   Werkt Mijn Marketing? — directiepagina

   1. Delen met de marketingmanager. De knop is een gewone
      mailto-link met een vooraf ingevulde e-mail (ontvanger leeg),
      zodat hij ook zonder JavaScript werkt. Op telefoons en tablets
      met het deelmenu van het toestel (navigator.share) opent dat
      menu in plaats van de e-mail. Sluit de bezoeker het menu zelf,
      dan gebeurt er verder niets. Er wordt nooit iets verstuurd.
   2. meet(): stuurt klikken alleen door als de site al een
      window.dataLayer heeft (zelfde afspraak als js/ds-figuren.js).
      Er wordt niets nieuws geladen en geen e-mailinhoud,
      ontvanger of persoonsgegeven meegestuurd.
   3. Afdrukken: de zeven verdiepingsvragen (details) staan dan open.
   ========================================================== */
(function () {
  'use strict';

  var DEEL = {
    title: 'Wat levert onze marketing eigenlijk op?',
    text: 'Hoi,\n\n' +
      'Ik kwam deze pagina over Media Mix Modeling tegen en vroeg me af in hoeverre wij dit soort inzichten al hebben.\n\n' +
      'Wil je er eens naar kijken? Dan bespreken we samen wat dit voor ons kan betekenen.',
    url: 'https://werktmijnmarketing.nl/doelgroep/marketing-manager.html'
  };
  var BASIS = { page_role: 'directie', link_location: 'article_end' };

  function meet(naam, extra) {
    if (!Array.isArray(window.dataLayer)) return;
    var item = { event: naam };
    var k;
    for (k in BASIS) item[k] = BASIS[k];
    if (extra) for (k in extra) item[k] = extra[k];
    window.dataLayer.push(item);
  }

  // Het deelmenu van het toestel alleen op aanraakschermen;
  // op desktop opent de e-mail, ook als de browser kan delen
  function kanNatiefDelen() {
    if (typeof navigator.share !== 'function') return false;
    if (!window.matchMedia('(hover: none) and (pointer: coarse)').matches) return false;
    if (typeof navigator.canShare === 'function') {
      try { return navigator.canShare(DEEL); } catch (e) { return false; }
    }
    return true;
  }

  var knop = document.getElementById('deel-mm');
  if (knop) {
    knop.addEventListener('click', function (ev) {
      if (!kanNatiefDelen()) {
        meet('share_marketing_manager_click', { share_method: 'email' });
        return; // de mailto-link doet de rest
      }
      ev.preventDefault();
      meet('share_marketing_manager_click', { share_method: 'native' });
      navigator.share(DEEL).catch(function (fout) {
        // Zelf gesloten: niets doen. Andere fout: alsnog de e-mail.
        if (fout && fout.name === 'AbortError') return;
        window.location.href = knop.href;
      });
    });
  }

  // De wijzende hand (desktop): de hand staat in de rechtermarge.
  // Valt de eerste regel van de vraag korter uit dan de kolom, dan
  // schuift de hand mee naar links, zodat er circa 16px tussen
  // vingertop en letters blijft. Zonder JavaScript blijft de hand
  // gewoon in de marge staan.
  var wijs = document.querySelector('.dk-wijs');
  var hand = wijs && wijs.querySelector('.dk-wijs__hand');
  var vraag = wijs && wijs.querySelector('.dk-kernvraag');
  function plaatsHand() {
    if (!hand || !vraag) return;
    hand.style.removeProperty('--dk-hand-schuif');
    if (getComputedStyle(hand).cssFloat !== 'none') return; // smal: zweeft naast de tekst
    var h = hand.getBoundingClientRect();
    var v = vraag.getBoundingClientRect();
    var bereik = document.createRange();
    bereik.selectNodeContents(vraag);
    var regels = bereik.getClientRects();
    var rechts = 0;
    for (var i = 0; i < regels.length; i++) {
      if (regels[i].bottom > h.top && regels[i].top < h.bottom) rechts = Math.max(rechts, regels[i].right);
    }
    if (!rechts) return;
    hand.style.setProperty('--dk-hand-schuif', Math.max(0, Math.round(v.right - rechts)) + 'px');
  }
  if (hand) {
    var wacht = 0;
    var opnieuw = function () { cancelAnimationFrame(wacht); wacht = requestAnimationFrame(plaatsHand); };
    plaatsHand();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(opnieuw);
    window.addEventListener('resize', opnieuw);
    window.addEventListener('load', opnieuw);
  }

  // Afdrukken: ook de gesloten verdiepingsvragen tonen en daarna
  // de oorspronkelijke stand herstellen (de CSS doet dit al in
  // browsers met ::details-content)
  var dichtBijAfdrukken = [];
  window.addEventListener('beforeprint', function () {
    dichtBijAfdrukken = Array.prototype.filter.call(
      document.querySelectorAll('details.dk-meer'), function (d) { return !d.open; });
    dichtBijAfdrukken.forEach(function (d) { d.open = true; });
  });
  window.addEventListener('afterprint', function () {
    dichtBijAfdrukken.forEach(function (d) { d.open = false; });
    dichtBijAfdrukken = [];
  });

  // Overige links met data-meet (bijvoorbeeld naar de marketingmanagerpagina)
  Array.prototype.forEach.call(document.querySelectorAll('.dk [data-meet]'), function (a) {
    a.addEventListener('click', function () { meet(a.getAttribute('data-meet')); });
  });
})();
