/* ============================================================
   scenes.js · las tres escenas animadas.
   A) Portada: la B12 se monta y gira.
   B) Ciencia: la animación avanza con el scroll (4 pasos).
   C) Visor: las tres proteínas, una cada vez.
   ============================================================ */
(function () {
  'use strict';
  const NC12 = window.NC12;
  const menosMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Si el navegador no puede dibujar 3D, la web sigue funcionando sin los lienzos */
  function sinWebGL() { document.documentElement.classList.add('sin-3d'); }
  if (!window.THREE || !NC12) { sinWebGL(); return; }

  /* ---------- Utilidades comunes ---------- */

  // Número entre 0 y 1 con arranque y frenada suaves, cuando x va de a hasta b
  function tramo(x, a, b) {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }
  const mezcla = (a, b, t) => a + (b - a) * t;

  /* Crea renderizador, cámara y luces sobre un <canvas>.
     alDibujar(tiempo, delta) solo se llama mientras el lienzo está en pantalla. */
  function crearEscena(lienzo, alDibujar) {
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true }); }
    catch (e) { sinWebGL(); return null; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

    const escena = new THREE.Scene();
    const camara = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camara.position.z = 4;
    const principal = new THREE.DirectionalLight(0xffffff, 2.2);
    principal.position.set(2, 3, 4);
    const contra = new THREE.DirectionalLight(0xff8fb0, 1.2);
    contra.position.set(-3, -1, -2);
    escena.add(new THREE.HemisphereLight(0xffffff, 0x553344, 1.6), principal, contra);

    const api = { escena, camara, ancho: 1, alto: 1, alRedimensionar: null };

    // Ajusta la resolución cuando cambia el tamaño del lienzo
    function redimensionar() {
      const w = lienzo.clientWidth, h = lienzo.clientHeight;
      if (!w || !h) return;
      api.ancho = w; api.alto = h;
      renderer.setSize(w, h, false);
      camara.aspect = w / h;
      // en lienzos estrechos se aleja la cámara para que el modelo quepa
      camara.position.z = 4 / Math.min(1, camara.aspect * 1.05);
      camara.updateProjectionMatrix();
      if (api.alRedimensionar) api.alRedimensionar();
    }
    new ResizeObserver(redimensionar).observe(lienzo);
    redimensionar();

    // Bucle de animación: se detiene cuando el lienzo no se ve (ahorra batería)
    let visible = false, anterior = 0, id = 0;
    function cuadro(ms) {
      const delta = Math.min(0.05, (ms - anterior) / 1000);
      anterior = ms;
      alDibujar(ms / 1000, delta, api);
      renderer.render(escena, camara);
      if (visible) id = requestAnimationFrame(cuadro);
    }
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(id);
      if (visible) id = requestAnimationFrame(cuadro);
    }).observe(lienzo);
    return api;
  }

  /* Permite girar un objeto arrastrando (ratón o dedo) o con las flechas */
  function arrastrable(lienzo, estado) {
    let x = 0, y = 0;
    lienzo.addEventListener('pointerdown', e => {
      estado.activo = true; x = e.clientX; y = e.clientY;
      lienzo.setPointerCapture(e.pointerId);
    });
    lienzo.addEventListener('pointermove', e => {
      if (!estado.activo) return;
      estado.ry += (e.clientX - x) * 0.008;
      estado.rx = Math.max(-1.2, Math.min(1.2, estado.rx + (e.clientY - y) * 0.008));
      x = e.clientX; y = e.clientY;
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => lienzo.addEventListener(n, () => estado.activo = false));
    lienzo.addEventListener('keydown', e => {
      const paso = { ArrowLeft: [0, -.2], ArrowRight: [0, .2], ArrowUp: [-.2, 0], ArrowDown: [.2, 0] }[e.key];
      if (!paso) return;
      e.preventDefault();
      estado.rx += paso[0]; estado.ry += paso[1];
    });
  }

  /* ========== A) PORTADA ========== */
  (function () {
    const lienzo = document.getElementById('escena-b12');
    const giro = { rx: 0.25, ry: 0, activo: false };
    let b12, inicio = null;
    const api = crearEscena(lienzo, (t, delta) => {
      if (inicio === null) inicio = t;
      const montaje = menosMovimiento ? 1 : Math.min(1, (t - inicio) / 2.4);
      if (montaje < 1 || !b12.montada) { b12.montar(montaje); b12.montada = montaje === 1; }
      if (!giro.activo && !menosMovimiento) giro.ry += delta * 0.25;
      b12.rotation.set(giro.rx, giro.ry, 0);
    });
    if (!api) return;
    b12 = NC12.crearB12();
    b12.scale.setScalar(1.15);
    api.escena.add(b12);
    arrastrable(lienzo, giro);
  })();

  /* ========== B) CIENCIA (guiada por el scroll) ========== */
  (function () {
    const seccion = document.getElementById('ciencia');
    const pasos = [...seccion.querySelectorAll('.paso')];   // [intro, 1, 2, 3, 4]
    let mundo, b12, proteinas, gotas, liberadas, p = 0, grisActual = -1;

    // p vale 0 en la introducción y 1, 2, 3, 4 cuando cada paso está centrado
    function progreso() {
      const alto = pasos[0].offsetHeight;
      return Math.min(4, Math.max(0, -seccion.getBoundingClientRect().top / alto));
    }

    const api = crearEscena(document.getElementById('escena-proceso'), (t, delta) => {
      const objetivo = progreso();
      p = menosMovimiento ? Math.round(objetivo) : p + (objetivo - p) * Math.min(1, delta * 6);
      seccion.dataset.paso = Math.round(p);                 // cambia el color de fondo (CSS)
      const reloj = menosMovimiento ? 0 : t;

      const unir   = tramo(p, 1.25, 2);    // paso 2: las proteínas rodean la vitamina
      const micro  = tramo(p, 2.4, 3);     // paso 3: aspecto de microscopio
      const soltar = tramo(p, 3.35, 4);    // paso 4: la cápsula se abre

      // --- Tres proteínas ---
      proteinas.forEach((prot, i) => {
        const angulo = i * Math.PI * 2 / 3 + Math.PI / 2;
        // antes de unirse solo se ve la vicilina; las otras dos entran en el paso 2
        const presencia = i === 0 ? 1 : unir;
        const radio = mezcla(i === 0 ? 0 : 1.9, 0.38, unir) + soltar * 0.45;
        prot.position.set(
          mezcla(i === 0 ? -0.3 : Math.cos(angulo) * radio, Math.cos(angulo) * radio, unir),
          Math.sin(angulo) * radio * (i === 0 ? unir : 1),
          0);
        prot.scale.setScalar(mezcla(i === 0 ? 0.85 : 0.5, 0.52, unir) * (1 - soltar * 0.25));
        prot.rotation.set(0.3 * i, reloj * 0.18 + i * 2, 0);
        prot.opacidad(presencia * (1 - soltar * 0.35));
      });
      if (Math.abs(micro - soltar - grisActual) > 0.01) {   // solo repinta si cambia
        grisActual = micro - soltar;
        proteinas.forEach(prot => prot.pintar(true, Math.max(0, grisActual)));
      }

      // --- La vitamina: se acerca a la proteína y queda en el centro ---
      const acercar = tramo(p, 0.2, 1);
      b12.position.set(mezcla(mezcla(0.95, 0.6, acercar), 0, unir), mezcla(mezcla(0.55, 0.05, acercar), 0, unir),
                       mezcla(mezcla(0.3, 0.75, acercar), 0, unir));
      b12.scale.setScalar(mezcla(0.34, 0.28, unir));
      b12.rotation.set(reloj * 0.4, reloj * 0.6, 0);
      b12.visible = micro < 0.5 || soltar > 0.1;            // dentro de la cápsula no se ve

      // --- Gotas del secado por aspersión: una nube que se contrae ---
      const nube = tramo(p, 1.1, 2);
      gotas.material.opacity = nube * (1 - soltar) * 0.9;
      gotas.scale.setScalar(mezcla(2.4, 1, nube) + soltar * 1.2);
      gotas.rotation.y = reloj * (p < 2.3 ? 0.5 : 0.1);
      gotas.material.color.set(0xffd9a0).lerp(new THREE.Color(0xe4e4e4), micro);

      // --- Liberación: pequeñas moléculas de B12 que salen ---
      liberadas.forEach((mol, i) => {
        const a = i * 2.4 + reloj * 0.12;
        const d = soltar * (0.5 + (i % 3) * 0.2);
        mol.visible = soltar > 0.05;
        mol.position.set(Math.cos(a) * d, Math.sin(a) * d, Math.sin(a * 2) * 0.3);
        mol.scale.setScalar(0.13 * soltar);
        mol.rotation.set(a, reloj + i, 0);
      });
      mundo.rotation.z = Math.sin(reloj * 0.2) * 0.08;
    });
    if (!api) return;

    mundo = new THREE.Group();
    api.escena.add(mundo);
    proteinas = [['vicilina', 0x86b53a], ['convicilina', 0x1ca3ae], ['prolegumina', 0xf2a019]]
      .map(([n, c]) => NC12.crearProteina(n, c));
    b12 = NC12.crearB12();
    liberadas = Array.from({ length: 7 }, () => NC12.crearB12());

    // Puntos repartidos sobre una esfera (espiral de Fibonacci)
    const N = 1400, pts = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      const d = 1.02 + Math.sin(i * 12.9898) * 0.05;
      pts.set([Math.cos(a) * r * d, y * d, Math.sin(a) * r * d], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    gotas = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.022, transparent: true, depthWrite: false }));
    mundo.add(...proteinas, b12, gotas, ...liberadas);

    // En escritorio la escena va a la derecha del texto; en móvil, arriba
    api.alRedimensionar = encuadrar;
    function encuadrar() {
      const w = api.ancho, h = api.alto;
      if (w > 820) api.camara.setViewOffset(w, h, -w * 0.22, 0, w, h);
      else api.camara.setViewOffset(w, h, 0, h * 0.17, w, h);
    }
    encuadrar();
  })();

  /* ========== C) VISOR DE PROTEÍNAS ========== */
  (function () {
    const lienzo = document.getElementById('escena-visor');
    const giro = { rx: 0.2, ry: 0, activo: false };
    const colores = { vicilina: 0x6c9628, convicilina: 0x0f7c86, prolegumina: 0xe8920c };
    const creadas = {};                       // cada proteína se construye una sola vez
    let actual = null, porCadena = true, aparicion = 1;

    const api = crearEscena(lienzo, (t, delta) => {
      if (!giro.activo && !menosMovimiento) giro.ry += delta * 0.2;
      aparicion = menosMovimiento ? 1 : Math.min(1, aparicion + delta * 2);
      actual.rotation.set(giro.rx, giro.ry, 0);
      actual.scale.setScalar(1.05 * (0.7 + 0.3 * tramo(aparicion, 0, 1)));
    });
    if (!api) return;

    // main.js llama a estas dos funciones
    NC12.visor = {
      mostrar(nombre) {
        if (actual) api.escena.remove(actual);
        actual = creadas[nombre] || (creadas[nombre] = NC12.crearProteina(nombre, colores[nombre]));
        actual.pintar(porCadena, 0);
        api.escena.add(actual);
        aparicion = 0;
      },
      cadenas(activar) { porCadena = activar; actual.pintar(porCadena, 0); }
    };
    NC12.visor.mostrar('vicilina');
    arrastrable(lienzo, giro);
  })();
})();
