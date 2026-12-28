/* ============================================================
   molecules.js · convierte los datos de js/models en objetos 3D.
   Expone window.NC12.crearB12() y window.NC12.crearProteina().
   ============================================================ */
(function () {
  'use strict';
  if (!window.THREE) return;                 // sin librería 3D no hay nada que hacer
  const NC12 = window.NC12 = window.NC12 || {};

  /* Color y radio de cada elemento químico (radios elegidos para que se lea bien) */
  const ELEMENTOS = {
    Co: { color: 0xff5c86, radio: 1.25 },
    P:  { color: 0xff7a30, radio: 0.75 },
    C:  { color: 0xd9cbd1, radio: 0.55 },
    N:  { color: 0x6f8dff, radio: 0.55 },
    O:  { color: 0xffb03a, radio: 0.55 },
    H:  { color: 0xffffff, radio: 0.25 }
  };

  /* Los modelos vienen como texto base64: esto lo devuelve a bytes */
  function bytes(base64) {
    const texto = atob(base64);
    const salida = new Uint8Array(texto.length);
    for (let i = 0; i < texto.length; i++) salida[i] = texto.charCodeAt(i);
    return salida.buffer;
  }

  /* ---------- Vitamina B12: esferas (átomos) y varillas (enlaces) ----------
     InstancedMesh dibuja cientos de copias de una forma de una sola vez.
     Devuelve un grupo de radio ≈ 1 con un método montar(t), de 0 a 1,
     que anima los átomos llegando a su sitio.                               */
  NC12.crearB12 = function () {
    const datos = window.NC12_MODELOS.b12;
    const escala = datos.escala;             // factor de ångström a unidades de escena
    const grupo = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.05 });
    const atomos = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), material, datos.atomos.length);
    const enlaces = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), material.clone(), datos.enlaces.length);
    const pos = datos.atomos.map(a => new THREE.Vector3(a[1], a[2], a[3]));
    const aux = new THREE.Object3D();        // "molde" para calcular posición, giro y tamaño
    const color = new THREE.Color();
    const arriba = new THREE.Vector3(0, 1, 0);

    datos.atomos.forEach((a, i) => atomos.setColorAt(i, color.setHex(ELEMENTOS[a[0]].color)));

    datos.enlaces.forEach(([a, b], i) => {
      const dir = pos[b].clone().sub(pos[a]);
      aux.position.copy(pos[a]).addScaledVector(dir, 0.5);
      aux.scale.set(0.14 * escala, dir.length(), 0.14 * escala);
      aux.quaternion.setFromUnitVectors(arriba, dir.normalize());
      aux.updateMatrix();
      enlaces.setMatrixAt(i, aux.matrix);
      enlaces.setColorAt(i, color.setHex(0xc9a9b5));
    });

    grupo.montar = function (t) {
      aux.quaternion.identity();
      datos.atomos.forEach((a, i) => {
        // cada átomo arranca con un pequeño retraso distinto
        const local = Math.min(1, Math.max(0, t * 1.6 - (i % 37) / 60));
        const suave = 1 - Math.pow(1 - local, 3);
        aux.position.copy(pos[i]).multiplyScalar(1 + (1 - suave) * 2.2);
        aux.scale.setScalar(ELEMENTOS[a[0]].radio * escala * suave);
        aux.updateMatrix();
        atomos.setMatrixAt(i, aux.matrix);
      });
      atomos.instanceMatrix.needsUpdate = true;
      enlaces.visible = t > 0.85;
    };
    grupo.montar(1);
    atomos.frustumCulled = false;            // evita que desaparezca durante el montaje
    grupo.add(atomos, enlaces);
    return grupo;
  };

  /* ---------- Proteínas: superficies formadas por triángulos ----------
     nombre: 'vicilina' | 'convicilina' | 'prolegumina'
     El grupo devuelto (radio ≈ 1) permite cambiar de color con pintar().   */
  NC12.crearProteina = function (nombre, colorBase) {
    const grupo = new THREE.Group();
    const base = new THREE.Color(colorBase);
    window.NC12_MODELOS[nombre].cadenas.forEach(cadena => {
      const enteros = new Int16Array(bytes(cadena.v));
      const vertices = new Float32Array(enteros.length);
      for (let i = 0; i < enteros.length; i++) vertices[i] = enteros[i] / 32000;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
      geo.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(cadena.f)), 1));
      geo.computeVertexNormals();            // necesario para que la luz dé volumen
      grupo.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: base.clone(), roughness: 0.55, side: THREE.DoubleSide, transparent: true
      })));
    });

    /* porCadena: tono distinto por cadena · gris: 0..1 (efecto microscopio) */
    grupo.pintar = function (porCadena, gris) {
      const total = grupo.children.length;
      grupo.children.forEach((malla, i) => {
        const c = base.clone();
        if (porCadena) c.offsetHSL((i - (total - 1) / 2) * 0.035, 0, (i % 2 ? 0.12 : -0.06) + i * 0.015);
        if (gris) c.lerp(new THREE.Color(0xbdbdbd), gris);
        malla.material.color.copy(c);
      });
    };
    grupo.opacidad = function (o) {
      grupo.visible = o > 0.01;
      grupo.children.forEach(m => { m.material.opacity = o; m.material.depthWrite = o > 0.6; });
    };
    grupo.pintar(true, 0);
    return grupo;
  };
})();
