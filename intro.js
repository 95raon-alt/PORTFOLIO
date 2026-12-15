window.portfolioIntro = (async () => {
  const intro = document.getElementById('intro');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (intro.hidden || motion.matches || scrollY) {
    intro.remove();
    return;
  }
  const controller = new AbortController();
  const { signal } = controller;
  const stop = () => controller.abort();
  const timeout = setTimeout(stop, 8000);
  motion.addEventListener('change', stop, { signal });
  for (const event of ['beforeprint', 'pagehide', 'scroll', 'focusin']) {
    window.addEventListener(event, stop, { signal, passive: true });
  }

  let curl;
  try {
    const sheet = intro.querySelector('canvas');
    const ctx = sheet.getContext('2d');
    const turn = intro.appendChild(document.createElement('canvas'));
    const load = async src => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return image;
    };
    const art = Promise.all([load('종이질감.png'), load('질감.jpg'), load('크레용.png')]);
    const assets = [
      art, document.fonts.load('400 76px "Chosun Centennial"', 'PORTFOLIO'),
      document.fonts.load('400 16px Pridi'), document.fonts.ready,
      ...Array.from(document.images, image => image.decode())
    ];
    let ready = 0;
    for (const asset of assets) asset.then(() => ready++, () => ready++);
    const [paper, grid, wax] = await Promise.race([
      art, new Promise((_, reject) => signal.addEventListener('abort', reject, { once: true }))
    ]);
    if (signal.aborted) return;

    // Use the same centered cover crop as the underlying page.
    let width, height, row, left, top;
    function drawPaper() {
      const fit = Math.max(width / paper.width, height / paper.height);
      const w = paper.width * fit, h = paper.height * fit;
      ctx.drawImage(paper, (width - w) / 2, (height - h) / 2, w, h);
    }

    function layout() {
      width = intro.clientWidth;
      height = intro.clientHeight;
      const ratio = Math.min(devicePixelRatio, 2, 2560 / Math.max(width, height),
        Math.sqrt(3200000 / (width * height)));
      sheet.width = Math.round(width * ratio);
      sheet.height = Math.round(height * ratio);
      ctx.scale(sheet.width / width, sheet.height / height);
      drawPaper();
      row = Math.min(510, width * .81, height * 1.22);
      left = (width - row) / 2;
      top = height / 2 - row * .056 - 16;
    }

    // Keep the mask and the original grid in the same image coordinates.
    const strip = document.createElement('canvas');
    strip.width = 1336;
    strip.height = 152;
    const mask = strip.getContext('2d');
    const texture = strip.cloneNode();
    const ink = texture.getContext('2d');
    ink.fillStyle = '#ed7764';
    ink.fillRect(0, 0, strip.width, strip.height);
    // Use the same centered 170% crop as SKILLS, with a consistent grain direction.
    const tile = 147;
    const sample = Math.round(wax.width / 1.7);
    const sx = (wax.width - sample) / 2, sy = (wax.height - sample) / 2;
    for (let x = 6; x < strip.width; x += tile) {
      ink.drawImage(wax, sx, sy, sample, sample, x, 0, tile, strip.height);
    }

    // One continuous stroke along x + y = constant, alternating direction
    // at the edges of the strip. Travel distance drives the reveal.
    const stroke = new Path2D();
    const w = strip.width - 24, h = strip.height - 28;
    let length = 0, last;
    function point(x, y) {
      if (last) {
        length += Math.hypot(x - last.x, y - last.y);
        stroke.lineTo(x, y);
      } else stroke.moveTo(x, y);
      last = { x, y };
    }
    for (let i = 0; i <= 48; i++) {
      const diagonal = (w + h) * i / 48;
      const upper = Math.min(w, diagonal) + 5;
      const lower = Math.max(0, diagonal - h) - 5;
      const from = i % 2 ? lower : upper;
      const to = i % 2 ? upper : lower;
      point(from, diagonal - from);
      point(to, diagonal - to);
    }

    // Preserve the printed rules, including their slightly uneven spacing.
    const rules = new Path2D();
    rules.rect(0, 0, strip.width, 14);
    rules.rect(0, 138, strip.width, 14);
    for (const x of [6, 154, 300, 446, 592, 739, 884, 1032, 1182, 1331]) {
      rules.rect(x - 5, 14, 10, h);
    }

    function paintRow(progress) {
      mask.clearRect(0, 0, strip.width, strip.height);
      if (progress > 0) {
        mask.save();
        mask.translate(12, 14);
        mask.beginPath();
        mask.rect(0, 0, w, h);
        mask.clip();
        mask.lineWidth = 36;
        mask.lineJoin = mask.lineCap = 'round';
        mask.setLineDash([length * progress, length]);
        mask.stroke(stroke);
        mask.restore();
        mask.globalCompositeOperation = 'source-in';
        mask.drawImage(texture, 0, 0);
        mask.globalCompositeOperation = 'source-over';
      }
      mask.save();
      mask.clip(rules);
      mask.drawImage(grid, -309, -387);
      mask.restore();
      ctx.drawImage(strip, left, top, row, row * strip.height / strip.width);
    }

    function paint(progress) {
      if (width !== intro.clientWidth || height !== intro.clientHeight) layout();
      ctx.save();
      ctx.beginPath();
      ctx.rect(left - 4, top - 4, row + 8, row * .114 + 52);
      ctx.clip();
      drawPaper();
      ctx.restore();
      // Middle row of the original manuscript.
      ctx.drawImage(grid, 309, 387, 1336, 152, left, top, row, row * 152 / 1336);
      paintRow(progress);
      const percent = Math.floor(progress * 100);
      intro.setAttribute('aria-valuenow', percent);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#877367';
      ctx.font = '400 16px Pridi, Georgia, serif';
      ctx.fillText('Loading  ' + percent + '%', width / 2, top + row * .114 + 32);
    }

    try { curl = new PageCurl(turn); }
    catch { curl = null; }
    let progress = 0, previous;
    while (!signal.aborted && progress < 1) {
      const time = await new Promise(requestAnimationFrame);
      const elapsed = Math.min(80, time - (previous ?? time));
      previous = time;
      const next = Math.min(ready / assets.length, progress + elapsed / 1350);
      if (next !== progress || width !== intro.clientWidth || height !== intro.clientHeight) paint(next);
      progress = next;
    }
    if (signal.aborted || !curl) return;
    await new Promise(resolve => setTimeout(resolve, 120));
    if (signal.aborted) return;
    window.addEventListener('resize', stop, { signal });
    const done = curl.play(sheet, paper, { signal });
    requestAnimationFrame(() => intro.classList.add('turning'));
    await done;
  } catch (error) {
    if (!signal.aborted) console.warn('Skipping intro', error);
  } finally {
    clearTimeout(timeout);
    stop();
    intro.remove();
    curl?.dispose();
  }
})();
