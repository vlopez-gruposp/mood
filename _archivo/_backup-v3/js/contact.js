/* MOOD — formulario de contacto: selector de país, validación accesible y envío. */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const t = (k) => window.MOOD.t(k);
  const form = $('.form');
  const wrap = $('.form-wrap');
  const success = $('.success');
  const submit = $('.submit');
  const status = $('.form-status');

  // Reveals
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
  }), { threshold: 0.1 });
  $$('[data-reveal]').forEach((el) => io.observe(el));

  /* ---------- Selector de país ---------- */
  const cs = $('[data-cselect]');
  const trigger = $('.cs-trigger', cs);
  const list = $('.cs-list', cs);
  const options = $$('.cs-option', cs);
  const hidden = $('#f-country');
  const flag = $('.cs-flag', cs);
  const valueEl = $('.cs-value', cs);
  const prefix = $('#phone-prefix');
  const phone = $('#f-phone');
  let active = 0;

  // Nombres de país en el idioma activo (Intl), con respaldo en español.
  const FALLBACK = { PE: 'Perú', CO: 'Colombia', PA: 'Panamá', AR: 'Argentina', BO: 'Bolivia', CL: 'Chile', CR: 'Costa Rica', EC: 'Ecuador', SV: 'El Salvador', ES: 'España', US: 'Estados Unidos', GT: 'Guatemala', HN: 'Honduras', MX: 'México', NI: 'Nicaragua', PY: 'Paraguay', UY: 'Uruguay', VE: 'Venezuela' };
  function countryName(code) {
    try { return new Intl.DisplayNames([window.MOOD.lang], { type: 'region' }).of(code) || FALLBACK[code]; }
    catch { return FALLBACK[code]; }
  }
  function renderNames() {
    options.forEach((o) => { $('.cs-name', o).textContent = countryName(o.dataset.value); });
    const sel = options.find((o) => o.getAttribute('aria-selected') === 'true');
    valueEl.textContent = countryName(sel.dataset.value);
  }

  function choose(i) {
    const o = options[i];
    options.forEach((x) => x.setAttribute('aria-selected', String(x === o)));
    hidden.value = o.dataset.value;
    flag.src = $('img', o).src;
    valueEl.textContent = $('.cs-name', o).textContent;
    prefix.textContent = o.dataset.dial;
    phone.style.setProperty('--prefix-w', `${o.dataset.dial.length}ch`);
  }
  function setActive(i) {
    active = (i + options.length) % options.length;
    options.forEach((o, k) => o.classList.toggle('is-active', k === active));
    list.setAttribute('aria-activedescendant', options[active].id);
    options[active].scrollIntoView({ block: 'nearest' });
  }
  function open() {
    cs.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
    setActive(options.findIndex((o) => o.getAttribute('aria-selected') === 'true'));
    list.focus({ preventScroll: true });
  }
  function close(focusTrigger = true) {
    if (!cs.classList.contains('is-open')) return;
    cs.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
    if (focusTrigger) trigger.focus({ preventScroll: true });
  }

  trigger.addEventListener('click', () => (cs.classList.contains('is-open') ? close() : open()));
  trigger.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(); }
  });
  options.forEach((o, i) => {
    o.addEventListener('click', () => { choose(i); close(); });
    o.addEventListener('pointermove', () => { if (active !== i) setActive(i); });
  });
  let typed = '', typedTimer;
  list.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); close(); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'Tab') { choose(active); close(false); }
    else if (e.key.length === 1) {
      // Búsqueda al teclear: "co" → Colombia
      clearTimeout(typedTimer);
      typed += e.key.toLowerCase();
      typedTimer = setTimeout(() => (typed = ''), 600);
      const norm = (x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      const k = options.findIndex((o) => norm($('.cs-name', o).textContent).startsWith(norm(typed)));
      if (k > -1) setActive(k);
    }
  });
  document.addEventListener('pointerdown', (e) => { if (!cs.contains(e.target)) close(false); });

  renderNames();
  choose(0);

  // El celular solo admite dígitos (como en mood.pe)
  phone.addEventListener('input', () => {
    const clean = phone.value.replace(/\D/g, '').slice(0, 15);
    if (clean !== phone.value) phone.value = clean;
  });

  /* ---------- Validación ---------- */
  const rules = {
    'f-name': (v) => (!v.trim() ? 'f.err.required' : !/^[a-zA-ZÀ-ÿñÑ\s]{3,80}$/.test(v.trim()) ? 'f.err.name' : ''),
    'f-company': (v) => (v.trim().length >= 2 ? '' : 'f.err.required'),
    'f-email': (v) => (!v.trim() ? 'f.err.required' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'f.err.email'),
    'f-phone': (v) => (!v.trim() ? 'f.err.required' : /^\d{7,15}$/.test(v.trim()) ? '' : 'f.err.phone'),
    'f-message': (v) => (!v.trim() ? 'f.err.required' : v.trim().length >= 10 ? '' : 'f.err.min10'),
    'f-consent': (_, el) => (el.checked ? '' : 'f.err.consent'),
  };

  function check(id) {
    const el = document.getElementById(id);
    const field = el.closest('.field');
    const key = rules[id](el.value, el);
    field.classList.toggle('has-error', !!key);
    el.setAttribute('aria-invalid', String(!!key));
    const err = field.querySelector('.error span');
    if (err) { err.textContent = key ? t(key) : ''; err.dataset.key = key; }
    return !key;
  }

  Object.keys(rules).forEach((id) => {
    const el = document.getElementById(id);
    // Valida al salir del campo; una vez marcado con error, revalida mientras escribe.
    el.addEventListener('blur', () => { if (el.value || el.type === 'checkbox') check(id); });
    el.addEventListener('input', () => { if (el.closest('.field').classList.contains('has-error')) check(id); });
    el.addEventListener('change', () => { if (el.type === 'checkbox') check(id); });
  });

  // Traducir errores y países al cambiar de idioma
  document.addEventListener('mood:lang', () => {
    $$('.error span').forEach((s) => { if (s.dataset.key) s.textContent = t(s.dataset.key); });
    renderNames();
    if (submit.classList.contains('is-sending')) $('.submit-text').textContent = t('f.sending');
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = '';
    const results = Object.keys(rules).map(check);
    if (results.includes(false)) {
      form.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    // Honeypot: los bots llenan el campo oculto
    if (form.elements._honey.value) return showSuccess();

    const data = new FormData(form);
    data.delete('_honey');
    const sel = options.find((o) => o.getAttribute('aria-selected') === 'true');
    data.set('pais', FALLBACK[sel.dataset.value]);
    data.set('celular', `${sel.dataset.dial} ${data.get('celular')}`);
    data.set('idioma', window.MOOD.lang);

    submit.classList.add('is-sending');
    $('.submit-text').textContent = t('f.sending');

    try {
      const endpoint = form.dataset.endpoint;
      if (endpoint) {
        const res = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(res.status);
      } else {
        // Sin endpoint configurado: modo demostración.
        console.warn('[MOOD] Formulario sin data-endpoint: el envío es solo una demostración.', Object.fromEntries(data));
        await new Promise((r) => setTimeout(r, 900));
      }
      showSuccess();
    } catch (err) {
      status.textContent = t('f.err.send');
    } finally {
      submit.classList.remove('is-sending');
      $('.submit-text').textContent = t('f.submit');
    }
  });

  function showSuccess() {
    wrap.classList.add('is-out');
    setTimeout(() => {
      wrap.hidden = true;
      success.hidden = false;
      requestAnimationFrame(() => success.classList.add('is-in'));
      success.focus({ preventScroll: false });
    }, 260);
  }

  $('.again').addEventListener('click', () => {
    form.reset();
    choose(0);
    form.querySelectorAll('.has-error').forEach((f) => f.classList.remove('has-error'));
    success.classList.remove('is-in');
    success.hidden = true;
    wrap.hidden = false;
    requestAnimationFrame(() => wrap.classList.remove('is-out'));
    $('#f-name').focus();
  });
})();
