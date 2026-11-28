/* Pie de página común a toda la web.
   Uso en cada página:  <footer class="pie" id="contacto"></footer>
   y cargar antes: assets/thread.js y assets/logo-glyphs.js (y assets/pie.css en el <head>).
   El logo «Marta Ropero» se escribe con un hilo blanco cuando el pie aparece en pantalla;
   como es el mismo motor de hilo de la web, se mueve con muelles y se aparta del ratón. */
(function () {
  const pie = document.getElementById('contacto') || document.body.appendChild(Object.assign(document.createElement('footer'), { id: 'contacto' }));
  pie.classList.add('pie');
  const base = document.currentScript.src.replace(/pie\.js.*$/, '');  // ruta de la carpeta assets/
  pie.innerHTML = `
    <h2 class="sr-only">Marta Ropero</h2>
    <div class="pie-logo" id="pie-logo" aria-hidden="true"></div>
    <ul>
      <li><a href="mailto:martaroperoortiz@gmail.com"><img src="${base}oro/img/pictograma_email.svg" alt="" width="56" height="56"><span>martaroperoortiz@gmail.com</span></a></li>
      <li><a href="https://www.instagram.com/estaesmarta/" target="_blank" rel="noopener"><img src="${base}oro/img/pictograma_instagram.svg" alt="" width="56" height="56"><span>@estaesmarta</span></a></li>
    </ul>`;

  const { Thread, S, clamp } = window.HILO;
  const caja = document.getElementById('pie-logo');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let boxH = 300;
  const hilo = new Thread({
    count: 2200,
    color: '#ffffff',
    dark: 'rgba(120, 30, 30, 0.45)',     // torsión
    light: 'rgba(255, 255, 255, 0.7)',  // brillo
    shadow: 'rgba(60, 0, 0, 0.28)',
    repel: 60,
    damp: 0.68,   // algo más amortiguado: movimientos más tranquilos
    width: () => clamp(boxH / (innerWidth < 700 ? 78 : 60), 1.8, 6),   // grosor según el tamaño del logo
  });
  hilo.reveal = 0;   // invisible hasta que el pie entra en pantalla

  // Forma: el logo dentro del hueco .pie-logo (una línea, o dos en móvil)
  const forma = (c) => {
    const r = caja.getBoundingClientRect();
    boxH = r.height;
    const key = r.width / r.height < 2.5 ? 'logo2' : 'logo3';
    const h = Math.min(r.height, r.width / window.GLYPHS[key].w);
    // ondulación muy suave y lenta
    return S.word(key, { x: r.left + r.width / 2, y: r.top + r.height / 2, h, anchor: 'center', wobble: 0.22, wobSpeed: 0.3 })(c);
  };

  // Al hacer scroll el logo se desplaza con la página de forma rígida (sin rebotar arriba y abajo):
  // se mueven todas las partículas lo mismo que se ha movido el pie.
  let ultimo = null;
  const seguirScroll = () => {
    const r = caja.getBoundingClientRect();
    if (ultimo) {
      const dx = r.left - ultimo.left, dy = r.top - ultimo.top;
      if (dx || dy) for (let i = 0; i < hilo.N; i++) { hilo.x[i] += dx; hilo.y[i] += dy; }
    }
    ultimo = r;
  };

  new IntersectionObserver((entries, io) => {
    if (!entries[0].isIntersecting) return;
    hilo.target(forma, null, 0);
    hilo.snap();
    hilo.write(reduced ? 0 : 3.4, 0.2);   // se va escribiendo, de izquierda a derecha
    io.disconnect();
  }, { threshold: 0.35 }).observe(caja);

  hilo.run(() => { seguirScroll(); hilo.target(forma, null, 0); });
})();
