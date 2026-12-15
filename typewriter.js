(() => {
  const title = document.getElementById('portfolio-title');
  if (!title) return;
  const letters = [...title.children];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const ns = 'http://www.w3.org/2000/svg';
  // Upright print capitals: downstrokes top-to-bottom, crossbars left-to-right.
  // O starts at the top and travels counterclockwise; R finishes with its leg.
  const penPaths = {
    P: ['M 12 0 L 12 100', 'M 10 0 C 110 -12 110 60 12 55'],
    O: ['M 52 0 C -15 -8 -17 105 50 100 C 117 105 115 -8 52 0'],
    R: ['M 12 0 L 12 100', 'M 10 0 C 110 -12 110 60 12 53', 'M 48 53 L 96 100'],
    T: ['M 0 3 L 100 3', 'M 50 0 L 50 100'],
    F: ['M 12 0 L 12 100', 'M 10 3 L 100 3', 'M 12 49 L 82 49'],
    L: ['M 12 0 L 12 100', 'M 10 97 L 100 97'],
    I: ['M 50 0 L 50 100', 'M 8 3 L 92 3', 'M 8 97 L 92 97']
  };
  let finished = false;
  const animations = [];
  const overlays = [];
  function finish() {
    if (finished) return;
    finished = true;
    animations.forEach(animation => animation.cancel());
    title.classList.remove('is-writing');
    overlays.forEach(svg => svg.remove());
  }
  function element(name, attributes) {
    const node = document.createElementNS(ns, name);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
  }
  function makeLetter(letter, index) {
    const style = getComputedStyle(letter);
    const marker = document.createElement('i');
    marker.className = 'handwriting-baseline';
    marker.setAttribute('aria-hidden', 'true');
    letter.append(marker);
    const box = letter.getBoundingClientRect();
    const baseline = marker.getBoundingClientRect().top - box.top;
    marker.remove();
    const size = parseFloat(style.fontSize);
    const context = document.createElement('canvas').getContext('2d');
    context.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
    context.textAlign = 'center';
    const metrics = context.measureText(letter.textContent);
    const ascent = metrics.actualBoundingBoxAscent;
    const descent = metrics.actualBoundingBoxDescent;
    const inkWidth = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
    const inkHeight = ascent + descent;
    const left = box.width / 2 - metrics.actualBoundingBoxLeft;
    const top = baseline - ascent;
    const svg = element('svg', { class: 'handwriting-letter', viewBox: `0 0 ${box.width} ${box.height}`, 'aria-hidden': 'true' });
    const defs = element('defs', {});
    const mask = element('mask', { id: `pen-mask-${index}`, maskUnits: 'userSpaceOnUse', x: -size, y: -size, width: box.width + size * 2, height: box.height + size * 2 });
    const group = element('g', { transform: `translate(${left} ${top}) scale(${inkWidth / 100} ${inkHeight / 100})`, fill: 'none', stroke: 'white', 'stroke-width': 38, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const strokes = penPaths[letter.textContent].map(d => {
      const path = element('path', { d });
      group.append(path);
      return path;
    });
    mask.append(group);
    defs.append(mask);
    const text = element('text', { x: box.width / 2, y: baseline, 'text-anchor': 'middle', fill: getComputedStyle(title).color, mask: `url(#pen-mask-${index})`, 'font-family': style.fontFamily, 'font-size': size, 'font-weight': style.fontWeight });
    text.textContent = letter.textContent;
    svg.append(defs, text);
    letter.append(svg);
    overlays.push(svg);
    const lengths = strokes.map(path => {
      const length = path.getTotalLength();
      path.style.strokeDasharray = `${length} ${length}`;
      path.style.strokeDashoffset = length;
      return length;
    });
    return { strokes, lengths, text };
  }
  async function write() {
    if (reducedMotion.matches) return;
    title.classList.add('is-writing');
    try {
      await window.portfolioIntro;
      if (finished) return;
      window.addEventListener('resize', finish, { once: true });
      await document.fonts.load('400 76px "Chosun Centennial"', 'PORTFOLIO');
      if (finished) return;
      const drawings = letters.map(makeLetter);
      let delay = 0;
      const startTime = document.timeline.currentTime;
      const completedLetters = drawings.map(drawing => {
        let lastStroke;
        for (let i = 0; i < drawing.strokes.length; i++) {
          const duration = Math.max(145, Math.min(520, drawing.lengths[i] * 2.08));
          lastStroke = drawing.strokes[i].animate(
            [{ strokeDashoffset: drawing.lengths[i] }, { strokeDashoffset: 0 }],
            { delay, duration, easing: 'linear', fill: 'forwards' }
          );
          lastStroke.startTime = startTime;
          animations.push(lastStroke);
          delay += duration;
        }
        delay += 35;
        return lastStroke.finished.then(() => drawing.text.removeAttribute('mask'));
      });
      await Promise.all(completedLetters);
      finish();
    } catch {
      finish();
    }
  }
  reducedMotion.addEventListener('change', event => { if (event.matches) finish(); });
  window.addEventListener('beforeprint', finish, { once: true });
  write();
})();

(() => {
  const profile = document.getElementById('profile');
  if (!profile) return;

  function enterProfile() {
    profile.classList.replace('profile-pending', 'profile-entering');
    profile.dispatchEvent(new Event('profileenter'));
    window.removeEventListener('scroll', checkPosition);
    window.removeEventListener('resize', checkPosition);
    profile.removeEventListener('focusin', enterProfile);
  }

  function checkPosition() {
    if (profile.getBoundingClientRect().top <= window.innerHeight * .65) enterProfile();
  }

  profile.classList.add('profile-pending');
  window.addEventListener('scroll', checkPosition, { passive: true });
  window.addEventListener('resize', checkPosition);
  profile.addEventListener('focusin', enterProfile);
  checkPosition();
})();

(() => {
  const skills = document.querySelector('#profile .skills');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!skills || motion.matches || !('IntersectionObserver' in window) || !Element.prototype.animate) return;

  const cells = [...skills.querySelectorAll('.skill-boxes .filled')];
  const details = skills.closest('.details');
  const profile = skills.closest('#profile');
  const duration = 1100;
  const gap = 100;
  const svgNS = 'http://www.w3.org/2000/svg';
  const masks = document.createElementNS(svgNS, 'svg');
  masks.classList.add('visual-filters');
  masks.setAttribute('width', '0');
  masks.setAttribute('height', '0');
  masks.setAttribute('aria-hidden', 'true');
  const defs = masks.appendChild(document.createElementNS(svgNS, 'defs'));

  // Sweep across parallel diagonals in a unit square. The curved turns sit
  // just outside the cell so both directions deposit color against its edges.
  const point = ([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`;
  const offset = ([x, y], distance) => [x + distance, y - distance];
  let previousEnd;
  const pathData = Array.from({ length: 8 }, (_, index) => {
    const diagonal = .16 + index * .24;
    const edge = Math.min(diagonal + .04, 1.04);
    const upperRight = [edge, diagonal - edge];
    const lowerLeft = [diagonal - edge, edge];
    const [start, end] = index % 2 ? [lowerLeft, upperRight] : [upperRight, lowerLeft];
    const turn = index % 2 ? -.10 : .10;
    const entry = previousEnd
      ? `C ${point(offset(previousEnd, turn))} ${point(offset(start, turn))} ${point(start)}`
      : `M ${point(offset(start, .24))}`;
    previousEnd = end;
    return `${entry} L ${point(end)}`;
  }).join(' ');

  let observer;
  let animations = [];
  function finish() {
    observer.disconnect();
    profile.removeEventListener('profileenter', observeSkills);
    skills.classList.remove('crayon-pending', 'crayon-painting');
    animations.forEach(animation => animation.cancel());
    cells.forEach(cell => cell.style.removeProperty('--crayon-mask'));
    masks.remove();
    motion.removeEventListener('change', onMotionChange);
  }

  function onMotionChange(event) {
    if (event.matches) finish();
  }

  async function paint() {
    try {
      const entrance = details.getAnimations().find(animation => animation.animationName === 'profile-slide-in');
      if (entrance) await entrance.finished;
      if (!skills.classList.contains('crayon-pending')) return;

      document.body.append(masks);
      // Cells in the same column share a start time across all skill rows.
      const startTime = document.timeline.currentTime;
      animations = cells.map((cell, index) => {
        const column = Array.from(cell.parentElement.children).indexOf(cell);
        const mask = defs.appendChild(document.createElementNS(svgNS, 'mask'));
        mask.id = `skill-crayon-mask-${index}`;
        mask.setAttribute('maskContentUnits', 'objectBoundingBox');
        mask.setAttribute('mask-type', 'alpha');
        const path = mask.appendChild(document.createElementNS(svgNS, 'path'));
        path.setAttribute('d', pathData);
        path.setAttribute('pathLength', '1');
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', 'white');
        path.setAttribute('stroke-width', '.38');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-dasharray', '1 2');
        cell.style.setProperty('--crayon-mask', `url("#${mask.id}")`);
        const animation = path.animate(
          [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }],
          { delay: 200 + column * (duration + gap), duration, easing: 'linear', fill: 'both' }
        );
        animation.startTime = startTime;
        return animation;
      });
      skills.classList.replace('crayon-pending', 'crayon-painting');
      await Promise.all(animations.map(animation => animation.finished));
    } finally {
      finish();
    }
  }

  skills.classList.add('crayon-pending');
  motion.addEventListener('change', onMotionChange);
  observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .2) return;
    observer.disconnect();
    paint().catch(() => {});
  }, { threshold: .2 });

  function observeSkills() {
    observer.observe(skills);
  }

  if (profile.classList.contains('profile-entering')) observeSkills();
  else profile.addEventListener('profileenter', observeSkills, { once: true });
})();
