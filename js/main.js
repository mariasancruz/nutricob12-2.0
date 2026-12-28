/* ============================================================
   main.js · interfaz: menú, cabecera, pestañas y copiar correo.
   No contiene nada de 3D, así que funciona aunque WebGL falle.
   ============================================================ */
(function () {
  'use strict';

  /* 1. Cabecera: se vuelve opaca al bajar ------------------------- */
  const cabecera = document.querySelector('.cabecera');
  const actualizar = () => cabecera.classList.toggle('solida', scrollY > 40);
  addEventListener('scroll', actualizar, { passive: true });
  actualizar();

  /* 2. Menú móvil -------------------------------------------------- */
  const boton = document.querySelector('.menu-boton');
  const menu = document.getElementById('menu');
  function abrirMenu(abrir) {
    menu.classList.toggle('abierto', abrir);
    boton.setAttribute('aria-expanded', abrir);
    boton.textContent = abrir ? 'Cerrar' : 'Menú';
  }
  boton.addEventListener('click', () => abrirMenu(!menu.classList.contains('abierto')));
  menu.addEventListener('click', e => { if (e.target.tagName === 'A') abrirMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') abrirMenu(false); });

  /* 3. Pestañas del visor de proteínas ----------------------------- */
  // Texto de cada ficha: edítalo aquí
  const FICHAS = {
    vicilina: 'Globulina 7S de reserva del guisante. Es un trímero: tres subunidades que se ensamblan juntas.',
    convicilina: 'Globulina del guisante emparentada con la vicilina (también 7S), con una región inicial más larga y muy cargada.',
    prolegumina: 'Precursora de la legumina (globulina 11S) del guisante. Estructura cristalográfica PDB 3KSC.'
  };
  const ficha = document.getElementById('ficha');
  const pestanas = document.querySelectorAll('[data-proteina]');
  ficha.textContent = FICHAS.vicilina;
  pestanas.forEach(p => p.addEventListener('click', () => {
    pestanas.forEach(o => o.setAttribute('aria-pressed', o === p));
    ficha.textContent = FICHAS[p.dataset.proteina];
    window.NC12?.visor?.mostrar(p.dataset.proteina);
  }));
  document.getElementById('por-cadena').addEventListener('change', e => {
    window.NC12?.visor?.cadenas(e.target.checked);
  });

  /* 4. Copiar el correo -------------------------------------------- */
  const estado = document.getElementById('estado-copia');
  document.getElementById('copiar').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('nutricob01@outlook.com');
      estado.textContent = 'Correo copiado.';
    } catch (e) {
      estado.textContent = 'No se ha podido copiar. Selecciona el correo y cópialo a mano.';
    }
  });
})();
