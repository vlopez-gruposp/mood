/* MOOD — utilidades compartidas: idioma, menú móvil, cursor y transición de página. */
(() => {
  const dict = window.MOOD_I18N;
  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- Idioma ---------- */
  const fromQuery = new URLSearchParams(location.search).get('lang');
  let lang = (fromQuery && dict[fromQuery]) ? fromQuery
    : (localStorage.getItem('mood-lang') || (navigator.language || 'es').slice(0, 2));
  if (!dict[lang]) lang = 'es';

  function t(key) { return (dict[lang] && dict[lang][key]) ?? dict.es[key] ?? key; }

  function applyLang(next, { animate = false } = {}) {
    lang = dict[next] ? next : 'es';
    localStorage.setItem('mood-lang', lang);
    root.lang = lang;

    const swap = () => {
      document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
      document.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
      document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
        el.dataset.i18nAttr.split(';').forEach((pair) => {
          const [attr, key] = pair.split(':').map((s) => s.trim());
          if (attr && key) el.setAttribute(attr, t(key));
        });
      });
      const titleKey = document.body.dataset.titleKey || 'meta.title';
      document.title = t(titleKey);
      document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.desc'));
      document.querySelectorAll('.lang-toggle').forEach((btn) => {
        btn.dataset.active = lang;
        btn.setAttribute('aria-label', lang === 'es' ? 'Switch to English' : 'Cambiar a español');
        btn.querySelectorAll('[data-lang]').forEach((s) => s.setAttribute('aria-current', String(s.dataset.lang === lang)));
      });
      document.dispatchEvent(new CustomEvent('mood:lang', { detail: { lang } }));
    };

    if (animate && !reduceMotion) {
      // Crossfade con blur: oculta el "salto" entre los dos idiomas.
      root.classList.add('is-lang-out');
      setTimeout(() => {
        swap();
        requestAnimationFrame(() => root.classList.remove('is-lang-out'));
      }, 160);
    } else {
      swap();
    }
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.lang-toggle');
    if (!btn) return;
    applyLang(lang === 'es' ? 'en' : 'es', { animate: true });
  });

  /* ---------- Menú móvil ---------- */
  const menuBtn = document.querySelector('.nav-burger');
  const menu = document.querySelector('.mobile-menu');
  /* marca la sección visible en el menú (palabra verde + flecha) */
  function markCurrent() {
    const links = [...menu.querySelectorAll('.mm-nav a')];
    let cur = links[0];
    for (const a of links) {
      const el = document.querySelector(a.getAttribute('href'));
      if (el && el.getBoundingClientRect().top <= innerHeight * 0.5) cur = a;
    }
    links.forEach((a) => a.toggleAttribute('aria-current', a === cur));
    cur?.setAttribute('aria-current', 'true');
  }
  const clockEl = menu?.querySelector('.mm-time');
  const fmt = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: false });
  function tick() { if (clockEl) clockEl.textContent = fmt.format(new Date()) + ' ·'; }
  function setMenu(open) {
    if (!menu) return;
    root.classList.toggle('menu-open', open);
    menuBtn?.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
    menu.inert = !open;
    window.moodLenis?.[open ? 'stop' : 'start']();
    if (open) markCurrent();
    // hora local de las oficinas (las tres comparten UTC-5), viva mientras el menú está abierto
    clearInterval(setMenu.clock);
    if (open) { tick(); setMenu.clock = setInterval(tick, 15000); }
    if (open) menu.querySelector('a')?.focus({ preventScroll: true });
  }
  menuBtn?.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  menu?.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); menuBtn?.focus(); } });
  if (menu) menu.inert = true;
  // el menú solo existe bajo 1024px: si la ventana se agranda con el menú abierto, se cierra y se libera el scroll
  const deskMq = matchMedia('(min-width: 1024px)');
  const onDesk = () => { if (deskMq.matches && root.classList.contains('menu-open')) setMenu(false); };
  deskMq.addEventListener?.('change', onDesk);
  addEventListener('resize', onDesk, { passive: true });

  /* ---------- Cursor: M + punto verde (solo puntero fino y sin movimiento reducido) ----------
     El punto es la punta del puntero y casi no se retrasa; la M lo sigue con más inercia.
     El cursor nativo solo se oculta cuando este ya está funcionando (clase has-cursor). */
  if (finePointer && !reduceMotion) {
    const cursor = document.createElement('div');
    cursor.className = 'cursor';
    cursor.setAttribute('aria-hidden', 'true');
    cursor.innerHTML =
      '<span class="cursor-m"><span class="cursor-m-inner"><svg viewBox="45 61 176 116">' +
      '<ellipse cx="81.2" cy="123" rx="24.6" ry="59.1" transform="rotate(29 81.2 123)"/>' +
      '<ellipse cx="136.7" cy="114.6" rx="24.6" ry="59" transform="rotate(29 136.7 114.6)"/>' +
      '<ellipse cx="184.6" cy="122.9" rx="24.6" ry="59" transform="rotate(29 184.6 122.9)"/>' +
      '</svg></span></span><span class="cursor-dot"><i></i></span>';
    document.body.appendChild(cursor);
    const mEl = cursor.querySelector('.cursor-m');
    const dotEl = cursor.querySelector('.cursor-dot');
    // Punto del isotipo dentro de la M de 32px (ancla donde se apoya el punto)
    const MW = 32, AX = MW * ((201 - 45) / 176), AY = MW * (116 / 176) * ((156 - 61) / 116);
    const target = { x: -100, y: -100 }, dot = { ...target }, m = { ...target };
    let running = false, last = 0, shown = false;
    const HOT = 'a, button, [role="button"], [role="option"], label, select, summary, [data-cursor]';
    const TEXT = 'input:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]), textarea, [contenteditable="true"]';

    const loop = (now) => {
      const dt = Math.min(64, now - (last || now)) / 16.667; last = now;
      // Interpolación independiente de los FPS
      const kd = 1 - Math.pow(1 - 0.5, dt), km = 1 - Math.pow(1 - 0.2, dt);
      dot.x += (target.x - dot.x) * kd; dot.y += (target.y - dot.y) * kd;
      m.x += (target.x - m.x) * km; m.y += (target.y - m.y) * km;
      dotEl.style.transform = `translate3d(${dot.x}px,${dot.y}px,0)`;
      mEl.style.transform = `translate3d(${m.x - AX}px,${m.y - AY}px,0)`;
      const settled = Math.abs(target.x - m.x) + Math.abs(target.y - m.y) < 0.1;
      if (settled) { running = false; last = 0; return; }
      requestAnimationFrame(loop);
    };
    const kick = () => { if (!running) { running = true; requestAnimationFrame(loop); } };

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      target.x = e.clientX; target.y = e.clientY;
      if (!shown) {
        Object.assign(dot, target); Object.assign(m, target);
        shown = true; cursor.classList.add('is-on'); root.classList.add('has-cursor');
      }
      const el = e.target instanceof Element ? e.target : null;
      cursor.classList.toggle('is-off', !!el?.closest(TEXT)); // en campos de texto, cursor nativo
      cursor.classList.toggle('is-hot', !!el?.closest(HOT));
      kick();
    }, { passive: true });
    window.addEventListener('pointerdown', () => cursor.classList.add('is-down'), { passive: true });
    window.addEventListener('pointerup', () => cursor.classList.remove('is-down'), { passive: true });
    document.documentElement.addEventListener('pointerleave', () => cursor.classList.remove('is-on'));
    document.documentElement.addEventListener('pointerenter', () => shown && cursor.classList.add('is-on'));
    window.addEventListener('blur', () => cursor.classList.remove('is-down'));
  }

  /* ---------- Botones magnéticos ---------- */
  if (finePointer && !reduceMotion && window.gsap) {
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'elastic.out(1, 0.4)' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'elastic.out(1, 0.4)' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.25);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.25);
      });
      el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });
  }

  /* ---------- Transición entre páginas (disco que crece desde el clic) ---------- */
  const wipe = document.createElement('div');
  wipe.className = 'page-wipe';
  wipe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(wipe);

  if (sessionStorage.getItem('mood-wipe') && !reduceMotion) {
    sessionStorage.removeItem('mood-wipe');
    wipe.classList.add('is-covering');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      wipe.classList.remove('is-covering');
      wipe.classList.add('is-leaving');
      setTimeout(() => wipe.classList.remove('is-leaving'), 700);
    }));
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-transition]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || reduceMotion) return;
    e.preventDefault();
    const href = a.getAttribute('href');
    const r = Math.hypot(innerWidth, innerHeight) * 1.1;
    wipe.style.setProperty('--x', `${e.clientX || innerWidth / 2}px`);
    wipe.style.setProperty('--y', `${e.clientY || innerHeight / 2}px`);
    wipe.style.setProperty('--r', `${r}px`);
    wipe.classList.add('is-entering');
    sessionStorage.setItem('mood-wipe', '1');
    setTimeout(() => { location.href = href + (href.includes('?') ? '&' : '?') + 'lang=' + lang; }, 520);
  });
  // Si el usuario vuelve con el botón "atrás" (bfcache), no dejar la pantalla tapada.
  window.addEventListener('pageshow', (e) => { if (e.persisted) wipe.className = 'page-wipe'; });

  window.MOOD = { t, applyLang, get lang() { return lang; }, reduceMotion, finePointer };
  applyLang(lang);
})();
