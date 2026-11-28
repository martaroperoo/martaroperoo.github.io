/* thread.js — motor del hilo rojo.
   Un único hilo de N partículas que viaja entre "formas" (nombre escrito, gurruño, líneas, palabras…).
   Cada forma es una función (c) => [trazo, trazo, …] en píxeles de viewport, con c = {W, H, time}.
   El hilo persigue la forma objetivo con muelles, se aparta del cursor y se pinta como cuerda trenzada. */
(function () {
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const res = (o, c) => (typeof o === 'function' ? o(c) : o);

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Ruido suave 1D a base de senos con fases fijas por semilla. Devuelve aprox. [-1, 1].
  const wobCache = new Map();
  function wobbler(seed, n = 4) {
    if (wobCache.has(seed)) return wobCache.get(seed);
    const r = rng(seed);
    const w = Array.from({ length: n }, () => [0.6 + r() * 2.4, r() * TAU, 0.5 + r() * 0.5]);
    const norm = w.reduce((s, o) => s + o[2], 0) * 0.75;
    const f = (x) => w.reduce((s, [fr, p, a]) => s + a * Math.sin(x * fr + p), 0) / norm;
    wobCache.set(seed, f);
    return f;
  }
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const strokeLen = (st) => { let L = 0; for (let i = 1; i < st.length; i++) L += dist(st[i - 1], st[i]); return L; };

  function chaikin(st, it = 2) {
    let p = st;
    for (let k = 0; k < it; k++) {
      if (p.length < 3) return p;
      const q = [p[0]];
      for (let i = 0; i < p.length - 1; i++) {
        const [x0, y0] = p[i], [x1, y1] = p[i + 1];
        q.push([x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25], [x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75]);
      }
      q.push(p[p.length - 1]);
      p = q;
    }
    return p;
  }

  // Reparte N partículas a lo largo de los trazos, proporcional a su longitud.
  // out.b[i] = 1 cuando entre la partícula i y la i+1 no hay hilo (salto entre trazos).
  function sample(strokes, N, out) {
    strokes = strokes.filter((s) => s && s.length > 1);
    if (!strokes.length) { out.x.fill(-999); out.y.fill(-999); out.b.fill(1); out.f.fill(0); return; }
    const lens = strokes.map(strokeLen);
    const L = lens.reduce((a, b) => a + b, 0) || 1;
    // Histéresis: si la forma es "la misma" que en el fotograma anterior (mismos trazos, longitudes
    // parecidas), se reutiliza el reparto para que las partículas no salten de un trazo a otro.
    const ideal = lens.map((l) => (N * l) / L);
    if (out.cnt && out.cnt.length === strokes.length && ideal.every((v, i) => Math.abs(v - out.cnt[i]) < 4)) return place(strokes, lens, out.cnt, N, out);
    const counts = ideal.map((v) => Math.max(2, Math.floor(v)));
    let used = counts.reduce((a, b) => a + b, 0);
    while (used < N) {
      let bi = 0;
      for (let i = 1; i < counts.length; i++) if (lens[i] / counts[i] > lens[bi] / counts[bi]) bi = i;
      counts[bi]++; used++;
    }
    while (used > N) {
      let bi = -1;
      for (let i = 0; i < counts.length; i++) if (counts[i] > 2 && (bi < 0 || counts[i] > counts[bi])) bi = i;
      if (bi < 0) break;
      counts[bi]--; used--;
    }
    out.cnt = counts;
    place(strokes, lens, counts, N, out);
  }
  function place(strokes, lens, counts, N, out) {
    let k = 0;
    for (let s = 0; s < strokes.length && k < N; s++) {
      const st = strokes[s], n = counts[s], l = lens[s];
      let seg = 0, segStart = 0, segLen = dist(st[0], st[1]);
      for (let j = 0; j < n && k < N; j++) {
        const d = n === 1 ? 0 : (j / (n - 1)) * l;
        while (seg < st.length - 2 && segStart + segLen < d) { segStart += segLen; seg++; segLen = dist(st[seg], st[seg + 1]); }
        const f = segLen ? clamp((d - segStart) / segLen) : 0;
        out.x[k] = lerp(st[seg][0], st[seg + 1][0], f);
        out.y[k] = lerp(st[seg][1], st[seg + 1][1], f);
        out.b[k] = j === n - 1 ? 1 : 0;
        out.f[k] = st.fray && (j === 0 || j === n - 1) ? 1 : 0;
        k++;
      }
    }
    while (k < N) { out.x[k] = out.x[k - 1]; out.y[k] = out.y[k - 1]; out.b[k] = 1; out.f[k] = 0; k++; }
  }

  /* ---------- Formas ---------- */
  const S = {};
  const glyphs = () => {
    if (!S._g) {
      S._g = {};
      for (const [k, v] of Object.entries(window.GLYPHS || {})) S._g[k] = { ...v, s: v.s.map((st) => chaikin(st, 2)) };
    }
    return S._g;
  };

  // Caja de una palabra con opciones {x, y, h, anchor: 'center'|'left'|'right'}. y = centro vertical.
  S.wordBox = (key, o) => {
    const g = glyphs()[key];
    const w = g.w * o.h;
    const left = o.anchor === 'left' ? o.x : o.anchor === 'right' ? o.x - w : o.x - w / 2;
    return { left, top: o.y - o.h / 2 + g.y0 * o.h, width: w, height: (g.y1 - g.y0) * o.h, x0: left, yTop: o.y - o.h / 2 };
  };
  // Palabra escrita a una sola línea. o (u o(c)) = {x, y, h, anchor, wobble, wobSpeed, rot}
  // wobble: cuánto ondula el trazo · wobSpeed: lo rápido que ondula (1 = normal, 0.3 = muy lento)
  S.word = (key, o) => (c) => {
    const p = res(o, c);
    const g = glyphs()[key];
    const b = S.wordBox(key, p);
    const wob = p.wobble || 0, t = c.time * (p.wobSpeed ?? 1), h = p.h;
    const rot = p.rot || 0, cr = Math.cos(rot), sr = Math.sin(rot);
    const cx = b.left + b.width / 2, cy = p.y;
    return g.s.map((st) => st.map(([gx, gy]) => {
      let x = b.x0 + gx * h, y = b.yTop + gy * h;
      if (wob) { x += Math.sin(t * 4 + gy * 5) * wob * h * 0.012; y += Math.sin(t * 3.5 + gx * 3) * wob * h * 0.018; }
      if (rot) { const dx = x - cx, dy = y - cy; x = cx + dx * cr - dy * sr; y = cy + dx * sr + dy * cr; }
      return [x, y];
    }));
  };

  // Gurruño / ovillo: hilo enrollado sobre una esfera cuyo plano de giro deriva. {x, y, r, seed, turns, mess, spin, squash}
  S.tangle = (o) => (c) => {
    const { x, y, r, seed = 7, turns = 15, mess = 0.45, spin = 0.22, squash = 1, M = 1100, phase = 0 } = res(o, c);
    const w1 = wobbler(seed + 1), w2 = wobbler(seed + 2), w3 = wobbler(seed + 3), w4 = wobbler(seed + 4);
    const rot = c.time * spin + phase, cr = Math.cos(rot), sr = Math.sin(rot);
    const pts = [];
    for (let j = 0; j <= M; j++) {
      const u = j / M;
      const a = u * turns * TAU;
      const th = w1(u * 7) * Math.PI + u * 2.3, ph = w2(u * 6) * Math.PI * 0.5 + u * 1.7;
      const nx = Math.cos(th) * Math.cos(ph), ny = Math.sin(ph), nz = Math.sin(th) * Math.cos(ph);
      let ex = ny * 0.2 - nz, ey = nz * 0.4 - nx * 0.2, ez = nx - ny * 0.4;
      const el = Math.hypot(ex, ey, ez) || 1; ex /= el; ey /= el; ez /= el;
      const fx = ny * ez - nz * ey, fy = nz * ex - nx * ez, fz = nx * ey - ny * ex;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = ca * ex + sa * fx, py = ca * ey + sa * fy, pz = ca * ez + sa * fz;
      const rad = r * (1 - mess * 0.45 + mess * 0.45 * w3(u * 45)) * (1 + 0.06 * Math.sin(c.time * 1.3 + u * 30));
      const X = px * cr + pz * sr;
      pts.push([x + X * rad + w4(u * 13) * r * mess * 0.18, y + py * rad * squash]);
    }
    pts.fray = r > 20;
    return [pts];
  };

  // Línea a mano alzada entre dos puntos. {x1, y1, x2, y2, amp, seed, freq, speed, sag}
  S.line = (o) => (c) => {
    const { x1, y1, x2, y2, amp = 6, seed = 3, freq = 1, speed = 0.25, sag = 0, M = 140 } = res(o, c);
    const w = wobbler(seed), L = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
    const pts = [];
    for (let j = 0; j <= M; j++) {
      const u = j / M;
      const off = w((u * L) / 220 * freq + c.time * speed) * amp;
      pts.push([lerp(x1, x2, u) + nx * off, lerp(y1, y2, u) + ny * off + sag * 4 * u * (1 - u)]);
    }
    return [pts];
  };

  // Punto sobre una catenaria aproximada (parábola) — para colgar elementos del DOM.
  S.catPoint = (o, u) => ({
    x: lerp(o.x1, o.x2, u),
    y: lerp(o.y1, o.y2, u) + o.sag * 4 * u * (1 - u),
    slope: Math.atan2(o.y2 - o.y1 + o.sag * 4 * (1 - 2 * u), o.x2 - o.x1),
  });

  // Rectángulo cosido a mano alrededor de una caja. {x, y, w, h, pad, amp, seed, r}
  S.rect = (o) => (c) => {
    const { x, y, w, h, pad = 10, amp = 3, seed = 5, r = 6, overshoot = 0 } = res(o, c);
    const L = x - pad, T = y - pad, R = x + w + pad, B = y + h + pad;
    const corners = [[L + r, T], [R - r, T], [R, T + r], [R, B - r], [R - r, B], [L + r, B], [L, B - r], [L, T + r], [L + r + overshoot, T]];
    const wb = wobbler(seed);
    const pts = [];
    let acc = 0;
    for (let i = 0; i < corners.length - 1; i++) {
      const a = corners[i], b = corners[i + 1], len = dist(a, b), n = Math.max(2, Math.ceil(len / 12));
      const nx = -(b[1] - a[1]) / (len || 1), ny = (b[0] - a[0]) / (len || 1);
      for (let j = 0; j < n; j++) {
        const u = j / n, d = acc + u * len;
        const off = wb(d / 160 + c.time * 0.2) * amp;
        pts.push([lerp(a[0], b[0], u) + nx * off, lerp(a[1], b[1], u) + ny * off]);
      }
      acc += len;
    }
    pts.push(corners[corners.length - 1]);
    return [pts];
  };

  // Curva suave que pasa por una lista de puntos (Catmull-Rom).
  S.path = (o) => (c) => {
    const { points, tension = 0.5, steps = 18 } = res(o, c);
    if (points.length < 2) return [];
    const P = [points[0], ...points, points[points.length - 1]];
    const pts = [];
    for (let i = 1; i < P.length - 2; i++) {
      for (let j = 0; j < steps; j++) {
        const t = j / steps, t2 = t * t, t3 = t2 * t;
        const f = (a, b, cc, d) => 0.5 * (2 * b + (-a + cc) * t * (tension * 2) + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3);
        pts.push([f(P[i - 1][0], P[i][0], P[i + 1][0], P[i + 2][0]), f(P[i - 1][1], P[i][1], P[i + 1][1], P[i + 2][1])]);
      }
    }
    pts.push(points[points.length - 1]);
    return [pts];
  };

  // Convierte trazos en puntadas (pespunte): tramos de `dash` px separados por `gap` px.
  S.stitch = (shape, dash0 = 16, gap0 = 9) => (c) => {
    const out = [];
    for (const st of shape(c)) {
      // Número entero de puntadas, ajustado a la longitud: el patrón no "baila" al moverse.
      const per = dash0 + gap0, n = Math.max(1, Math.round(strokeLen(st) / per)), k = strokeLen(st) / (n * per);
      const dash = dash0 * k, gap = gap0 * k;
      let cur = [st[0]], d = 0, on = true;
      for (let i = 1; i < st.length; i++) {
        const seg = dist(st[i - 1], st[i]);
        d += seg;
        if (on) cur.push(st[i]);
        if (on && d >= dash) { if (cur.length > 1) out.push(cur); on = false; d = 0; }
        else if (!on && d >= gap) { on = true; d = 0; cur = [st[i]]; }
      }
      if (on && cur.length > 1) out.push(cur);
    }
    return out;
  };

  // Hebra suelta: entra desde un borde y deambula girando (a veces hace bucles), como los hilos
  // de la portada del portfolio. {x, y, angle, len, curl, seed, step}
  S.strand = (o) => (c) => {
    const { x, y, angle, len, curl = 0.05, seed = 1, step = 6, drift = 0.05, keep } = res(o, c);
    const w = wobbler(seed, 5);
    let px = x, py = y, th = angle;
    const pts = [[px, py]];
    for (let s = 0; s < len; s += step) {
      th += w(s / 210 + c.time * drift) * curl;
      // Zona reservada (el nombre): la hebra gira para no cruzarla.
      if (keep) {
        const ex = (px - keep.x) / keep.rx, ey = (py - keep.y) / keep.ry, e = ex * ex + ey * ey;
        if (e < 1.6) {
          const away = Math.atan2(ey, ex);
          let d = away - th; d = Math.atan2(Math.sin(d), Math.cos(d));
          th += d * 0.22 * (1.6 - e);
        }
      }
      px += Math.cos(th) * step; py += Math.sin(th) * step;
      pts.push([px, py]);
    }
    pts.fray = true;
    return [pts];
  };
  // Composición de hebras sueltas alrededor de los bordes de la pantalla (portada).
  S.looseThreads = (opt = {}) => (c) => {
    const { W, H } = c, m = Math.min(W, H), k = opt.scale || 1;
    const portrait = W < H * 0.8;
    const keep = opt.keep || (portrait ? { x: W / 2, y: H * 0.47, rx: W * 0.5, ry: H * 0.17 } : { x: W / 2, y: H * 0.48, rx: W * 0.46, ry: H * 0.2 });
    const list = [
      { x: W * 0.1, y: -10, angle: 1.75, len: m * 0.9 * k, curl: 0.16, seed: 101 },
      { x: -10, y: H * 0.78, angle: -0.5, len: m * 0.55 * k, curl: 0.2, seed: 102 },
      { x: W * 0.86, y: -10, angle: 1.45, len: m * 1.3 * k, curl: 0.13, seed: 103 },
      { x: W + 10, y: H * 0.86, angle: 3.6, len: m * 0.5 * k, curl: 0.18, seed: 104 },
      { x: W * 0.44, y: H + 10, angle: -1.3, len: m * 0.32 * k, curl: 0.22, seed: 105 },
    ];
    return list.flatMap((s) => S.strand({ ...s, keep })(c));
  };
  // Portada: el nombre escrito con hilo + hebras sueltas.
  // Si está cargado assets/logo-glyphs.js, el nombre usa las formas del logo (Artboard-2, en dos líneas).
  // Si no, la letra de una línea de glyphs.js (en vertical, en dos líneas para ganar tamaño).
  S.hero = (opt = {}) => (c) => {
    const { W, H } = c;
    const logo = glyphs().logo2;
    if (logo) {
      const h = Math.min(H * 0.62, (W * 0.86) / logo.w);
      const y = H * 0.48;
      const keep = { x: W / 2, y, rx: (h * logo.w) / 2 + W * 0.04, ry: h / 2 + H * 0.03 };
      return [...S.word('logo2', { x: W / 2, y, h, anchor: 'center' })(c), ...S.looseThreads({ ...opt, keep })(c)];
    }
    let name;
    if (W < H * 0.8) {
      const h = Math.min((W * 0.84) / 2.82, H * 0.2);
      name = [...S.word('marta', { x: W / 2, y: H * 0.42, h, anchor: 'center' })(c), ...S.word('ropero', { x: W / 2 + h * 0.3, y: H * 0.42 + h * 0.78, h, anchor: 'center' })(c)];
    } else {
      name = S.word('name', { x: W / 2, y: H * 0.48, h: Math.min((W * 0.84) / 5.45, H * 0.3), anchor: 'center' })(c);
    }
    return [...name, ...S.looseThreads(opt)(c)];
  };

  S.merge = (...shapes) => (c) => shapes.flatMap((s) => (s ? s(c) : []));
  S.none = () => [];

  /* ---------- Línea de tiempo por scroll ---------- */
  // frames: [{at: px, shape, stagger, reverse}] ordenados. Devuelve {a, b, t, frame}
  function timeline(frames, y) {
    if (y <= frames[0].at) return { a: frames[0].shape, b: null, t: 0, frame: frames[0], i: 0 };
    for (let i = 0; i < frames.length - 1; i++) {
      if (y < frames[i + 1].at) {
        const t = (y - frames[i].at) / Math.max(1, frames[i + 1].at - frames[i].at);
        return { a: frames[i].shape, b: frames[i + 1].shape, t, frame: frames[i + 1], i };
      }
    }
    const last = frames[frames.length - 1];
    return { a: last.shape, b: null, t: 0, frame: last, i: frames.length - 1 };
  }

  /* ---------- El hilo ---------- */
  class Thread {
    constructor(opts = {}) {
      const N = (this.N = opts.count || 1600);
      this.canvas = opts.canvas || Object.assign(document.createElement('canvas'), { className: 'thread-canvas' });
      if (!this.canvas.parentNode) document.body.appendChild(this.canvas);
      this.canvas.setAttribute('aria-hidden', 'true');
      this.ctx = this.canvas.getContext('2d');
      const F = () => new Float32Array(N);
      this.x = F(); this.y = F(); this.vx = F(); this.vy = F(); this.tx = F(); this.ty = F();
      this.brk = new Uint8Array(N);
      this.A = { x: F(), y: F(), b: new Uint8Array(N), f: new Uint8Array(N) };
      this.B = { x: F(), y: F(), b: new Uint8Array(N), f: new Uint8Array(N) };
      this.fray = new Uint8Array(N);
      const r = rng(11);
      this.k = Float32Array.from({ length: N }, () => 0.075 + r() * 0.05);
      this.damp = opts.damp || 0.74;
      this.color = opts.color || '#c3131f';
      this.dark = opts.dark || 'rgba(96, 6, 14, 0.62)';
      this.light = opts.light || 'rgba(255, 150, 140, 0.32)';
      this.shadow = opts.shadow ?? 'rgba(50, 10, 10, 0.16)'; // taste-skill-ignore: el hilo es un objeto físico
      this.widthFn = opts.width || (() => clamp(innerWidth / 230, 3.6, 7.5));
      this.reveal = 1;
      this.revealFrom = 0;
      this.time = 0;
      this.mouse = { x: -1e4, y: -1e4 };
      this.repel = opts.repel ?? 70;
      this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.ready = false;
      this.resize();
      addEventListener('resize', () => this.resize());
      addEventListener('pointermove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; }, { passive: true });
      addEventListener('pointerleave', () => { this.mouse.x = this.mouse.y = -1e4; });
      document.addEventListener('pointerleave', () => { this.mouse.x = this.mouse.y = -1e4; });
    }
    get c() { return { W: innerWidth, H: innerHeight, time: this.time }; }
    resize() {
      const dpr = Math.min(2, devicePixelRatio || 1);
      this.dpr = dpr;
      this.canvas.width = Math.round(innerWidth * dpr);
      this.canvas.height = Math.round(innerHeight * dpr);
    }
    // Fija el objetivo: forma a → forma b con progreso t. opts: {stagger, reverse}
    target(a, b, t = 0, opts = {}) {
      const c = this.c, N = this.N;
      sample(a(c), N, this.A);
      const useB = b && t > 0;
      if (useB) sample(b(c), N, this.B);
      const s = opts.stagger ?? 0.35;
      for (let i = 0; i < N; i++) {
        let u = i / (N - 1);
        if (opts.reverse) u = 1 - u;
        if (opts.fromCenter) u = Math.abs(u - 0.5) * 2;
        const ti = useB ? ease(clamp(t * (1 + s) - s * u)) : 0;
        this.tx[i] = useB ? lerp(this.A.x[i], this.B.x[i], ti) : this.A.x[i];
        this.ty[i] = useB ? lerp(this.A.y[i], this.B.y[i], ti) : this.A.y[i];
        this.brk[i] = useB && ti >= 0.5 ? this.B.b[i] : this.A.b[i];
        this.fray[i] = useB && ti >= 0.5 ? this.B.f[i] : this.A.f[i];
      }
      if (!this.ready) { this.x.set(this.tx); this.y.set(this.ty); this.ready = true; }
    }
    // Coloca todas las partículas en el objetivo sin animación (p. ej. al hacer resize).
    snap() { this.x.set(this.tx); this.y.set(this.ty); this.vx.fill(0); this.vy.fill(0); }
    // Empuje del ratón, suave: fuerza en campana alrededor del cursor (igual para todas las partículas,
    // así el hilo se desplaza en bloque y no tiembla) y peso w de la zona afectada, que luego se alisa.
    _repulsion() {
      const N = this.N, mx = this.mouse.x, my = this.mouse.y, R = this.repel;
      if (!this.fx) { this.fx = new Float32Array(N); this.fy = new Float32Array(N); this.w = new Float32Array(N); }
      const fx = this.fx, fy = this.fy, w = this.w, Rr = R * 1.15, lim = (Rr * 2.6) ** 2;
      let hay = false;
      for (let i = 0; i < N; i++) {
        const dx = this.x[i] - mx, dy = this.y[i] - my, d2 = dx * dx + dy * dy;
        if (d2 < lim && d2 > 0.01) {
          const d = Math.sqrt(d2), g = Math.exp(-(d2 / (Rr * Rr)));
          // intensidad del empuje (sube o baja este número para que el hilo se aparte más o menos);
          // multiplicado por k para que todas las partículas se separen lo mismo
          const f = 0.5 * g * (this.k[i] / 0.1);
          fx[i] = (dx / d) * f; fy[i] = (dy / d) * f; w[i] = Math.exp(-(d2 / (4 * Rr * Rr))); hay = true;
        } else { fx[i] = 0; fy[i] = 0; w[i] = 0; }
      }
      return hay;
    }
    // Alisa la curva en la zona empujada: cada partícula se acerca a la media de sus vecinas
    // (respecto a su sitio en la forma), así el hilo dibuja curvas abiertas en vez de picos.
    _alisar() {
      const N = this.N, w = this.w, X = this.x, Y = this.y, TX = this.tx, TY = this.ty, B = this.brk;
      for (let it = 0; it < 6; it++) {
        for (let i = 1; i < N - 1; i++) {
          const wi = w[i];
          if (wi < 0.01 || B[i - 1] || B[i]) continue;
          const ox = X[i] - TX[i], oy = Y[i] - TY[i];
          const mx = ((X[i - 1] - TX[i - 1]) + (X[i + 1] - TX[i + 1])) / 2, my = ((Y[i - 1] - TY[i - 1]) + (Y[i + 1] - TY[i + 1])) / 2;
          const a = 0.6 * wi;
          X[i] = TX[i] + ox + (mx - ox) * a; Y[i] = TY[i] + oy + (my - oy) * a;
        }
      }
    }
    step() {
      const N = this.N;
      if (this.reduced) { this.snap(); return; }
      const empuje = this.repel > 0 && this._repulsion();
      for (let i = 0; i < N; i++) {
        let ax = (this.tx[i] - this.x[i]) * this.k[i], ay = (this.ty[i] - this.y[i]) * this.k[i];
        if (empuje) { ax += this.fx[i]; ay += this.fy[i]; }
        this.vx[i] = (this.vx[i] + ax) * this.damp;
        this.vy[i] = (this.vy[i] + ay) * this.damp;
        this.x[i] += this.vx[i];
        this.y[i] += this.vy[i];
      }
      if (empuje) this._alisar();
    }
    _path(ctx, dx = 0, dy = 0) {
      const N = this.N, maxLink = 90, lo = Math.floor(this.revealFrom * N), hi = Math.floor(this.reveal * (N - 1));
      ctx.beginPath();
      let pen = false;
      for (let i = lo; i <= hi; i++) {
        const x = this.x[i] + dx, y = this.y[i] + dy;
        if (x < -900) { pen = false; continue; }
        if (!pen) { ctx.moveTo(x, y); pen = true; }
        else ctx.lineTo(x, y);
        if (this.brk[i] || (i < N - 1 && Math.abs(this.x[i + 1] - this.x[i]) + Math.abs(this.y[i + 1] - this.y[i]) > maxLink)) pen = false;
      }
    }
    draw() {
      const ctx = this.ctx, w = this.widthFn(), dpr = this.dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (this.reveal <= this.revealFrom) return;
      if (this.shadow) { this._path(ctx, w * 0.25, w * 0.45); ctx.strokeStyle = this.shadow; ctx.lineWidth = w * 1.05; ctx.stroke(); }
      this._path(ctx); ctx.strokeStyle = this.color; ctx.lineWidth = w; ctx.stroke();
      // Torsión de la cuerda: pequeñas diagonales a lo largo del hilo.
      const N = this.N, gap = w * 0.95, h = w * 0.5, lo = Math.floor(this.revealFrom * N), hi = Math.floor(this.reveal * (N - 1));
      ctx.beginPath();
      let acc = 0;
      for (let i = lo; i < hi; i++) {
        if (this.brk[i]) { acc = 0; continue; }
        const x0 = this.x[i], y0 = this.y[i], x1 = this.x[i + 1], y1 = this.y[i + 1];
        const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
        if (!d || d > 90) continue;
        const ux = dx / d, uy = dy / d;
        let pos = gap - acc;
        while (pos <= d) {
          const cx = x0 + ux * pos, cy = y0 + uy * pos;
          ctx.moveTo(cx - uy * h + ux * h * 0.8, cy + ux * h + uy * h * 0.8);
          ctx.lineTo(cx + uy * h - ux * h * 0.8, cy - ux * h - uy * h * 0.8);
          pos += gap;
        }
        acc = d - (pos - gap);
      }
      ctx.strokeStyle = this.dark; ctx.lineWidth = Math.max(0.8, w * 0.2); ctx.stroke();
      this._path(ctx, -w * 0.12, -w * 0.18); ctx.strokeStyle = this.light; ctx.lineWidth = w * 0.22; ctx.stroke();
      this._fuzz(ctx, w, lo, hi);
      this._frays(ctx, w, lo, hi);
    }
    // Pelusilla: fibras sueltas a lo largo de todo el hilo. Cada partícula tiene sus pelos fijos
    // (semilla por índice), así que no parpadean y viajan con la cuerda.
    _fuzz(ctx, w, lo, hi) {
      if (!this.hair) {
        const r = rng(77), N = this.N;
        this.hair = Array.from({ length: N }, () => (r() < 0.3 ? { side: r() < 0.5 ? -1 : 1, a: (r() - 0.5) * 1.3, l: 0.3 + r() * r() * 1.1, c: (r() - 0.5) * 0.9, dark: r() < 0.35 } : null));
      }
      const X = this.x, Y = this.y;
      const light = new Path2D(), dark = new Path2D();
      for (let i = Math.max(lo, 1); i < hi; i++) {
        const h = this.hair[i];
        if (!h || this.brk[i] || this.brk[i - 1]) continue;
        const tx = X[i + 1] - X[i - 1], ty = Y[i + 1] - Y[i - 1], d = Math.hypot(tx, ty);
        if (!d || d > 120) continue;
        const ux = tx / d, uy = ty / d;
        // dirección: normal hacia un lado, inclinada a lo largo del hilo
        const nx = -uy * h.side, ny = ux * h.side, ca = Math.cos(h.a), sa = Math.sin(h.a);
        const dx = nx * ca - ny * sa, dy = nx * sa + ny * ca;
        const sx = X[i] + nx * w * 0.42, sy = Y[i] + ny * w * 0.42, L = w * h.l;
        const p = h.dark ? dark : light;
        p.moveTo(sx, sy);
        p.quadraticCurveTo(sx + dx * L * 0.55 + ux * h.c * L, sy + dy * L * 0.55 + uy * h.c * L, sx + dx * L, sy + dy * L);
      }
      ctx.lineWidth = Math.max(0.5, w * 0.11);
      ctx.strokeStyle = this.color; ctx.globalAlpha = 0.75; ctx.stroke(light);
      ctx.strokeStyle = this.dark; ctx.globalAlpha = 0.5; ctx.stroke(dark);
      ctx.globalAlpha = 1;
    }
    // Puntas deshilachadas en los extremos de cada tramo de hilo.
    _frays(ctx, w, lo, hi) {
      const X = this.x, Y = this.y, ends = [];
      for (let i = lo; i <= hi; i++) {
        if (!this.fray[i]) continue;
        // dirección: hacia fuera del tramo (vecino del mismo trazo)
        const j = i + 3 <= hi && !this.brk[i] ? i + 3 : i - 3;
        if (j >= lo && j <= hi) ends.push([i, j]);
      }
      ctx.beginPath();
      const spread = [-0.55, -0.22, 0.12, 0.42, 0.7];
      for (const [i, j] of ends) {
        const x = X[i], y = Y[i];
        if (x < -50 || y < -50 || x > innerWidth + 50 || y > innerHeight + 50) continue;
        let dx = x - X[j], dy = y - Y[j];
        const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
        spread.forEach((a, n) => {
          const L = w * (1.3 + ((i + n * 7) % 5) * 0.28);
          const ca = Math.cos(a), sa = Math.sin(a);
          const ux = dx * ca - dy * sa, uy = dx * sa + dy * ca;
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + ux * L * 0.6 - uy * w * 0.3, y + uy * L * 0.6 + ux * w * 0.3, x + ux * L, y + uy * L);
        });
      }
      ctx.strokeStyle = this.color; ctx.lineWidth = Math.max(0.9, w * 0.26); ctx.stroke();
    }
    // Bucle: update(time, dt) debe llamar a target(); después se integra y pinta.
    run(update) {
      let last = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        this.time += this.reduced ? 0 : dt;
        update(this.time, dt);
        this.step();
        this.draw();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    // Animación de escritura (0→1) al cargar.
    write(duration = 2.6, delay = 0.2) {
      if (this.reduced) { this.reveal = 1; return Promise.resolve(); }
      this.reveal = 0;
      return new Promise((done) => {
        const t0 = performance.now() + delay * 1000;
        const tick = (now) => {
          const t = clamp((now - t0) / (duration * 1000));
          this.reveal = t < 1 ? 1 - Math.pow(1 - t, 2.2) : 1;
          t < 1 ? requestAnimationFrame(tick) : done();
        };
        requestAnimationFrame(tick);
      });
    }
  }

  // Velocidad de scroll suavizada (px/frame), útil para que el hilo "vibre" al hacer scroll.
  function scrollVelocity() {
    let lastY = scrollY, v = 0;
    return () => { const y = scrollY; v = lerp(v, y - lastY, 0.2); lastY = y; return v; };
  }

  window.HILO = { Thread, S, timeline, clamp, lerp, ease, rng, wobbler, scrollVelocity };
})();
