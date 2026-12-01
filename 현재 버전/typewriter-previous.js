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
          const hasNextStroke = i + 1 < drawing.strokes.length;
          delay += duration - (hasNextStroke ? 45 : 0);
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
  window.addEventListener('resize', finish, { once: true });
  window.addEventListener('beforeprint', finish, { once: true });
  write();
})();

(() => {
  const profile = document.getElementById('profile');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!profile || !('IntersectionObserver' in window) || reducedMotion.matches) return;

  const svgNamespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNamespace, 'svg');
  svg.classList.add('skill-paint-masks');
  svg.setAttribute('aria-hidden', 'true');
  const defs = document.createElementNS(svgNamespace, 'defs');
  svg.append(defs);

  profile.querySelectorAll('.skill-boxes .filled').forEach((cell, index) => {
    const id = `skill-paint-${index}`;
    const mask = document.createElementNS(svgNamespace, 'mask');
    mask.id = id;
    mask.setAttribute('maskContentUnits', 'objectBoundingBox');

    const stroke = document.createElementNS(svgNamespace, 'path');
    stroke.setAttribute('d', 'M 0 0 L .18 1 .39 0 .58 1 .81 0 1 1');
    stroke.setAttribute('fill', 'none');
    stroke.setAttribute('stroke', 'white');
    stroke.setAttribute('stroke-width', '.60');
    stroke.setAttribute('stroke-linecap', 'round');
    stroke.setAttribute('stroke-linejoin', 'round');
    stroke.setAttribute('pathLength', '100');
    stroke.setAttribute('stroke-dasharray', '100 100');
    stroke.setAttribute('stroke-dashoffset', '100');
    stroke.style.setProperty('--skill-paint-index', index);
    cell.style.setProperty('--skill-mask', `url("#${id}")`);
    stroke.addEventListener('animationend', () => cell.style.removeProperty('--skill-mask'), { once: true });
    mask.append(stroke);
    defs.append(mask);
  });
  profile.append(svg);

  const threshold = 0.25;
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= threshold)) return;
    observer.disconnect();
    profile.classList.replace('awaiting-reveal', 'is-revealing');
  }, { threshold });

  reducedMotion.addEventListener('change', event => {
    if (!event.matches) return;
    observer.disconnect();
    profile.classList.remove('awaiting-reveal', 'is-revealing');
  });
  profile.classList.add('awaiting-reveal');
  observer.observe(profile);
})();
