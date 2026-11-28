/* Hilo vivo: dibuja una foto de hilo (PNG sin fondo) en un <canvas> con un movimiento leve y ondulante.
   Uso: <canvas class="hilo-vivo" data-src="ruta.png" data-amp="5" data-velocidad="0.3" data-modo="curvas"></canvas>
   - data-amp: cuántos píxeles se mueve como máximo (pequeño = sutil)
   - data-velocidad: lo rápido que ondula (0.3 = lento)
   - data-modo: "curvas" (se deforma un poco en las dos direcciones, para ovillos)
                "ondas"  (solo sube y baja como una onda a lo largo, para un hilo recto)
   Solo se anima mientras se ve en pantalla. */
(function () {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;

  function iniciar(cv) {
    const img = new Image();
    img.decoding = 'async';
    img.src = cv.dataset.src;
    const amp = +cv.dataset.amp || 5, vel = +cv.dataset.velocidad || 0.3, modo = cv.dataset.modo || 'curvas';
    const ctx = cv.getContext('2d');
    const tmp = document.createElement('canvas'), tctx = tmp.getContext('2d');
    let visible = false, dpr = 1;

    function medir() {
      dpr = Math.min(2, devicePixelRatio || 1);
      const r = cv.getBoundingClientRect();
      cv.width = tmp.width = Math.max(1, Math.round(r.width * dpr));
      cv.height = tmp.height = Math.max(1, Math.round(r.height * dpr));
      dibujar(performance.now() / 1000 * vel);
    }

    function dibujar(t) {
      if (!img.complete || !img.naturalWidth) return;
      const cw = cv.width, ch = cv.height, A = amp * dpr, m = Math.ceil(A) + 1, s = Math.max(2, Math.round(2 * dpr));
      const iw = img.naturalWidth, ih = img.naturalHeight;
      const dw = cw - 2 * m, dh = ch - 2 * m;   // la foto se dibuja con un margen para que el movimiento no se corte
      tctx.clearRect(0, 0, cw, ch);
      if (modo === 'curvas') {
        // 1.ª pasada: filas desplazadas a los lados
        for (let y = 0; y < dh; y += s) {
          const v = y / dh;
          const dx = A * (0.6 * Math.sin(TAU * (v * 1.2) + t * 2.1) + 0.4 * Math.sin(TAU * (v * 2.6) - t * 1.3));
          tctx.drawImage(img, 0, v * ih, iw, (s / dh) * ih + 1, m + dx, m + y, dw, s + 1);
        }
      } else {
        tctx.drawImage(img, m, m, dw, dh);
      }
      // 2.ª pasada: columnas desplazadas arriba y abajo
      ctx.clearRect(0, 0, cw, ch);
      const frec = modo === 'ondas' ? 1.6 : 1.1;
      for (let x = 0; x < cw; x += s) {
        const u = x / cw;
        const dy = A * (0.65 * Math.sin(TAU * (u * frec) + t * 1.7) + 0.35 * Math.sin(TAU * (u * frec * 2.1) - t * 1.1));
        ctx.drawImage(tmp, x, 0, s + 1, ch, x, dy, s + 1, ch);
      }
    }

    img.onload = medir;
    addEventListener('resize', medir);
    new IntersectionObserver((e) => { visible = e[0].isIntersecting; }, { rootMargin: '100px' }).observe(cv);
    const bucle = (now) => {
      if (visible && !reduced) dibujar((now / 1000) * vel);
      requestAnimationFrame(bucle);
    };
    requestAnimationFrame(bucle);
  }

  document.querySelectorAll('canvas.hilo-vivo').forEach(iniciar);
})();
