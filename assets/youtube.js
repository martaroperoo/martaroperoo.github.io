/* Reproductor de YouTube con miniatura propia y vista previa al estilo de YouTube.
   Uso: <div class="yt" data-yt="ID_DEL_VIDEO" data-titulo="Título del vídeo en YouTube"> <img miniatura> <button class="play">…</button> </div>
   - Encima de la miniatura se ve, como en los vídeos de YouTube incrustados, el título arriba
     y el botón «Ver en YouTube» con el logo abajo (los dos llevan al vídeo en YouTube, en otra pestaña).
   - Al pulsar el play se carga el reproductor de YouTube (play, pausa, volumen, calidad, pantalla completa)
     y empieza solo. Así la página no descarga nada de YouTube hasta que alguien quiere ver el vídeo.
   - Abriendo el HTML con doble clic (file://) YouTube no deja incrustar vídeos: el play abre YouTube. */
(function () {
  const css = `
    .yt-cabecera { position: absolute; left: 0; right: 0; top: 0; z-index: 2; display: flex; align-items: center; gap: 12px;
      padding: 18px 22px 40px; background: linear-gradient(rgba(0,0,0,.62), rgba(0,0,0,0)); text-decoration: none; color: #fff; }
    .yt-cabecera span { font: 500 clamp(14px, 1.45vw, 20px)/1.3 "Roboto", "Inter", Arial, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 0 2px rgba(0,0,0,.5); }
    .yt-cabecera:hover span { text-decoration: underline; }
    .yt-ver { position: absolute; left: 22px; bottom: 22px; z-index: 2; display: flex; align-items: center; gap: 8px;
      padding: 10px 14px 10px 16px; border-radius: 6px; background: rgba(23,23,23,.82); color: #fff; text-decoration: none;
      font: 500 15px/1 "Roboto", "Inter", Arial, sans-serif; transition: background .2s; }
    .yt-ver:hover { background: rgba(23,23,23,.95); }
    .yt-ver svg { height: 20px; width: auto; display: block; }
    .yt.playing .yt-cabecera, .yt.playing .yt-ver { display: none; }
    @media (max-width: 699px) {
      .yt-cabecera { padding: 10px 12px 26px; }
      .yt-ver { left: 10px; bottom: 10px; padding: 7px 10px; font-size: 12px; gap: 6px; }
      .yt-ver svg { height: 15px; }
    }`;
  const estilo = document.createElement('style'); estilo.textContent = css; document.head.appendChild(estilo);

  // logo de YouTube: botón rojo con el triángulo blanco + la palabra «YouTube»
  const logo = `<svg viewBox="0 0 96 20" aria-hidden="true">
      <rect x="0" y="0" width="28.5" height="20" rx="5.5" fill="#FF0000"/>
      <path d="M11.4 5.7 19 10l-7.6 4.3z" fill="#fff"/>
      <text x="31.5" y="15.6" fill="#fff" font-family="Roboto, Arial, sans-serif" font-weight="700" font-size="16" letter-spacing="-0.6">YouTube</text>
    </svg>`;

  document.querySelectorAll('.yt[data-yt]').forEach((box) => {
    const id = box.dataset.yt;
    const enlace = 'https://www.youtube.com/watch?v=' + id;
    const titulo = box.dataset.titulo || 'Vídeo de YouTube';

    const cab = document.createElement('a');
    cab.className = 'yt-cabecera'; cab.href = enlace; cab.target = '_blank'; cab.rel = 'noopener';
    cab.innerHTML = '<span></span>'; cab.firstChild.textContent = titulo;
    const ver = document.createElement('a');
    ver.className = 'yt-ver'; ver.href = enlace; ver.target = '_blank'; ver.rel = 'noopener';
    ver.setAttribute('aria-label', 'Ver «' + titulo + '» en YouTube');
    ver.innerHTML = '<span>Ver en</span>' + logo;
    box.append(cab, ver);

    box.querySelector('.play').addEventListener('click', () => {
      // Abierto con doble clic (file://) YouTube bloquea su reproductor (error 153): se reproduce la copia local
      // del vídeo dentro de la página. Publicada en internet (o con el .bat) se usa el código de insertar de YouTube.
      if (location.protocol === 'file:') {
        if (!box.dataset.local) { window.open(enlace, '_blank', 'noopener'); return; }
        const v = document.createElement('video');
        v.src = box.dataset.local; v.controls = true; v.autoplay = true; v.playsInline = true;
        v.style.objectFit = 'contain'; v.style.background = '#000';
        box.appendChild(v);
        box.classList.add('playing');
        v.play().catch(() => {});
        return;
      }
      const f = document.createElement('iframe');
      f.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1';
      f.title = titulo;
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
      f.allowFullscreen = true;
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      box.appendChild(f);
      box.classList.add('playing');
      f.focus();
    });
  });
})();
