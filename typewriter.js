(() => {
  const title = document.getElementById('portfolio-title');
  if (!title) return;
  const letters = [...title.querySelectorAll('span')];
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  let count = 0;
  let deleting = false;

  function draw() {
    letters.forEach((letter, index) => {
      letter.classList.toggle('is-visible', index < count);
      letter.classList.toggle('is-cursor', index === Math.min(count, letters.length - 1));
    });
  }

  function tick() {
    count += deleting ? -1 : 1;
    draw();
    let delay = deleting ? 110 : 280;
    if (count === letters.length) {
      deleting = true;
      delay = 2200;
    } else if (count === 0) {
      deleting = false;
      delay = 800;
    }
    timer = window.setTimeout(tick, delay);
  }

  function restart() {
    window.clearTimeout(timer);
    title.classList.remove('is-typing');
    if (motion.matches || document.hidden) return;
    count = 0;
    deleting = false;
    title.classList.add('is-typing');
    draw();
    timer = window.setTimeout(tick, 500);
  }

  letters.forEach(letter => letter.setAttribute('aria-hidden', 'true'));
  motion.addEventListener('change', restart);
  document.addEventListener('visibilitychange', restart);
  restart();
})();
