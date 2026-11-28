/* =====================================================================
   Paso de página sencillo y fluido para las FLECHAS (y el teclado) de los libros
   hechos con StPageFlip (manual de ESCAPE, fotolibro de Reglacer).
   Arrastrar la esquina sigue usando la animación de StPageFlip; con las flechas
   la hoja gira limpia sobre el lomo, sin la curva ni las sombras marcadas.
   Uso:  const paso = pasoPagina(flip, elementoDelLibro);  paso.siguiente();  paso.anterior();
   ===================================================================== */
(function () {
  const css = `
  .paso-capa { position: absolute; z-index: 60; pointer-events: none; perspective: 2600px; }
  .paso-bajo, .paso-hoja { position: absolute; top: 0; height: 100%; }
  .paso-hoja { transform-style: preserve-3d; will-change: transform; }
  .paso-cara { position: absolute; inset: 0; backface-visibility: hidden; -webkit-backface-visibility: hidden; overflow: hidden; }
  .paso-cara.dorso { transform: rotateY(180deg); }
  .paso-cara > .pagina { position: absolute !important; inset: 0; width: 100% !important; height: 100% !important; display: block !important; transform: none !important; visibility: visible !important; }
  .paso-cara.vacia { background: transparent; }
  .paso-cara.papel { background: #fbfaf7; }
  /* sombra muy suave que aparece a mitad del giro y se va */
  .paso-cara::after { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: 0;
    background: linear-gradient(to right, rgba(0,0,0,.16), rgba(0,0,0,.04) 40%, transparent 70%);
    animation: paso-sombra var(--paso-dur) ease-in-out forwards; }
  .paso-cara.dorso::after { background: linear-gradient(to left, rgba(0,0,0,.16), rgba(0,0,0,.04) 40%, transparent 70%); }
  @keyframes paso-sombra { 50% { opacity: 1; } 100% { opacity: 0; } }`;
  let estilo = null;

  window.pasoPagina = function (flip, libro, { duracion = 620 } = {}) {
    if (!estilo) { estilo = document.createElement('style'); estilo.textContent = css; document.head.appendChild(estilo); }
    const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const paginas = [...libro.querySelectorAll('.pagina')];
    const col = () => flip.getPageCollection();
    let ocupado = false;

    // qué página se ve a cada lado en un pliego
    function lados(s) {
      const sp = col().getSpread()[s];
      if (!sp) return null;
      if (flip.getOrientation() !== 'landscape') return { der: sp[0], una: true };
      if (sp.length === 2) return { izq: sp[0], der: sp[1] };
      return sp[0] === paginas.length - 1 ? { izq: sp[0], der: null } : { izq: null, der: sp[0] };
    }

    // copia de una página para la hoja que gira (con su estilo de papel / tapa)
    function cara(i, lado, dorso) {
      const d = document.createElement('div');
      d.className = 'paso-cara' + (dorso ? ' dorso' : '');
      if (i === null || i === undefined) { d.classList.add(dorso ? 'papel' : 'vacia'); return d; }
      const orig = paginas[i];
      const p = orig.cloneNode(true);
      p.removeAttribute('style');
      p.className = 'pagina ' + (lado === 'izq' ? '--left' : '--right') + (orig.dataset.density === 'hard' ? ' --hard' : ' --soft');
      const im = p.querySelector('img'), imo = orig.querySelector('img');
      if (im && imo) { im.removeAttribute('loading'); im.src = imo.getAttribute('src') || imo.dataset.src; }
      d.appendChild(p);
      return d;
    }

    function pasar(dir) {
      if (ocupado || flip.getState() !== 'read') return;
      const s = col().getCurrentSpreadIndex(), t = s + dir;
      const a = lados(s), b = lados(t);
      if (!a || !b) return;
      const destino = b.izq ?? b.der;
      if (reducido) { flip.turnToPage(destino); return; }

      const bloque = libro.querySelector('.stf__block');
      const r = flip.getBoundsRect();
      const pw = r.pageWidth, h = r.height;
      const capa = document.createElement('div');
      capa.className = 'paso-capa';
      capa.style.setProperty('--paso-dur', duracion + 'ms');
      capa.style.perspective = Math.round(pw * 7) + 'px';   // perspectiva lejana: la hoja gira plana, sin crecer hacia la pantalla
      const ocultas = [];
      const ocultar = (i) => { if (i !== null && i !== undefined) { paginas[i].style.visibility = 'hidden'; ocultas.push(i); } };
      const bajo = document.createElement('div'); bajo.className = 'paso-bajo';
      const hoja = document.createElement('div'); hoja.className = 'paso-hoja';
      let giro;

      if (a.una) {                       // una sola página (móvil): la hoja se levanta hacia la izquierda
        const x = r.left + pw;           // StPageFlip coloca la página visible en la mitad derecha de su rectángulo
        Object.assign(capa.style, { left: x + 'px', top: r.top + 'px', width: pw + 'px', height: h + 'px' });
        Object.assign(bajo.style, { left: 0, width: pw + 'px' });
        Object.assign(hoja.style, { left: 0, width: pw + 'px', transformOrigin: '0 50%' });
        if (dir > 0) {
          bajo.appendChild(cara(b.der, 'der')); hoja.append(cara(a.der, 'der'), cara(null, 'izq', true));
          ocultar(a.der); giro = ['rotateY(0deg)', 'rotateY(-180deg)'];
        } else {
          bajo.appendChild(cara(a.der, 'der')); hoja.append(cara(b.der, 'der'), cara(null, 'izq', true));
          ocultar(a.der); giro = ['rotateY(-180deg)', 'rotateY(0deg)'];
        }
      } else {
        Object.assign(capa.style, { left: r.left + 'px', top: r.top + 'px', width: 2 * pw + 'px', height: h + 'px' });
        if (dir > 0) {                   // hacia delante: gira la página derecha sobre el lomo
          Object.assign(bajo.style, { left: pw + 'px', width: pw + 'px' });
          bajo.appendChild(cara(b.der, 'der'));
          Object.assign(hoja.style, { left: pw + 'px', width: pw + 'px', transformOrigin: '0 50%' });
          hoja.append(cara(a.der, 'der'), cara(b.izq, 'izq', true));
          ocultar(a.der); giro = ['rotateY(0deg)', 'rotateY(-180deg)'];
        } else {                         // hacia atrás: gira la página izquierda
          Object.assign(bajo.style, { left: 0, width: pw + 'px' });
          bajo.appendChild(cara(b.izq, 'izq'));
          Object.assign(hoja.style, { left: 0, width: pw + 'px', transformOrigin: '100% 50%' });
          hoja.append(cara(a.izq, 'izq'), cara(b.der, 'der', true));
          ocultar(a.izq); giro = ['rotateY(0deg)', 'rotateY(180deg)'];
        }
      }
      capa.append(bajo, hoja);
      bloque.appendChild(capa);
      ocupado = true;
      const anim = hoja.animate([{ transform: giro[0] }, { transform: giro[1] }], { duration: duracion, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' });
      const fin = () => {
        flip.turnToPage(destino);
        ocultas.forEach((i) => { paginas[i].style.visibility = ''; });
        capa.remove();
        ocupado = false;
      };
      anim.onfinish = fin;
      anim.oncancel = fin;
    }

    return { siguiente: () => pasar(1), anterior: () => pasar(-1) };
  };
})();
