// Supply a canvas for the printed face and an unprinted image for the reverse.
// Both are sampled in page coordinates, with the reverse cropped like CSS cover.
class PageCurl {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl', { depth: false, antialias: false });
    if (!gl) throw new Error('WebGL unavailable');
    const program = this.program = gl.createProgram();
    const attach = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    };
    attach(gl.VERTEX_SHADER, `
      attribute vec2 position;
      varying vec2 uv;
      void main() {
        uv = vec2(position.x, -position.y) * .5 + .5;
        gl_Position = vec4(position, 0., 1.);
      }`);
    attach(gl.FRAGMENT_SHADER, `
      precision highp float;
      varying vec2 uv;
      uniform vec2 size, crop, normal;
      uniform float fold, radius;
      uniform sampler2D front, paper;

      float edge(vec2 point) {
        vec2 d = min(point, size - point);
        return min(d.x, d.y);
      }
      void main() {
        vec2 p = uv * size;
        float x = dot(p, normal) - fold;
        // Invert the projected cylinder x = r sin(theta). Each screen
        // point can see the near (reverse) or far (printed) half.
        float t = clamp(x / radius, 0., 1.);
        float arc = radius * asin(t);
        float offset = arc - max(x, 0.);
        vec2 a = p + normal * offset;
        vec2 b = p + normal * (3.14159265 * radius - arc - min(x, 0.) - x);
        float rim = 1. - smoothstep(radius - 1., radius + 1., x);
        float face = rim * smoothstep(-.5, .5, edge(a));
        float reverse = rim * smoothstep(-.5, .5, edge(b));

        // Soft cast shadow on the exposed sheet and under the lifted corner.
        float shadow = max(x - radius, -edge(a));
        float alpha = .31 * exp(-max(shadow, 0.) / (.38 * radius + 1.));
        vec4 color = vec4(vec3(.16, .095, .04) * alpha, alpha);
        float shade = .24 * exp(-max(-edge(b), 0.) / (.48 * radius + 1.));
        vec3 ink = texture2D(front, a / size).rgb;
        color = mix(color, vec4(ink * (1. - shade - .28 * t * t), 1.), face);

        vec2 st = b / size;
        vec3 pulp = texture2D(paper, (st - .5) * crop + .5).rgb;
        vec3 back = mix(pulp, texture2D(front, st).rgb, .085);
        float light = .90 + .13 * sin(3.14159265 * t) - .28 * t * t * t;
        light += .066 * smoothstep(0., 3. * radius, -x);
        color = mix(color, vec4(back * light, 1.), reverse);
        gl_FragColor = color;
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const buffer = this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    this.textures = [];
  }

  async play(front, paper, { duration = 1050, signal } = {}) {
    const { gl, program } = this;
    const { width: w, height: h } = front;
    gl.canvas.width = w;
    gl.canvas.height = h;
    gl.viewport(0, 0, w, h);
    const uniform = name => gl.getUniformLocation(program, name);
    for (const [unit, image] of [front, paper].entries()) {
      const texture = gl.createTexture();
      this.textures.push(texture);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
        gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.uniform1i(uniform(unit ? 'paper' : 'front'), unit);
    }
    const scale = Math.max(w / paper.width, h / paper.height);
    gl.uniform2f(uniform('size'), w, h);
    gl.uniform2f(uniform('crop'), w / (paper.width * scale), h / (paper.height * scale));
    const normal = uniform('normal'), radius = uniform('radius'), fold = uniform('fold');
    let start;
    while (!signal?.aborted && !gl.isContextLost()) {
      const now = await new Promise(requestAnimationFrame);
      start ??= now;
      const t = Math.min(1, (now - start) / duration);
      const progress = t * t * (3 - 2 * t);
      const angle = Math.atan2(h, w) * (.86 - .64 * progress);
      const x = Math.cos(angle), y = Math.sin(angle);
      const span = x * w + y * h;
      const r = Math.min(w, h) * (.014 + .115 * Math.sin(Math.PI * t));
      gl.uniform2f(normal, x, y);
      gl.uniform1f(radius, r);
      gl.uniform1f(fold, span * (1 - progress) - 4 * r * progress);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (t === 1) break;
    }
  }

  dispose() {
    const { gl } = this;
    this.textures.forEach(texture => gl.deleteTexture(texture));
    gl.deleteBuffer(this.buffer);
    gl.deleteProgram(this.program);
  }
}
