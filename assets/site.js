/* Shared by the inner pages. The first pages use home.js. */
(function () {
  'use strict';
  /* Close the products menu on an outside click or Escape. */
  const menu = document.querySelector('.products');
  if (menu) {
    document.addEventListener('click', e => { if (!menu.contains(e.target)) menu.open = false; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); } });
  }
})();
