(() => {
  'use strict';
  const root = document.getElementById('kreativecke');
  if (!root) return;
  const cards = [...root.querySelectorAll('.creative-card')];
  function setOpen(card, open) {
    const button = card.querySelector('.creative-toggle');
    const gallery = card.querySelector('.creative-gallery');
    button.setAttribute('aria-expanded', String(open));
    gallery.setAttribute('aria-hidden', String(!open));
    gallery.inert = !open;
    gallery.tabIndex = open ? 0 : -1;
    card.classList.toggle('is-open', open);
  }
  function openCard(card) { for (const other of cards) setOpen(other, other === card); }
  function closeCards() { for (const card of cards) setOpen(card, false); }
  for (const card of cards) {
    const button = card.querySelector('.creative-toggle');
    const gallery = card.querySelector('.creative-gallery');
    setOpen(card, false);
    card.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') openCard(card); });
    card.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && !gallery.matches(':focus-visible')) setOpen(card, false);
    });
    button.addEventListener('click', event => {
      if (card.classList.contains('is-open')) {
        if (event.pointerType !== 'mouse' || event.detail === 0) setOpen(card, false);
      } else openCard(card);
    });
    card.addEventListener('click', event => {
      if (!event.target.closest('button,a') && !gallery.contains(event.target) && !card.classList.contains('is-open')) openCard(card);
    });
    card.addEventListener('focusout', event => { if (!card.contains(event.relatedTarget) && !card.matches(':hover')) setOpen(card, false); });
    card.addEventListener('keydown', event => {
      if (event.key === 'Escape' && card.classList.contains('is-open')) { event.stopPropagation(); setOpen(card, false); button.focus(); }
    });
  }
  document.addEventListener('pointerdown', event => { if (!event.target.closest('.creative-card')) closeCards(); });
  new MutationObserver(() => { if (root.hidden) closeCards(); }).observe(root,{attributes:true,attributeFilter:['hidden']});
})();
