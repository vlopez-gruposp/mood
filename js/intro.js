/* MOOD — inicio, manifiesto y apertura de servicios (todo ligado al scroll).
   1. INICIO: la M (con el video dentro) crece; cada letra empuja a la siguiente: o → o → d → punto.
      Se acomoda la composición, aparece "Make more happen", el punto verde crece y revela
      "What's your mood?".
   2. MANIFIESTO: del signo de interrogación nace el negro; el manifiesto se enciende palabra a palabra.
   3. APERTURA DE SERVICIOS: CREAMOS (se ensambla), DESARROLLAMOS (se escribe como código),
      ESCALAMOS (crece como un gráfico) y MARCAS. con el punto final; un hilo verde los une.
   Usa el motor de journey.js (core.chapter): un timeline pausado por capítulo + render por cuadro. */
(() => {
  'use strict';
  window.MOOD_EXT = window.MOOD_EXT || {};

  window.MOOD_EXT.intro = (core, motion) => {
    const { $, $$, clamp, lerp, seg, eio, eout, ein } = core;
    buildHero(core, motion);
    buildManifesto(core, motion);
    buildOpener(core, motion);
  };

  /* ---------- utilidades locales ---------- */
  const backOut = (t, s = 1.45) => { const c = s + 1; return 1 + c * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };
  const bounceOut = (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  };
  function splitChars(el, cls = 'ch') {
    const text = el.textContent;
    el.textContent = '';
    return [...text].map((c) => {
      const s = document.createElement('span');
      s.className = cls;
      s.textContent = c === ' ' ? ' ' : c;
      s.setAttribute('aria-hidden', 'true');
      el.appendChild(s);
      return s;
    });
  }
  function splitWords(el) {
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(' '));
            else { const sp = document.createElement('span'); sp.className = 'wd'; sp.textContent = part; frag.appendChild(sp); }
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    // la puntuación pegada a un <em> ("éxito:") nunca queda sola al inicio de la línea
    [...el.querySelectorAll('.wd')].forEach((w) => {
      const prev = w.previousSibling;
      if (prev && prev.nodeType === 1 && !prev.classList.contains('wd') && /^[.,:;!?)»”]/.test(w.textContent)) {
        const nw = document.createElement('span');
        nw.className = 'nw';
        prev.replaceWith(nw);
        nw.append(prev, w);
      }
    });
    return [...el.querySelectorAll('.wd')];
  }

  /* =========================================================
     1 · INICIO — MOOD letra por letra
     ========================================================= */
  // Geometría del logotipo (viewBox 0 0 669 185)
  const L = [
    { cx: 124, l: 6, r: 241 },   // m
    { cx: 288, l: 226, r: 350 }, // o
    { cx: 413, l: 351, r: 475 }, // o
    { cx: 540, l: 476, r: 604 }, // d
  ];
  const DOT = { cx: 637.3, cy: 150.4, r: 25.1, right: 663 };
  const CY = 100; // centro vertical de la composición (unidades del logo)
  // Entrada: foco del zoom = centro de la elipse central de la M (rx 33.2, ry 79.7, girada 29.2°)
  const FOC = { x: 128.4, y: 95.5, rx: 33.2, ry: 79.7 };
  const C29 = Math.cos((29.2 * Math.PI) / 180), S29 = Math.sin((29.2 * Math.PI) / 180);
  // escala (px por unidad del logo) con la que esa elipse, centrada en pantalla, cubre todo el viewport
  const coverK = (W, H) => {
    let need = 0;
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = (sx * W) / 2, y = (sy * H) / 2, lx = x * C29 + y * S29, ly = -x * S29 + y * C29;
      need = Math.max(need, Math.hypot(lx / FOC.rx, ly / FOC.ry));
    }
    return need * 1.04;
  };

  function buildHero(core, motion) {
    const { $, $$, clamp, lerp, seg, eio, eout, ein } = core;
    const sec = $('.hero');
    if (!sec) return;
    const stage = $('.hero-stage', sec);
    const media = $('.hw-media', stage), video = $('.hw-video', stage);
    // <clipPath> no admite <g>: cada figura de la letra recibe la transformación (más la suya propia)
    const clipG = $$('#hwClip .hwc').map((g) => { const kids = [...g.children]; kids.forEach((k) => { k.dataset.base = k.getAttribute('transform') || ''; g.parentNode.insertBefore(k, g); }); g.remove(); return kids; });
    const paint = $('.hw-paint', stage), paintG = $$('.hwp', paint);
    const dot = $('.hw-dot', stage), ink = $('.hw-ink', stage), paper = $('.hw-paper', stage);
    const trail = $('.hw-trail', stage), shock = $('.hw-shock', stage);
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const tag = $('.hw-tag', stage), tagW = $$('.hw-tag > *', stage);
    const q = $('.hw-q', stage), qMark = $('.q', q), qDot = $('.mood-dot', q);
    const qChars = $$('[data-split]', q).flatMap((el) => splitChars(el));
    const copy = $$('.hero-copy > *, .hero-scroll > *', stage);

    let ch = null;
    const G = { ready: false };
    function measure() {
      const W = stage.clientWidth, H = stage.clientHeight, mobile = W < 768;
      const mW = 235, mH = 160;
      G.W = W; G.H = H;
      G.k0 = Math.min((W * (mobile ? 0.98 : 0.66)) / mW, (H * (mobile ? 0.5 : 0.7)) / mH);
      G.k1 = Math.min((W * (mobile ? 0.84 : 0.6)) / mW, (H * (mobile ? 0.44 : 0.64)) / mH);
      G.maxW = W * (mobile ? 0.86 : 0.78);
      G.maxH = H * (mobile ? 0.3 : 0.42);
      G.maxH0 = H * (mobile ? 0.42 : 0.62); // solo la M: ocupa más pantalla
      G.cy = H * (mobile ? 0.44 : 0.45);
      G.far = (x, y) => Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) * 1.02;
      G.ready = true;
    }

    // Tiempos (unidades de timeline)
    const TT = {
      m: [0, 1.0], o1: [0.95, 1.6], o2: [1.55, 2.2], d: [2.15, 2.8],
      dot: [2.88, 3.12], hit: 3.12, recoil: 0.7, ink: [3.22, 3.95], settle: [3.4, 3.95], tag: [3.62, 4.12],
      grow: [4.35, 5.25], q: [5.05, 5.8], qm: [5.73, 5.95], qd: [5.89, 6.11],
    };
    const TOTAL = 6.35;
    const PUSH = 36; // cuánto empuja el punto a la palabra (unidades del logo; antes 24)
    // Entrada: los primeros INTRO de scroll son solo el video a pantalla completa formándose en la M;
    // el resto de la portada (letras, punto, manifiesto) queda corrido después.
    const INTRO = 1.3;
    const tAttr = ['', '', '', ''];
    const last = { dot: '', ink: '', paper: '', trail: '' };
    // empujón: golpe rápido y rebote amortiguado
    // (golpe más seco: llega al máximo antes y rebota con más vaivén)
    const pushF = (u) => (u <= 0 ? 0 : u < 0.07 ? eout(u / 0.07) : Math.exp(-5 * (u - 0.07)) * Math.cos(13 * (u - 0.07)));
    const grow = (r0, far, g) => (g <= 0 ? 0 : r0 * Math.pow(far / r0, g));
    const setClip = (el, key, v) => { if (v !== last[key]) { el.style.clipPath = v; el.style.webkitClipPath = v; last[key] = v; } };

    function layout(T) {
      const pm = eio(seg(T, ...TT.m));
      const p = [1, seg(T, ...TT.o1), seg(T, ...TT.o2), seg(T, ...TT.d)];
      let right = L[0].r;
      for (let i = 1; i < 4; i++) right += eio(p[i]) * (L[i].r - L[i - 1].r);
      right += eio(seg(T, TT.hit, TT.hit + 0.55)) * (DOT.right - L[3].r);
      const width = right - L[0].l;
      const kGrow = lerp(G.k0, G.k1, pm);
      const k = Math.min(kGrow, G.maxW / width, lerp(G.maxH0, G.maxH, pm) / 160) * (1 + 0.035 * eio(seg(T, ...TT.grow)));
      const ox = G.W / 2 - k * (L[0].l + width / 2), oy = G.cy - k * CY;
      const u = (T - TT.hit) / TT.recoil;
      const push = [0, 1, 2, 3].map((i) => -PUSH * pushF(u - (3 - i) * 0.035));
      // cada letra se inclina hacia atrás con el empujón y se tambalea al volver
      const tilt = [0, 1, 2, 3].map((i) => -10 * pushF(u - (3 - i) * 0.035 - 0.02));
      return { p, k, ox, oy, push, tilt, u };
    }

    function render() {
      if (!G.ready) return;
      const TR = motion ? tl.time() : 4.15 + INTRO; // tiempo real del capítulo
      const T = Math.max(0, TR - INTRO);          // tiempo de la portada original
      const intro0 = motion && TR < INTRO * 0.08;
      if (intro0 !== G.intro0) { G.intro0 = intro0; document.documentElement.classList.toggle('hero-intro', intro0); }
      const S = layout(T);
      if (ch?.active) { const th = T < 3.5 ? 'dark' : T < 4.7 ? 'light' : 'dark'; if (th !== G.theme) { core.theme(th); G.theme = th; } } else G.theme = '';

      // Entrada: el video ocupa toda la pantalla y la M se forma mientras se aleja. Se hace un zoom
      // (exponencial, para que la velocidad se perciba constante) desde la elipse central de la M,
      // que al inicio cubre todo el viewport, hasta la composición de reposo: el blanco entra por los bordes.
      const zi = eio(seg(TR, 0, INTRO));
      let ZP = '';
      if (zi < 1) {
        const fx0 = S.ox + S.k * FOC.x, fy0 = S.oy + S.k * FOC.y;
        const Z = Math.pow(Math.max(1, coverK(G.W, G.H) / S.k), 1 - zi);
        const px = lerp(G.W / 2, fx0, zi), py = lerp(G.H / 2, fy0, zi);
        ZP = `translate(${px.toFixed(2)} ${py.toFixed(2)}) scale(${Z.toFixed(4)}) translate(${(-fx0).toFixed(2)} ${(-fy0).toFixed(2)}) `;
      }
      // Letras: cada una nace detrás de la anterior y es empujada a su sitio; el punto las empuja a todas
      for (let i = 0; i < 4; i++) {
        let dx = S.push[i], sc = 1, rot = S.tilt[i], vis = 1;
        if (i === 0) {
          dx -= Math.sin(Math.PI * clamp(S.p[1])) * 7;
        } else {
          const e = S.p[i] <= 0 ? 0 : backOut(S.p[i], 1.2);
          vis = S.p[i] > 0 ? 1 : 0;
          dx += -(1 - e) * (L[i].cx - L[i - 1].cx);
          sc = lerp(0.38, 1, clamp(e, 0, 1.2));
          rot += (1 - clamp(e)) * -22;
          if (i < 3) dx -= Math.sin(Math.PI * clamp(S.p[i + 1])) * 6;
        }
        const v = vis
          ? `${ZP}translate(${S.ox.toFixed(2)} ${S.oy.toFixed(2)}) scale(${S.k.toFixed(4)}) translate(${(L[i].cx + dx).toFixed(2)} ${CY}) rotate(${rot.toFixed(2)}) scale(${sc.toFixed(4)}) translate(${-L[i].cx} ${-CY})`
          : 'scale(0)';
        if (v !== tAttr[i]) { clipG[i].forEach((k) => k.setAttribute('transform', vis ? `${v} ${k.dataset.base}` : v)); paintG[i].setAttribute('transform', v); tAttr[i] = v; }
      }
      media.style.opacity = '1';

      // El punto entra rodando desde la derecha, golpea la "d" y empuja la palabra
      const r0 = S.k * DOT.r, cy = S.oy + S.k * DOT.cy;
      const restX = S.ox + S.k * (DOT.cx + S.push[3]);
      const pa = seg(T, ...TT.dot);
      let cx = restX, rx = r0, ry = r0, trailV = '';
      if (T < TT.hit) {
        // entra acelerando (ease-in fuerte) y se estira con la velocidad; el borde delantero marca el contacto
        const e = Math.pow(pa, 3.2), sp = Math.pow(pa, 2.2);
        const hx = lerp(G.W + r0 * 3, S.ox + S.k * DOT.cx, e);
        rx = r0 * (1 + 0.85 * sp); ry = r0 * (1 - 0.28 * sp);
        cx = hx + (rx - r0);
        if (pa > 0 && pa < 1 && !calm) {
          // estela: elipse larga detrás del punto, con degradado que se desvanece hacia la derecha
          const tl0 = cx - rx * 0.4, tlen = r0 * (1.2 + 5 * sp);
          trail.style.background = `linear-gradient(90deg, rgba(182,224,3,${(0.55 * sp).toFixed(3)}) ${tl0.toFixed(1)}px, rgba(182,224,3,0) ${(tl0 + tlen * 2).toFixed(1)}px)`;
          trailV = `ellipse(${tlen.toFixed(1)}px ${(ry * 0.82).toFixed(1)}px at ${(tl0 + tlen).toFixed(1)}px ${cy.toFixed(1)}px)`;
        }
      } else if (S.u < 1.4) {
        // aplastamiento fuerte al chocar y rebote elástico
        const sq = S.u < 0.06 ? S.u / 0.06 : Math.exp(-6 * (S.u - 0.06)) * Math.cos(15 * (S.u - 0.06));
        rx = r0 * (1 - 0.36 * sq); ry = r0 * (1 + 0.3 * sq);
        cx -= r0 - rx; // se aplasta contra la "d"
      }
      setClip(trail, 'trail', trailV || 'ellipse(0px 0px at 50% 50%)');
      // Golpe: onda de choque y sacudida, una sola vez al cruzar el impacto hacia adelante (por tiempo real)
      if (G.lastT !== undefined && G.lastT < TT.hit && T >= TT.hit && T < TT.hit + 0.3 && !calm) {
        shock.style.transform = `translate(${(S.ox + S.k * DOT.cx - r0).toFixed(1)}px, ${cy.toFixed(1)}px)`;
        shock.style.setProperty('--r', `${(r0 * 1.1).toFixed(1)}px`);
        shock.classList.remove('is-hit'); stage.classList.remove('is-shake');
        void shock.offsetWidth;
        shock.classList.add('is-hit'); stage.classList.add('is-shake');
      }
      G.lastT = T;
      const gp = seg(T, ...TT.grow);
      if (gp > 0) { rx = ry = grow(r0, G.far(cx, cy), ein(gp) * 0.92 + gp * 0.08); }
      setClip(dot, 'dot', pa > 0 ? `ellipse(${rx.toFixed(1)}px ${ry.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)` : 'ellipse(0px 0px at 50% 50%)');

      // Del golpe nace el negro: la palabra queda blanca sobre negro
      const ig = seg(T, ...TT.ink);
      setClip(ink, 'ink', `circle(${grow(r0 * 0.6, G.far(cx, cy), ein(ig) * 0.9 + ig * 0.1).toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`);
      paint.style.opacity = (0.86 * eio(seg(T, ...TT.settle))).toFixed(3);

      // "Make more happen": debajo de la palabra; se va cuando el punto empieza a crecer
      const ti = seg(T, ...TT.tag), to = seg(T, TT.grow[0], TT.grow[0] + 0.3);
      tag.style.transform = `translateY(${(S.oy + S.k * 192).toFixed(1)}px)`;
      tagW.forEach((w, j) => {
        const e = eout(clamp(ti * 1.6 - j * 0.3)), o = e * (1 - to);
        w.style.opacity = o.toFixed(3);
        w.style.transform = `translateY(${((1 - e) * 0.6 + to * -0.4).toFixed(3)}em)`;
        w.style.filter = o < 0.999 ? `blur(${((1 - e) * 8 + to * 6).toFixed(1)}px)` : '';
      });

      // WHAT'S YOUR MOOD? letra por letra, sobre el verde del punto
      const qp = seg(T, ...TT.q);
      qChars.forEach((c, j) => {
        const e = eout(clamp(qp * 1.7 - (j / qChars.length) * 0.7));
        c.style.opacity = e.toFixed(3);
        c.style.transform = `translateY(${((1 - e) * 0.4).toFixed(3)}em)`;
        c.style.filter = e < 0.999 ? `blur(${((1 - e) * 10).toFixed(1)}px)` : '';
      });
      const qm = seg(T, ...TT.qm), qd = seg(T, ...TT.qd);
      qMark.style.opacity = clamp(qm * 3).toFixed(3);
      qMark.style.transform = `scale(${lerp(0.6, 1, backOut(qm, 2)).toFixed(3)})`;
      qDot.style.transform = `scale(${(qd > 0 ? backOut(qd, 3) : 0).toFixed(3)})`;

      // Copia inicial: se aparta en cuanto empieza el scroll
      const co = 1 - seg(T, 0.02, 0.32);
      const ci = eout(seg(TR, INTRO * 0.72, INTRO));
      copy.forEach((el) => { el.style.opacity = (co * ci).toFixed(3); el.style.transform = `translateY(${((1 - co) * -24 + (1 - ci) * 18).toFixed(1)}px)`; });

      const want = (!ch || ch.active || T < 0.01) && gp < 0.97;
      if (want !== G.play) { G.play = want; if (want) video.play().catch(() => {}); else video.pause(); }
    }

    if (!motion) {
      const draw = () => { measure(); render(); };
      draw();
      addEventListener('resize', core.debounce(draw, 150));
      document.fonts?.ready.then(draw);
      const show = () => video.classList.add('is-playing');
      if (video.readyState >= 2) show(); else video.addEventListener('loadeddata', show, { once: true });
      video.pause();
      return;
    }

    const { gsap } = window;
    const tl = gsap.timeline({ paused: true });
    tl.to({}, { duration: TOTAL + INTRO }, 0);
    ch = core.chapter({ stage, total: TOTAL + INTRO, tl, measure, render });
    video.addEventListener('playing', () => video.classList.add('is-playing'), { once: true });
    video.play().catch(() => {});
    core.anchor('top', () => 0);
  }

  /* =========================================================
     2 · MANIFIESTO — del "?" nace el negro
     ========================================================= */
  function buildManifesto(core, motion) {
    const { $, $$, clamp, lerp, seg, eio, eout, ein } = core;
    const sec = $('.manifesto');
    if (!sec) return;
    const stage = $('.mf-stage', sec), textEl = $('.manifesto-text', stage);
    let words = [], ch = null;
    const resplit = () => {
      textEl.innerHTML = window.MOOD.t('manifesto.text');
      words = splitWords(textEl);
      if (!motion) words.forEach((w) => (w.style.opacity = 1));
    };
    resplit();
    document.addEventListener('mood:lang', () => { resplit(); if (ch) ch.dirty = true; });
    if (!motion) return;

    const { gsap } = window;
    const ink = $('.mf-ink', stage), lime = $('.mf-lime', stage), qInk = $('.mf-q-ink', stage), qPaper = $('.mf-q-paper', stage);
    const eyebrow = $('.mf-eyebrow', stage), bg = $('.manifesto-bg img', stage);
    const concepts = $$('.concept', stage), rule = $('.concepts', stage);
    const icoM = $$('.concept:nth-child(1) .concept-ico ellipse', stage);
    const icoO = $('.concept:nth-child(2) .concept-ico', stage);
    const icoD = $('.concept:nth-child(3) .concept-ico circle', stage);
    const body = $('.mf-body', stage), bgWrap = $('.manifesto-bg', stage);
    [qInk, qPaper].forEach((el) => $$('[data-split]', el).forEach((w) => splitChars(w)));

    const TOTAL = 4.2;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
    const at = (t, d, targets, vars) => tl.to(targets, { duration: d, ...vars }, t);
    tl.to({}, { duration: TOTAL }, 0);
    gsap.set(eyebrow, { autoAlpha: 0, y: 16 });
    gsap.set(concepts, { autoAlpha: 0, y: 28 });
    gsap.set(rule, { '--rule': 0 });
    gsap.set(icoM, { scale: 0.4, opacity: 0, transformOrigin: '50% 50%' });
    gsap.set(icoO, { clipPath: 'inset(0% 100% 0% 0%)' });
    gsap.set(icoD, { scale: 0, transformOrigin: '50% 50%' });
    gsap.set(bg, { opacity: 0, yPercent: -8 });
    at(0.45, 0.4, bg, { opacity: 0.22 });
    at(0, TOTAL, bg, { yPercent: 8, ease: 'none' });
    at(0.62, 0.25, eyebrow, { autoAlpha: 1, y: 0 });
    at(2.55, 0.35, rule, { '--rule': 1, ease: 'power2.inOut' });
    concepts.forEach((c, k) => at(2.65 + k * 0.16, 0.3, c, { autoAlpha: 1, y: 0 }));
    at(2.75, 0.3, icoM, { scale: 1, opacity: 1, stagger: 0.06, ease: 'back.out(1.8)' });
    at(2.95, 0.35, icoO, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'power2.inOut' });
    at(3.12, 0.3, icoD, { scale: 1, ease: 'back.out(3)' });
    at(3.7, 0.4, body, { autoAlpha: 0, y: -60, filter: 'blur(8px)', ease: 'power2.in' });
    at(3.75, 0.35, bg, { opacity: 0 });

    const G = { ready: false };
    function measure() {
      const sr = stage.getBoundingClientRect();
      const md = $('.mood-dot', qInk);
      // se mide sin el desplazamiento/escala que ya le puso render(): si no, cada nueva medición
      // (al recargar, cargar fuentes o cambiar el tamaño) arrastraba la anterior y la pregunta
      // aparecía corrida a la derecha y abajo en el relevo con el inicio
      const prevT = qInk.style.transform;
      qInk.style.transform = 'none';
      const r = md ? md.getBoundingClientRect() : sr;
      qInk.style.transform = prevT;
      G.W = sr.width; G.H = sr.height;
      // la pregunta del inicio vive en otro escenario (su ancho puede excluir la barra de scroll):
      // se desplaza esta copia para que coincida al píxel en el relevo
      const hs = $('.hero-stage'), hd = $('.hw-q .mood-dot');
      G.dx = 0; G.dy = 0;
      if (hs && hd && md) {
        const hr = hs.getBoundingClientRect(), dr = hd.getBoundingClientRect();
        G.dx = (dr.left - hr.left + dr.width / 2) - (r.left - sr.left + r.width / 2);
        G.dy = (dr.top - hr.top + dr.height / 2) - (r.top - sr.top + r.height / 2);
      }
      G.ox = r.left - sr.left + r.width / 2 + G.dx; G.oy = r.top - sr.top + r.height / 2 + G.dy;
      G.far = Math.hypot(Math.max(G.ox, G.W - G.ox), Math.max(G.oy, G.H - G.oy)) * 1.02;
      G.ready = true;
    }
    let lastClip = '';
    function render() {
      if (!G.ready) return;
      const T = tl.time();
      if (ch.active) { const th = T > 0.32 ? 'light' : 'dark'; if (th !== G.theme) { core.theme(th); G.theme = th; } } else G.theme = '';
      // el negro nace del signo de interrogación
      // primero un anillo verde y detrás el negro, ambos desde el punto de "MOOD?"
      const gr = (t0, t1) => { const g = ein(seg(T, t0, t1)); return g <= 0 ? 0 : 6 * Math.pow(G.far / 6, g); };
      const cl = (R) => `circle(${R.toFixed(1)}px at ${G.ox.toFixed(1)}px ${G.oy.toFixed(1)}px)`;
      lime.style.clipPath = cl(gr(0.02, 0.42));
      const clip = cl(gr(0.1, 0.52));
      if (clip !== lastClip) { ink.style.clipPath = clip; qPaper.style.clipPath = clip; body.style.clipPath = clip; bgWrap.style.clipPath = clip; lastClip = clip; }
      // la pregunta se retira hacia arriba
      const qo = eio(seg(T, 0.42, 0.85));
      [qInk, qPaper].forEach((el) => {
        el.style.transform = `translate(${G.dx.toFixed(2)}px, ${(G.dy - qo * G.H * 0.18).toFixed(2)}px) scale(${(1 - 0.22 * qo).toFixed(3)})`;
        el.style.opacity = (1 - qo).toFixed(3);
        el.style.filter = qo > 0.001 ? `blur(${(qo * 10).toFixed(1)}px)` : '';
      });
      // palabras que se encienden con el scroll
      const n = words.length, wp = seg(T, 0.72, 2.6);
      words.forEach((w, j) => {
        const e = eout(clamp(wp * (n + 4) / 5 - j / 5));
        w.style.opacity = (0.12 + 0.88 * e).toFixed(3);
        w.style.transform = `translateY(${((1 - e) * 0.22).toFixed(3)}em)`;
      });
    }
    ch = core.chapter({ stage, total: TOTAL, tl, measure, render, chainEl: sec });
  }

  /* =========================================================
     3 · APERTURA DE SERVICIOS — CREAMOS · DESARROLLAMOS · ESCALAMOS · MARCAS.
     ========================================================= */
  function buildOpener(core, motion) {
    const { $, $$, clamp, lerp, seg, eio, eout, ein, rng, rel } = core;
    const sec = $('.so');
    if (!sec) return;
    const stage = $('.so-stage', sec), title = $('.so-title', stage);
    const W = {
      create: $('.so-create .so-txt', stage), dev: $('.so-dev .so-txt', stage), code: $('.so-dev .so-code', stage),
      and: $('.so-and', stage), scale: $('.so-scale .so-txt', stage), brands: $('.so-brand .so-txt', stage),
    };
    const scribble = $('.so-scribble path', stage), spark = $$('.so-spark line', stage);
    const brL = $('.so-br-l', stage), brR = $('.so-br-r', stage), caret = $('.so-caret', stage);
    const arrow = $$('.so-arrow path', stage), lines = $$('.so-w', stage);
    const dotEl = $('.so-dot', stage), lead = $('.so-lead', stage), eyebrow = $('.so-eyebrow', stage);
    let C = {}, ch = null;
    const G = { ready: false };
    const r = rng(42);
    const scatter = Array.from({ length: 40 }, () => [r() - 0.5, r() - 0.5, r() - 0.5]);
    const label = () => {
      const tmp = document.createElement('div');
      tmp.innerHTML = window.MOOD.t('services.title');
      title.setAttribute('aria-label', tmp.textContent);
    };
    const resplit = () => {
      W.code.textContent = W.dev.textContent;
      C = { create: splitChars(W.create), dev: splitChars(W.code), scale: splitChars(W.scale), brands: splitChars(W.brands) };
      label();
    };
    resplit();
    document.addEventListener('mood:lang', () => { resplit(); if (ch) { G.ready && measure(); ch.dirty = true; } });
    if (!motion) return;

    const { gsap } = window;
    const TOTAL = 3.4;
    const tl = gsap.timeline({ paused: true });
    tl.to({}, { duration: TOTAL }, 0);

    function measure() {
      G.ready = true;
    }

    function render() {
      if (!G.ready) return;
      const T = tl.time();
      if (ch.active && G.theme !== 'light') { core.theme('light'); G.theme = 'light'; } else if (!ch.active) G.theme = '';
      const out = (t0, j = 0) => eio(seg(T, t0 + j * 0.03, t0 + 0.32 + j * 0.03));
      const ex = 2.9;
      eyebrow.style.opacity = (eout(seg(T, 0, 0.25)) * (1 - out(ex))).toFixed(3);

      // CREAMOS — letras dispersas que se ensamblan
      C.create.forEach((c, j) => {
        const e = eout(seg(T, 0.04 + j * 0.035, 0.42 + j * 0.035)), o = out(ex, j), sc = scatter[j % 40];
        c.style.opacity = (Math.min(1, e * 1.4) * (1 - o)).toFixed(3);
        c.style.transform = `translate(${((1 - e) * sc[0] * 3).toFixed(3)}em, ${((1 - e) * sc[1] * 2.4 - o * 0.8).toFixed(3)}em) rotate(${((1 - e) * sc[2] * 90).toFixed(1)}deg) scale(${lerp(0.4, 1, e).toFixed(3)})`;
        c.style.filter = e < 0.999 || o > 0.001 ? `blur(${((1 - e) * 10 + o * 8).toFixed(1)}px)` : '';
      });
      scribble.style.strokeDashoffset = (1 - eio(seg(T, 0.45, 0.8))).toFixed(3);
      scribble.parentNode.style.opacity = (1 - out(ex)).toFixed(3);
      spark.forEach((l, j) => {
        const e = seg(T, 0.72 + j * 0.02, 0.9 + j * 0.02);
        l.style.strokeDashoffset = (1 - eout(e)).toFixed(3);
        l.style.opacity = ((e > 0 ? 1 : 0) * (1 - seg(T, 1.05, 1.3)) * (1 - out(ex))).toFixed(3);
      });

      // DESARROLLAMOS — se escribe como código y luego se compone
      const n = C.dev.length, typed = seg(T, 0.72, 1.28) * n;
      C.dev.forEach((c, j) => { c.style.opacity = j < typed ? 1 : 0; });
      const set = eio(seg(T, 1.3, 1.55));
      W.code.style.opacity = (1 - set).toFixed(3);
      W.code.style.filter = set > 0.001 ? `blur(${(set * 8).toFixed(1)}px)` : '';
      const devOut = out(ex + 0.06);
      W.dev.style.opacity = (set * (1 - devOut)).toFixed(3);
      W.dev.style.filter = set < 0.999 || devOut > 0.001 ? `blur(${((1 - set) * 8 + devOut * 8).toFixed(1)}px)` : '';
      W.dev.style.transform = `translateY(${(-devOut * 0.8).toFixed(3)}em) scale(${lerp(0.9, 1, set).toFixed(3)})`;
      W.dev.style.letterSpacing = `${lerp(0.08, -0.03, set).toFixed(3)}em`;
      const lastC = C.dev[Math.max(0, Math.min(n - 1, Math.ceil(typed) - 1))];
      if (lastC) caret.style.transform = `translateX(${(typed > 0 ? lastC.offsetLeft + lastC.offsetWidth : 0).toFixed(1)}px)`;
      caret.style.opacity = T > 0.68 && T < 1.4 ? ((Math.floor(T * 30) % 2) || typed < n ? 1 : 0.2) : 0;
      const br = eout(seg(T, 0.64, 0.86)), brO = 1 - out(ex + 0.06);
      brL.style.transform = `translateX(${((1 - br) * 1.2).toFixed(3)}em)`;
      brR.style.transform = `translateX(${((1 - br) * -1.2).toFixed(3)}em)`;
      brL.style.opacity = brR.style.opacity = (br * brO).toFixed(3);

      // ESCALAMOS — cada letra sube como una barra; un gráfico crece detrás
      const andE = eout(seg(T, 1.3, 1.5));
      W.and.style.opacity = (andE * (1 - out(ex + 0.12))).toFixed(3);
      C.scale.forEach((c, j) => {
        const e = backOut(seg(T, 1.38 + j * 0.045, 1.66 + j * 0.045), 1.6), o = out(ex + 0.12, j);
        c.style.opacity = (clamp(e * 2) * (1 - o)).toFixed(3);
        // cada letra sube un escalón más que la anterior y luego se acomoda: la palabra "escala"
        const stair = (1 - eio(seg(T, 1.72, 2.0))) * (C.scale.length - 1 - j) * 0.05;
        c.style.transform = `translateY(${((1 - e) * (0.7 + j * 0.06) + stair - o * 0.6).toFixed(3)}em) scaleY(${lerp(0.25, 1, clamp(e, 0, 1.2)).toFixed(3)})`;
      });
      arrow.forEach((p, j) => { p.style.strokeDashoffset = (1 - eout(seg(T, 1.78 + j * 0.1, 1.98 + j * 0.1))).toFixed(3); });
      const lift = eio(seg(T, 2.0, 2.4)) * 0.08;
      arrow[0].parentNode.style.opacity = (1 - out(ex + 0.12)).toFixed(3);
      arrow[0].parentNode.style.transform = `translate(${lift.toFixed(3)}em, ${(-lift).toFixed(3)}em)`;

      // MARCAS. — se revelan desde abajo; el punto cae y rebota
      C.brands.forEach((c, j) => {
        const e = eout(seg(T, 1.88 + j * 0.04, 2.18 + j * 0.04)), o = out(ex + 0.18, j);
        c.style.opacity = (e * (1 - o)).toFixed(3);
        c.style.transform = `translateY(${((1 - e) * 0.9 - o * 0.6).toFixed(3)}em)`;
      });
      const dp = seg(T, 2.12, 2.42), dOut = eio(seg(T, ex + 0.2, TOTAL - 0.05));
      dotEl.style.opacity = dp > 0 ? 1 : 0;
      dotEl.style.transform = `translateY(${((1 - bounceOut(dp)) * -2.2).toFixed(3)}em) scale(${(1 - dOut).toFixed(3)})`;

      lead.style.opacity = (eout(seg(T, 2.2, 2.45)) * (1 - out(ex - 0.05))).toFixed(3);
      lead.style.transform = `translateY(${((1 - eout(seg(T, 2.2, 2.45))) * 14).toFixed(1)}px)`;
      // tipografía cinética: cada línea entra y deriva en sentido contrario a la anterior con el scroll
      lines.forEach((ln, j) => {
        const dir = j % 2 ? -1 : 1, drift = (T / TOTAL - 0.5) * 0.5 * dir, enter = (1 - eout(seg(T, 0.02 + j * 0.45, 0.5 + j * 0.45))) * 0.8 * -dir;
        ln.style.transform = `translateX(${(drift + enter).toFixed(3)}em)`;
      });
    }
    ch = core.chapter({ stage, total: TOTAL, tl, measure, render, chainEl: sec });
    core.anchor('servicios', () => core.timeY(ch, 2.55));
  }
})();
