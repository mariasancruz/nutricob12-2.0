(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const nav = $('.nav'), menu = $('.menu-btn');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Menú móvil
  const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); };
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  $$('nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });

  // Barra y sección activa
  const links = $$('nav a[href^="#"]');
  const onScroll = () => {
    nav.classList.toggle('solid', scrollY > 30);
    let current;
    links.forEach(a => { if ($(a.hash).getBoundingClientRect().top < innerHeight * .4) current = a; });
    links.forEach(a => a === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Selector de producto
  $$('.switch button').forEach(b => b.addEventListener('click', () => {
    $$('.switch button').forEach(x => x.setAttribute('aria-pressed', x === b));
    $('.stage').dataset.show = b.dataset.p;
    $$('[data-c]').forEach(c => c.hidden = c.dataset.c !== b.dataset.p);
  }));

  // Entradas al hacer scroll (una sola vez)
  if ('IntersectionObserver' in window) {
    document.documentElement.classList.add('js');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
    $$('.reveal').forEach(el => io.observe(el));
  }

  // Un esquema de partículas por etapa: predecir, encapsular, observar, medir
  const ring = (n, r, cx = 100, cy = 100, s = 6, k = '') => Array.from({ length: n }, (_, i) =>
    `<circle class="${k}" cx="${(cx + r * Math.cos(i / n * 6.283)).toFixed(1)}" cy="${(cy + r * Math.sin(i / n * 6.283)).toFixed(1)}" r="${s}"/>`).join('');
  const nucleo = (x = 100) => ring(7, 17, x, 100, 7, 'k') + ring(1, 0, x, 100, 7, 'k');
  const art = [
    ring(22, 55, 75) + nucleo(165),
    ring(28, 78) + ring(18, 52) + nucleo(),
    ring(36, 82, 100, 100, 8) + ring(27, 61, 100, 100, 8) + ring(17, 40, 100, 100, 8) + ring(7, 18, 100, 100, 8),
    ring(10, 50, 100, 100, 5) + ring(9, 88, 100, 100, 7, 'k') + nucleo()
  ];
  $$('.steps li').forEach((li, i) => li.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 200 200" aria-hidden="true">${art[i]}</svg>`));

  // Si la figura remota no carga, dejar un enlace en su lugar
  const img = $('.data img');
  const fallback = () => img.outerHTML = `<p><a href="${img.src}">Abrir la figura de afinidades</a></p>`;
  if (img.complete && !img.naturalWidth) fallback(); else img.addEventListener('error', fallback);

  // Copiar correo
  $('#copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('nutricob01@outlook.com'); $('#status').textContent = 'Correo copiado.'; }
    catch { $('#status').textContent = 'No se pudo copiar. Selecciona la dirección y cópiala.'; }
  });

  // Cápsula proteica: ilustración que libera B12 al hacer scroll
  const cv = $('#capsule'), ctx = cv.getContext('2d');
  const hero = $('.hero');
  const N = 620, golden = Math.PI * (3 - Math.sqrt(5));
  const shell = Array.from({ length: N }, (_, i) => {
    const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y);
    return { x: Math.cos(i * golden) * r, y, z: Math.sin(i * golden) * r, core: false };
  });
  const core = Array.from({ length: 90 }, (_, i) => {
    const p = shell[(i * 37) % N], k = .15 + .4 * ((i * .618) % 1);
    return { x: p.x * k, y: p.y * k, z: p.z * k, core: true };
  });
  const dots = shell.concat(core);
  let w, h, visible = true, mx = 0;
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    w = cv.clientWidth; h = cv.clientHeight; cv.width = w * d; cv.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0);
  };
  const draw = t => {
    ctx.clearRect(0, 0, w, h);
    const release = Math.min(Math.max(scrollY / (hero.offsetHeight * .7), 0), 1);
    const wide = w > 760, R = wide ? Math.min(w * .19, h * .3) : w * .36;
    const cx = wide ? w * .78 : w * .55, cy = wide ? h * .42 : h * .26;
    const a = (reduce ? .6 : t * .00012) + mx, c = Math.cos(a), s = Math.sin(a);
    dots.map(p => {
      const x = p.x * c - p.z * s, z = p.x * s + p.z * c;
      const spread = 1 + release * (p.core ? 3.2 : .35);
      return { x: cx + x * R * spread, y: cy + p.y * R * spread, z, core: p.core };
    }).sort((a, b) => a.z - b.z).forEach(p => {
      const depth = (p.z + 1) / 2;
      ctx.globalAlpha = p.core ? .95 : .2 + depth * .65;
      ctx.fillStyle = p.core ? '#a82c5b' : '#2e8059';
      ctx.beginPath(); ctx.arc(p.x, p.y, (p.core ? 6 : 2 + depth * 4.5) * R / 320, 0, 6.283); ctx.fill();
    });
    ctx.globalAlpha = 1;
  };
  const loop = t => { if (visible) draw(t); requestAnimationFrame(loop); };
  new ResizeObserver(() => { size(); draw(0); }).observe(cv);
  size();
  if (reduce) draw(0);
  else {
    new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(hero);
    hero.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mx = (e.clientX / w - .5) * .7; });
    requestAnimationFrame(loop);
  }
})();
