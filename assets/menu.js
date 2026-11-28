/* =====================================================================
   Menú de hamburguesa para el MÓVIL (hasta 699 px de ancho).
   En ordenador y tablet la barra sigue igual (Proyectos · Sobre mí · Contacto).
   En el móvil esos tres enlaces se esconden y aparece un botón de tres rayas:
   al pulsarlo se despliega un panel bajo la barra con los enlaces en grande.
   Se cierra al elegir un enlace, al tocar fuera, con la tecla Esc o al hacer scroll.
   Uso: <script src="assets/menu.js"></script> justo después de </header>.
   ===================================================================== */
(function () {
  const bar = document.querySelector('.bar');
  const nav = bar && bar.querySelector('nav');
  if (!nav) return;

  const css = `
  .menu-boton { display: none; }
  @media (max-width: 699px) {
    .menu-boton { display: grid; place-items: center; width: 44px; height: 44px; margin-right: -10px; padding: 0; border: 0; background: transparent; cursor: pointer; }
    .menu-boton span { grid-area: 1 / 1; display: block; width: 26px; height: 2.5px; border-radius: 2px; background: #191919;
      transition: transform .35s cubic-bezier(.2,.8,.2,1), opacity .2s ease, background .2s ease; }
    .menu-boton span:nth-child(1) { transform: translateY(-8px); }
    .menu-boton span:nth-child(3) { transform: translateY(8px); }
    .bar.menu-abierto .menu-boton span { background: #BB080B; }
    .bar.menu-abierto .menu-boton span:nth-child(1) { transform: rotate(45deg); }
    .bar.menu-abierto .menu-boton span:nth-child(2) { opacity: 0; }
    .bar.menu-abierto .menu-boton span:nth-child(3) { transform: rotate(-45deg); }
    /* panel desplegable bajo la barra (el hilo rojo sigue pasando por encima) */
    .bar .wrap nav { position: fixed; left: 0; right: 0; top: calc(var(--barra, 60px) + 5px); z-index: 17;
      display: flex; flex-direction: column; gap: 0; padding: 8px var(--gutter, 16px) 22px; background: #fff;
      box-shadow: 0 18px 30px rgba(0, 0, 0, .08); opacity: 0; visibility: hidden; transform: translateY(-14px);
      transition: opacity .3s ease, transform .35s cubic-bezier(.2,.8,.2,1), visibility 0s linear .35s; }
    .bar.menu-abierto .wrap nav { opacity: 1; visibility: visible; transform: none; transition: opacity .3s ease, transform .35s cubic-bezier(.2,.8,.2,1), visibility 0s; }
    .bar .wrap nav a { font-family: "Inter", "Helvetica Neue", Helvetica, Arial, sans-serif; font-size: 22px; font-weight: 600; color: #191919;
      padding: 16px 0; border-bottom: 1px solid #ece9e4; text-decoration: none; }
    .bar .wrap nav a:last-child { border-bottom: 0; }
    .bar .wrap nav a:hover, .bar .wrap nav a[aria-current="true"] { color: #BB080B; }
  }
  @media (max-width: 699px) and (prefers-reduced-motion: reduce) {
    .menu-boton span, .bar .wrap nav { transition: none !important; }
  }`;
  const estilo = document.createElement('style');
  estilo.textContent = css;
  document.head.appendChild(estilo);

  nav.id = nav.id || 'menu-principal';
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'menu-boton';
  boton.setAttribute('aria-controls', nav.id);
  boton.setAttribute('aria-expanded', 'false');
  boton.setAttribute('aria-label', 'Abrir el menú');
  boton.innerHTML = '<span></span><span></span><span></span>';
  nav.parentNode.insertBefore(boton, nav);

  let yAbierto = 0;
  const abierto = () => bar.classList.contains('menu-abierto');
  function poner(abrir) {
    bar.classList.toggle('menu-abierto', abrir);
    boton.setAttribute('aria-expanded', String(abrir));
    boton.setAttribute('aria-label', abrir ? 'Cerrar el menú' : 'Abrir el menú');
    if (abrir) yAbierto = scrollY;
  }
  boton.addEventListener('click', () => poner(!abierto()));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) poner(false); });
  document.addEventListener('click', (e) => { if (abierto() && !bar.contains(e.target)) poner(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && abierto()) { poner(false); boton.focus(); } });
  addEventListener('scroll', () => { if (abierto() && Math.abs(scrollY - yAbierto) > 60) poner(false); }, { passive: true });
  addEventListener('resize', () => { if (innerWidth > 699 && abierto()) poner(false); });
})();
