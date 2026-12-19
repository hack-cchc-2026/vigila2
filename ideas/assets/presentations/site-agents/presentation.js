(() => {
  const slides = [...document.querySelectorAll('.slide')];
  const previous = document.querySelector('#prev');
  const next = document.querySelector('#next');
  const count = document.querySelector('#count');
  if (!slides.length || !previous || !next || !count) return;

  let current = 0;
  const render = (index, updateHash = true) => {
    current = Math.max(0, Math.min(slides.length - 1, index));
    slides.forEach((slide, i) => {
      const active = i === current;
      slide.classList.toggle('active', active);
      slide.setAttribute('aria-hidden', String(!active));
    });
    count.value = `${current + 1} / ${slides.length}`;
    count.textContent = count.value;
    previous.disabled = current === 0;
    next.disabled = current === slides.length - 1;
    if (updateHash) history.replaceState(null, '', `#${current + 1}`);
  };

  previous.addEventListener('click', () => render(current - 1));
  next.addEventListener('click', () => render(current + 1));
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(event.key) && !(event.target instanceof HTMLButtonElement && event.key === ' ')) {
      event.preventDefault();
      render(current + 1);
    } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key)) {
      event.preventDefault();
      render(current - 1);
    } else if (event.key === 'Home') render(0);
    else if (event.key === 'End') render(slides.length - 1);
  });
  window.addEventListener('hashchange', () => {
    const requested = Number.parseInt(location.hash.slice(1), 10);
    if (Number.isFinite(requested)) render(requested - 1, false);
  });

  const initial = Number.parseInt(location.hash.slice(1), 10);
  render(Number.isFinite(initial) ? initial - 1 : 0, false);
})();
