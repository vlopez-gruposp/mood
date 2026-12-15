/* MOOD — HISTORIA. Cada año es una escena y cada escena se transforma en la siguiente.
   Un solo marco verde (.hx-frame) hila toda la secuencia: nace de la línea del video (fin de Servicios),
   se abre como encuadre de cine (2013), se vuelve la pieza central del equipo (2014), la ventana de
   servicios (2015), el teléfono (2017), el pin de Lima (2019), la placa (2020) y el horizonte (2022);
   al final colapsa en un punto y el disco de papel abre Nosotros.
   Todo lo conduce el scroll (timeline en pausa + render por cuadro). */
(() => {
  const ext = (window.MOOD_EXT = window.MOOD_EXT || {});

  ext.history = (core, motion) => {
    const { $, $$, clamp, lerp, seg, eio, eout, TAU, isMobile, setClass, coverScale, canvas2d, PAPER, LIME } = core;
    const sec = $('.hist');
    if (!sec || !motion) return;
    const { gsap } = window;
    const stage = $('.hist-stage', sec), va = $('.hist-va', stage), cv = canvas2d($('.hist-canvas', stage));
    const crt = $('.hist-crt', stage), head = $('.hist-head', stage), year = $('.hist-year', stage), roll = $('.hist-roll', stage);
    const steps = $$('.hs', stage), line = $('.hist-line', stage), fill = $('.hist-fill', stage), spans = $$('.hist-line span', stage);
    const stat = $('.hist-stat', stage), disc = $('.hist-disc', stage), frame = $('.hx-frame', va);
    const S = $$('.hx', va);
    const [sFound, sTeam, sSvc, sHold, sMap, sAward, sReg] = S;

    // ---- elementos por escena
    const beams = $$('.hx-beam', sFound), names = $$('.hx-name', sFound), tc = $('.hx-tc', sFound), whos = $$('.hx-who', sFound);
    const PH = window.MOOD_PHOTOS || {};
    // Fundadores: foto grupal ya sin fondo (recorte de Adobe, 1200 × 640). Cada uno se separa por su
    // franja, se recorta a su contorno real y se limpia el halo claro del borde para el fondo oscuro.
    const CUTS = { romero: [170, 488], stimman: [498, 760], franco: [762, 1056] };
    // Respaldo: recorta de la foto grupal a los fundadores que no tengan su PNG individual
    const fromGroup = (els) => {
      if (!PH.founders?.cut || !els.length) return;
      const src = new Image();
      src.decoding = 'async';
      src.onload = () => els.forEach((el) => {
        const c = CUTS[el.dataset.founder]; if (!c) return;
        const [x0, x1] = c, bw = x1 - x0, bh = src.naturalHeight;
        const cv2 = document.createElement('canvas'); cv2.width = bw; cv2.height = bh;
        const g = cv2.getContext('2d', { willReadFrequently: true });
        g.drawImage(src, x0, 0, bw, bh, 0, 0, bw, bh);
        const im = g.getImageData(0, 0, bw, bh), d = im.data;
        let t = bh, l = bw, r = 0;
        for (let i = 0; i < d.length; i += 4) {
          // borde más firme: el semitransparente claro se ve como halo sobre negro
          const al = d[i + 3]; d[i + 3] = al < 40 ? 0 : Math.min(255, (al - 40) * 1.4);
          if (d[i + 3] > 24) { const x = (i / 4) % bw, y = (i / 4 / bw) | 0; if (y < t) t = y; if (x < l) l = x; if (x > r) r = x; }
        }
        g.putImageData(im, 0, 0);
        const ow = r - l + 1, oh = bh - t;
        const out = document.createElement('canvas'); out.width = ow; out.height = oh;
        const og = out.getContext('2d'); og.filter = 'contrast(1.05)';
        og.drawImage(cv2, l, t, ow, oh, 0, 0, ow, oh);
        out.setAttribute('role', 'img'); out.setAttribute('aria-label', el.dataset.alt || '');
        el.prepend(out); el.classList.add('has-photo');
      });
      src.src = 'assets/history/' + PH.founders.cut;
    };
    // Recortes individuales (PNG transparente de cuerpo entero): se usan tal cual, a color
    const SOLO = PH.founders?.solo || {}, founderEls = $$('[data-founder]', va), noSolo = [];
    let pending = founderEls.length;
    const done = () => { if (--pending === 0) fromGroup(noSolo); };
    // Video por fundador (<figure data-video="assets/history/franco.mp4">): fondo negro puro que se funde con
    // la escena (mix-blend-mode: screen en CSS, así no hace falta canal alfa y funciona también en Safari).
    // Empieza y termina en la misma pose que el PNG: muted + playsinline, se reproduce una vez al terminar
    // la entrada (render) y se queda en el último cuadro. Si falla, o con movimiento reducido, queda el PNG.
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const pauseFounders = () => founderEls.forEach((el) => { if (el.__vid && !el.__vid.paused) el.__vid.pause(); });
    founderEls.forEach((el) => {
      if (!el.dataset.video || calm) return;
      const v = document.createElement('video');
      v.className = 'hx-vid'; v.muted = true; v.playsInline = true; v.preload = 'metadata';
      v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-label', el.dataset.alt || '');
      v.addEventListener('loadeddata', () => { el.prepend(v); el.__vid = v; el.classList.add('has-photo', 'has-video'); }, { once: true });
      v.src = el.dataset.video;
    });
    // El reposo (respiración y balanceo) solo corre mientras la escena está en pantalla
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => { setClass(sFound, 'is-vis', en.isIntersecting); if (!en.isIntersecting) pauseFounders(); }).observe(stage);
    } else sFound.classList.add('is-vis');
    founderEls.forEach((el) => {
      const file = SOLO[el.dataset.founder];
      if (!file) { noSolo.push(el); done(); return; }
      const img = new Image(870, 1790);
      img.className = 'hx-solo'; img.alt = el.dataset.alt || ''; img.loading = 'lazy'; img.decoding = 'async';
      // va en el DOM desde ya (invisible) para que loading="lazy" lo cargue al acercarse la sección
      img.onload = () => { el.classList.add('has-photo', 'has-solo'); done(); };
      img.onerror = () => { img.remove(); noSolo.push(el); done(); };
      img.src = 'assets/history/' + file;
      el.prepend(img);
    });
    $$('[data-photo]', va).forEach((el) => {
      const [grp, key] = el.dataset.photo.split('.'), file = PH[grp]?.[key];
      if (!file) return;
      const img = new Image();
      img.alt = el.dataset.alt || ''; img.decoding = 'async'; img.loading = 'lazy';
      img.onload = () => el.classList.add('has-photo');
      img.src = 'assets/history/' + file;
      el.prepend(img);
    });
    const tile = $('.hx-a', sTeam), count = $('.hx-count', sTeam), countN = $('b', count), tvid = $('.hx-vid', sTeam);
    // Red del equipo: 30 nodos. Las posiciones se calculan en measure() (dependen del tamaño);
    // aquí solo se crean los elementos. Semilla fija: la red es siempre la misma.
    const net = $('.hx-net', sTeam), netL = $('.hx-net-l', sTeam), NN = 30;
    const nodes = Array.from({ length: NN }, (_, k) => {
      const el = document.createElement('b'); el.className = 'hx-p' + (k < 6 ? ' is-big' : '');
      el.appendChild(document.createElement('i')); net.appendChild(el);
      const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line'); netL.appendChild(ln);
      return { el, ring: el.firstChild, ln };
    });
    function layoutNet() {
      const W = net.offsetWidth, H = net.offsetHeight, tw = tile.offsetWidth, th = tile.offsetHeight;
      const cx = tile.offsetLeft + tw / 2, cy = tile.offsetTop + th / 2;
      const half = Math.min(W / 2 - 14, tw / 2 + th * 0.74), inner = tw / 2 + 22, top = tile.offsetTop + 10, bot = tile.offsetTop + th - 10;
      let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const pts = [], minD = Math.max(26, Math.sqrt(((half - inner) * 2 * (bot - top)) / NN) * 0.62);
      for (let tries = 0; pts.length < NN && tries < 6000; tries++) {
        const side = pts.length % 2 ? 1 : -1, x = cx + side * (inner + rnd() * (half - inner)), y = top + rnd() * (bot - top);
        if (pts.every((q) => Math.hypot(q.x - x, q.y - y) > minD)) pts.push({ x, y });
      }
      // orden de llegada: del reel hacia afuera
      pts.sort((p1, p2) => Math.hypot((p1.x - cx) * 1, (p1.y - cy) * 0.55) - Math.hypot((p2.x - cx) * 1, (p2.y - cy) * 0.55));
      pts.forEach((q, k) => {
        const n = nodes[k]; n.x = q.x; n.y = q.y;
        if (k < 6) { n.px = cx + Math.sign(q.x - cx) * tw / 2; n.py = Math.min(Math.max(q.y, top), bot); }
        else {
          let best = 0, bd = 1e9;
          for (let j = 0; j < k; j++) { const d = Math.hypot(pts[j].x - q.x, pts[j].y - q.y); if (d < bd) { bd = d; best = j; } }
          n.px = pts[best].x; n.py = pts[best].y;
        }
        n.ln.setAttribute('x1', n.px.toFixed(1)); n.ln.setAttribute('y1', n.py.toFixed(1));
        n.lx = n.ly = null;
      });
    }
    const xs = $$('.hx-x', sSvc), demos = $$('.hx-d', sSvc);
    const ui = $$('.d-ui > *', sSvc), mkBars = $$('.d-mk i', sSvc), mkLine = $('.d-mk polyline', sSvc);
    const bShape = $('.b-shape', sSvc), bAa = $('.b-aa', sSvc), bSw = $$('.b-sw i', sSvc);
    const phone = $('.hx-phone', sHold), feed = $('.hx-feed', sHold), reelBars = $$('.hx-bars i', sHold), units = $$('.hx-units li', sHold);
    const hcs = $$('.hc', sMap);
    const plaque = $('.hx-plaque', sAward), sheen = $('.hx-sheen', sAward), medals = $$('.hx-medal', sAward), mLabel = $('.hx-ml', sAward), src = $('.hx-src', sAward);
    const floor = $('.hx-floor', sReg), floorI = $('.hx-floor i', sReg), cols = $$('.hx-col', sReg), words = $$('.hx-words span', sReg);

    // ---- red neuronal del demo de IA (3 · 4 · 3)
    const NS = 'http://www.w3.org/2000/svg', aiSvg = $('.d-ai', sSvc);
    const layers = [[0.14, 3], [0.5, 4], [0.86, 3]].map(([x, n], li) => Array.from({ length: n }, (_, k) => ({ x: x * 120, y: ((k + 1) / (n + 1)) * 70, li })));
    const aiNodes = [], aiLinks = [];
    if (aiSvg) {
      const gL = $('.n-l', aiSvg), gN = $('.n-n', aiSvg);
      for (let l = 0; l < 2; l++) for (const p of layers[l]) for (const q of layers[l + 1]) {
        const e = document.createElementNS(NS, 'line');
        e.setAttribute('x1', p.x); e.setAttribute('y1', p.y); e.setAttribute('x2', q.x); e.setAttribute('y2', q.y);
        gL.appendChild(e); aiLinks.push({ el: e, l });
      }
      layers.flat().forEach((p) => {
        const c = document.createElementNS(NS, 'circle');
        c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); c.setAttribute('r', 4.2);
        gN.appendChild(c); aiNodes.push({ el: c, l: p.li });
      });
    }

    // ---- tiempos: un año cada 0.85 unidades de scroll
    const TS = [0.5, 1.35, 2.2, 3.05, 3.9, 4.75, 5.6];
    const END = 5.98, TOTAL = 6.32;
    const NY = TS.length;

    gsap.set(crt, { autoAlpha: 1 });
    gsap.set([head, year, line, stat], { autoAlpha: 0 });
    gsap.set(head, { y: 20 });
    gsap.set(year, { y: 30 });
    gsap.set(steps, { autoAlpha: 0, y: 16, filter: 'blur(6px)' });
    gsap.set(roll, { yPercent: 0 });
    gsap.set(fill, { scaleX: 0 });

    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
    const at = (t, d, targets, vars) => tl.to(targets, { duration: d, ...vars }, t);
    tl.to({}, { duration: TOTAL }, 0);
    at(0.02, 0.06, crt, { autoAlpha: 0, ease: 'none' });
    at(0.22, 0.25, head, { autoAlpha: 1, y: 0 });
    at(0.26, 0.25, line, { autoAlpha: 1 });
    at(0.32, 0.25, year, { autoAlpha: 1, y: 0 });
    at(0.4, 0.22, steps[0], { autoAlpha: 1, y: 0, filter: 'blur(0px)' });
    for (let k = 1; k < NY; k++) {
      const t = TS[k];
      at(t - 0.3, 0.14, steps[k - 1], { autoAlpha: 0, y: -12, filter: 'blur(6px)', ease: 'power2.in' });
      at(t - 0.08, 0.18, steps[k], { autoAlpha: 1, y: 0, filter: 'blur(0px)' });
      at(t - 0.3, 0.34, roll, { yPercent: (-100 * k) / NY, ease: 'power3.inOut' });
      at(t - 0.3, 0.34, fill, { scaleX: k / (NY - 1), ease: 'power3.inOut' });
    }
    at(TS[4] - 0.05, 0.22, stat, { autoAlpha: 1 });
    at(TS[5] - 0.3, 0.16, stat, { autoAlpha: 0 });
    at(END - 0.1, 0.2, [head, year, line, steps[NY - 1]], { autoAlpha: 0, ease: 'power2.in' });

    // ---- geometría
    const G = { ready: false };
    const off = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
    const GEO = { lima: [-77.04, -12.05], bog: [-74.07, 4.71], pan: [-79.52, 8.98] };
    const DUST = Array.from({ length: isMobile() ? 110 : 180 }, (_, i) => ({ t: ((i * 0.618) % 1), r: ((i * 0.377) % 1), v: 0.5 + ((i * 0.13) % 1) }));
    function measure() {
      cv.size();
      const sr = stage.getBoundingClientRect(), vr = va.getBoundingClientRect();
      const b = { x: vr.left - sr.left, y: vr.top - sr.top, w: vr.width, h: vr.height };
      G.b = b; G.W = sr.width; G.H = sr.height;
      G.c = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
      G.discS = coverScale(G.c.x, G.c.y, G.W, G.H, 10);
      // mapa: proyección equirectangular centrada en la región
      const lon = [-83, -69], lat = [-15, 12];
      const sc = Math.min(b.w / (lon[1] - lon[0]), b.h / (lat[1] - lat[0]));
      const ox = b.x + b.w / 2 - ((lon[0] + lon[1]) / 2) * sc, oy = b.y + b.h / 2 + ((lat[0] + lat[1]) / 2) * sc;
      G.proj = ([lo, la]) => ({ x: ox + lo * sc, y: oy - la * sc });
      G.sc = sc; G.lon = lon; G.lat = lat;
      G.city = [[0.32, 0.18], [0.66, 0.44], [0.4, 0.82]].map(([u, v]) => ({ x: b.x + b.w * u, y: b.y + b.h * v }));
      G.s = Math.min(b.w, b.h);
      // estados del marco (coordenadas de .hist-va)
      const r = (el, rad, fillA = 0) => ({ ...off(el), r: rad, f: fillA });
      const lima = G.city[2];
      const phoneR = off(phone);
      G.F = [
        r($('.hx-lb', sFound), 4),
        r(tile, 6),
        r($('.hx-grid', sSvc), 10),
        { ...phoneR, r: Math.min(phoneR.w * 0.16, 40), f: 0 },
        { x: lima.x - b.x - 8, y: lima.y - b.y - 8, w: 16, h: 16, r: 8, f: 1 },
        r(plaque, 8),
        { x: 0, y: b.h * 0.56 - 1, w: b.w, h: 2, r: 0, f: 1 },
      ];
      G.F0 = { x: -b.x, y: G.H / 2 - b.y - 1, w: G.W, h: 2, r: 0, f: 1 }; // = la línea del video
      G.FE = { x: b.w / 2 - 5, y: b.h / 2 - 5, w: 10, h: 10, r: 5, f: 1 };
      layoutNet();
      G.tileW = tile.offsetWidth + parseFloat(getComputedStyle(sTeam).getPropertyValue('--gap') || 10);
      G.ready = true;
    }

    // ---- helpers de escena
    const st = (el, css) => { if (el && el.__c !== css) { el.style.cssText = css; el.__c = css; } };
    const mixF = (A, B, u) => ({ x: lerp(A.x, B.x, u), y: lerp(A.y, B.y, u), w: lerp(A.w, B.w, u), h: lerp(A.h, B.h, u), r: lerp(A.r, B.r, u), f: lerp(A.f, B.f, u) });
    // progreso local de cada año y presencia (entra / sale)
    const local = (k, T) => seg(T, TS[k] - 0.06, k < NY - 1 ? TS[k + 1] - 0.34 : END - 0.05);
    const pres = (k, T) => {
      const a = k === 0 ? seg(T, 0.2, 0.42) : seg(T, TS[k] - 0.12, TS[k] + 0.02);
      const z = k < NY - 1 ? 1 - seg(T, TS[k + 1] - 0.34, TS[k + 1] - 0.18) : 1 - seg(T, END - 0.05, END + 0.1);
      return Math.min(a, z);
    };
    function frameAt(T) {
      if (T <= 0.08) return G.F0;
      if (T < 0.42) { const u = eio(seg(T, 0.08, 0.42)), m = mixF(G.F0, G.F[0], u); m.f = Math.pow(1 - u, 4); return m; }
      for (let k = 1; k < NY; k++) {
        const a = TS[k] - 0.34, z = TS[k] + 0.02;
        if (T < a) return G.F[k - 1];
        if (T < z) return mixF(G.F[k - 1], G.F[k], eio(seg(T, a, z)));
      }
      if (T < END) return G.F[NY - 1];
      return mixF(G.F[NY - 1], G.FE, eio(seg(T, END, END + 0.12)));
    }

    let lastTheme = '', lastOn = -1, lastCount = -1, lastReel = -1, vidOn = false;
    function render(now) {
      if (!G.ready) return;
      const T = tl.time(), ctx = cv.ctx;
      if (ch.active) { const th = T > END + 0.22 ? 'dark' : 'light'; if (th !== lastTheme) { setThemeSafe(th); lastTheme = th; } } else lastTheme = '';
      let on = 0;
      TS.forEach((t, k) => { if (T >= (k ? t - 0.08 : 0.4)) on = k + 1; });
      if (on !== lastOn) { spans.forEach((sp, k) => setClass(sp, 'is-on', k < on)); lastOn = on; }

      // marco
      const F = frameAt(T);
      const fOp = T > END + 0.14 ? 0 : 1;
      // en 2017 y 2020 el objeto real (teléfono, placa) toma el relevo del marco en cuanto se inclina
      const handoff = Math.max(pres(3, T) * seg(local(3, T), 0, 0.06), pres(5, T) * seg(local(5, T), 0, 0.06));
      // 2013, 2014 y 2015 se ven limpios (el usuario no quiere borde verde en el video del 2014):
      // el marco se desvanece al llegar a 2013 y no vuelve hasta el teléfono de 2017
      const clean = seg(T, 0.22, 0.4) * (1 - seg(T, TS[3] - 0.3, TS[3] - 0.08));
      st(frame, `transform:translate(${F.x.toFixed(1)}px,${F.y.toFixed(1)}px);width:${F.w.toFixed(1)}px;height:${F.h.toFixed(1)}px;border-radius:${F.r.toFixed(1)}px;background-color:rgba(${LIME},${F.f.toFixed(3)});opacity:${(fOp * (1 - handoff) * (1 - clean)).toFixed(3)}`);

      const disk = eio(seg(T, END + 0.06, TOTAL - 0.02));
      disc.style.transform = `translate(${G.c.x}px, ${G.c.y}px) scale(${disk * G.discS})`;

      // presencia de cada escena
      const P = S.map((_, k) => pres(k, T)), L = S.map((_, k) => local(k, T));
      S.forEach((el, k) => { const o = P[k]; st(el, o > 0.001 ? `opacity:${o.toFixed(3)};visibility:visible` : 'opacity:0;visibility:hidden'); });

      cv.clear();

      // 2013 — créditos de cine
      if (P[0] > 0) {
        const p = L[0];
        beams.forEach((el, i) => { const e = eout(seg(p, 0.02 + i * 0.08, 0.2 + i * 0.08)); st(el, `opacity:${(e * 0.9).toFixed(3)};transform:scaleY(${e.toFixed(3)})`); });
        // Fundadores: suben a su sitio y, al llegar, el peso se asienta (baja unos px y vuelve), escalonados.
        // La respiración y el balanceo en reposo son CSS (.hx-found.is-idle), sin deformar la foto.
        let allIn = true;
        whos.forEach((el, i) => {
          const a = 0.04 + i * 0.08, b = 0.24 + i * 0.08, e = eout(seg(p, a, b));
          const land = Math.sin(Math.PI * seg(p, b - 0.03, b + 0.07)) * 5; // px hacia abajo al posarse
          st(el, `opacity:${e.toFixed(3)};transform:translateY(calc(${((1 - e) * 6).toFixed(2)}% + ${land.toFixed(2)}px))`);
          // video opcional (data-video): se reproduce una vez al terminar la entrada y queda en el último cuadro
          if (e < 0.97) allIn = false;
          const v = el.__vid;
          // loop infinito: arrancan escalonados (0.38 s) y así nunca van sincronizados; pausa fuera de pantalla
          if (v && !v.__played && e >= 0.85) { v.__played = true; v.loop = true; setTimeout(() => { v.__started = true; if (sFound.classList.contains('is-vis')) v.play?.().catch(() => {}); }, i * 380); }
          else if (v && v.__started && v.paused && sFound.classList.contains('is-vis')) v.play?.().catch(() => {});
        });
        const idle = allIn; // el reposo empieza cuando los tres ya llegaron a su sitio
        if (idle !== G.fIdle) { G.fIdle = idle; setClass(sFound, 'is-idle', idle); }
        names.forEach((el, i) => { const e = eout(seg(p, 0.08 + i * 0.08, 0.3 + i * 0.08)); st(el, `clip-path:inset(0 ${((1 - e) * 100).toFixed(1)}% 0 0);transform:translateY(${((1 - e) * 14).toFixed(1)}px)`); });
        st(tc, `opacity:${seg(p, 0, 0.2).toFixed(3)}`);
      } else {
        if (G.fIdle) { G.fIdle = false; setClass(sFound, 'is-idle', false); }
        pauseFounders();
      }

      // 2014 — el equipo se despliega desde la pieza central
      if (P[1] > 0) {
        const p = L[1];
        // la red crece al ritmo del contador: cada nodo nuevo sale de un compañero, viaja por su línea y deja una onda al llegar
        const nf = lerp(6, 30, eio(seg(p, 0.25, 0.9)));
        nodes.forEach((n, k) => {
          const a = k < 6 ? seg(p, 0.06 + k * 0.025, 0.2 + k * 0.025) : Math.min(1, Math.max(0, (nf - k + 0.6) * 1.1));
          const lineA = eout(seg(a, 0, 0.55)), travel = eio(seg(a, 0.1, 0.75)), land = seg(a, 0.7, 1);
          const x = lerp(n.px, n.x, travel), y = lerp(n.py, n.y, travel);
          st(n.el, `transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${lerp(0.6, 1, eout(seg(a, 0, 0.4))).toFixed(3)});opacity:${seg(a, 0, 0.15).toFixed(3)}`);
          st(n.ring, `opacity:${(land > 0 && land < 1 ? (1 - land) * 0.9 : 0).toFixed(3)};transform:scale(${lerp(0.5, 2.2, eout(land)).toFixed(3)})`);
          const lx = lerp(n.px, n.x, lineA), ly = lerp(n.py, n.y, lineA);
          if (n.lx !== lx || n.ly !== ly) { n.lx = lx; n.ly = ly; n.ln.setAttribute('x2', lx.toFixed(1)); n.ln.setAttribute('y2', ly.toFixed(1)); }
          st(n.ln, `opacity:${seg(a, 0, 0.1).toFixed(3)}`);
        });
        const n = Math.round(nf);
        if (n !== lastCount) { countN.textContent = n; lastCount = n; }
        st(count, `opacity:${seg(p, 0.15, 0.3).toFixed(3)};transform:translateY(${((1 - eout(seg(p, 0.15, 0.35))) * 16).toFixed(1)}px)`);
      }
      const vOn = P[1] > 0.05 && ch.active;
      if (tvid && vOn !== vidOn) { vidOn = vOn; if (vOn) { tvid.preload = 'auto'; tvid.play?.().catch(() => {}); } else tvid.pause(); }

      // 2015 — cuatro demos
      if (P[2] > 0) {
        const p = L[2];
        xs.forEach((el, i) => st(el, `transform:${i ? 'scaleY' : 'scaleX'}(${eio(seg(p, 0, 0.22)).toFixed(3)})`));
        const q = (j) => seg(p, 0.06 + j * 0.1, 0.62 + j * 0.1);
        demos.forEach((el, j) => st(el, `opacity:${seg(q(j), 0, 0.12).toFixed(3)}`));
        // UX/UI: la interfaz se arma, el cursor llega y pulsa
        const u = q(0);
        ui.forEach((el, i) => {
          if (el.classList.contains('u-cur')) {
            const m = eio(seg(u, 0.55, 0.82)), press = u > 0.84 && u < 0.92 ? 0.85 : 1;
            st(el, `opacity:${seg(u, 0.5, 0.58).toFixed(3)};transform:translate(${lerp(78, 60, m).toFixed(1)}cqw,${lerp(88, 70, m).toFixed(1)}cqh) scale(${press})`);
            return;
          }
          const e = eout(seg(u, i * 0.09, 0.16 + i * 0.09));
          const lit = el.classList.contains('u-btn') && u > 0.86;
          st(el, `transform:scaleX(${e.toFixed(3)});${lit ? 'background:var(--lime)' : ''}`);
        });
        // IA: una onda atraviesa la red capa por capa
        const a = q(1), wv = (a * 3.2 + now * 0.35) % 1.6;
        aiNodes.forEach((n) => { const lit = a > 0.1 + n.l * 0.15 ? clamp(1 - Math.abs(wv - n.l * 0.5) * 2.2) : 0; n.el.style.opacity = (seg(a, n.l * 0.15, 0.1 + n.l * 0.15) * (0.35 + 0.65 * lit)).toFixed(3); n.el.classList.toggle('is-on', lit > 0.5); });
        aiLinks.forEach((k) => { k.el.style.opacity = (seg(a, 0.1 + k.l * 0.15, 0.3 + k.l * 0.15) * 0.45).toFixed(3); });
        // Marketing: la campaña sube
        const m = q(2);
        mkBars.forEach((el, i) => st(el, `transform:scaleY(${(eout(seg(m, i * 0.08, 0.3 + i * 0.08)) * (0.25 + i * 0.13)).toFixed(3)})`));
        if (mkLine) mkLine.style.strokeDashoffset = (1 - eio(seg(m, 0.35, 0.9))).toFixed(3);
        // Branding: la forma encuentra su identidad
        const br = q(3), sh = eio(seg(br, 0.05, 0.6));
        st(bShape, `border-radius:${lerp(6, 50, sh).toFixed(1)}%;transform:rotate(${lerp(-45, 0, sh).toFixed(1)}deg) scale(${lerp(0.7, 1, sh).toFixed(3)});background:rgba(${LIME},${seg(br, 0.45, 0.65).toFixed(3)})`);
        st(bAa, `opacity:${seg(br, 0.5, 0.7).toFixed(3)}`);
        bSw.forEach((el, i) => st(el, `transform:scale(${eout(seg(br, 0.62 + i * 0.08, 0.8 + i * 0.08)).toFixed(3)})`));
      }

      // 2017 — teléfono en 3D con reels del holding
      if (P[3] > 0) {
        const p = L[3], tilt = eio(seg(p, 0, 0.14)) * (1 - eio(seg(T, TS[4] - 0.36, TS[4] - 0.2)));
        const ry = lerp(-22, 16, p) * tilt, rx = lerp(10, 4, p) * tilt;
        st(phone, `transform:perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`);
        const n = units.length, f = clamp(seg(p, 0.08, 0.95) * (n - 1), 0, n - 1);
        const i0 = Math.floor(f), fr = f - i0, idx = i0 + eio(seg(fr, 0.55, 1));
        feed.style.transform = `translateY(${(-idx * 100) / n}%)`;
        reelBars.forEach((el, k) => { el.style.transform = `scaleX(${clamp(f - k + 1).toFixed(3)})`; });
        const cur = Math.round(idx);
        if (cur !== lastReel) { units.forEach((el, k) => setClass(el, 'is-on', k === cur)); lastReel = cur; }
      }

      // 2019 — Panamá, Bogotá y Lima: tres equipos unidos por un triángulo de conexiones
      if (P[4] > 0) {
        const p = L[4], o = P[4], c = G.city, b = G.b, sz = G.s, pR = isMobile() ? 3.2 : 4.4;
        const tri = [[c[0], c[1]], [c[1], c[2]], [c[2], c[0]]];
        // conexiones verdes que se trazan de ciudad en ciudad
        ctx.lineWidth = 1;
        tri.forEach(([A, B], k) => {
          const e = eio(seg(p, 0.1 + k * 0.08, 0.4 + k * 0.08)); if (e <= 0) return;
          ctx.strokeStyle = `rgba(${LIME},${0.4 * o})`;
          ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(lerp(A.x, B.x, e), lerp(A.y, B.y, e)); ctx.stroke();
        });
        // polvo a lo largo de los lados curvos
        for (let i = 0; i < DUST.length; i++) {
          const d = DUST[i], [A, B] = tri[i % 3], e = eout(seg(p, 0.15 + d.r * 0.3, 0.45 + d.r * 0.3)); if (e <= 0) continue;
          const t = (d.t + now * 0.02 * d.v) % 1, bend = Math.sin(t * Math.PI) * sz * 0.06;
          const nx = -(B.y - A.y), ny = B.x - A.x, nl = Math.hypot(nx, ny) || 1;
          const x = lerp(A.x, B.x, t) + (nx / nl) * bend + Math.sin(now * 0.9 + i) * 2.2, y = lerp(A.y, B.y, t) + (ny / nl) * bend + Math.cos(now * 0.7 + i * 1.3) * 2.2;
          ctx.fillStyle = `rgba(${PAPER},${0.4 * e * o})`; ctx.beginPath(); ctx.arc(x, y, 1.1, 0, TAU); ctx.fill();
        }
        // 30 personas: diez por ciudad, el primero de cada equipo en verde
        for (let i = 0; i < 30; i++) {
          const k = i % 3, j = Math.floor(i / 3), ang = j * 2.4, rr = Math.sqrt(j / 10) * sz * 0.07;
          const e = eout(seg(p, (k === 2 ? 0 : 0.18 + k * 0.1) + j * 0.025, (k === 2 ? 0.14 : 0.32 + k * 0.1) + j * 0.025)); if (e <= 0) continue;
          const x = c[k].x + Math.cos(ang) * rr * e + Math.sin(now * 0.9 + i) * 1.4, y = c[k].y + Math.sin(ang) * rr * e + Math.cos(now * 0.7 + i * 1.3) * 1.4;
          ctx.fillStyle = j === 0 ? `rgba(${LIME},${o * e})` : `rgba(${PAPER},${o * e})`;
          ctx.beginPath(); ctx.arc(x, y, pR * lerp(0.4, 1, e), 0, TAU); ctx.fill();
        }
        hcs.forEach((el, k) => {
          const e = k === 2 ? seg(p, 0, 0.12) : seg(p, 0.22 + k * 0.1, 0.34 + k * 0.1);
          st(el, `transform:translate(${(c[k].x - b.x).toFixed(1)}px,${(c[k].y - b.y).toFixed(1)}px);opacity:${e.toFixed(3)}`);
        });
      }

      // 2020 — placa con brillo y medallas que caen
      if (P[5] > 0) {
        const p = L[5], tilt = eio(seg(p, 0, 0.14)) * (1 - eio(seg(T, TS[6] - 0.36, TS[6] - 0.2)));
        st(plaque, `transform:perspective(1000px) rotateY(${(lerp(-20, 14, p) * tilt).toFixed(2)}deg) rotateX(${(5 * tilt).toFixed(2)}deg)`);
        sheen.style.transform = `translateX(${lerp(-130, 130, eio(seg(p, 0.1, 0.8))).toFixed(1)}%) skewX(-18deg)`;
        st(mLabel, `opacity:${seg(p, 0.25, 0.4).toFixed(3)}`);
        medals.forEach((el, i) => {
          const u = seg(p, 0.3 + i * 0.12, 0.6 + i * 0.12), e = bounce(u), sw = Math.sin(u * 9) * (1 - u) * 14;
          st(el, `transform:translateY(${((1 - e) * -120).toFixed(1)}%) rotate(${sw.toFixed(2)}deg);opacity:${seg(u, 0, 0.15).toFixed(3)}`);
        });
        st(src, `opacity:${(seg(p, 0.7, 0.85) * 0.6).toFixed(3)}`);
      }

      // 2022 — un horizonte nuevo: la retícula avanza, las columnas suben y todo converge en un punto
      if (P[6] > 0) {
        const p = L[6], conv = eio(seg(p, 0.72, 1));
        st(floor, `opacity:${(seg(p, 0, 0.15) * (1 - conv)).toFixed(3)}`);
        floorI.style.backgroundPosition = `0 ${(((p * 5) % 1) * 64).toFixed(1)}px, 0 0`;
        cols.forEach((el, i) => {
          const d = i - 2, e = eout(seg(p, 0.12 + Math.abs(d) * 0.08, 0.42 + Math.abs(d) * 0.08));
          st(el, `transform:translateX(${(d * 18 * (1 - conv)).toFixed(2)}cqw) scaleY(${(e * (1 - conv * 0.9)).toFixed(3)});opacity:${(e * (1 - conv)).toFixed(3)}`);
        });
        words.forEach((el, i) => {
          const e = eout(seg(p, 0.2 + i * 0.1, 0.36 + i * 0.1));
          st(el, `opacity:${(e * (1 - conv)).toFixed(3)};transform:translateY(${((1 - e) * 60).toFixed(0)}%);filter:blur(${((1 - e) * 6).toFixed(1)}px)`);
        });
      }
    }
    const bounce = (t) => {
      const n = 7.5625, d = 2.75;
      if (t < 1 / d) return n * t * t;
      if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
      if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
      return n * (t -= 2.625 / d) * t + 0.984375;
    };
    const setThemeSafe = (t) => core.theme(t);
    const ch = core.chapter({ stage, total: TOTAL, tl, measure, render, chainEl: sec });

    // Anclas del menú: Historia aterriza con 2013 ya en pantalla
    core.anchor('historia', () => core.timeY(ch, TS[0] + 0.2));
  };
})();
