/* Menu op de doelgroeppagina's: een <dialog> met een paneel dat van rechts
   binnenschuift. De beweging doet Motion (js/vendor/motion-mini.js) met
   Web Animations, zodat de browser het op de GPU afspeelt, ook op iPhone.

   Belangrijk voor Safari: de dialog mag nooit zelf scrollen. Anders schuift
   de browser het menu opzij zodra de focus erin komt, terwijl het paneel nog
   buiten beeld staat (daarom overflow: clip in de css en focus met
   preventScroll). */
(function () {
  var knop = document.querySelector('.mast__menu');
  var menu = document.getElementById('menu');
  if (!knop || !menu || typeof menu.showModal !== 'function') return;

  var waas = menu.querySelector('.menu__waas');
  var paneel = menu.querySelector('.menu__paneel');
  var sluitKnop = menu.querySelector('.menu__sluit');
  var kruis = sluitKnop.querySelector('svg');
  var inhoud = menu.querySelectorAll('.menu__label, .menu__lijst li, .menu__overzicht');
  var stil = window.matchMedia('(prefers-reduced-motion: reduce)');
  var M = window.Motion;
  var bezig = [];
  var dicht = true;
  var viaToetsenbord = false;

  // Het paneel krijgt de focus (geen focusring op de sluitknop na een tik)
  paneel.setAttribute('tabindex', '-1');

  function stop() {
    bezig.forEach(function (a) { a.stop(); });
    bezig = [];
  }

  // Zonder Motion of met 'minder beweging': meteen naar de eindstand
  function zet(el, stijl) {
    var lijst = el.length !== undefined ? el : [el];
    Array.prototype.forEach.call(lijst, function (e) {
      for (var k in stijl) e.style[k] = stijl[k];
    });
  }

  function anim(el, stijl, opties) {
    if (!M || stil.matches) { zet(el, stijl); return Promise.resolve(); }
    var a = M.animate(el, stijl, opties);
    bezig.push(a);
    return a.finished || a;
  }

  function open(e) {
    if (!dicht) return;
    // Een klik met detail 0 komt van Enter of spatie
    viaToetsenbord = !!e && e.detail === 0;
    dicht = false;
    stop();
    document.documentElement.classList.add('menu-open');
    menu.showModal();
    menu.scrollLeft = 0;
    (viaToetsenbord ? sluitKnop : paneel).focus({ preventScroll: true });
    knop.setAttribute('aria-expanded', 'true');

    var veer = M ? { type: M.spring, visualDuration: 0.55, bounce: 0 } : {};
    anim(waas, { opacity: 1 }, { duration: 0.4, ease: 'linear' });
    anim(paneel, { transform: 'translateX(0%)' }, veer);
    anim(kruis, { opacity: 1, transform: 'rotate(0deg) scale(1)' },
      { duration: 0.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] });
    anim(inhoud, { opacity: 1, transform: 'translateY(0px)' }, {
      duration: 0.7,
      ease: [0.16, 1, 0.3, 1],
      delay: M ? M.stagger(0.06, { startDelay: 0.16 }) : 0
    });
  }

  function sluit() {
    if (dicht) return;
    dicht = true;
    stop();
    knop.setAttribute('aria-expanded', 'false');

    var weg = [
      anim(inhoud, { opacity: 0, transform: 'translateY(12px)' }, { duration: 0.18, ease: 'easeIn' }),
      anim(kruis, { opacity: 0, transform: 'rotate(-90deg) scale(0.6)' }, { duration: 0.2, ease: 'easeIn' }),
      anim(paneel, { transform: 'translateX(100%)' }, { duration: 0.38, ease: [0.7, 0, 0.84, 0] }),
      anim(waas, { opacity: 0 }, { duration: 0.34, ease: 'linear' })
    ];

    Promise.all(weg).then(function () {
      if (!dicht) return; // intussen weer geopend
      menu.close();
      document.documentElement.classList.remove('menu-open');
      if (viaToetsenbord) knop.focus({ preventScroll: true });
      else if (document.activeElement) document.activeElement.blur();
    }, function () {});
  }

  knop.addEventListener('click', open);
  sluitKnop.addEventListener('click', sluit);
  waas.addEventListener('click', sluit);

  // Escape: zelf afhandelen, zodat het menu ook netjes wegschuift
  menu.addEventListener('cancel', function (e) { e.preventDefault(); sluit(); });
})();
