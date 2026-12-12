/* Menu op de doelgroeppagina's: een <dialog> die van rechts binnenschuift.
   De dialog regelt focus en Escape; dit script regelt de animatie. */
(function () {
  var knop = document.querySelector('.mast__menu');
  var menu = document.getElementById('menu');
  if (!knop || !menu || typeof menu.showModal !== 'function') return;

  var sluitKnop = menu.querySelector('.menu__sluit');
  var stil = window.matchMedia('(prefers-reduced-motion: reduce)');
  var timer;

  function open() {
    clearTimeout(timer);
    menu.classList.remove('is-dicht');
    menu.showModal();
    document.documentElement.classList.add('menu-open');
    knop.setAttribute('aria-expanded', 'true');
    // Een frame wachten, zodat de beginstand eerst getekend wordt
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { menu.classList.add('is-open'); });
    });
  }

  function sluit() {
    if (!menu.open) return;
    menu.classList.remove('is-open');
    menu.classList.add('is-dicht');
    knop.setAttribute('aria-expanded', 'false');
    timer = setTimeout(function () {
      menu.close();
      menu.classList.remove('is-dicht');
      document.documentElement.classList.remove('menu-open');
      knop.focus();
    }, stil.matches ? 0 : 420);
  }

  knop.addEventListener('click', open);
  sluitKnop.addEventListener('click', sluit);

  // Escape: zelf afhandelen, zodat het menu ook netjes wegschuift
  menu.addEventListener('cancel', function (e) { e.preventDefault(); sluit(); });

  // Klik naast het paneel sluit het menu
  menu.addEventListener('click', function (e) { if (e.target === menu) sluit(); });
})();
