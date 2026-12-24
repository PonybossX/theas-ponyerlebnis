(() => {
  'use strict';

  const button = document.getElementById('start-about-button');
  const scroll = document.getElementById('start-introduction');
  if (!button || !scroll) return;

  const unroll = scroll.querySelector('.start-scroll-unroll');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let generation = 0;
  let hideTimer;

  function scrollToPaper() {
    scroll.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth', block: 'start' });
  }

  function setExpanded(expanded) {
    const currentGeneration = ++generation;
    clearTimeout(hideTimer);
    button.setAttribute('aria-expanded', String(expanded));

    if (expanded) {
      scroll.hidden = false;
      scroll.inert = false;
      // Establish the collapsed geometry so the bottom paper roll moves down.
      void unroll.offsetHeight;
      scroll.classList.add('is-open');
      requestAnimationFrame(() => {
        if (generation !== currentGeneration) return;
        scrollToPaper();
      });
      return;
    }

    scroll.inert = true;
    scroll.classList.remove('is-open');
    const finishClosing = () => {
      if (generation === currentGeneration) scroll.hidden = true;
    };
    if (reducedMotion.matches) finishClosing();
    else hideTimer = setTimeout(finishClosing, 1200);
  }

  unroll.addEventListener('transitionend', event => {
    if (event.target !== unroll || event.propertyName !== 'grid-template-rows') return;
    if (button.getAttribute('aria-expanded') === 'false') {
      clearTimeout(hideTimer);
      scroll.hidden = true;
    } else if (scroll.getBoundingClientRect().top > window.innerHeight * .4) {
      scrollToPaper();
    }
  });

  button.addEventListener('click', () => {
    setExpanded(button.getAttribute('aria-expanded') !== 'true');
  });
})();
