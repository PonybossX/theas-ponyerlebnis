(() => {
  'use strict';
  const root = document.getElementById('haeufige-fragen');
  if (!root) return;
  const cards = [...root.querySelectorAll('.faq-item')];
  function setOpen(card, open) {
    const button = card.querySelector('.faq-toggle');
    const panel = document.getElementById(button.getAttribute('aria-controls'));
    button.setAttribute('aria-expanded', String(open));
    panel.inert = !open;
    panel.setAttribute('aria-hidden', String(!open));
    card.classList.toggle('is-open', open);
  }
  for (const card of cards) {
    setOpen(card, false);
    card.querySelector('.faq-toggle').addEventListener('click', () => {
      const open = !card.classList.contains('is-open');
      for (const other of cards) setOpen(other, other === card && open);
    });
  }
})();
