/* =====================================================================
   Comportamiento común de las páginas de proyecto (necesita thread.js antes).
   - hilo rojo vivo bajo la barra
   - reproductores con miniatura + play de hilo
   - aparición fluida de imágenes al bajar (.aparece)
   - carrusel tipo Instagram con flechas de hilo rojo (.carrusel-ig)
   - cintas en bucle (.cinta-pista[data-fotos])
   ===================================================================== */
window.PROYECTO = (function () {
  const { Thread, S, clamp, scrollVelocity } = HILO;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tareas = [];   // funciones que se ejecutan en cada fotograma

  /* ---------- Hilo rojo vivo bajo la barra ---------- */
  const thread = new Thread({ count: 900, color: '#BB080B', repel: 50, damp: 0.6 });
  const vel = scrollVelocity();
  let v = 0, barY = 84;
  const medirBarra = () => { barY = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--barra')); };
  medirBarra(); addEventListener('resize', medirBarra);
  const barLine = (c) => S.line({ x1: -30, y1: barY, x2: c.W + 30, y2: barY, amp: 1.5 + Math.min(3, Math.abs(v) * 0.08), seed: 2, speed: 0.3, freq: 0.7 })(c);
  thread.write(1.6, 0.1);

  /* ---------- Flecha dibujada como un hilo rojo (misma textura que los recuadros) ---------- */
  const FLECHA = `<svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M40.5 9.5C34 17 27.5 23.5 21.8 31.6c5.8 7.6 12.4 14.6 19.2 22.6" fill="none" stroke="#320A0A" stroke-opacity=".16" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" transform="translate(1.2 1.6)"/>
    <path d="M40.5 9.5C34 17 27.5 23.5 21.8 31.6c5.8 7.6 12.4 14.6 19.2 22.6" fill="none" stroke="#BB080B" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M40.5 9.5C34 17 27.5 23.5 21.8 31.6c5.8 7.6 12.4 14.6 19.2 22.6" fill="none" stroke="#6E0306" stroke-opacity=".62" stroke-width="6.5" stroke-dasharray="1.6 4.2" stroke-linecap="round"/>
    <path d="M40.5 9.5C34 17 27.5 23.5 21.8 31.6c5.8 7.6 12.4 14.6 19.2 22.6" fill="none" stroke="#FF8A80" stroke-opacity=".32" stroke-width="1.4" stroke-linecap="round" transform="translate(-1 -1.2)"/>
    <path d="M41 54.2c2.4 1.6 4.6 1.4 6.8-.4" fill="none" stroke="#BB080B" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M40.5 9.5c1.8-2.2 4.2-2.8 6.4-1.6" fill="none" stroke="#BB080B" stroke-width="1.2" stroke-linecap="round"/>
  </svg>`;
  const flecha = (clase, etiqueta) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'flecha-hilo ' + clase; b.setAttribute('aria-label', etiqueta);
    b.innerHTML = FLECHA;
    return b;
  };

  /* ---------- Reproductores: al pulsar el play se activan los controles ---------- */
  document.querySelectorAll('.video').forEach((box) => {
    const vid = box.querySelector('video');
    const play = box.querySelector('.play');
    if (!vid || !play) return;
    play.addEventListener('click', () => { box.classList.add('playing'); vid.controls = true; vid.play(); });
    vid.addEventListener('play', () => document.querySelectorAll('.video video').forEach((o) => { if (o !== vid) o.pause(); }));
  });

  /* ---------- Aparición fluida al bajar: cada imagen se funde y sube según el scroll ---------- */
  const aparecen = [...document.querySelectorAll('.aparece')];
  tareas.push(() => {
    const H = innerHeight;
    aparecen.forEach((el) => {
      const retraso = (parseFloat(el.dataset.retraso) || 0) * H;
      const p = reduced ? 1 : clamp((H * 0.98 - retraso - el.getBoundingClientRect().top) / (H * 0.42));
      const e = 1 - Math.pow(1 - p, 2.2);
      el.style.opacity = e.toFixed(3);
      el.style.transform = `translateY(${((1 - e) * 56).toFixed(1)}px) scale(${(0.965 + 0.035 * e).toFixed(4)})`;
    });
  });

  /* ---------- Carrusel tipo Instagram (deslizar o flechas) ---------- */
  document.querySelectorAll('.carrusel-ig').forEach((car) => {
    const pista = car.querySelector('.ig-pista');
    const fotos = [...pista.children];
    const ant = flecha('ant', 'Foto anterior'), sig = flecha('sig', 'Foto siguiente');
    car.append(ant, sig);
    const puntos = document.createElement('div');
    puntos.className = 'ig-puntos';
    puntos.innerHTML = fotos.map((_, i) => `<button type="button" aria-label="Ver la foto ${i + 1} de ${fotos.length}"></button>`).join('');
    car.append(puntos);
    const botones = [...puntos.children];
    // paso = ancho de una foto + la separación (así nunca asoma un trocito de la siguiente)
    const paso = () => Math.max(1, fotos.length > 1 ? fotos[1].offsetLeft - fotos[0].offsetLeft : pista.clientWidth);
    const actual = () => Math.round(pista.scrollLeft / paso());
    const ir = (i) => pista.scrollTo({ left: clamp(i, 0, fotos.length - 1) * paso() });
    const pintar = () => {
      const i = actual();
      botones.forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
      ant.disabled = i <= 0; sig.disabled = i >= fotos.length - 1;
      // carga la foto siguiente antes de llegar a ella
      [i, i + 1, i + 2].forEach((k) => { const im = fotos[k]; if (im && im.dataset.src && !im.src) im.src = im.dataset.src; });
    };
    ant.addEventListener('click', () => ir(actual() - 1));
    sig.addEventListener('click', () => ir(actual() + 1));
    botones.forEach((b, k) => b.addEventListener('click', () => ir(k)));
    pista.addEventListener('scroll', pintar, { passive: true });
    pista.tabIndex = 0;
    pista.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); ir(actual() + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); ir(actual() - 1); }
    });
    // con ratón también se puede arrastrar como en el móvil
    let x0 = null, s0 = 0;
    pista.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; x0 = e.clientX; s0 = pista.scrollLeft; pista.style.scrollSnapType = 'none'; pista.style.scrollBehavior = 'auto'; });
    addEventListener('pointermove', (e) => { if (x0 === null) return; pista.scrollLeft = s0 - (e.clientX - x0); });
    addEventListener('pointerup', (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      pista.style.scrollSnapType = ''; pista.style.scrollBehavior = '';
      const base = Math.round(s0 / paso());
      ir(Math.abs(dx) > 50 ? base - Math.sign(dx) : base);
    });
    pintar();
  });

  /* ---------- Cintas en bucle: las fotos se repiten para que no haya cortes ---------- */
  document.querySelectorAll('.cinta-pista[data-fotos]').forEach((pista) => {
    const fotos = JSON.parse(pista.dataset.fotos);
    const html = (ocultas) => fotos.map(([src, alt]) => `<img src="${src}" alt="${ocultas ? '' : alt}"${ocultas ? ' aria-hidden="true"' : ''} loading="lazy" decoding="async">`).join('');
    pista.innerHTML = html(false) + html(true) + html(true) + html(true);
  });

  thread.run(() => { v = vel(); thread.target(barLine, null, 0); tareas.forEach((t) => t()); });
  return { reduced, clamp, flecha, tareas };
})();
