/* MOOD — recorrido continuo con el scroll.
   Servicios es un solo escenario que se transforma: interfaz → red neuronal → audiencia →
   marca → video. Historia, equipo, marcas y brújula se encadenan (.chain): el último cuadro
   de cada capítulo es el primero del siguiente. Todo va atado al scroll nativo (scrub):
   no hay pasos, saltos ni scroll forzado.
   Sin GSAP o con movimiento reducido, cada escena se dibuja una vez en su estado final. */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const eio = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const eout = (t) => 1 - Math.pow(1 - t, 3);
  const ein = (t) => t * t * t;
  const stag = (m, d, w = 0.35) => clamp((m - d * w) / (1 - w));
  const TAU = Math.PI * 2;
  const isMobile = () => innerWidth < 1024;
  const PAPER = '244,244,244', INK = '7,7,7', LIME = '182,224,3';
  // Isotipo (coordenadas del logo): tres elipses a 29° y el punto
  const ELL = [[81.2, 123, 24.6, 59.1], [136.7, 114.6, 24.6, 59], [184.6, 122.9, 24.6, 59]];
  const A29 = (29 * Math.PI) / 180, C29 = Math.cos(A29), S29 = Math.sin(A29);
  const rng = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
  const shuffle = (arr, r) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  const rel = (el, base) => { const a = el.getBoundingClientRect(), b = base.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };
  const debounce = (fn, ms) => { let t = 0; return () => { clearTimeout(t); t = setTimeout(fn, ms); }; };
  const setClass = (el, c, on) => { if (el && el.classList.contains(c) !== on) el.classList.toggle(c, on); };
  const coverScale = (x, y, W, H, size) => (2 * Math.hypot(Math.max(x, W - x), Math.max(y, H - y))) / size + 0.5;
  const unitPx = () => innerHeight * (isMobile() ? 0.62 : 0.78);

  function canvas2d(cv) {
    const ctx = cv.getContext('2d');
    const c = { cv, ctx, w: 1, h: 1 };
    c.size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      c.w = cv.clientWidth || 1; c.h = cv.clientHeight || 1;
      const W = Math.round(c.w * dpr), H = Math.round(c.h * dpr);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    c.clear = () => ctx.clearRect(0, 0, c.w, c.h);
    return c;
  }

  /* ---------- Cerebro: puntos en 3D + conexiones a sus vecinos ---------- */
  function brainModel(n) {
    const r = rng(7), pts = [];
    const nc = Math.round(n * 0.13), nb = n - nc, ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < nb; i++) {
      const y = 1 - ((i + 0.5) / nb) * 2, rad = Math.sqrt(1 - y * y), th = ga * i, k = 0.8 + r() * 0.2;
      let x = Math.cos(th) * rad * k * 0.86, yy = y * k * 0.74;
      const z = Math.sin(th) * rad * k * 1.12;
      if (yy > 0.42) yy = 0.42 + (yy - 0.42) * 0.3;              // base aplanada
      if (yy < 0.15) x += Math.sign(x || 1) * 0.07 * (1 - Math.abs(x)); // cisura entre hemisferios
      yy -= z * 0.08;                                              // frontal más alto
      pts.push({ x, y: yy, z, g: 0 });
    }
    for (let i = 0; i < nc; i++) { // cerebelo
      const u = r() * TAU, v = Math.acos(2 * r() - 1);
      pts.push({ x: Math.cos(u) * Math.sin(v) * 0.4, y: 0.5 + Math.cos(v) * 0.17, z: -0.8 + Math.sin(u) * Math.sin(v) * 0.24, g: 0 });
    }
    const edges = [], adj = pts.map(() => []), seen = new Set();
    for (let i = 0; i < n; i++) {
      const best = [];
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y, dz = pts[i].z - pts[j].z, d = dx * dx + dy * dy + dz * dz;
        if (best.length < 3) { best.push([d, j]); best.sort((a, b) => a[0] - b[0]); }
        else if (d < best[2][0]) { best[2] = [d, j]; best.sort((a, b) => a[0] - b[0]); }
      }
      for (const [, j] of best) {
        const key = i < j ? i * n + j : j * n + i;
        if (seen.has(key)) continue;
        seen.add(key); adj[i].push(edges.length); adj[j].push(edges.length); edges.push([i, j]);
      }
    }
    return { pts, edges, adj };
  }
  function project(m, out, a, tilt, cx, cy, R) {
    const ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let i = 0; i < m.pts.length; i++) {
      const p = m.pts[i], o = out[i];
      const x = p.x * ca + p.z * sa;
      let z = -p.x * sa + p.z * ca;
      const y = p.y * ct - z * st;
      z = p.y * st + z * ct;
      const f = 3 / (3 + z);
      o.x = cx + x * R * f; o.y = cy + y * R * f; o.d = clamp(0.55 - z * 0.42, 0.12, 1);
    }
  }
  function makePulses(m, count, r) {
    return Array.from({ length: count }, () => ({ e: (r() * m.edges.length) | 0, dir: r() < 0.5 ? 0 : 1, p: r(), v: 0.9 + r() * 1.5 }));
  }
  function stepPulses(m, pulses, dt, r) {
    for (const s of pulses) {
      s.p += dt * s.v;
      if (s.p < 1) continue;
      const end = m.edges[s.e][1 - s.dir];
      m.pts[end].g = 1;
      const opts = m.adj[end], ne = opts[(r() * opts.length) | 0];
      s.dir = m.edges[ne][0] === end ? 0 : 1; s.e = ne; s.p = 0;
    }
    const k = Math.exp(-dt * 2.4);
    for (const p of m.pts) p.g *= k;
  }
  function drawEdges(ctx, m, P, A, color) {
    for (const near of [false, true]) {
      ctx.strokeStyle = `rgba(${color},${(near ? 0.2 : 0.07) * A})`;
      ctx.lineWidth = near ? 1 : 0.8;
      ctx.beginPath();
      for (const [a, b] of m.edges) {
        if ((P[a].d + P[b].d > 1.1) !== near) continue;
        ctx.moveTo(P[a].x, P[a].y); ctx.lineTo(P[b].x, P[b].y);
      }
      ctx.stroke();
    }
  }
  function drawPulses(ctx, m, P, pulses, A) {
    ctx.strokeStyle = `rgba(${LIME},${0.8 * A})`; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const s of pulses) {
      const a = P[m.edges[s.e][s.dir]], b = P[m.edges[s.e][1 - s.dir]];
      ctx.moveTo(a.x, a.y); ctx.lineTo(lerp(a.x, b.x, s.p), lerp(a.y, b.y, s.p));
    }
    ctx.stroke();
    ctx.fillStyle = `rgba(${LIME},${A})`;
    ctx.beginPath();
    for (const s of pulses) {
      const a = P[m.edges[s.e][s.dir]], b = P[m.edges[s.e][1 - s.dir]];
      const x = lerp(a.x, b.x, s.p), y = lerp(a.y, b.y, s.p);
      ctx.moveTo(x + 2.2, y); ctx.arc(x, y, 2.2, 0, TAU);
    }
    ctx.fill();
  }

  /* ---------- Motor común: un solo ticker para todos los capítulos ---------- */
  const chapters = [];
  let setTheme = () => {};
  let lastNow = performance.now();
  function tick() {
    const now = performance.now(), dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    for (const c of chapters) {
      // Visibilidad del capítulo encadenado: se evalúa cada cuadro contra la misma posición
      // que usan los pins (los callbacks de ScrollTrigger se perdían con scroll suave).
      if (c.live) c.live();
      if (c.ready && (c.active || c.dirty)) { c.dirty = false; c.render(now / 1000, dt); }
    }
  }
  function chapter({ stage, total, tl, measure, render, chainEl }) {
    const ch = { tl, measure, render, ready: false, active: false, dirty: true, total };
    const live = (self) => chainEl && setClass(chainEl, 'is-live', self.scroll() >= self.start - 1);
    const prev = tl.eventCallback('onUpdate');
    tl.eventCallback('onUpdate', () => { if (prev) prev(); ch.dirty = true; });
    ch.st = window.ScrollTrigger.create({
      trigger: stage, pin: true, start: 'top top', end: () => '+=' + Math.round(total * unitPx()),
      scrub: 0.5, animation: tl, anticipatePin: 1,
      onToggle: (self) => { ch.active = self.isActive; ch.dirty = true; live(self); },
      onEnter: live, onLeaveBack: live, onRefresh: live,
      onUpdate: () => (ch.dirty = true),
    });
    if (chainEl) ch.live = () => live(ch.st);
    chapters.push(ch);
    return ch;
  }

  /* =========================================================
     SERVICIOS
     ========================================================= */
  function buildServices(motion) {
    const sec = $('.svc');
    if (!sec) return;
    const stage = $('.svc-stage', sec), va = $('.svc-va', stage);
    const soft = $('.sv-soft', va), ai = $('.sv-ai', va), mkt = $('.sv-mkt', va), brand = $('.sv-brand', va);
    const video = $('.sv-video', stage), vclip = $('.vd-clip', video), vid = $('.vd', video);
    const N = isMobile() ? 240 : 460;
    const brain = brainModel(N);

    if (!motion) {
      // Estado final, dibujado una vez (y al cambiar el tamaño)
      const aiC = canvas2d($('.ai-canvas', ai)), mkC = canvas2d($('.mk-canvas', mkt));
      const P = brain.pts.map(() => ({ x: 0, y: 0, d: 1 }));
      const draw = () => {
        aiC.size(); aiC.clear();
        project(brain, P, 0.65, 0.2, aiC.w / 2, aiC.h * 0.52, Math.min(aiC.w, aiC.h) * 0.34);
        drawEdges(aiC.ctx, brain, P, 1, PAPER);
        for (let i = 0; i < N; i++) {
          const p = P[i], lit = i % 17 === 0;
          aiC.ctx.fillStyle = lit ? `rgb(${LIME})` : `rgba(${PAPER},${0.25 + p.d * 0.75})`;
          aiC.ctx.beginPath(); aiC.ctx.arc(p.x, p.y, lit ? 2.6 : 1 + p.d, 0, TAU); aiC.ctx.fill();
        }
        mkC.size(); mkC.clear();
        const r = rng(11), cx = mkC.w / 2, cy = mkC.h * 0.47;
        for (let i = 0; i < 260; i++) {
          const k = [0.55, 0.78, 1][i % 3] * (0.92 + r() * 0.16), a = r() * TAU;
          const on = i % 4 === 0;
          mkC.ctx.fillStyle = on ? `rgb(${LIME})` : `rgba(${INK},0.4)`;
          mkC.ctx.beginPath(); mkC.ctx.arc(cx + Math.cos(a) * k * mkC.w * 0.48, cy + Math.sin(a) * k * mkC.h * 0.46, on ? 2.4 : 1.6, 0, TAU); mkC.ctx.fill();
        }
      };
      draw();
      addEventListener('resize', debounce(draw, 200));
      document.fonts?.ready.then(draw);
      vid.preload = 'metadata';
      return;
    }

    const { gsap } = window;
    const cv = canvas2d($('.svc-canvas', stage));
    const intro = $('.svc-intro', stage), copies = $$('.sc', stage), disc = $('.svc-disc', stage);
    const bar = $('.svc-progress i', stage), barWrap = $('.svc-progress', stage);
    // Software
    const ui3d = $('.ui-3d', soft), win = $('.ui-win', soft), gridI = $$('.ui-grid i', soft);
    const barNav = $$('.ui-bar > *, .ui-nav > *', soft), uiH = $('.ui-h', soft), uiLs = $$('.ui-l', soft), cta = $('.ui-cta', soft);
    const media = $('.ui-media', soft), feats = $$('.ui-feats span', soft), tagWeb = $('.ui-tag-web', soft), tagApp = $('.ui-tag-app', soft);
    const phone = $('.ui-phone', soft), phoneParts = $$('.ui-ph-img, .ui-ph-l, .ui-ph-buy, .ui-ph-tabs', soft);
    const chipDs = $('.ui-ds', soft), chipCode = $('.ui-code', soft), chipApi = $('.ui-api', soft), wires = $$('.ui-wires path', soft);
    const cursor = $('.ui-cursor', soft), ripple = $('.ui-ripple', soft), stat = $('.sv-stat', soft), statN = $('.sv-stat-n', soft);
    // AI
    const aiL = $$('.ai-l', ai);
    // Marketing
    const tps = $$('.mk-t', mkt), core = $('.mk-core', mkt), funnel = $('.mk-funnel', mkt), funLi = $$('.mk-funnel li', mkt), fdot = $('.mk-fdot', mkt);
    // Branding
    const br = $('.br', brand), brM = $('.br-m', br), guides = $('.br-guides', br), n29 = $('.br-29', br), lConcept = $('.br-l-concept', br);
    const brFill = $$('.br-fill ellipse', br), brOut = $$('.br-out ellipse', br), brOutG = $('.br-out', br), brDot = $('.br-dot', br);
    const head = $('.br-head', br), tile = $('.br-tile', br), lIso = $('.br-l-iso', br), word = $('.br-word', br), bwE = $$('.bw-e', br), bwClip = $('.bw-clip', br), bwDot = $('.bw-dot', br);
    const lLogo = $('.br-l-logo', br), stamp = $('.br-stamp', br), founded = $('.br-founded', br), lVis = $('.br-l-vis', br);
    const pal = $('.br-pal', br), palG = $$('.br-pal > g', br), type = $('.br-type', br), lDesign = $('.br-l-design', br);
    const card = $('.br-card', br), app = $('.br-app', br), pattern = $('.br-pattern', br), patternEls = $$('.br-pattern > *', br);
    // Video
    const hud = $('.vd-hud', video), vline = $('.vd-line', video), cuts = $$('.vd-cuts li', video), tc = $('.vd-tc', video), scrub = $('.vd-scrub i', video);
    const vcEls = $$('#vClip ellipse');

    // Proxy de la M de marca: centro (en unidades del viewBox) y escala
    const CONCEPT = { cx: 600, cy: 339, s: 2.4 }, TILE = { cx: 198, cy: 176, s: 1.2 }, MV = { cx: 600, cy: 400, s: 2.2 };
    const M = { ...CONCEPT };
    let mAttr = '';
    const writeM = () => {
      const v = `translate(${M.cx.toFixed(2)} ${M.cy.toFixed(2)}) scale(${M.s.toFixed(4)}) translate(-133 -119)`;
      if (v !== mAttr) { brM.setAttribute('transform', v); mAttr = v; }
    };

    /* --- Estados iniciales --- */
    gsap.set(intro, { autoAlpha: 1 });
    gsap.set([soft, ai, mkt, brand], { autoAlpha: 0 });
    gsap.set(copies, { autoAlpha: 0, y: 18, filter: 'blur(6px)' });
    gsap.set(ui3d, { rotationX: 12, rotationY: -24 });
    gsap.set(gridI, { scaleY: 0 });
    gsap.set(win, { clipPath: 'inset(0% 0% 100% 0%)' });
    gsap.set(barNav, { autoAlpha: 0, y: 6 });
    gsap.set(uiH, { clipPath: 'inset(-20% 100% -20% 0%)' });
    gsap.set(uiLs, { scaleX: 0 });
    gsap.set(cta, { autoAlpha: 0, scale: 0.7 });
    gsap.set(media, { autoAlpha: 0, scale: 0.92 });
    gsap.set([...feats, ...phoneParts], { autoAlpha: 0, y: 12 });
    gsap.set([tagWeb, tagApp], { autoAlpha: 0, y: 6 });
    gsap.set(phone, { autoAlpha: 0, xPercent: 34, rotationY: -30 });
    gsap.set([chipDs, chipCode, chipApi], { autoAlpha: 0, scale: 0.86, y: 10 });
    gsap.set(wires, { strokeDashoffset: 1 });
    gsap.set(cursor, { autoAlpha: 0, xPercent: 1300, yPercent: 520 });
    gsap.set(ripple, { autoAlpha: 0, scale: 0.4 });
    gsap.set(stat, { autoAlpha: 0, y: 14 });
    gsap.set(aiL, { autoAlpha: 0, y: 12, scale: 0.96 });
    gsap.set(tps, { autoAlpha: 0 });
    gsap.set(core, { autoAlpha: 0, scale: 0.86 });
    gsap.set(funnel, { autoAlpha: 0, y: 12 });
    gsap.set([guides, n29, lConcept, head, tile, lIso, lLogo, founded, lVis, type, lDesign], { autoAlpha: 0 });
    gsap.set(head, { x: -24 });
    gsap.set(type, { y: 24 });
    gsap.set([...brFill, brDot, ...bwE, bwDot, stamp, card, app, ...patternEls], { opacity: 0 });
    gsap.set(brDot, { y: -34 });
    gsap.set(brOut, { strokeDashoffset: 1 });
    gsap.set(bwClip, { attr: { width: 0 } });
    gsap.set(palG, { autoAlpha: 0, scale: 0.6, transformOrigin: '50% 50%' });
    gsap.set(hud, { autoAlpha: 0 });
    gsap.set(vline, { autoAlpha: 0, scaleX: 1 });
    writeM();

    /* --- Línea de tiempo (unidades: 1 = ~0.8 pantallas de scroll) --- */
    const TOTAL = 12;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
    const at = (t, d, targets, vars) => tl.to(targets, { duration: d, ...vars }, t);
    tl.to({}, { duration: TOTAL }, 0);
    at(0, TOTAL, bar, { scaleX: 1, ease: 'none' });
    at(0.12, 0.5, intro, { autoAlpha: 0, y: -70, filter: 'blur(8px)', ease: 'power2.in' });
    const copyIn = (k, t) => at(t, 0.3, copies[k], { autoAlpha: 1, y: 0, filter: 'blur(0px)' });
    const copyOut = (k, t) => at(t, 0.25, copies[k], { autoAlpha: 0, y: -16, filter: 'blur(6px)', ease: 'power2.in' });
    copyIn(0, 0.5); copyOut(0, 2.02);
    copyIn(1, 2.35); copyOut(1, 4.12);
    copyIn(2, 4.8); copyOut(2, 6.6);
    copyIn(3, 7.15); copyOut(3, 9.12);
    copyIn(4, 9.7); copyOut(4, 11.2);

    // 01 · la interfaz se construye pieza por pieza
    at(0.3, 0.01, soft, { autoAlpha: 1, ease: 'none' });
    at(0.3, 1.7, ui3d, { rotationX: 5, rotationY: -8, ease: 'power1.inOut' });
    at(0.35, 0.45, gridI, { scaleY: 1, stagger: 0.04, ease: 'power3.out' });
    at(0.45, 0.4, win, { clipPath: 'inset(-14% -4% -14% -4%)', ease: 'power3.inOut' });
    at(0.7, 0.25, barNav, { autoAlpha: 1, y: 0, stagger: 0.02 });
    at(0.8, 0.15, tagWeb, { autoAlpha: 1, y: 0 });
    at(0.85, 0.25, uiH, { clipPath: 'inset(-20% 0% -20% 0%)', ease: 'power2.inOut' });
    at(0.9, 0.25, media, { autoAlpha: 1, scale: 1 });
    at(0.95, 0.18, uiLs, { scaleX: 1, stagger: 0.05 });
    at(1.05, 0.12, cta, { autoAlpha: 1, scale: 1, ease: 'back.out(2)' });
    at(1.05, 0.25, feats, { autoAlpha: 1, y: 0, stagger: 0.05 });
    at(1.1, 0.35, phone, { autoAlpha: 1, xPercent: 0, rotationY: 0, ease: 'power3.out' });
    at(1.2, 0.2, stat, { autoAlpha: 1, y: 0 });
    at(1.3, 0.3, phoneParts, { autoAlpha: 1, y: 0, stagger: 0.05 });
    at(1.35, 0.15, chipDs, { autoAlpha: 1, scale: 1, y: 0, ease: 'back.out(1.6)' });
    at(1.4, 0.15, tagApp, { autoAlpha: 1, y: 0 });
    at(1.45, 0.15, chipCode, { autoAlpha: 1, scale: 1, y: 0, ease: 'back.out(1.6)' });
    at(1.5, 0.35, wires, { strokeDashoffset: 0, stagger: 0.08, ease: 'power1.inOut' });
    at(1.55, 0.15, chipApi, { autoAlpha: 1, scale: 1, y: 0, ease: 'back.out(1.6)' });
    at(1.55, 0.05, cursor, { autoAlpha: 1 });
    at(1.55, 0.2, cursor, { xPercent: 0, yPercent: 0, ease: 'power2.inOut' });
    at(1.76, 0.04, cta, { scale: 0.92 });
    at(1.8, 0.08, cta, { scale: 1 });
    at(1.76, 0.03, ripple, { autoAlpha: 1, scale: 0.8, ease: 'none' });
    at(1.79, 0.14, ripple, { autoAlpha: 0, scale: 1.9 });
    // 01 → 02: la interfaz se desarma en partículas
    at(2.0, 0.28, soft, { autoAlpha: 0, scale: 0.96, filter: 'blur(8px)', ease: 'power2.in' });
    // 02 · AI Driving
    at(2.45, 0.01, ai, { autoAlpha: 1, ease: 'none' });
    [2.75, 3.05, 3.35, 3.65].forEach((t, k) => at(t, 0.22, aiL[k], { autoAlpha: 1, y: 0, scale: 1, ease: 'back.out(1.6)' }));
    at(4.1, 0.18, aiL, { autoAlpha: 0, y: -8, ease: 'power2.in' });
    at(4.3, 0.01, ai, { autoAlpha: 0, ease: 'none' });
    // 03 · Marketing
    at(4.85, 0.01, mkt, { autoAlpha: 1, ease: 'none' });
    at(4.95, 0.3, core, { autoAlpha: 1, scale: 1, ease: 'back.out(1.4)' });
    at(5.3, 0.2, funnel, { autoAlpha: 1, y: 0 });
    at(6.55, 0.3, [core, funnel], { autoAlpha: 0, scale: 0.92, filter: 'blur(6px)', ease: 'power2.in' });
    at(6.9, 0.01, mkt, { autoAlpha: 0, ease: 'none' });
    // 04 · Branding: de idea a marca
    at(6.85, 0.01, brand, { autoAlpha: 1, ease: 'none' });
    at(6.9, 0.3, guides, { autoAlpha: 1 });
    at(7.0, 0.4, brOut, { strokeDashoffset: 0, stagger: 0.06, ease: 'power1.inOut' });
    at(7.2, 0.15, lConcept, { autoAlpha: 1 });
    at(7.3, 0.15, head, { autoAlpha: 1, x: 0 });
    at(7.35, 0.15, n29, { autoAlpha: 1 });
    at(7.4, 0.2, brFill, { opacity: 1, stagger: 0.05 });
    at(7.55, 0.22, brDot, { opacity: 1, y: 0, ease: 'bounce.out' });
    at(7.62, 0.12, brOutG, { opacity: 0 });
    at(7.75, 0.2, [guides, lConcept, n29], { autoAlpha: 0 });
    at(7.8, 0.35, M, { ...TILE, ease: 'power3.inOut' });
    at(7.95, 0.15, tile, { autoAlpha: 1 });
    at(8.05, 0.15, lIso, { autoAlpha: 1 });
    at(8.1, 0.15, bwE, { opacity: 1, stagger: 0.04 });
    at(8.2, 0.25, bwClip, { attr: { width: 400 }, ease: 'power2.inOut' });
    at(8.25, 0.15, lLogo, { autoAlpha: 1 });
    at(8.35, 0.2, stamp, { opacity: 1 });
    at(8.4, 0.1, bwDot, { opacity: 1 });
    at(8.45, 0.15, [founded, lVis], { autoAlpha: 1 });
    at(8.5, 0.25, palG, { autoAlpha: 1, scale: 1, stagger: 0.05, ease: 'back.out(1.7)' });
    at(8.6, 0.2, type, { autoAlpha: 1, y: 0 });
    at(8.6, 0.1, lDesign, { autoAlpha: 1 });
    at(8.65, 0.2, card, { opacity: 1 });
    at(8.75, 0.15, app, { opacity: 1 });
    at(8.75, 0.25, patternEls, { opacity: 1, stagger: 0.015 });
    // 04 → 05: la marca se recoge en la M y la M se abre como pantalla
    at(9.1, 0.25, [tile, lIso, word, lLogo, stamp, founded, lVis, pal, type, lDesign, card, app, pattern, head], { autoAlpha: 0, ease: 'power2.in' });
    at(9.1, 0.35, M, { ...MV, ease: 'power3.inOut' });
    at(10.0, 0.01, brand, { autoAlpha: 0, ease: 'none' });
    // 05 · Video
    at(9.95, 0.2, hud, { autoAlpha: 1 });
    at(11.22, 0.15, hud, { autoAlpha: 0 });
    at(11.45, 0.25, barWrap, { autoAlpha: 0 });
    // Salida: el video se apaga como un televisor y queda una línea
    at(11.4, 0.38, vclip, { scaleY: 0.004, ease: 'power3.in' });
    at(11.7, 0.1, vline, { autoAlpha: 1, ease: 'none' });
    at(11.76, 0.06, vclip, { autoAlpha: 0, ease: 'none' });
    tl.eventCallback('onUpdate', writeM);

    /* --- Geometría (se mide en cada refresh) --- */
    const G = { ready: false };
    const proj = brain.pts.map(() => ({ x: 0, y: 0, d: 1 }));
    const r0 = rng(5);
    const dl = Array.from({ length: N }, () => r0());
    const perm = shuffle([...Array(N).keys()], rng(9));
    const pulses = makePulses(brain, isMobile() ? 14 : 26, rng(3));
    const pr = rng(17);
    const aud = Array.from({ length: N }, (_, i) => ({ a: r0() * TAU, k: [0.56, 0.78, 1][i % 3] * (0.93 + r0() * 0.14), w: (i % 2 ? 1 : -1) * (0.6 + r0() * 0.6), conv: i % 4 === 0 }));
    const uiPts = Array.from({ length: N }, () => ({ x: 0, y: 0 }));
    const mPts = Array.from({ length: N }, () => ({ x: 0, y: 0 }));
    // Nodos del cerebro a los que apunta cada etiqueta (arriba-izq, arriba-der, abajo-der, abajo-izq)
    const pick = (score) => { let bi = 0, bs = -Infinity; brain.pts.forEach((p, i) => { if (i < N * 0.87 && p.z > -0.2) { const s = score(p); if (s > bs) { bs = s; bi = i; } } }); return bi; };
    const labelNode = [pick((p) => -p.x - p.y), pick((p) => p.x - p.y), pick((p) => p.x + p.y), pick((p) => -p.x + p.y)];

    const mToScreen = (x, y, m) => [G.br.ox + (m.cx + (x - 133) * m.s) * G.br.s, G.br.oy + (m.cy + (y - 119) * m.s) * G.br.s];
    function buildMPts() {
      const nd = Math.round(N * 0.1), ne = N - nd, per = Math.ceil(ne / 3);
      for (let i = 0; i < N; i++) {
        let x, y;
        if (i < ne) {
          const e = ELL[i % 3], t = (Math.floor(i / 3) / per) * TAU, ex = Math.cos(t) * e[2], ey = Math.sin(t) * e[3];
          x = e[0] + ex * C29 - ey * S29; y = e[1] + ex * S29 + ey * C29;
        } else {
          const t = ((i - ne) / nd) * TAU; x = 201 + Math.cos(t) * 18.8; y = 156 + Math.sin(t) * 18.8;
        }
        const s = mToScreen(x, y, CONCEPT);
        mPts[i].x = s[0]; mPts[i].y = s[1];
      }
    }
    function buildUiPts() {
      const rects = $$('.ui-win, .ui-phone, .ui-media, .ui-feats span, .ui-cta, .ui-chip, .ui-ph-img, .ui-ph-buy', soft).map((el) => rel(el, stage)).filter((r) => r.w > 2);
      const per = rects.map((r) => 2 * (r.w + r.h)), tot = per.reduce((a, b) => a + b, 0) || 1;
      for (let i = 0; i < N; i++) {
        let d = ((i + 0.5) / N) * tot, j = 0;
        while (j < rects.length - 1 && d > per[j]) { d -= per[j]; j++; }
        const r = rects[j] || { x: 0, y: 0, w: 0, h: 0 };
        let x, y;
        if (d < r.w) { x = r.x + d; y = r.y; }
        else if ((d -= r.w) < r.h) { x = r.x + r.w; y = r.y + d; }
        else if ((d -= r.h) < r.w) { x = r.x + r.w - d; y = r.y + r.h; }
        else { d -= r.w; x = r.x; y = r.y + r.h - d; }
        uiPts[i].x = x; uiPts[i].y = y;
      }
      G.uiOk = true;
    }
    function measure() {
      if (isMobile()) stage.style.setProperty('--copy-h', Math.ceil(Math.max(...copies.map((c) => c.offsetHeight))) + 'px');
      else stage.style.removeProperty('--copy-h');
      cv.size();
      G.W = cv.w; G.H = cv.h;
      const a = rel(ai, stage);
      G.ai = { x: a.x + a.w / 2, y: a.y + a.h / 2, R: Math.min(a.w, a.h) * (isMobile() ? 0.42 : 0.36) };
      const m = rel(mkt, stage);
      G.mk = { x: m.x + m.w / 2, y: m.y + m.h * 0.47, rx: m.w * 0.5, ry: m.h * 0.5 };
      G.core = { x: m.x + core.offsetLeft, y: m.y + core.offsetTop };
      G.tp = tps.map((el) => ({ x: m.x + el.offsetLeft + (el.classList.contains('mk-news') ? 0 : el.offsetWidth / 2), y: m.y + el.offsetTop + el.offsetHeight / 2 }));
      G.fun = funLi.map((li) => li.offsetLeft + li.offsetWidth / 2);
      const b = rel(br, stage), s = Math.min(b.w / 1200, b.h / 800);
      G.br = { s, ox: b.x + (b.w - 1200 * s) / 2, oy: b.y + (b.h - 800 * s) / 2 };
      buildMPts();
      G.uiOk = false;
      G.discS = coverScale(G.ai.x, G.ai.y, G.W, G.H, 10);
      // escala para que la elipse central cubra toda la pantalla
      let need = 0;
      for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const x = (sx * G.W) / 2, y = (sy * G.H) / 2, lx = x * C29 + y * S29, ly = -x * S29 + y * C29;
        need = Math.max(need, Math.hypot(lx / 24.6, ly / 59));
      }
      G.cover = need * 1.06;
      G.ready = true;
    }

    /* --- Render (DOM dependiente de la geometría + canvas) --- */
    let lastTheme = '', lastStat = -1, lastCut = -1, lastTc = '', wantPlay = false, loaded = false;
    const vcLast = ['', '', ''];
    function render(now, dt) {
      if (!G.ready) return;
      const T = tl.time();
      setClass(stage, 'is-paper', T > 4.7 && T < 9.6);
      if (ch.active) { const th = T > 4.85 && T < 9.8 ? 'dark' : 'light'; if (th !== lastTheme) { setTheme(th); lastTheme = th; } } else lastTheme = '';
      setClass(chipDs, 'is-on', T > 1.8);
      const sn = Math.round(seg(T, 1.2, 1.7) * 10);
      if (sn !== lastStat) { statN.textContent = sn; lastStat = sn; }

      // disco de papel: nace del punto donde colapsa la red neuronal
      const dk = eio(seg(T, 4.45, 4.95));
      disc.style.transform = `translate(${G.ai.x}px, ${G.ai.y}px) scale(${dk * G.discS})`;
      disc.style.visibility = dk > 0 && T < 10 ? 'visible' : 'hidden';

      // puntos de contacto de la campaña: salen del centro
      tps.forEach((el, k) => {
        const p = eout(seg(T, 5.1 + k * 0.08, 5.42 + k * 0.08)), q = seg(T, 6.52 + k * 0.03, 6.8 + k * 0.03);
        const o = p * (1 - q);
        el.style.opacity = o; el.style.visibility = o > 0.001 ? 'visible' : 'hidden';
        const g = G.tp[k];
        el.style.transform = `translate(${(1 - p) * (G.core.x - g.x)}px, ${(1 - p) * (G.core.y - g.y)}px) scale(${lerp(0.4, 1, p) * (1 - 0.1 * q)})`;
      });
      // embudo: alcance → atención → conversión
      const FT = [5.4, 5.85, 6.3];
      funLi.forEach((li, k) => setClass(li, 'is-on', T >= FT[k] - 0.02));
      const f = seg(T, 5.4, 6.3) * 2, fi = Math.min(1, Math.floor(f));
      if (G.fun.length === 3) fdot.style.transform = `translateX(${lerp(G.fun[fi], G.fun[fi + 1], eio(clamp(f - fi)))}px)`;

      // video: la M de la marca se vuelve ventana y luego pantalla completa
      setClass(video, 'is-on', T >= 9.45);
      setClass(vclip, 'is-open', T >= 9.99);
      if (T >= 9.4 && T < 10.05) {
        const k = eio(seg(T, 9.5, 10.0)), s0 = G.br.s * M.s, c0 = mToScreen(136.7, 114.6, M);
        const S = s0 * Math.pow(G.cover / s0, k), cx = lerp(c0[0], G.W / 2, k), cy = lerp(c0[1], G.H / 2, k);
        vcEls.forEach((el, j) => {
          const v = `translate(${cx.toFixed(2)} ${cy.toFixed(2)}) scale(${S.toFixed(4)}) translate(-136.7 -114.6) rotate(29 ${ELL[j][0]} ${ELL[j][1]})`;
          if (v !== vcLast[j]) { el.setAttribute('transform', v); vcLast[j] = v; }
        });
      }
      if (T >= 9.9 && T < 11.5) {
        const ci = Math.min(4, Math.floor(seg(T, 10.0, 11.2) * 5));
        if (ci !== lastCut) { cuts.forEach((li, k) => setClass(li, 'is-on', k === ci)); lastCut = ci; }
        const secs = Math.max(0, (T - 9.5) * 7.5), ff = Math.floor((secs % 1) * 24);
        const v = `00:00:${String(Math.floor(secs)).padStart(2, '0')}:${String(ff).padStart(2, '0')}`;
        if (v !== lastTc) { tc.textContent = v; lastTc = v; }
        scrub.style.transform = `scaleX(${seg(T, 9.95, 11.3)})`;
      }
      if (!loaded && T > 6.2) { loaded = true; vid.preload = 'auto'; vid.load(); }
      const play = ch.active && T > 9.35 && T < 11.8;
      if (play !== wantPlay) { wantPlay = play; if (play) vid.play().catch(() => {}); else vid.pause(); }

      drawCanvas(T, now, dt);
    }

    function drawCanvas(T, now, dt) {
      const ctx = cv.ctx;
      cv.clear();
      if (T < 2.0 || T > 7.46 || (T > 4.62 && T < 4.95)) return;

      if (T < 4.62) {
        // ---- interfaz → red neuronal → colapso ----
        const ang = 0.7 + T * 1.1 + now * 0.12;
        project(brain, proj, ang, 0.22 + Math.sin(now * 0.3) * 0.05, G.ai.x, G.ai.y, G.ai.R);
        if (T >= 2.4) stepPulses(brain, pulses, dt, pr);
        const eA = seg(T, 2.45, 2.75) * (1 - seg(T, 4.2, 4.36));
        if (eA > 0) { drawEdges(ctx, brain, proj, eA, PAPER); drawPulses(ctx, brain, proj, pulses, eA); }
        if (T < 2.6 && !G.uiOk) buildUiPts();
        const mA = seg(T, 2.04, 2.6), mC = seg(T, 4.2, 4.5), fadeIn = seg(T, 2.0, 2.1), fadeOut = 1 - seg(T, 4.46, 4.6);
        for (let i = 0; i < N; i++) {
          const b = perm[i], p = proj[b];
          let x = p.x, y = p.y, a = 0.25 + p.d * 0.75, rad = 0.9 + p.d * 1.1;
          if (T < 2.6) {
            const k = eio(stag(mA, dl[i])), u = uiPts[i];
            x = lerp(u.x, p.x, k); y = lerp(u.y, p.y, k); a = lerp(0.85, a, k) * fadeIn; rad = lerp(1.2, rad, k);
          } else if (T >= 4.2) {
            const k = ein(stag(mC, dl[i], 0.3));
            x = lerp(p.x, G.ai.x, k); y = lerp(p.y, G.ai.y, k); a *= fadeOut;
          }
          const g = brain.pts[b].g * eA;
          if (g > 0.05) { ctx.fillStyle = `rgba(${LIME},${Math.min(1, 0.35 + g)})`; rad += g * 2.4; }
          else ctx.fillStyle = `rgba(${PAPER},${a})`;
          ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
        }
        // líneas de información: de cada etiqueta a su nodo
        if (T > 2.7 && T < 4.32) {
          const sr = stage.getBoundingClientRect();
          aiL.forEach((el, k) => {
            const o = +window.gsap.getProperty(el, 'opacity');
            if (o < 0.02) return;
            const r = el.getBoundingClientRect(), p = proj[labelNode[k]];
            const ax = (k === 0 || k === 3 ? r.right : r.left) - sr.left, ay = r.top + r.height / 2 - sr.top;
            ctx.strokeStyle = `rgba(${LIME},${0.55 * o})`; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(lerp(ax, p.x, 0.5), ay); ctx.lineTo(p.x, p.y); ctx.stroke();
            ctx.beginPath(); ctx.arc(p.x, p.y, 5 + Math.sin(now * 4 + k) * 1.2, 0, TAU); ctx.stroke();
            ctx.fillStyle = `rgba(${LIME},${o})`; ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, TAU); ctx.fill();
          });
        }
        return;
      }

      // ---- audiencia (sobre papel) → trazos de la M ----
      const ring = (i) => {
        const d = aud[i], a = d.a + now * 0.05 * d.w + T * 0.25 * Math.sign(d.w);
        return [G.mk.x + Math.cos(a) * d.k * G.mk.rx, G.mk.y + Math.sin(a) * d.k * G.mk.ry];
      };
      if (T < 6.6) {
        // red de campaña: del núcleo a cada punto de contacto
        const lineA = seg(T, 5.3, 5.6) * (1 - seg(T, 6.5, 6.6));
        if (lineA > 0) {
          ctx.setLineDash([3, 6]); ctx.lineWidth = 1.2; ctx.strokeStyle = `rgba(${INK},${0.28 * lineA})`;
          ctx.beginPath(); G.tp.forEach((g) => { ctx.moveTo(G.core.x, G.core.y); ctx.lineTo(g.x, g.y); }); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = `rgba(${LIME},${lineA})`;
          G.tp.forEach((g, k) => {
            const u = (now * 0.45 + k * 0.21) % 1;
            ctx.beginPath(); ctx.arc(lerp(G.core.x, g.x, u), lerp(G.core.y, g.y, u), 3, 0, TAU); ctx.fill();
          });
        }
        const mB = seg(T, 4.95, 5.5), wave = seg(T, 5.45, 6.0) * 1.15, mV = seg(T, 5.95, 6.5);
        for (let i = 0; i < N; i++) {
          const [rx, ry] = ring(i), b = eout(stag(mB, dl[i], 0.4));
          let x = lerp(G.mk.x, rx, b), y = lerp(G.mk.y, ry, b), a = 0.5 * b, rad = 1.6, lime = false;
          const kn = (aud[i].k - 0.5) / 0.6;
          if (kn < wave) { lime = true; a = 0.95 * b; rad = 2.1 + (wave - kn < 0.08 ? 2.2 : 0); }
          if (aud[i].conv && mV > 0) {
            const c = eio(stag(mV, dl[i], 0.5));
            x = lerp(x, G.core.x, c); y = lerp(y, G.core.y, c); a *= 1 - clamp((c - 0.75) / 0.25);
          }
          if (a < 0.01) continue;
          ctx.fillStyle = lime ? `rgba(${LIME},${a})` : `rgba(${INK},${a})`;
          ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
          if (lime && aud[i].conv && mV === 0) { ctx.strokeStyle = `rgba(${INK},${0.5 * a})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, rad + 2.5, 0, TAU); ctx.stroke(); }
        }
        return;
      }
      const mM = seg(T, 6.6, 7.15), out = 1 - seg(T, 7.2, 7.46);
      ctx.fillStyle = `rgba(${INK},${0.62 * out})`;
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const k = eio(stag(mM, dl[i], 0.4));
        let fx, fy;
        if (aud[i].conv) { fx = G.core.x; fy = G.core.y; if (k < 0.02) continue; } else [fx, fy] = ring(i);
        const x = lerp(fx, mPts[i].x, k), y = lerp(fy, mPts[i].y, k);
        ctx.moveTo(x + 1.5, y); ctx.arc(x, y, 1.5, 0, TAU);
      }
      ctx.fill();
    }

    const ch = chapter({ stage, total: TOTAL, tl, measure, render });
  }

  /* =========================================================
     HISTORIA — la línea del video se vuelve personas que crecen
     ========================================================= */
  function buildHistory(motion) {
    const sec = $('.hist');
    if (!sec || !motion) return;
    const { gsap } = window;
    const stage = $('.hist-stage', sec), cv = canvas2d($('.hist-canvas', stage)), va = $('.hist-va', stage);
    const crt = $('.hist-crt', stage), head = $('.hist-head', stage), year = $('.hist-year', stage), roll = $('.hist-roll', stage);
    const steps = $$('.hs', stage), line = $('.hist-line', stage), fill = $('.hist-fill', stage), spans = $$('.hist-line span', stage);
    const stat = $('.hist-stat', stage), hcs = $$('.hc', va), disc = $('.hist-disc', stage);
    const NP = 30, N = isMobile() ? 200 : 360;
    const TS = [0.62, 1.32, 1.94, 2.56, 3.18, 3.8, 4.42];

    gsap.set(crt, { autoAlpha: 1 });
    gsap.set([head, year, line, stat], { autoAlpha: 0 });
    gsap.set(head, { y: 20 });
    gsap.set(year, { y: 30 });
    gsap.set(steps, { autoAlpha: 0, y: 16, filter: 'blur(6px)' });
    gsap.set(roll, { yPercent: 0 });
    gsap.set(fill, { scaleX: 0 });

    const TOTAL = 5.6;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
    const at = (t, d, targets, vars) => tl.to(targets, { duration: d, ...vars }, t);
    tl.to({}, { duration: TOTAL }, 0);
    at(0.06, 0.16, crt, { autoAlpha: 0, ease: 'none' });
    at(0.3, 0.25, head, { autoAlpha: 1, y: 0 });
    at(0.35, 0.25, line, { autoAlpha: 1 });
    at(0.42, 0.25, year, { autoAlpha: 1, y: 0 });
    at(0.5, 0.22, steps[0], { autoAlpha: 1, y: 0, filter: 'blur(0px)' });
    for (let k = 1; k < 7; k++) {
      const t = TS[k];
      at(t - 0.16, 0.13, steps[k - 1], { autoAlpha: 0, y: -12, filter: 'blur(6px)', ease: 'power2.in' });
      at(t - 0.02, 0.16, steps[k], { autoAlpha: 1, y: 0, filter: 'blur(0px)' });
      at(t - 0.15, 0.3, roll, { yPercent: (-100 * k) / 7, ease: 'power3.inOut' });
      at(t - 0.15, 0.3, fill, { scaleX: k / 6, ease: 'power3.inOut' });
    }
    at(TS[4] - 0.1, 0.25, stat, { autoAlpha: 1 });
    at(4.9, 0.2, [head, year, line, stat, steps[6]], { autoAlpha: 0, ease: 'power2.in' });

    /* Formaciones: 30 personas + polvo. Cada una: posición, radio, alfa y verde por partícula */
    const r0 = rng(21), dl = Array.from({ length: N }, () => r0()), rnd = Array.from({ length: N }, () => [r0(), r0(), r0()]);
    const F = Array.from({ length: 9 }, () => Array.from({ length: N }, () => ({ x: 0, y: 0, s: 1, a: 1, l: 0 })));
    const links = Array.from({ length: 9 }, () => []);
    const G = { ready: false };
    function measure() {
      cv.size();
      const W = cv.w, H = cv.h, b = rel(va, stage);
      const s = Math.min(b.w, b.h), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const pR = isMobile() ? 3.2 : 4.4, dR = 1.1;
      G.box = b; G.c = { x: cx, y: cy }; G.discS = coverScale(cx, cy, W, H, 10);
      const set = (f, i, x, y, rad, a, l = 0) => { const o = F[f][i]; o.x = x; o.y = y; o.s = rad; o.a = a; o.l = l; };
      const isP = (i) => i < NP;
      // F0 — la línea
      for (let i = 0; i < N; i++) set(0, i, (W * (i + 0.5)) / N, H / 2, isP(i) ? 1.5 : dR, isP(i) ? 1 : 0.8, isP(i) ? 1 : 0.6);
      // F1 — 2013: dos fundadores
      for (let i = 0; i < N; i++) {
        if (i < 2) set(1, i, cx + (i ? 1 : -1) * s * 0.06, cy, pR * 1.3, 1, 1);
        else if (isP(i)) set(1, i, cx, cy, 0.5, 0);
        else { const a = (i / N) * TAU * 3 + rnd[i][0] * 0.3, rr = s * (0.36 + rnd[i][1] * 0.1); set(1, i, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, dR, 0.35); }
      }
      // F2 — 2014: el equipo crece (6 × 5)
      for (let i = 0; i < N; i++) {
        if (isP(i)) { const c = i % 6, r = Math.floor(i / 6); set(2, i, cx + (c - 2.5) * s * 0.12, cy + (r - 2) * s * 0.12, pR, 1, i < 2 ? 1 : 0); }
        else { const a = rnd[i][0] * TAU, rr = Math.sqrt(rnd[i][1]) * s * 0.55; set(2, i, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, dR, 0.28); }
      }
      // F3 — 2015: talento en cada disciplina (anillo + rayos)
      for (let i = 0; i < N; i++) {
        if (isP(i)) { const a = (i / NP) * TAU - Math.PI / 2; set(3, i, cx + Math.cos(a) * s * 0.32, cy + Math.sin(a) * s * 0.32, pR, 1, i % 5 === 0 ? 1 : 0); }
        else { const ray = i % 6, a = (ray / 6) * TAU - Math.PI / 2, t = 0.06 + rnd[i][0] * 0.4; set(3, i, cx + Math.cos(a) * s * t + (rnd[i][1] - 0.5) * 6, cy + Math.sin(a) * s * t + (rnd[i][2] - 0.5) * 6, dR, 0.4); }
      }
      // F4 — 2017: el holding (núcleo + 4 empresas)
      const sat = [0, 1, 2, 3].map((k) => ({ x: cx + Math.cos(Math.PI / 4 + (k * Math.PI) / 2) * s * 0.34, y: cy + Math.sin(Math.PI / 4 + (k * Math.PI) / 2) * s * 0.34 }));
      links[4] = sat.map((p) => [cx, cy, p.x, p.y]);
      for (let i = 0; i < N; i++) {
        if (i < 8) { const a = (i / 8) * TAU; set(4, i, cx + Math.cos(a) * s * 0.07, cy + Math.sin(a) * s * 0.07, pR, 1, 1); }
        else if (isP(i)) { const k = (i - 8) % 4, j = Math.floor((i - 8) / 4), a = (j / 6) * TAU; set(4, i, sat[k].x + Math.cos(a) * s * 0.055, sat[k].y + Math.sin(a) * s * 0.055, pR * 0.9, 1); }
        else { const k = i % 4, t = 0.12 + rnd[i][0] * 0.76; set(4, i, lerp(cx, sat[k].x, t) + (rnd[i][1] - 0.5) * 8, lerp(cy, sat[k].y, t) + (rnd[i][2] - 0.5) * 8, dR, 0.4); }
      }
      // F5 / F7 — 2019 y 2022: Panamá, Bogotá y Lima
      const city = [[0.32, 0.18], [0.66, 0.44], [0.4, 0.82]].map(([u, v]) => ({ x: b.x + b.w * u, y: b.y + b.h * v }));
      G.city = city;
      const tri = [[city[0], city[1]], [city[1], city[2]], [city[2], city[0]]];
      links[5] = tri.map(([p, q]) => [p.x, p.y, q.x, q.y]);
      links[7] = links[5];
      for (let i = 0; i < N; i++) {
        if (isP(i)) {
          const k = i % 3, j = Math.floor(i / 3), a = j * 2.4, rr = Math.sqrt(j / 10) * s * 0.07;
          set(5, i, city[k].x + Math.cos(a) * rr, city[k].y + Math.sin(a) * rr, pR, 1, j === 0 ? 1 : 0);
          const r7 = j === 0 ? 0 : Math.sqrt(j / 10) * s * 0.1;
          set(7, i, city[k].x + Math.cos(a) * r7, city[k].y + Math.sin(a) * r7, j === 0 ? pR * 1.7 : pR, 1, j === 0 ? 1 : 0);
        } else {
          const [p, q] = tri[i % 3], t = rnd[i][0], bend = Math.sin(t * Math.PI) * s * 0.06;
          const nx = -(q.y - p.y), ny = q.x - p.x, nl = Math.hypot(nx, ny) || 1;
          set(5, i, lerp(p.x, q.x, t) + (nx / nl) * bend, lerp(p.y, q.y, t) + (ny / nl) * bend, dR, 0.4);
          const k = i % 3, a = rnd[i][1] * TAU, rr = s * (0.12 + rnd[i][2] * 0.04);
          set(7, i, city[k].x + Math.cos(a) * rr, city[k].y + Math.sin(a) * rr, dR, 0.45);
        }
      }
      // F6 — 2020: premios (estrella + destellos)
      const star = [];
      for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU - Math.PI / 2, rr = k % 2 ? s * 0.15 : s * 0.34; star.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
      for (let i = 0; i < N; i++) {
        if (isP(i)) {
          const t = (i / NP) * 10, k = Math.floor(t), u = t - k, p = star[k], q = star[(k + 1) % 10];
          set(6, i, lerp(p[0], q[0], u), lerp(p[1], q[1], u), pR, 1, 0.85);
        } else { const a = rnd[i][0] * TAU, rr = s * (0.4 + rnd[i][1] * 0.16); set(6, i, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, dR, 0.45); }
      }
      // F8 — todo se reúne en un punto
      for (let i = 0; i < N; i++) set(8, i, cx, cy, isP(i) ? 2 : 1, 1, 0);
      G.ready = true;
    }
    const TR = [{ a: 0, b: 1, t0: 0.12, t1: 0.7 }];
    for (let k = 1; k < 7; k++) TR.push({ a: k, b: k + 1, t0: TS[k] - 0.26, t1: TS[k] + 0.26 });
    TR.push({ a: 7, b: 8, t0: 4.95, t1: 5.25 });
    function mix(T) {
      for (const tr of TR) if (T < tr.t1) return T <= tr.t0 ? { a: tr.a, b: tr.a, m: 0 } : { a: tr.a, b: tr.b, m: seg(T, tr.t0, tr.t1) };
      return { a: 8, b: 8, m: 0 };
    }
    let lastTheme = '', lastOn = -1;
    function render(now) {
      if (!G.ready) return;
      const T = tl.time(), ctx = cv.ctx;
      if (ch.active) { const th = T > 5.45 ? 'dark' : 'light'; if (th !== lastTheme) { setTheme(th); lastTheme = th; } } else lastTheme = '';
      let on = 0;
      TS.forEach((t, k) => { if (T >= (k ? t - 0.02 : 0.5)) on = k + 1; });
      if (on !== lastOn) { spans.forEach((sp, k) => setClass(sp, 'is-on', k < on)); lastOn = on; }
      const dk = eio(seg(T, 5.15, 5.6));
      disc.style.transform = `translate(${G.c.x}px, ${G.c.y}px) scale(${dk * G.discS})`;

      cv.clear();
      const { a, b, m } = mix(T);
      const W = (j) => (a === j ? 1 - (a === b ? 0 : m) : 0) + (b === j && a !== b ? m : 0);
      // ciudades
      const wc = W(5) + W(7);
      hcs.forEach((el, k) => {
        const c = G.city[k];
        el.style.transform = `translate(${c.x - G.box.x}px, ${c.y - G.box.y}px)`;
        el.style.opacity = wc;
      });
      // conexiones
      ctx.lineWidth = 1;
      for (const j of new Set([a, b])) {
        const w = W(j);
        if (!links[j].length || w < 0.01) continue;
        ctx.strokeStyle = `rgba(${LIME},${0.4 * w})`;
        ctx.beginPath(); for (const [x1, y1, x2, y2] of links[j]) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); } ctx.stroke();
      }
      if (T < 0.06) return; // primer cuadro: solo la línea verde (es la del video)
      const fa = F[a], fb = F[b], intro = seg(T, 0.02, 0.1);
      for (let i = 0; i < N; i++) {
        const k = a === b ? 0 : eio(stag(m, dl[i], 0.3)), p = fa[i], q = fb[i];
        const wob = i < NP ? 1.4 : 2.2;
        const x = lerp(p.x, q.x, k) + Math.sin(now * 0.9 + i) * wob, y = lerp(p.y, q.y, k) + Math.cos(now * 0.7 + i * 1.3) * wob;
        const rad = lerp(p.s, q.s, k), al = lerp(p.a, q.a, k) * intro, l = lerp(p.l, q.l, k);
        if (al < 0.01 || rad < 0.3) continue;
        ctx.fillStyle = l > 0.5 ? `rgba(${LIME},${al})` : `rgba(${PAPER},${al})`;
        ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
      }
    }
    const ch = chapter({ stage, total: TOTAL, tl, measure, render, chainEl: sec });
  }

  /* =========================================================
     NOSOTROS — el punto verde abre a las personas
     ========================================================= */
  function buildTeam(motion) {
    const sec = $('.team');
    if (!sec || !motion) return;
    const { gsap } = window;
    const stage = $('.team-stage', sec), rows = $$('.team-row', stage), rowsWrap = $('.team-rows', stage);
    const picsWrap = $('.team-pics', stage), pics = $$('.tp', stage), covers = $$('.tp i', stage);
    const dot = $('.team-dot', stage), disc = $('.team-disc', stage);
    const copy = [...$('.team-copy', stage).children];

    gsap.set(rowsWrap, { autoAlpha: 0 });
    gsap.set(rows[0], { xPercent: 0 });
    gsap.set(rows[1], { xPercent: -30 });
    gsap.set(pics, { autoAlpha: 0, yPercent: 14 });
    gsap.set(covers, { opacity: 1, scaleY: 1 });
    gsap.set(copy, { autoAlpha: 0, y: 30, filter: 'blur(6px)' });

    // Misión → Visión: también la conduce el scroll (sin clic obligatorio)
    const mvPill = MV.mv && $('.mv-pill', MV.mv), [mP1, mP2] = MV.panels || [];
    const MV_A = 1.45, MV_B = 1.85, MV_MID = (MV_A + MV_B) / 2;
    if (mP1 && mP2) {
      MV.panels.forEach((p) => { p.hidden = false; });
      gsap.set(mvPill, { xPercent: 0 });
      gsap.set(mP2, { autoAlpha: 0, y: 10, filter: 'blur(4px)' });
    }

    const TOTAL = 3.5;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
    const at = (t, d, targets, vars) => tl.to(targets, { duration: d, ...vars }, t);
    tl.to({}, { duration: TOTAL }, 0);
    at(0, 0.3, rowsWrap, { autoAlpha: 1 });
    at(0, TOTAL, rows[0], { xPercent: -30, ease: 'none' });
    at(0, TOTAL, rows[1], { xPercent: 0, ease: 'none' });
    pics.forEach((p, k) => {
      at(0.42 + k * 0.12, 0.25, p, { autoAlpha: 1, yPercent: 0, ease: 'power3.out' });
      at(0.46 + k * 0.12, 0.28, covers[k], { scaleY: 0, ease: 'power3.inOut' });
    });
    copy.forEach((el, k) => at(0.36 + k * 0.1, 0.25, el, { autoAlpha: 1, y: 0, filter: 'blur(0px)' }));
    at(1.1, 1.7, pics.filter((_, k) => k % 2 === 0), { yPercent: -5, ease: 'none' });
    at(1.1, 1.7, pics.filter((_, k) => k % 2 === 1), { yPercent: 5, ease: 'none' });
    if (mP1 && mP2) {
      at(MV_A, MV_B - MV_A, mvPill, { xPercent: 100, ease: 'power2.inOut' });
      at(MV_A, 0.22, mP1, { autoAlpha: 0, y: -10, filter: 'blur(4px)', ease: 'power2.in' });
      at(MV_MID - 0.02, 0.22, mP2, { autoAlpha: 1, y: 0, filter: 'blur(0px)' });
    }
    at(2.8, 0.25, copy, { autoAlpha: 0, y: -20, filter: 'blur(6px)', ease: 'power2.in' });
    at(2.85, 0.25, pics, { autoAlpha: 0, scale: 0.96, ease: 'power2.in' });
    at(2.9, 0.25, rowsWrap, { autoAlpha: 0 });

    const G = { ready: false };
    function measure() {
      const sr = stage.getBoundingClientRect(), pr = picsWrap.getBoundingClientRect();
      G.W = sr.width; G.H = sr.height;
      G.pics = pics.map((p) => ({ x: pr.left - sr.left + p.offsetLeft + p.offsetWidth / 2, y: pr.top - sr.top + p.offsetTop - 24 }));
      G.discS = coverScale(G.W / 2, G.H / 2, G.W, G.H, 10);
      G.ready = true;
    }
    let lastTheme = '';
    function render() {
      if (!G.ready) return;
      const T = tl.time();
      if (ch.active) { const th = T > 3.35 ? 'light' : 'dark'; if (th !== lastTheme) { setTheme(th); lastTheme = th; } } else lastTheme = '';
      const C = { x: G.W / 2, y: G.H / 2 };
      let x = C.x, y = C.y, s = lerp(0.4, 1, eout(seg(T, 0, 0.2)));
      const o = seg(T, 0, 0.12);
      if (MV.mark) { const i = T >= MV_MID ? 1 : 0; if (i !== G.mv) { G.mv = i; MV.mark(i); MV.panels.forEach((p, k) => { p.setAttribute('aria-hidden', String(k !== i)); }); } }
      if (T >= 0.2 && T < 2.9) {
        // salta de foto en foto y las va abriendo
        const hop = 0.12, t = T - 0.42;
        let from = C, to = G.pics[0], u = eio(seg(T, 0.2, 0.42)), arc = 0;
        if (t >= 0) {
          const k = Math.min(4, Math.floor(t / hop));
          from = G.pics[Math.max(0, k - 1)]; to = G.pics[k]; u = k === 0 ? 1 : eio(clamp((t - k * hop) / hop));
          arc = k === 0 ? 0 : Math.sin(u * Math.PI) * 34;
        }
        x = lerp(from.x, to.x, u); y = lerp(from.y, to.y, u) - arc;
      } else if (T >= 2.9) {
        const u = eio(seg(T, 2.9, 3.15)), p = G.pics[4];
        x = lerp(p.x, C.x, u); y = lerp(p.y, C.y, u);
      }
      dot.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
      dot.style.opacity = o;
      const dk = eio(seg(T, 3.1, 3.5));
      disc.style.transform = `translate(${C.x}px, ${C.y}px) scale(${dk * G.discS})`;
    }
    const ch = chapter({ stage, total: TOTAL, tl, measure, render, chainEl: sec });
    // Un clic (o flecha) en Misión/Visión desplaza la página hasta ese momento: el scroll manda
    if (mP1 && mP2) {
      MV.pick = (i, focus) => {
        const st = ch.st, t = i ? MV_B + 0.25 : MV_A - 0.25;
        const y = st.start + (t / TOTAL) * (st.end - st.start);
        const lenis = window.moodLenis;
        if (lenis) lenis.scrollTo(y, { duration: 0.9 }); else window.scrollTo({ top: y, behavior: 'smooth' });
        if (focus) MV.tabs[i].focus({ preventScroll: true });
      };
    }
  }

  /* =========================================================
     MARCAS — salen del punto, se coleccionan y se vuelven órbita
     ========================================================= */
  function buildBrands(motion) {
    const sec = $('.brands');
    if (!sec || !motion) return;
    const { gsap } = window;
    const stage = $('.brands-stage', sec), head = $('.brands-head', stage), count = $('.bc-n', stage);
    const items = $$('.bd', stage), logos = items.map((li) => $('img', li)), slots = items.map((li) => $('i', li));
    const orb = $('.brands-orb', stage), orbRing = $('.orb-ring', orb), orbL = $('.orb-l', orb), orbR = $('.orb-r', orb);
    const n = items.length;

    gsap.set(head, { autoAlpha: 0, y: 20 });
    gsap.set(orbRing, { autoAlpha: 0, scale: 1 });
    const TOTAL = 3.3;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
    const at = (t, d, targets, vars) => tl.to(targets, { duration: d, ...vars }, t);
    tl.to({}, { duration: TOTAL }, 0);
    at(0.02, 0.05, orbRing, { autoAlpha: 0.9, scale: 1.2, ease: 'none' });
    at(0.07, 0.25, orbRing, { autoAlpha: 0, scale: 2.8 });
    at(0.05, 0.25, head, { autoAlpha: 1, y: 0 });
    at(0.45, 0.15, orbL, { x: -4 });
    at(0.45, 0.15, orbR, { x: 4 });
    at(2.3, 0.15, [orbL, orbR], { x: 0 });
    at(2.6, 0.2, head, { autoAlpha: 0, y: -16, ease: 'power2.in' });
    at(2.7, 0.2, orb, { autoAlpha: 0, scale: 0.6, ease: 'power2.in' });

    const order = shuffle([...Array(n).keys()], rng(28)); // orden de descubrimiento
    const rank = []; order.forEach((idx, r) => (rank[idx] = r));
    const G = { ready: false };
    function measure() {
      const sr = stage.getBoundingClientRect();
      G.W = sr.width; G.H = sr.height; G.c = { x: G.W / 2, y: G.H / 2 };
      G.slot = items.map((li) => { const r = rel(li, stage); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; });
      const dist = G.slot.map((p) => Math.hypot(p.x - G.c.x, p.y - G.c.y)), dmax = Math.max(...dist) || 1;
      G.near = dist.map((d) => d / dmax);
      // la brújula: centro, tamaño y el anillo donde viven los 28 puntos
      const cpEl = $('.cp'), cst = $('.compass-stage');
      const cr = cpEl && cst ? rel(cpEl, cst) : { x: G.W / 2 - 300, y: G.H / 2 - 300, w: 600, h: 600 };
      const cx = cr.x + cr.w / 2, cy = cr.y + cr.h / 2, cs = cr.w;
      G.dotScale = (0.014 * cs) / 10;
      const angOf = (p) => Math.atan2(p.y - cy, p.x - cx);
      const bySlot = [...Array(n).keys()].sort((p, q) => angOf(G.slot[p]) - angOf(G.slot[q]));
      const ringAng = (j) => -Math.PI / 2 + (j * TAU) / n;
      // el primer espacio (por ángulo) toma el punto del anillo más cercano; el resto sigue en orden
      const a0 = angOf(G.slot[bySlot[0]]);
      let off = 0, best = Infinity;
      for (let j = 0; j < n; j++) { const d = Math.abs(Math.atan2(Math.sin(ringAng(j) - a0), Math.cos(ringAng(j) - a0))); if (d < best) { best = d; off = j; } }
      G.ring = []; G.ringOrder = [];
      bySlot.forEach((idx, j) => {
        const a = ringAng((off + j) % n);
        G.ring[idx] = { x: cx + Math.cos(a) * 0.47 * cs, y: cy + Math.sin(a) * 0.47 * cs };
        G.ringOrder[idx] = j / n;
      });
      G.ready = true;
    }
    let lastTheme = '', lastCount = -1;
    function render() {
      if (!G.ready) return;
      const T = tl.time();
      if (ch.active && lastTheme !== 'light') { setTheme('light'); lastTheme = 'light'; } else if (!ch.active) lastTheme = '';
      let found = 0;
      for (let k = 0; k < n; k++) {
        const s = G.slot[k], img = logos[k], dot = slots[k];
        const start = 0.5 + (rank[k] / (n - 1)) * 1.5, p = seg(T, start, start + 0.3), e = eout(p);
        if (p >= 0.9) found++;
        // logo: sale del punto central y vuela a su lugar
        const q = seg(T, 2.6 + G.near[k] * 0.1, 2.8 + G.near[k] * 0.1);
        const lo = clamp(p * 3) * (1 - q);
        img.style.opacity = lo;
        img.style.visibility = lo > 0.001 ? 'visible' : 'hidden';
        img.style.transform = `translate(${(1 - e) * (G.c.x - s.x)}px, ${(1 - e) * (G.c.y - s.y)}px) scale(${lerp(0.25, 1, e) * (1 - 0.7 * q)})`;
        // espacio vacío de la colección → destello al capturar → punto verde → órbita
        const appear = eout(seg(T, 0.15 + G.near[k] * 0.35, 0.35 + G.near[k] * 0.35));
        let so = appear * 0.9, ss = lerp(0.4, 1, appear), tx = s.x, ty = s.y;
        if (p > 0.85) { const u = seg(p, 0.85, 1); so = 0.9 * (1 - u); ss = lerp(1, 2.6, u); }
        const asDot = T > 2.6;
        setClass(dot, 'is-dot', asDot);
        if (asDot) {
          const f = eio(seg(T, 2.78 + G.ringOrder[k] * 0.12, 3.16 + G.ringOrder[k] * 0.12));
          so = seg(T, 2.62, 2.74); ss = lerp(1, G.dotScale, f);
          tx = lerp(s.x, G.ring[k].x, f); ty = lerp(s.y, G.ring[k].y, f);
        }
        dot.style.opacity = so;
        dot.style.transform = `translate(${tx - s.x}px, ${ty - s.y}px) scale(${ss})`;
      }
      if (found !== lastCount) { count.textContent = found; lastCount = found; }
    }
    const ch = chapter({ stage, total: TOTAL, tl, measure, render, chainEl: sec });
  }

  /* =========================================================
     CIERRE — brújula MOOD
     ========================================================= */
  function buildCompass(motion) {
    const sec = $('.compass');
    if (!sec) return;
    const stage = $('.compass-stage', sec), svg = $('.cp-svg', stage), NS = 'http://www.w3.org/2000/svg';
    const dotsG = $('.cp-dots', svg), ticksG = $('.cp-ticks', svg), spin = $('.cp-spin', svg);
    if (!dotsG.childElementCount) {
      for (let j = 0; j < 28; j++) {
        const a = -Math.PI / 2 + (j * TAU) / 28, c = document.createElementNS(NS, 'circle');
        c.setAttribute('cx', (Math.cos(a) * 470).toFixed(2)); c.setAttribute('cy', (Math.sin(a) * 470).toFixed(2)); c.setAttribute('r', '7');
        dotsG.appendChild(c);
      }
      for (let j = 0; j < 72; j++) {
        const a = (j * TAU) / 72, major = j % 6 === 0, r1 = major ? 402 : 410, r2 = major ? 428 : 420, l = document.createElementNS(NS, 'line');
        l.setAttribute('x1', (Math.cos(a) * r1).toFixed(2)); l.setAttribute('y1', (Math.sin(a) * r1).toFixed(2));
        l.setAttribute('x2', (Math.cos(a) * r2).toFixed(2)); l.setAttribute('y2', (Math.sin(a) * r2).toFixed(2));
        if (major) l.classList.add('is-major');
        ticksG.appendChild(l);
      }
    }
    const cp = $('.cp', stage), needle = $('.cp-needle', stage), mark = $('.cp-mark', stage);
    const ticks = $$('line', ticksG), rings = $$('.cp-r', svg), cross = $('.cp-cross', svg), text = $('.cp-text', svg);
    const ell = $$('.cpm-e', mark), clip = $('.cpm-clip', mark), mdot = $('.cpm-dot', mark);
    const sats = $$('.cp-sat', stage), pts = $$('.cp-pt', stage);
    if (!motion) { needle.style.transform = 'rotate(-30deg)'; return; }

    const { gsap } = window;
    gsap.set(rings, { strokeDashoffset: 1 });
    gsap.set([...ticks, cross, text], { autoAlpha: 0 });
    gsap.set(mark, { autoAlpha: 0, scale: 0.9 });
    gsap.set(ell, { opacity: 0 });
    gsap.set(clip, { attr: { width: 0 } });
    gsap.set(mdot, { opacity: 0, scale: 0.4, transformOrigin: '50% 50%' });
    gsap.set(needle, { autoAlpha: 0 });
    gsap.set(sats, { autoAlpha: 0 });
    gsap.set(pts, { autoAlpha: 0, y: 12 });

    const TOTAL = 1.4;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
    const at = (t, d, targets, vars) => tl.to(targets, { duration: d, ...vars }, t);
    tl.to({}, { duration: TOTAL }, 0);
    at(0, 0.45, rings[0], { strokeDashoffset: 0, ease: 'power2.inOut' });
    at(0.1, 0.4, rings[1], { strokeDashoffset: 0, ease: 'power2.inOut' });
    at(0.05, 0.4, ticks, { autoAlpha: 1, stagger: 0.004, duration: 0.05 });
    at(0.25, 0.2, cross, { autoAlpha: 1 });
    at(0.25, 0.25, mark, { autoAlpha: 1, scale: 1 });
    at(0.25, 0.2, ell, { opacity: 1, stagger: 0.05 });
    at(0.42, 0.26, clip, { attr: { width: 400 }, ease: 'power2.inOut' });
    at(0.62, 0.12, mdot, { opacity: 1, scale: 1, ease: 'back.out(2.4)' });
    at(0.45, 0.2, needle, { autoAlpha: 1 });
    at(0.5, 0.4, sats, { autoAlpha: 1, stagger: 0.06 });
    at(0.55, 0.3, text, { autoAlpha: 1 });
    at(0.7, 0.35, pts, { autoAlpha: 1, y: 0, stagger: 0.06 });

    // Aguja: va y vuelve sola; si apuntas a un punto, gira hacia él (resorte)
    let ang = -30, vel = 0, target = null, spinA = 0;
    const angTo = (el) => {
      const c = cp.getBoundingClientRect(), r = el.getBoundingClientRect();
      return (Math.atan2(r.top + r.height / 2 - (c.top + c.height / 2), r.left + r.width / 2 - (c.left + c.width / 2)) * 180) / Math.PI;
    };
    [...sats, ...pts].forEach((el) => {
      const on = () => (target = angTo(el)), off = () => (target = null);
      el.addEventListener('pointerenter', on); el.addEventListener('pointerleave', off);
      el.addEventListener('focusin', on); el.addEventListener('focusout', off);
    });
    let lastTheme = '';
    function render(now, dt) {
      const T = tl.time(), k = seg(T, 0.6, 1.2);
      if (ch.active && lastTheme !== 'light') { setTheme('light'); lastTheme = 'light'; } else if (!ch.active) lastTheme = '';
      // los 28 puntos (las marcas) orbitan despacio una vez armada la brújula
      spinA = (spinA + dt * 5 * k) % 360;
      spin.setAttribute('transform', `rotate(${(spinA * k).toFixed(3)})`);
      let goal = target;
      if (goal === null) goal = -60 + Math.sin(now * 0.42) * 95; // ida y vuelta
      let d = goal - ang; d = ((d + 540) % 360) - 180;
      vel = (vel + d * 0.05 * (dt * 60)) * Math.pow(0.84, dt * 60);
      ang += vel * (dt * 60);
      needle.style.transform = `rotate(${ang.toFixed(2)}deg)`;
    }
    const ch = chapter({ stage, total: TOTAL, tl, measure: () => {}, render, chainEl: sec });
    // la brújula sigue viva mientras se ve, aunque el scroll esté quieto
    const io = new IntersectionObserver(([e]) => { ch.visible = e.isIntersecting; if (ch.visible) ch.dirty = true; });
    io.observe(stage);
    const base = ch.render;
    ch.render = (now, dt) => { base(now, dt); if (ch.visible) ch.dirty = true; };
    ch.ready = true;
  }

  /* =========================================================
     Misión / visión (pestañas accesibles)
     ========================================================= */
  function buildTabs() {
    const mv = $('.mv');
    if (!mv || mv.dataset.ready) return;
    mv.dataset.ready = '1';
    const tabs = $$('.mv-tab', mv), panels = $$('.mv-p', mv);
    // Solo el estado (ARIA/foco). Con movimiento, lo visual lo pinta el scroll.
    const mark = (i) => {
      tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
      mv.dataset.active = String(i + 1);
    };
    const select = (i, focus) => {
      mark(i);
      panels.forEach((p, k) => (p.hidden = k !== i));
      if (focus) tabs[i].focus();
    };
    MV.tabs = tabs; MV.panels = panels; MV.mv = mv; MV.mark = mark; MV.pick = select;
    tabs.forEach((t, k) => {
      t.addEventListener('click', () => MV.pick(k));
      t.addEventListener('keydown', (e) => {
        const map = { ArrowRight: k + 1, ArrowLeft: k - 1, Home: 0, End: tabs.length - 1 };
        if (!(e.key in map)) return;
        e.preventDefault();
        MV.pick((map[e.key] + tabs.length) % tabs.length, true);
      });
    });
    select(0);
  }
  const MV = {};

  /* =========================================================
     Arranque
     ========================================================= */
  let built = false;
  function build(api = {}) {
    if (built) return;
    built = true;
    const motion = !!(api.motion && window.gsap && window.ScrollTrigger);
    if (api.setNavTheme) setTheme = api.setNavTheme;
    buildTabs();
    try {
      buildServices(motion);
      buildHistory(motion);
      buildTeam(motion);
      buildBrands(motion);
      buildCompass(motion);
    } catch (err) {
      // Si algo falla, la página vuelve a leerse en flujo normal (nunca queda oculta)
      console.error(err);
      document.documentElement.classList.remove('motion');
      window.ScrollTrigger?.getAll().forEach((st) => st.vars.pin && st.trigger?.closest('.svc, .chain') && st.kill(true));
      return;
    }
    if (!motion) return;
    const measureAll = () => chapters.forEach((c) => { c.measure(); c.ready = true; c.dirty = true; });
    window.ScrollTrigger.addEventListener('refresh', measureAll);
    window.gsap.ticker.add(tick);
  }
  window.MOOD_JOURNEY = { build, owns: (el) => !!el.closest('.svc, .chain') };
})();
