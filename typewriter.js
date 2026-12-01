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
  let activeAnimation;
  const overlays = [];
  function finish() {
    if (finished) return;
    finished = true;
    activeAnimation?.cancel();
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
    const box = letter.getBoundingClientRect();
    const size = parseFloat(style.fontSize);
    const context = document.createElement('canvas').getContext('2d');
    context.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
    context.textAlign = 'center';
    const metrics = context.measureText(letter.textContent);
    const ascent = metrics.actualBoundingBoxAscent;
    const descent = metrics.actualBoundingBoxDescent;
    const inkWidth = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight;
    const inkHeight = ascent + descent;
    const baseline = (box.height - inkHeight) / 2 + ascent;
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
      for (const drawing of drawings) {
        for (let i = 0; i < drawing.strokes.length; i++) {
          if (finished) return;
          const duration = Math.max(145, Math.min(520, drawing.lengths[i] * 2.08));
          activeAnimation = drawing.strokes[i].animate(
            [{ strokeDashoffset: drawing.lengths[i] }, { strokeDashoffset: 0 }],
            { duration, easing: 'cubic-bezier(.32, .12, .65, .9)', fill: 'forwards' }
          );
          await activeAnimation.finished;
        }
        // Preserve every serif and irregular edge of the original font.
        drawing.text.removeAttribute('mask');
      }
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
