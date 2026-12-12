/* MOOD — gota flotante "Hablemos".
   Un solo elemento con tres estados: gota → formulario → confirmación → gota.
   El panel crece desde la gota (clip-path) y vuelve a ella al cerrarse. */
(() => {
  const talk = document.querySelector('[data-talk]');
  if (!talk) return;
  const $ = (s, c = talk) => c.querySelector(s);
  const $$ = (s, c = talk) => [...c.querySelectorAll(s)];
  const t = (k) => window.MOOD.t(k);
  const reduce = window.MOOD.reduceMotion;

  const btn = $('.talk-btn');
  const panel = $('.talk-panel');
  const inner = $('.talk-inner');
  const form = $('.talk-form');
  const done = $('.talk-done');
  const submit = $('.talk-submit');
  const status = $('.talk-status');
  const AUTO_CLOSE = 4200;
  const OPEN_MS = reduce ? 0 : 900;
  const CLOSE_MS = reduce ? 0 : 400;
  let autoTimer = 0, settleTimer = 0, closeTimer = 0;

  // Aparece cuando termina el loader (o a los 3 s si algo falla)
  const ready = () => talk.classList.add('is-ready');
  document.addEventListener('mood:ready', ready, { once: true });
  setTimeout(ready, 3000);

  /* ---------- Abrir / cerrar ---------- */
  const isOpen = () => talk.classList.contains('is-open');

  function open() {
    if (isOpen()) return;
    clearTimeout(closeTimer);
    panel.hidden = false;
    talk.classList.remove('is-landing');
    talk.classList.add('is-open');
    btn.setAttribute('aria-expanded', 'true');
    settleTimer = setTimeout(() => talk.classList.add('is-settled'), OPEN_MS);
    setTimeout(() => $('#t-name').focus({ preventScroll: true }), reduce ? 0 : 320);
  }

  function close({ returnFocus = true } = {}) {
    if (!isOpen()) return;
    clearTimeout(autoTimer);
    clearTimeout(settleTimer);
    talk.classList.remove('is-open', 'is-settled');
    btn.setAttribute('aria-expanded', 'false');
    if (returnFocus) btn.focus({ preventScroll: true });
    closeTimer = setTimeout(() => {
      panel.hidden = true;
      if (!done.hidden) resetForm();
      // La gota "aterriza" de vuelta con un pequeño rebote
      if (!reduce) {
        talk.classList.add('is-landing');
        setTimeout(() => talk.classList.remove('is-landing'), 720);
      }
    }, CLOSE_MS);
  }

  btn.addEventListener('click', open);
  $('.talk-close').addEventListener('click', () => close());
  $('.talk-done-close').addEventListener('click', () => close());
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });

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
    status.textContent = '';
    const ok = Object.keys(rules).map(check);
    if (ok.includes(false)) { form.querySelector('[aria-invalid="true"]')?.focus(); return; }
    if (form.elements._honey.value) { showDone(); return; } // bots

    const data = new FormData(form);
    data.delete('_honey');
    data.set('idioma', window.MOOD.lang);
    data.set('origen', 'gota-hablemos');

    submit.classList.add('is-sending');
    submit.disabled = true;
    $('.submit-text', submit).textContent = t('f.sending');
    try {
      const endpoint = form.dataset.endpoint;
      if (endpoint) {
        const res = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(res.status);
      } else {
        console.warn('[MOOD] Gota sin data-endpoint: el envío es solo una demostración.', Object.fromEntries(data));
        await new Promise((r) => setTimeout(r, 900));
      }
      showDone();
    } catch {
      status.textContent = t('f.err.send');
    } finally {
      submit.classList.remove('is-sending');
      submit.disabled = false;
      $('.submit-text', submit).textContent = t('f.submit');
    }
  });

  // Formulario → confirmación dentro del mismo panel (mismo alto, crossfade con blur)
  function showDone() {
    inner.style.minHeight = `${inner.offsetHeight}px`;
    inner.classList.add('is-swapping');
    setTimeout(() => {
      form.hidden = true;
      done.hidden = false;
      requestAnimationFrame(() => {
        inner.classList.remove('is-swapping');
        done.classList.add('is-in');
        done.style.setProperty('--auto', `${AUTO_CLOSE}ms`);
        requestAnimationFrame(() => done.classList.add('is-counting'));
        done.focus({ preventScroll: true });
      });
      autoTimer = setTimeout(() => close(), AUTO_CLOSE);
    }, reduce ? 0 : 220);
  }

  function resetForm() {
    form.reset();
    $$('.has-error').forEach((f) => f.classList.remove('has-error'));
    $$('[aria-invalid]').forEach((f) => f.removeAttribute('aria-invalid'));
    $$('.error span').forEach((s) => { s.textContent = ''; s.dataset.key = ''; });
    done.classList.remove('is-in', 'is-counting');
    done.hidden = true;
    form.hidden = false;
    inner.style.minHeight = '';
  }
})();
