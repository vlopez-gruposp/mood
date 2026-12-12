/* MOOD — landing inmersiva.
   El hero parte de la animación de marca (diapositivas 53–54 del manual):
   M con video → crece → el punto verde la empuja → el verde cubre todo → MAKE MORE IMPORTANT.
   → WHAT'S YOUR MOOD? → círculo negro → mood.
   y termina en negro para fundirse con el manifiesto. */
(() => {
  const { gsap, ScrollTrigger } = window;
  const root = document.documentElement;
  const reduce = window.MOOD.reduceMotion;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  if (!gsap || !ScrollTrigger) { root.classList.add('rm'); revealFallback(); return; }
  gsap.registerPlugin(ScrollTrigger);
  if (reduce) root.classList.add('rm');

  /* ---------- Scroll suave (Lenis) ---------- */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true });
    window.moodLenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  // Enlaces ancla con scroll suave
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const target = id === '#top' ? 0 : $(id);
    if (target === null) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(target, { duration: 1.4 });
    else if (target === 0) scrollTo({ top: 0 });
    else target.scrollIntoView();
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
        playIntro();
        lenis?.start();
        document.dispatchEvent(new Event('mood:ready'));
      },
    });
  });

  /* ---------- Utilidades ---------- */
  function splitChars(el) {
    const text = el.textContent;
    el.textContent = '';
    el.setAttribute('aria-label', text);
    [...text].forEach((ch) => {
      const s = document.createElement('span');
      s.className = 'ch';
      s.textContent = ch;
      s.setAttribute('aria-hidden', 'true');
      el.appendChild(s);
    });
    return $$('.ch', el);
  }

  // Divide en palabras respetando <em> u otros elementos en línea.
  function splitWords(el) {
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(' '));
            else { const s = document.createElement('span'); s.className = 'wd'; s.textContent = part; frag.appendChild(s); }
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    return $$('.wd', el);
  }

  /* =========================================================
     HERO — una sola secuencia ligada al scroll:
     M con video → la M crece → entra el punto verde → impacto y rebote
     → ambos crecen (el punto más) → el verde cubre todo → MAKE MORE IMPORTANT. → …
     ========================================================= */
  const stage = $('.hero-stage');
  const hm = $('.hm');
  const hmZoom = $('.hm-zoom');
  const hmBody = $('.hm-body');
  const hmShape = $('.hm-shape');
  const hmVideo = $('.hm-video');
  const clipEls = $$('#mClip .mc');
  const clipFull = clipEls.map((el) => ({ rx: +el.getAttribute('rx'), ry: +el.getAttribute('ry') }));
  const dotHolder = $('.hero-dot');
  const dotDisc = $('.hero-dot .disc');
  const discs = { paper: $('.disc-paper'), lime2: $('.disc-lime2'), ink: $('.disc-ink') };
  const moodChars = $$('.mood-q [data-split]').flatMap(splitChars);
  const moodQ = $('.mood-q .q');
  const moodDot = $('.mood-dot');
  const finalEls = $$('.final-mark .fm-e');
  const fmDot = $('.final-mark .fm-dot');
  const oodClip = $('.ood-clip');

  // Geometría del isotipo (unidades del logo): cuadro de la M y posición del punto.
  const MU = { x0: 45, y0: 61, w: 176, h: 116 };
  const ANCHOR = { x: 201, y: 156, r: 18.8 };
  // Dónde toca el punto a la M si llega en horizontal: se calcula una vez sobre las tres elipses.
  const CONTACT_X = (() => {
    const rot = (29 * Math.PI) / 180, c = Math.cos(rot), s = Math.sin(rot);
    let best = -Infinity;
    [[81.2, 123, 24.6, 59.1], [136.7, 114.6, 24.6, 59], [184.6, 122.9, 24.6, 59]].forEach(([cx, cy, rx, ry]) => {
      for (let i = 0; i < 720; i++) {
        const t = (i / 720) * Math.PI * 2;
        const ex = rx * Math.cos(t), ey = ry * Math.sin(t);
        const px = cx + ex * c - ey * s, py = cy + ex * s + ey * c;
        const dy = py - ANCHOR.y;
        if (Math.abs(dy) < ANCHOR.r) best = Math.max(best, px + Math.sqrt(ANCHOR.r ** 2 - dy ** 2));
      }
    });
    return best;
  })();

  // Tiempos de la secuencia (unidades del timeline)
  const T = { grow: 1.5, enter: 1.85, hit: 2.85, settle: 3.3, dotGrow: 3.5, cover: 5.4 };
  const O = T.cover - 2.1; // desplazamiento de las escenas que ya existían

  function center(el) {
    const r = el.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, w: r.width };
  }
  // Tamaño de cada disco: suficiente para cubrir la pantalla desde su origen.
  function placeDisc(disc, origin) {
    const w = stage.clientWidth, h = stage.clientHeight;
    const far = Math.max(Math.hypot(origin.x, origin.y), Math.hypot(w - origin.x, origin.y), Math.hypot(origin.x, h - origin.y), Math.hypot(w - origin.x, h - origin.y));
    const D = far * 2 * 1.08;
    gsap.set(disc, { width: D, height: D, left: origin.x - D / 2, top: origin.y - D / 2 });
    return D;
  }

  // Medidas sin transformaciones (offset*), para que el resultado no dependa del punto del scroll.
  const G = {};
  let heroTl = null;
  function measureHero() {
    const w = stage.clientWidth, h = stage.clientHeight;
    const mobile = w < 768;
    const bw = hm.offsetWidth, bh = hm.offsetHeight;
    const cx = hm.offsetLeft + bw / 2, cy = hm.offsetTop + bh / 2;
    // En móvil se deja sitio para el empujón (la M se desplaza ~8% de su ancho a la izquierda)
    const S1 = Math.max(1.0, Math.min((w * (mobile ? 0.76 : 0.64)) / bw, (h * (mobile ? 0.5 : 0.66)) / bh));
    const mw = bw * S1, mh = bh * S1;
    const unit = mw / MU.w; // px por unidad del logo, con la M ya crecida
    const A = { x: cx + ((ANCHOR.x - MU.x0) / MU.w - 0.5) * mw, y: cy + ((ANCHOR.y - MU.y0) / MU.h - 0.5) * mh };
    const push = 14 * unit;
    const F = { x: A.x - push, y: A.y }; // donde termina el punto (y la M empujada)
    const R = ANCHOR.r * unit;
    const D = placeDisc(dotHolder, F);
    Object.assign(G, {
      S1, push, R, D,
      contact: (CONTACT_X - ANCHOR.x) * unit,
      dotScale: (2 * R) / D,
      dotStart: w - F.x + R * 1.5,
    });
    // Antes de que el punto entre, mantenerlo fuera de pantalla con su tamaño correcto
    const t = heroTl ? heroTl.time() : 0;
    if (t <= T.dotGrow) gsap.set(dotDisc, { scale: G.dotScale });
    if (t <= T.enter) gsap.set(dotHolder, { x: G.dotStart });
  }

  function setHeroInitial() {
    gsap.set(hmShape, { opacity: 0, scale: 1.06 });
    gsap.set(clipEls, { attr: { rx: 3, ry: 7 } });
    gsap.set(['.hero-copy > *', '.hero-scroll > *'], { opacity: 0, y: 24 });
  }
  if (!reduce) setHeroInitial();

  // Video: se ve cuando ya hay imagen; con movimiento reducido solo el primer cuadro.
  function startVideo() {
    const show = () => hmVideo.classList.add('is-playing');
    if (reduce) {
      if (hmVideo.readyState >= 2) show(); else hmVideo.addEventListener('loadeddata', show, { once: true });
      return;
    }
    hmVideo.addEventListener('playing', show, { once: true });
    hmVideo.play().catch(() => { hmVideo.addEventListener('loadeddata', show, { once: true }); });
  }
  let videoCovered = false;
  function syncVideo() {
    const covered = heroTl.time() >= T.cover - 0.02;
    if (covered === videoCovered) return;
    videoCovered = covered;
    if (covered) hmVideo.pause();
    else hmVideo.play().catch(() => {});
  }

  function playIntro() {
    startVideo();
    if (reduce) return;
    // Cada elipse de la M se estira en su lugar, una tras otra.
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .to(hmShape, { opacity: 1, duration: 0.35, ease: 'power1.out' }, 0.05)
      .to(hmShape, { scale: 1, duration: 1.6 }, 0.05)
      .to(clipEls, { attr: { rx: (i) => clipFull[i].rx, ry: (i) => clipFull[i].ry }, duration: 1.25, stagger: 0.14 }, 0.05)
      .to(['.hero-copy > *', '.hero-scroll > *'], { opacity: 1, y: 0, duration: 0.9, stagger: 0.08 }, 0.8);
  }

  // Impacto: rebote físico real (por tiempo, no por scroll) sobre capas que el scroll no toca.
  function onImpact() {
    // La dirección del ScrollTrigger se actualiza antes que el scrub: no rebotar al volver hacia atrás
    if ((heroTl?.scrollTrigger?.direction ?? 1) < 0) return;
    gsap.killTweensOf([hmBody, dotHolder], 'scaleX,scaleY,rotation');
    gsap.timeline()
      .to(hmBody, { scaleX: 0.93, scaleY: 1.04, rotation: -2.2, duration: 0.11, ease: 'power2.out' })
      .to(hmBody, { scaleX: 1, scaleY: 1, rotation: 0, duration: 1.15, ease: 'elastic.out(1, 0.32)' });
    gsap.timeline()
      .to(dotHolder, { scaleX: 0.82, scaleY: 1.14, duration: 0.09, ease: 'power2.out' })
      .to(dotHolder, { scaleX: 1, scaleY: 1, duration: 0.95, ease: 'elastic.out(1, 0.36)' });
  }

  function buildHero() {
    if (reduce) return;
    heroTl?.scrollTrigger?.kill();
    heroTl?.kill();
    heroTl = null;
    measureHero();

    // Estados iniciales de las escenas posteriores
    gsap.set(Object.values(discs), { scale: 0, transformOrigin: '50% 50%' });
    gsap.set('.make-1', { yPercent: 110 });
    gsap.set('.make-2', { opacity: 0, xPercent: -6, filter: 'blur(14px)' });
    gsap.set(moodChars, { opacity: 0, yPercent: 40, filter: 'blur(10px)' });
    gsap.set(moodQ, { opacity: 0, scale: 0.6, transformOrigin: '50% 80%' });
    gsap.set(moodDot, { scale: 0 });
    gsap.set(finalEls, { opacity: 0, scale: 1.9, y: -40 });
    gsap.set(fmDot, { scale: 0 });
    gsap.set(oodClip, { attr: { width: 0 } });
    gsap.set('.final-tag', { opacity: 0, y: 20 });
    gsap.set('.hero-progress i', { scaleX: 0 });

    const mobile = innerWidth < 768;
    let darkAt = 0.8;
    heroTl = gsap.timeline({
      defaults: { ease: 'none' },
      onUpdate: () => syncVideo(),
      scrollTrigger: {
        trigger: '.hero', start: 'top top',
        end: () => '+=' + innerHeight * (mobile ? 5.4 : 6.6),
        pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: (self) => {
          gsap.set('.hero-progress i', { scaleX: self.progress });
          if (self.isActive) setNavTheme(self.progress > darkAt ? 'light' : 'dark');
        },
        onLeaveBack: () => setNavTheme('dark'),
      },
    });

    const moodDotOrigin = () => center(moodDot);

    heroTl
    // 1. La M crece y se queda un instante como protagonista.
      .to(['.hero-copy', '.hero-scroll'], { opacity: 0, y: -30, duration: 0.6 }, 0)
      .to(hm, { scale: () => G.S1, duration: T.grow, ease: 'power2.inOut' }, 0)
      .to(hm, { scale: () => G.S1 * 1.025, duration: T.settle - T.grow }, T.grow)

    // 2. El punto entra desde la derecha, acelerando, y empuja la M.
      .fromTo(dotHolder, { x: () => G.dotStart }, { x: () => G.contact + G.push, duration: T.hit - T.enter, ease: 'power2.in' }, T.enter)
      .call(onImpact, null, T.hit)
      .to(dotHolder, { x: 0, duration: T.settle - T.hit, ease: 'power2.out' }, T.hit)
      .to(hm, { x: () => -G.push, duration: T.settle - T.hit, ease: 'power2.out' }, T.hit)

    // 3. Crecen juntos desde el punto; el punto mucho más, hasta cubrir la pantalla.
      .to(hmZoom, { scale: 2.4, duration: T.cover - T.settle, ease: 'power2.in' }, T.settle)
      .fromTo(dotDisc, { scale: () => G.dotScale }, { scale: 1, duration: T.cover - T.dotGrow, ease: 'power3.in', immediateRender: false }, T.dotGrow)

    // 4. MAKE MORE / IMPORTANT.
      .to('.make-1', { yPercent: 0, duration: 0.7, ease: 'power3.out' }, 2.05 + O)
      .to('.make-2', { opacity: 1, xPercent: 0, filter: 'blur(0px)', duration: 0.8, ease: 'power2.out' }, 2.35 + O)
      .to('.scene-make', { scale: 1.06, duration: 1.4 }, 2.4 + O)

    // 5. Barrido claro desde la derecha y WHAT'S YOUR MOOD? letra por letra.
      .fromTo(discs.paper, { scale: 0.001 }, { scale: 1, duration: 1.3, ease: 'power3.inOut', immediateRender: false,
        onStart: () => placeDisc(discs.paper, { x: stage.clientWidth * 1.02, y: stage.clientHeight * 0.5 }) }, 3.6 + O)
      .call(() => placeDisc(discs.paper, { x: stage.clientWidth * 1.02, y: stage.clientHeight * 0.5 }), null, 3.59 + O)
      .to(moodChars, { opacity: 1, yPercent: 0, filter: 'blur(0px)', duration: 0.35, stagger: 0.12, ease: 'power2.out' }, 4.7 + O)
      .to(moodQ, { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(2)' }, 4.7 + O + moodChars.length * 0.12)
      .to(moodDot, { scale: 1, duration: 0.3, ease: 'back.out(3)' }, 5.0 + O + moodChars.length * 0.12);

    const t4 = 5.6 + O + moodChars.length * 0.12;

    // 6. Del punto nace el verde y después el negro (anillo verde como en la animación original).
    heroTl
      .call(() => { placeDisc(discs.lime2, moodDotOrigin()); placeDisc(discs.ink, moodDotOrigin()); }, null, t4 - 0.01)
      .fromTo(discs.lime2, { scale: () => (center(moodDot).w) / placeDisc(discs.lime2, moodDotOrigin()) }, { scale: 1, duration: 1.1, ease: 'power3.in', immediateRender: false }, t4)
      .fromTo(discs.ink, { scale: () => (center(moodDot).w * 0.5) / placeDisc(discs.ink, moodDotOrigin()) }, { scale: 1, duration: 1.2, ease: 'power3.in', immediateRender: false }, t4 + 0.45)
      .addLabel('dark', t4 + 1.7)

    // 7. mood. — las elipses entran una a una, luego "ood" y el punto.
      .to(finalEls, { opacity: 1, duration: 0.1, stagger: 0.22 }, t4 + 1.6)
      .to(finalEls, { scale: 1, y: 0, duration: 0.55, stagger: 0.22, ease: 'power3.out' }, t4 + 1.6)
      .to(oodClip, { attr: { width: 400 }, duration: 0.8, ease: 'power2.inOut' }, t4 + 2.2)
      .to(fmDot, { scale: 1, duration: 0.4, ease: 'back.out(3)' }, t4 + 2.85)
      .to('.final-tag', { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, t4 + 3.1)
      .to({}, { duration: 0.6 }) // pausa
    // 8. Salida: la marca sube y se funde con el manifiesto (mismo negro).
      .to('.scene-final', { yPercent: -18, opacity: 0, scale: 0.94, duration: 0.9, ease: 'power2.in' })
      .to('.hero-progress', { opacity: 0, duration: 0.3 }, '<');

    darkAt = heroTl.labels.dark / heroTl.duration();
  }
  ScrollTrigger.addEventListener('refreshInit', () => { if (heroTl) measureHero(); });

  /* =========================================================
     MANIFIESTO — palabras que se encienden con el scroll
     ========================================================= */
  let manifestoST = null;
  function buildManifesto() {
    const el = $('.manifesto-text');
    manifestoST?.scrollTrigger?.kill();
    manifestoST?.kill();
    el.innerHTML = window.MOOD.t('manifesto.text');
    const words = splitWords(el);
    if (reduce) { gsap.set(words, { opacity: 1 }); return; }
    manifestoST = gsap.to(words, {
      opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: el, start: 'top 78%', end: 'bottom 42%', scrub: 0.6 },
    });
  }

  /* =========================================================
     SERVICIOS — tarjetas apiladas que se atenúan
     ========================================================= */
  function buildCards() {
    const cards = $$('.card');
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
    }), { threshold: 0.35 });
    cards.forEach((c) => io.observe(c));
    $$('.code .ln').forEach((ln, i) => ln.style.setProperty('--n', i));

    if (reduce) return;
    gsap.matchMedia().add('(min-width: 900px)', () => {
        cards.forEach((card, i) => {
          const next = cards[i + 1];
          if (!next) return;
          const depth = cards.length - i;
          gsap.to(card, {
            scale: 1 - Math.min(depth, 4) * 0.025, ease: 'none',
            scrollTrigger: { trigger: next, start: 'top bottom', end: 'top top+=120', scrub: true },
          });
          gsap.to($('.card-shade', card), {
            opacity: 0.45, ease: 'none',
            scrollTrigger: { trigger: next, start: 'top 70%', end: 'top top+=120', scrub: true },
          });
        });
    });
  }

  /* =========================================================
     MARQUEES — reaccionan a la velocidad del scroll
     ========================================================= */
  function buildMarquees() {
    const items = $$('.marquee').map((m) => {
      const track = $('.marquee-track', m);
      // Duplicar contenido hasta cubrir 2x el ancho de pantalla
      const original = [...track.children].map((n) => n.cloneNode(true));
      let guard = 0;
      while (track.scrollWidth < innerWidth * 2.2 && guard++ < 6) original.forEach((n) => track.appendChild(n.cloneNode(true)));
      const half = [...track.children].map((n) => n.cloneNode(true));
      half.forEach((n) => { n.setAttribute('aria-hidden', 'true'); track.appendChild(n); });
      return { track, speed: parseFloat(m.dataset.speed || '1'), x: 0, w: 0 };
    });
    const measure = () => items.forEach((it) => (it.w = it.track.scrollWidth / 2));
    measure();
    addEventListener('resize', measure);
    document.addEventListener('mood:lang', () => requestAnimationFrame(measure));
    if (reduce) return;

    let velocity = 0;
    lenis?.on('scroll', (e) => { velocity = e.velocity; });
    gsap.ticker.add((_, dt) => {
      const boost = 1 + Math.min(Math.abs(velocity) * 0.12, 5);
      const dir = velocity < -0.2 ? -1 : 1;
      items.forEach((it) => {
        if (!it.w) return;
        it.x -= it.speed * dir * boost * dt * 0.06;
        if (it.x <= -it.w) it.x += it.w;
        if (it.x > 0) it.x -= it.w;
        it.track.style.transform = `translate3d(${it.x}px,0,0)`;
      });
      velocity *= 0.92;
    });
  }

  /* =========================================================
     PROCESO — scroll horizontal en desktop
     ========================================================= */
  function buildProcess() {
    const section = $('.process');
    const track = $('.process-track');
    const bar = $('.process-bar i');
    if (reduce) return;
    const mm = gsap.matchMedia();
    mm.add('(min-width: 1024px)', () => {
        section.classList.add('is-horizontal');
        const distance = () => Math.max(0, track.scrollWidth - innerWidth);
        const tween = gsap.to(track, {
          x: () => -distance(), ease: 'none',
          scrollTrigger: {
            trigger: '.process-pin', start: 'top top', end: () => '+=' + distance(),
            pin: true, scrub: 0.6, invalidateOnRefresh: true,
            onUpdate: (self) => gsap.set(bar, { scaleX: self.progress }),
          },
        });
        return () => { section.classList.remove('is-horizontal'); gsap.set(track, { clearProps: 'transform' }); };
    });
    mm.add('(max-width: 1023px)', () => {
        const st = ScrollTrigger.create({
          trigger: track, start: 'top 70%', end: 'bottom 70%',
          onUpdate: (self) => gsap.set(bar, { scaleX: self.progress }),
        });
        return () => st.kill();
    });
  }

  /* ---------- Contadores ---------- */
  function buildCounters() {
    $$('[data-count]').forEach((el) => {
      const end = +el.dataset.count;
      const from = +(el.dataset.from || 0);
      if (reduce) return;
      const o = { v: from };
      el.textContent = from;
      ScrollTrigger.create({
        trigger: el, start: 'top 88%', once: true,
        onEnter: () => gsap.to(o, { v: end, duration: 1.6, ease: 'power3.out', onUpdate: () => (el.textContent = Math.round(o.v)) }),
      });
    });
  }

  /* ---------- Acordeón Misión / Visión / Valores ---------- */
  function buildAccordion() {
    const items = $$('[data-accordion] .acc-item');
    items.forEach((item) => {
      const btn = $('.acc-trigger', item);
      btn.addEventListener('click', () => {
        const willOpen = !item.classList.contains('is-open');
        items.forEach((other) => {
          const open = other === item ? willOpen : false;
          other.classList.toggle('is-open', open);
          $('.acc-trigger', other).setAttribute('aria-expanded', String(open));
          $('.acc-panel', other).inert = !open;
        });
        // Refrescar triggers tras el cambio de altura
        setTimeout(() => ScrollTrigger.refresh(), 480);
      });
    });
  }

  /* ---------- CTA, parallax y reveals ---------- */
  function buildMisc() {
    if (!reduce) {
      gsap.from('.cta-title .line > span', {
        yPercent: 105, duration: 1, ease: 'expo.out', stagger: 0.1,
        scrollTrigger: { trigger: '.cta-title', start: 'top 85%' },
      });
      $$('[data-parallax]').forEach((img) => {
        gsap.fromTo(img, { yPercent: -8 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
      });
      gsap.fromTo('.manifesto-bg img', { yPercent: -10 }, { yPercent: 10, ease: 'none', scrollTrigger: { trigger: '.manifesto', start: 'top bottom', end: 'bottom top', scrub: true } });
    }
    revealFallback();
  }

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
    buildHero();
    buildManifesto();
    buildCards();
    buildMarquees();
    buildProcess();
    buildCounters();
    buildAccordion();
    buildMisc();
    buildNavThemes();
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
  }

  // Cambio de idioma: reconstruir lo que depende del texto
  document.addEventListener('mood:lang', () => {
    if (!built) return;
    buildManifesto();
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
