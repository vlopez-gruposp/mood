/* MOOD — landing inmersiva: arranque, scroll suave, navegación e indicador de scroll.
   Inicio, manifiesto y apertura de servicios viven en intro.js; Historia en story.js;
   el resto del recorrido en journey.js. Todo lo conduce el scroll vertical. */
(() => {
  const { gsap, ScrollTrigger } = window;
  const root = document.documentElement;
  const reduce = window.MOOD.reduceMotion;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  if (!gsap || !ScrollTrigger) {
    root.classList.add('rm');
    revealFallback();
    window.MOOD_JOURNEY?.build({ motion: false });
    return;
  }
  gsap.registerPlugin(ScrollTrigger);
  // Movimiento reducido: todo en flujo normal. Si no, los capítulos se fijan al scroll (.motion).
  root.classList.add(reduce ? 'rm' : 'motion');

  /* ---------- Scroll suave (Lenis) ---------- */
  let lenis = null;
  if (!reduce && window.Lenis) {
    // En pantallas táctiles Lenis también conduce el dedo (syncTouch) para poder frenar la inercia
    const touch = matchMedia('(pointer: coarse)').matches;
    lenis = new Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true, syncTouch: touch, syncTouchLerp: 0.085, touchInertiaExponent: 1.6, virtualScroll: (d) => (d.event.type === 'touchend' && queueMicrotask(capFlick), true) });
    window.moodLenis = lenis;
    if (touch) ScrollTrigger.addEventListener('refresh', () => { stops = null; });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  /* ---------- Móvil: un gesto fuerte termina, como mucho, al final de la sección actual ----------
     Los bordes son el inicio y el fin de cada escena fijada y de cada sección en flujo normal.
     Al soltar el dedo, si la inercia apunta más allá del siguiente borde, se reorienta a ese borde
     con la misma suavidad de la inercia: se siente como frenar, no como chocar. */
  let stops = null;
  function getStops() {
    if (stops) return stops;
    const ys = [0, lenis.limit];
    ScrollTrigger.getAll().forEach((st) => { if (st.pin) ys.push(st.start, st.end); });
    $$('main section[id], footer').forEach((el) => {
      if (el.closest('.pin-spacer')) return;
      const r = el.getBoundingClientRect(), top = r.top + scrollY;
      ys.push(top, top + r.height - innerHeight);
    });
    stops = [...new Set(ys.map((y) => Math.round(Math.min(Math.max(y, 0), lenis.limit))))].sort((a, b) => a - b);
    return stops;
  }
  function capFlick() {
    if (!lenis || lenis.isStopped) return;
    const from = lenis.animatedScroll, to = lenis.targetScroll, dir = Math.sign(to - from);
    if (!dir) return;
    // tampoco corre más de ~1,6 pantallas de un solo gesto
    const far = from + dir * Math.min(Math.abs(to - from), innerHeight * 1.6);
    const s = getStops();
    // el siguiente borde en esa dirección (con 2 px de margen para no quedarse en el mismo)
    const edge = dir > 0 ? s.find((y) => y > from + 2) : [...s].reverse().find((y) => y < from - 2);
    const stop = edge != null && (far - edge) * dir > 0 ? edge : far;
    if (stop !== to) lenis.scrollTo(stop, { lerp: lenis.options.syncTouchLerp, programmatic: false });
  }

  // Enlaces ancla: cada sección aterriza donde su contenido ya está a la vista (nunca en un vacío
  // ni a mitad de una transición). journey.js expone la posición exacta de cada capítulo.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    if (!id || id === 'main') return;
    let y = id === 'top' ? 0 : window.MOOD_JOURNEY?.anchorY(id);
    const el = id === 'top' ? null : document.getElementById(id);
    if (y == null && !el) return;
    e.preventDefault();
    if (y == null) y = el.getBoundingClientRect().top + scrollY;
    const far = Math.abs(y - scrollY) > innerHeight * 8;
    if (lenis) lenis.scrollTo(y, { duration: far ? 1.8 : 1.3, force: true });
    else scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  });

  /* ---------- Tema del nav según la sección ---------- */
  const nav = $('.nav');
  const themeMeta = $('meta[name="theme-color"]');
  function setNavTheme(theme) {
    if (nav.dataset.theme === theme) return;
    nav.dataset.theme = theme;
    themeMeta?.setAttribute('content', theme === 'light' ? '#070707' : '#f4f4f4');
  }
  // Se crean al final (después de los pins) para que sus posiciones incluyan el espacio de los pins.
  function buildNavThemes() {
    $$('[data-nav]').forEach((sec) => {
      // Los capítulos del recorrido cambian el tema ellos mismos (varía dentro de cada escena)
      if (!reduce && window.MOOD_JOURNEY?.owns(sec)) return;
      ScrollTrigger.create({
        trigger: sec, start: 'top 40px', end: 'bottom 40px',
        onToggle: (self) => self.isActive && setNavTheme(sec.dataset.nav),
      });
    });
    // Ocultar el nav al bajar, mostrarlo al subir
    let lastY = 0;
    const onScroll = (y) => {
      const down = y > lastY + 2, up = y < lastY - 2;
      if (down && y > innerHeight * 0.5) nav.classList.add('is-hidden');
      else if (up || y < 80) nav.classList.remove('is-hidden');
      lastY = y;
    };
    if (lenis) lenis.on('scroll', (e) => onScroll(e.scroll));
    else addEventListener('scroll', () => onScroll(scrollY), { passive: true });
    nav.addEventListener('focusin', () => nav.classList.remove('is-hidden'));
  }

  setNavTheme('light'); // el inicio es negro

  /* ---------- Indicador "sigue deslizando" ----------
     Aparece solo si la persona se detiene un momento a mitad del recorrido; desaparece en cuanto vuelve
     a deslizar. Cambia de mensaje cada vez. No aparece al final, con el menú abierto ni en el formulario. */
  const hint = (() => {
    const el = $('.scroll-hint'), txt = el && $('.sh-t', el);
    const KEYS = ['hint.1', 'hint.2', 'hint.3'];
    let timer = 0, k = 0, armed = false, shownAt = 0;
    // arriba del todo solo se muestra mientras la portada es el video completo (invita a hacer scroll)
    const blocked = () => (scrollY < 40 && !root.classList.contains('hero-intro')) || root.classList.contains('menu-open') || !!$('.talk.is-open') ||
      scrollY + innerHeight >= document.documentElement.scrollHeight - innerHeight * 0.6;
    const text = () => { if (txt) txt.textContent = window.MOOD.t(KEYS[k % KEYS.length]); };
    const hide = () => { el?.classList.remove('is-on'); };
    const show = (retry) => {
      // al volver arriba, la portada marca "hero-intro" un cuadro después: se vuelve a mirar una vez
      if (el && blocked() && scrollY < 40 && retry !== 1) { timer = setTimeout(() => show(1), 250); return; }
      if (!el || blocked()) return;
      text(); el.classList.add('is-on'); shownAt = performance.now();
    };
    const wait = () => {
      clearTimeout(timer);
      if (el?.classList.contains('is-on') && performance.now() - shownAt > 300) { hide(); k++; }
      if (armed) timer = setTimeout(show, 380); // aparece casi al detenerse el scroll
    };
    return {
      arm() { if (!el) return; armed = true; wait(); if (lenis) lenis.on('scroll', wait); else addEventListener('scroll', wait, { passive: true }); addEventListener('keydown', wait); },
      text,
    };
  })();

  /* ---------- Loader ---------- */
  const loader = $('.loader');
  const num = $('.loader-num');
  const counter = { v: 0 };
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  const loaded = new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })));
  const minTime = new Promise((r) => setTimeout(r, reduce ? 0 : 900));

  gsap.to(counter, { v: 86, duration: 0.9, ease: 'power2.out', onUpdate: () => (num.textContent = Math.round(counter.v)) });
  Promise.all([fontsReady, Promise.race([loaded, new Promise((r) => setTimeout(r, 2500))]), minTime]).then(() => {
    gsap.to(counter, {
      v: 100, duration: 0.3, ease: 'power1.out',
      onUpdate: () => (num.textContent = Math.round(counter.v)),
      onComplete: () => {
        loader.classList.add('is-done');
        setTimeout(() => loader.remove(), 900);
        buildAll();
        lenis?.start();
        hint.arm();
        document.dispatchEvent(new Event('mood:ready'));
      },
    });
  });

  function revealFallback() {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    $$('[data-reveal]').forEach((el) => io.observe(el));
  }

  /* ---------- Construcción ---------- */
  let built = false;
  function buildAll() {
    if (built) return;
    built = true;
    revealFallback();
    window.MOOD_JOURNEY?.build({ lenis, setNavTheme, motion: !reduce });
    buildNavThemes();
    // Orden del documento: sort() sin criterio usa la posición previa, que aún no existe, y en pantallas
    // bajas (móvil en horizontal) invertía el orden y dejaba todos los capítulos fijados en 0 a la vez.
    const docOrder = (a, b) => (a.trigger && b.trigger && a.trigger !== b.trigger ? (a.trigger.compareDocumentPosition(b.trigger) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1) : 0);
    ScrollTrigger.sort(docOrder);
    ScrollTrigger.refresh();
  }

  // Cambio de idioma: reconstruir lo que depende del texto
  document.addEventListener('mood:lang', () => {
    if (!built) return;
    hint.text();
    requestAnimationFrame(() => ScrollTrigger.refresh());
  });

  // Recalcular al rotar / cambiar tamaño de forma significativa
  let lastW = innerWidth;
  addEventListener('resize', () => {
    if (Math.abs(innerWidth - lastW) < 40) return; // ignora la barra de URL en móvil
    lastW = innerWidth;
    ScrollTrigger.refresh();
  });
})();
