/* MOOD — "Hablemos": la M con su punto verde.
   Abrir: la M del botón crece y se estira en vertical hasta volverse el panel (clipPath #talkClip,
   la misma M del logo). El punto verde nunca cambia de forma: viaja con un rebote de gota y se
   queda como botón de cierre. Cerrar hace exactamente el camino inverso y devuelve la M + punto. */
(() => {
  const talk = document.querySelector('[data-talk]');
  if (!talk) return;
  const $ = (s, c = talk) => c.querySelector(s);
  const $$ = (s, c = talk) => [...c.querySelectorAll(s)];
  const t = (k) => window.MOOD.t(k);
  const reduce = window.MOOD.reduceMotion;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const btn = $('.talk-btn'), seatSvg = $('.talk-seat svg');
  const panel = $('.talk-panel'), inner = $('.talk-inner'), closeBtn = $('.talk-close');
  const form = $('.talk-form'), done = $('.talk-done'), submit = $('.talk-submit'), status = $('.talk-status');
  const msg = $('#t-message');
  const dot = $('.talk-dot'), dotIn = $('.talk-dot i');
  const clipEls = [...document.querySelectorAll('#talkClip ellipse')];
  const ELL = [[81.2, 123], [136.7, 114.6], [184.6, 122.9]];
  const ANCHOR = { x: (201 - 45) / 176, y: (156 - 61) / 116 }; // el punto dentro de la caja de la M
  const DOT_W = 37.6 / 176; // diámetro del punto respecto al ancho de la M
  const DOT_PX = 40;        // tamaño real del elemento del punto (se escala)
  const OPEN_K = 4.4;       // escala de cada elipse para cubrir todo el panel

  let state = 'closed', tl = null, lastTrigger = null, geo = null;

  /* ---------- La M del panel: escala de cada elipse sobre su propio centro ---------- */
  const M = { k: 1 };
  function writeClip() {
    clipEls.forEach((el, j) => {
      const [cx, cy] = ELL[j];
      el.setAttribute('transform', `scale(0.00568182 0.00862069) translate(-45 -61) translate(${cx} ${cy}) scale(${M.k.toFixed(4)}) translate(${-cx} ${-cy}) rotate(29 ${cx} ${cy})`);
    });
  }

  /* ---------- Punto verde: siempre en un lugar con sentido ---------- */
  const D = { x: 0, y: 0, s: 1 };
  const writeDot = () => { dot.style.transform = `translate(${D.x}px, ${D.y}px) scale(${D.s})`; };
  function seatGeom() {
    const r = seatSvg.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, dx: r.left + r.width * ANCHOR.x, dy: r.top + r.height * ANCHOR.y, ds: (r.width * DOT_W) / DOT_PX };
  }
  function restDot() {
    if (state !== 'closed') return;
    const g = seatGeom();
    D.x = g.dx; D.y = g.dy; D.s = g.ds; writeDot();
  }
  // Sigue al botón mientras entra (y cuando cambia de ancho por el idioma)
  function followSeat(ms) {
    const end = performance.now() + ms;
    const loop = () => { restDot(); if (performance.now() < end) requestAnimationFrame(loop); };
    loop();
  }
  const ready = () => { if (talk.classList.contains('is-ready')) return; talk.classList.add('is-ready'); followSeat(900); };
  document.addEventListener('mood:ready', ready, { once: true });
  setTimeout(ready, 3000);
  restDot();
  addEventListener('resize', () => (state === 'open' ? placeOpen() : restDot()));
  // desplaza solo la hoja del panel (nunca la página) hasta que el campo quede visible
  const sheet = $('.talk-sheet');
  const reveal = (el) => {
    if (!sheet) return;
    const r = el.getBoundingClientRect(), b = sheet.getBoundingClientRect(), m = 16;
    if (r.bottom > b.bottom - m) sheet.scrollTop += r.bottom - b.bottom + m;
    else if (r.top < b.top + m) sheet.scrollTop -= b.top + m - r.top;
  };
  // Teclado en pantalla: el panel se limita al alto visible y el campo activo queda a la vista
  const vvp = window.visualViewport;
  if (vvp) {
    const fitVV = () => {
      document.documentElement.style.setProperty('--vvh', `${Math.round(vvp.height)}px`);
      if (state !== 'open') return;
      placeOpen();
      const el = document.activeElement; // el teclado acaba de abrirse: el campo activo sube a la vista
      if (el && form.contains(el)) requestAnimationFrame(() => reveal(el));
    };
    vvp.addEventListener('resize', fitVV); vvp.addEventListener('scroll', () => { if (state === 'open') placeOpen(); });
    fitVV();
  }
  form.addEventListener('focusin', (e) => { const el = e.target; setTimeout(() => { if (document.activeElement === el) reveal(el); }, 320); });
  if ('ResizeObserver' in window) new ResizeObserver(() => restDot()).observe(btn);
  document.fonts?.ready.then(restDot);

  /* ---------- Geometría del panel abierto ---------- */
  function measureOpen() {
    panel.style.transform = 'none';
    // con el teclado abierto manda el viewport visible (iOS no cambia innerHeight)
    const vv = window.visualViewport, top0 = vv ? vv.offsetTop : 0;
    const W = panel.offsetWidth, H = panel.offsetHeight, vw = innerWidth, vh = vv ? Math.min(innerHeight, vv.height) : innerHeight;
    const g = seatGeom();
    const L = clamp(g.dx - ANCHOR.x * W, 12, Math.max(12, vw - W - 12));
    const T = top0 + clamp(g.dy - ANCHOR.y * H, 12, Math.max(12, vh - H - 12));
    panel.style.left = `${L}px`; panel.style.top = `${T}px`;
    const cx = L + closeBtn.offsetLeft + closeBtn.offsetWidth / 2, cy = T + closeBtn.offsetTop + closeBtn.offsetHeight / 2;
    return { W, H, L, T, g, close: { x: cx, y: cy } };
  }
  function placeOpen() {
    geo = measureOpen();
    D.x = geo.close.x; D.y = geo.close.y; D.s = 1; writeDot();
  }
  // Mientras la M crece, el punto sigue a su lugar dentro de la M
  function dotOnAnchor(P) {
    const sx = window.gsap.getProperty(panel, 'scaleX'), sy = window.gsap.getProperty(panel, 'scaleY');
    const x = window.gsap.getProperty(panel, 'x'), y = window.gsap.getProperty(panel, 'y');
    D.x = geo.L + x + ANCHOR.x * geo.W * sx;
    D.y = geo.T + y + ANCHOR.y * geo.H * sy;
    D.s = Math.min(0.85, (geo.W * sx * DOT_W) / DOT_PX) * (P ?? 1);
    writeDot();
  }

  /* ---------- Abrir / cerrar ---------- */
  function setInert(on) {
    [...document.body.children].forEach((el) => {
      if (el === talk || el.tagName === 'SCRIPT' || el.tagName === 'svg' || el.tagName === 'SVG') return;
      if (on) { el.dataset.talkInert = el.inert ? 'keep' : '1'; el.inert = true; }
      else if (el.dataset.talkInert) { if (el.dataset.talkInert === '1') el.inert = false; delete el.dataset.talkInert; }
    });
  }
  function prefill(key) {
    if (!key) return;
    const v = `${t('talk.interest')}${t(key)}. `;
    if (!msg.value.trim() || msg.dataset.prefill === msg.value) { msg.value = v; msg.dataset.prefill = v; }
  }

  function open(key) {
    if (state === 'open' || state === 'opening') return;
    tl?.kill();
    lastTrigger = document.activeElement;
    prefill(key);
    state = 'opening';
    panel.hidden = false;
    talk.classList.add('is-open');
    btn.setAttribute('aria-expanded', 'true');
    setInert(true);
    window.moodLenis?.stop();
    geo = measureOpen();
    const parts = [...inner.children];
    const gsap = window.gsap;

    if (!gsap || reduce) {
      panel.classList.add('is-open');
      talk.classList.add('is-settled');
      D.x = geo.close.x; D.y = geo.close.y; D.s = 1; writeDot();
      state = 'open';
      $('#t-name').focus({ preventScroll: true });
      return;
    }
    const g = geo.g;
    M.k = 1; writeClip();
    gsap.set(panel, { x: g.x - geo.L, y: g.y - geo.T, scaleX: g.w / geo.W, scaleY: g.h / geo.H });
    gsap.set(parts, { autoAlpha: 0, y: 14 });
    seatSvg.style.opacity = '0';
    tl = gsap.timeline({
      onComplete: () => {
        panel.classList.add('is-open');
        talk.classList.add('is-settled');
        state = 'open';
        $('#t-name').focus({ preventScroll: true });
      },
    });
    // 1 · la M crece y se estira en vertical (el punto viaja pegado a ella)
    tl.to(btn, { autoAlpha: 0, duration: 0.22, ease: 'power2.out' }, 0)
      .to(panel, { x: 0, scaleX: 1, duration: 0.46, ease: 'power3.inOut' }, 0)
      .to(panel, { y: 0, scaleY: 1, duration: 0.58, ease: 'power4.inOut', onUpdate: () => dotOnAnchor() }, 0.03)
    // 2 · la M se abre hasta ser el panel
      .to(M, { k: OPEN_K, duration: 0.4, ease: 'power2.in', onUpdate: writeClip }, 0.5)
    // 3 · el punto salta como una gota hasta el cierre (no cambia de forma: solo se estira al caer)
      .to(D, { x: geo.close.x, duration: 0.42, ease: 'power2.inOut', onUpdate: writeDot }, 0.62)
      .to(D, { keyframes: [{ y: geo.close.y - 46, duration: 0.2, ease: 'power2.out', onUpdate: writeDot }, { y: geo.close.y, duration: 0.22, ease: 'power2.in', onUpdate: writeDot }] }, 0.62)
      .to(D, { s: 1, duration: 0.42, ease: 'power2.out', onUpdate: writeDot }, 0.62)
      .to(dotIn, { keyframes: [{ scaleX: 0.88, scaleY: 1.14, duration: 0.2 }, { scaleX: 1.16, scaleY: 0.86, duration: 0.1 }, { scaleX: 1, scaleY: 1, duration: 0.26, ease: 'back.out(3)' }] }, 0.64)
    // 4 · el contenido aparece
      .to(parts, { autoAlpha: 1, y: 0, duration: 0.42, stagger: 0.06, ease: 'power3.out' }, 0.72);
  }

  function close({ returnFocus = true } = {}) {
    if (state === 'closed' || state === 'closing') return;
    tl?.kill();
    state = 'closing';
    talk.classList.remove('is-settled');
    btn.setAttribute('aria-expanded', 'false');
    const finish = () => {
      panel.hidden = true;
      panel.classList.remove('is-open');
      talk.classList.remove('is-open');
      seatSvg.style.opacity = '';
      state = 'closed';
      setInert(false);
      window.moodLenis?.start();
      if (!done.hidden) resetForm();
      restDot();
      if (returnFocus) (lastTrigger && document.contains(lastTrigger) && lastTrigger !== document.body ? lastTrigger : btn).focus({ preventScroll: true });
    };
    const gsap = window.gsap;
    if (!gsap || reduce) {
      if (gsap) gsap.set(btn, { autoAlpha: 1 });
      finish();
      return;
    }
    geo = measureOpen();
    const g = geo.g, parts = [...inner.children];
    talk.classList.remove('is-open'); // el velo se va mientras la M se recoge
    panel.classList.remove('is-open');
    M.k = OPEN_K; writeClip();
    const anchor = { x: geo.L + ANCHOR.x * geo.W, y: geo.T + ANCHOR.y * geo.H };
    tl = gsap.timeline({ onComplete: finish });
    // Exactamente al revés (y un poco más rápido)
    tl.to(parts, { autoAlpha: 0, y: 8, duration: 0.14, ease: 'power2.in' }, 0)
      .to(D, { x: anchor.x, y: anchor.y, s: Math.min(0.85, (geo.W * DOT_W) / DOT_PX), duration: 0.24, ease: 'power2.inOut', onUpdate: writeDot }, 0.04)
      .to(M, { k: 1, duration: 0.28, ease: 'power2.out', onUpdate: writeClip }, 0.08)
      .to(panel, { x: g.x - geo.L, scaleX: g.w / geo.W, duration: 0.36, ease: 'power3.inOut' }, 0.3)
      .to(panel, { y: g.y - geo.T, scaleY: g.h / geo.H, duration: 0.34, ease: 'power4.inOut', onUpdate: () => dotOnAnchor() }, 0.3)
      .to(btn, { autoAlpha: 1, duration: 0.2, ease: 'power1.out' }, 0.5)
      .to(dotIn, { keyframes: [{ scaleX: 1.14, scaleY: 0.88, duration: 0.08 }, { scaleX: 1, scaleY: 1, duration: 0.22, ease: 'back.out(3)' }] }, 0.64);
  }

  btn.addEventListener('click', () => open());
  closeBtn.addEventListener('click', () => close());
  $('.talk-done-close').addEventListener('click', () => close());
  $('.talk-back').addEventListener('click', backToForm);
  $('.talk-scrim').addEventListener('click', () => close());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (state === 'open' || state === 'opening')) { e.stopPropagation(); close(); } });
  // Cualquier "Hablemos" / "Cotizar" de la página abre el mismo panel (con el servicio precargado)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-contact]');
    if (!a || talk.contains(a)) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // nueva pestaña: deja ir a contacto.html
    e.preventDefault();
    open(a.dataset.contact || '');
  });

  /* ---------- Validación ---------- */
  const rules = {
    't-name': (v) => (!v.trim() ? 'f.err.required' : !/^[a-zA-ZÀ-ÿñÑ\s'.-]{2,80}$/.test(v.trim()) ? 'f.err.name' : ''),
    't-email': (v) => (!v.trim() ? 'f.err.required' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'f.err.email'),
    't-message': (v) => (!v.trim() ? 'f.err.required' : v.trim().length >= 10 ? '' : 'f.err.min10'),
  };
  function check(id) {
    const el = document.getElementById(id);
    const field = el.closest('.field');
    const key = rules[id](el.value);
    field.classList.toggle('has-error', !!key);
    el.setAttribute('aria-invalid', String(!!key));
    const err = field.querySelector('.error span');
    err.textContent = key ? t(key) : '';
    err.dataset.key = key;
    return !key;
  }
  Object.keys(rules).forEach((id) => {
    const el = document.getElementById(id);
    el.addEventListener('blur', () => { if (el.value) check(id); });
    el.addEventListener('input', () => { if (el.closest('.field').classList.contains('has-error')) check(id); });
  });
  document.addEventListener('mood:lang', () => {
    $$('.error span').forEach((s) => { if (s.dataset.key) s.textContent = t(s.dataset.key); });
  });

  /* ---------- Envío ---------- */
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submit.disabled || submit.classList.contains('is-sending')) return; // doble clic / doble Enter: un solo envío
    status.textContent = '';
    const ok = Object.keys(rules).map(check);
    if (ok.includes(false)) { form.querySelector('[aria-invalid="true"]')?.focus(); return; }
    if (form.elements._honey.value) { showDone(); return; } // bots

    const data = new FormData(form);
    data.delete('_honey');
    data.set('idioma', window.MOOD.lang);
    data.set('origen', 'm-hablemos');

    submit.classList.add('is-sending');
    submit.disabled = true;
    $('.submit-text', submit).textContent = t('f.sending');
    try {
      const endpoint = form.dataset.endpoint;
      if (endpoint) {
        const res = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(res.status);
      } else {
        console.warn('[MOOD] Formulario sin data-endpoint: el envío es solo una demostración.', Object.fromEntries(data));
        await new Promise((r) => setTimeout(r, 900));
      }
      showDone();
    } catch (err) {
      // sin red (fetch rechazado) o servidor con error: mensajes distintos, el texto escrito se conserva
      status.textContent = t(err instanceof TypeError || navigator.onLine === false ? 'f.err.net' : 'f.err.send');
    } finally {
      submit.classList.remove('is-sending');
      submit.disabled = false;
      $('.submit-text', submit).textContent = t('f.submit');
    }
  });

  // Formulario ↔ confirmación dentro del mismo panel (mismo alto, crossfade con blur)
  function swap(show, hide, after) {
    inner.style.minHeight = `${inner.offsetHeight}px`;
    inner.classList.add('is-swapping');
    setTimeout(() => {
      hide.hidden = true;
      show.hidden = false;
      requestAnimationFrame(() => {
        inner.classList.remove('is-swapping');
        inner.style.minHeight = '';
        after?.();
      });
    }, reduce ? 0 : 220);
  }
  function showDone() {
    swap(done, form, () => { done.classList.add('is-in'); done.focus({ preventScroll: true }); });
  }
  function backToForm() {
    swap(form, done, () => { resetForm(true); $('#t-name').focus({ preventScroll: true }); });
  }
  function resetForm(keepView) {
    form.reset();
    delete msg.dataset.prefill;
    $$('.has-error').forEach((f) => f.classList.remove('has-error'));
    $$('[aria-invalid]').forEach((f) => f.removeAttribute('aria-invalid'));
    $$('.error span').forEach((s) => { s.textContent = ''; s.dataset.key = ''; });
    done.classList.remove('is-in');
    status.textContent = '';
    if (!keepView) { done.hidden = true; form.hidden = false; }
  }
})();

/* En móvil, al llegar al cierre (que ya tiene su propio botón "Hablemos"), el botón flotante se aparta
   para no quedar pegado al pie (Lima · Bogotá · Panamá / ©). */
(() => {
  const cta = document.querySelector('.cp-e');
  if (!cta || !('IntersectionObserver' in window)) return;
  const narrow = matchMedia('(max-width: 1023px)');
  let seen = false;
  const sync = () => document.documentElement.classList.toggle('talk-away', narrow.matches && seen);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: 0.01 }).observe(cta);
  narrow.addEventListener?.('change', sync);
})();
