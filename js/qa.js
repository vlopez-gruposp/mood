/* MOOD — panel de pruebas (solo se carga con ?qa en la URL; no afecta a los visitantes).
   Sirve para validar a mano, en cualquier dispositivo:
   - Tamaño real de los controles: marca en rojo todo lo pulsable de menos de 44 × 44 px.
   - Pantalla: ancho × alto, orientación y alto visible (con el teclado abierto baja el alto visible).
   - Carga lenta y sin conexión de imágenes / video  (?qa=slow  ·  ?qa=offline, con node serve.mjs).
   - Formulario: envío lento, error del servidor, sin conexión y doble clic (un solo envío).
   - Navegación: doble clic en el menú (debe aterrizar en el mismo sitio).
   Uso: http://localhost:5173/?qa   ·   http://localhost:5173/?qa=slow   ·   http://localhost:5173/?qa=offline */
(() => {
  const mode = new URLSearchParams(location.search).get('qa') || '';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const log = [];
  const say = (txt, ok) => { log.unshift(`${ok === false ? '✗' : ok ? '✓' : '·'} ${txt}`); log.length = Math.min(log.length, 8); paint(); };

  /* ---------- Medios lentos o caídos (rutas especiales de serve.mjs) ---------- */
  const breakMedia = () => {
  if (mode === 'slow' || mode === 'offline') {
    const pre = mode === 'slow' ? '/__slow' : '/__fail';
    const fix = (u) => (u && !/^(https?:|data:|blob:)/.test(u) && !u.startsWith('/__') ? `${pre}/${u.replace(/^\.?\//, '')}` : u);
    $$('video').forEach((v) => {
      $$('source', v).forEach((s) => s.setAttribute('src', fix(s.getAttribute('src'))));
      if (v.getAttribute('src')) v.setAttribute('src', fix(v.getAttribute('src')));
      v.load();
      v.addEventListener('error', () => say(`video sin cargar (${mode}): la portada sigue`, true), { once: true, capture: true });
    });
    $$('img').forEach((i) => { const u = i.getAttribute('src'); if (u) i.setAttribute('src', fix(u)); });
    // las fotos de Historia se crean más tarde: también pasan por la ruta lenta / caída
    const patchReels = () => { const P = window.MOOD_PHOTOS; if (P?.reels) Object.keys(P.reels).forEach((k) => (P.reels[k] = `../..${pre}/assets/history/${P.reels[k]}`)); };
    if (window.MOOD_PHOTOS) patchReels(); else document.addEventListener('DOMContentLoaded', patchReels, { once: true });
    say(`modo ${mode}: medios por ${pre}/`);
  }
  };

  /* ---------- fetch simulado para el formulario ---------- */
  const realFetch = window.fetch.bind(window);
  let netMode = '', sends = 0;
  window.fetch = (url, opt) => {
    if (String(url).includes('/__qa-form')) {
      sends++;
      if (netMode === 'offline') return Promise.reject(new TypeError('Failed to fetch (simulado)'));
      if (netMode === 'error') return new Promise((r) => setTimeout(() => r(new Response('{}', { status: 500 })), 700));
      return new Promise((r) => setTimeout(() => r(new Response('{"ok":true}', { status: 200 })), netMode === 'slow' ? 4000 : 600));
    }
    return realFetch(url, opt);
  };
  const form = $('.talk-form');
  const useForm = (m) => {
    netMode = m;
    if (form) { form.dataset.qaEndpoint ||= form.dataset.endpoint || ''; form.dataset.endpoint = '/__qa-form'; }
    say(`formulario: ${m === 'ok' ? 'envío normal' : m === 'slow' ? 'envío lento (4 s)' : m === 'error' ? 'error del servidor' : 'sin conexión'}`);
  };
  const fill = () => {
    const set = (id, v) => { const el = document.getElementById(id); if (el) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); } };
    set('t-name', 'Prueba QA'); set('t-email', 'qa@example.com'); set('t-message', 'Mensaje de prueba del panel QA.');
  };
  const openTalk = () => new Promise((r) => {
    const b = $('.talk-btn');
    if (!$('.talk.is-open')) b?.click();
    setTimeout(r, 1100);
  });
  async function dblSubmit() {
    await openTalk();
    if ($('.talk-done') && !$('.talk-done').hidden) { say('el formulario ya fue enviado: recarga para repetir', false); return; }
    useForm('ok'); fill(); sends = 0;
    const s = $('.talk-submit');
    s.click(); s.click();
    setTimeout(() => s.click(), 60);
    setTimeout(() => say(`doble clic en Enviar → ${sends} envío(s)`, sends === 1), 1600);
  }
  async function sendWith(m) { await openTalk(); useForm(m); fill(); $('.talk-submit')?.click(); }

  /* ---------- doble clic en el menú ---------- */
  function dblNav() {
    const a = $('.nav a[href="#nosotros"], a[href="#nosotros"]');
    if (!a || !window.MOOD_JOURNEY) { say('no hay enlace a Nosotros', false); return; }
    a.click(); setTimeout(() => a.click(), 90);
    setTimeout(() => {
      const want = window.MOOD_JOURNEY.anchorY('nosotros'), d = Math.abs(scrollY - want);
      say(`doble clic en "Nosotros" → aterriza a ${Math.round(d)} px del destino`, d < 6);
    }, 2600);
  }

  /* ---------- controles: tamaño real ---------- */
  let marks = [];
  function audit() {
    marks.forEach((m) => m.remove()); marks = [];
    const small = [];
    $$('a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=tab]').forEach((el) => {
      if (el.closest('.qa')) return;
      const b = el.getBoundingClientRect(), cs = getComputedStyle(el);
      if (!b.width || !b.height || cs.visibility === 'hidden' || el.closest('[inert]')) return;
      if (b.bottom < 0 || b.top > innerHeight) return; // solo lo que está en pantalla
      // área táctil real: incluye ::after ampliado si lo hay
      const af = getComputedStyle(el, '::after');
      let w = b.width, h = b.height;
      if (af.content !== 'none' && af.position === 'absolute') { w = Math.max(w, b.width - parseFloat(af.left) - parseFloat(af.right)); h = Math.max(h, b.height - parseFloat(af.top) - parseFloat(af.bottom)); }
      if (w < 44 || h < 44) {
        small.push(`${(el.getAttribute('aria-label') || el.textContent || el.name || el.tagName).trim().slice(0, 18)} ${Math.round(w)}×${Math.round(h)}`);
        const m = document.createElement('i');
        m.className = 'qa-mark';
        Object.assign(m.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
        document.body.appendChild(m); marks.push(m);
      }
    });
    say(small.length ? `controles < 44 px en pantalla: ${small.join(' · ')}` : 'todos los controles en pantalla miden ≥ 44 px', !small.length);
    setTimeout(() => { marks.forEach((m) => m.remove()); marks = []; }, 4000);
  }

  /* ---------- panel ---------- */
  const css = document.createElement('style');
  css.textContent = `
    .qa { position: fixed; z-index: 3000; left: 8px; top: 64px; width: min(300px, calc(100vw - 16px)); padding: 10px; border-radius: 14px;
      background: rgba(7,7,7,.9); color: #f4f4f4; font: 500 11px/1.35 ui-monospace, Menlo, Consolas, monospace; box-shadow: 0 8px 30px rgba(0,0,0,.35); }
    .qa.is-min > :not(.qa-h) { display: none; }
    .qa-h { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .qa-h b { color: #b6e003; }
    .qa button { min-height: 44px; min-width: 44px; padding: 6px 10px; margin: 3px 3px 0 0; border-radius: 10px; background: #222; color: inherit; font: inherit; border: 1px solid #444; cursor: pointer; }
    .qa-v { margin: 6px 0; color: #cfcfcf; }
    .qa-log { margin-top: 6px; max-height: 150px; overflow: auto; white-space: pre-wrap; }
    .qa-mark { position: fixed; z-index: 2999; pointer-events: none; outline: 2px solid #ff3b30; background: rgba(255,59,48,.15); border-radius: 4px; }`;
  document.head.appendChild(css);
  const box = document.createElement('div');
  box.className = 'qa';
  box.innerHTML = `<div class="qa-h"><b>QA · MOOD</b><button data-a="min" aria-label="Minimizar panel">–</button></div>
    <p class="qa-v"></p>
    <div><button data-a="audit">Controles</button><button data-a="dblnav">Doble clic menú</button></div>
    <div><button data-a="dbl">Doble clic Enviar</button><button data-a="slow">Envío lento</button></div>
    <div><button data-a="error">Error servidor</button><button data-a="offline">Sin conexión</button></div>
    <div class="qa-log"></div>`;
  const vEl = $('.qa-v', box), logEl = $('.qa-log', box);
  function paint() {
    const vv = window.visualViewport;
    const kb = vv && innerHeight - vv.height > 120;
    vEl.textContent = `${innerWidth}×${innerHeight} · ${innerWidth > innerHeight ? 'horizontal' : 'vertical'} · visible ${vv ? Math.round(vv.height) : innerHeight}px${kb ? ' (teclado abierto)' : ''} · dpr ${+devicePixelRatio.toFixed(2)}`;
    logEl.textContent = log.join('\n');
  }
  box.addEventListener('click', (e) => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'min') box.classList.toggle('is-min');
    else if (a === 'audit') audit();
    else if (a === 'dblnav') dblNav();
    else if (a === 'dbl') dblSubmit();
    else if (a) sendWith(a);
  });
  // el panel queda fuera del "inert" que aplica el formulario al abrirse
  const mount = () => {
    document.body.appendChild(box); paint(); breakMedia();
    new MutationObserver(() => { if (box.inert) box.inert = false; }).observe(box, { attributes: true, attributeFilter: ['inert'] });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  addEventListener('resize', paint);
  window.visualViewport?.addEventListener('resize', paint);
  window.addEventListener('error', (e) => say(`error JS: ${e.message}`, false));
  window.addEventListener('unhandledrejection', (e) => say(`promesa rechazada: ${e.reason}`, false));
  document.addEventListener('mood:ready', () => say('página lista (mood:ready)', true));
})();
