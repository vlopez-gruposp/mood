/* MOOD — PORTAFOLIO.
   La línea verde con la que termina Servicios se abre y se cierra en las cuatro esquinas de un visor.
   Las seis piezas esperan en fila hacia el fondo (túnel de profundidad): cada paso del scroll trae una
   al visor, donde se enfoca, abre sus gráficas y cuenta su cifra; la siguiente la empuja hacia la cámara.
   Al final el visor vuelve a ser la línea, que es la primera imagen de Historia.
   El visor de video funciona igual con o sin movimiento. */
(() => {
  const ext = (window.MOOD_EXT = window.MOOD_EXT || {});
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sec = $('.pf');
  if (!sec) return;

  /* ---------- miniaturas de YouTube en alta (si no cargan, queda la del PPT) ---------- */
  const hdThumbs = () => $$('img.pf-yt[data-hd]', sec).forEach((img) => {
    const hd = new Image();
    hd.decoding = 'async';
    hd.onload = () => { if (hd.naturalWidth > 200) img.src = hd.src; };
    hd.src = img.dataset.hd;
  });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); hdThumbs(); } }, { rootMargin: '200% 0px' });
    io.observe(sec);
  } else hdThumbs();

  /* ---------- visor: crece desde la tarjeta (origen en el disparador), cierra más rápido ---------- */
  const lb = $('.pf-lb'), box = lb && $('.pf-lb-box', lb), frame = lb && $('.pf-lb-frame', lb), cap = lb && $('.pf-lb-cap', lb), bg = lb && $('.pf-lb-bg', lb);
  const closeBtn = lb && $('.pf-lb-x', lb);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
  let from = null, opener = null;
  const flip = (r) => {
    const b = box.getBoundingClientRect();
    return `translate(${r.left - b.left}px, ${r.top - b.top}px) scale(${r.width / b.width}, ${(r.height / b.height) * 0.94})`;
  };
  function openVideo(card) {
    if (!lb) return;
    const yt = card.dataset.yt, dr = card.dataset.drive;
    const ext = yt ? `https://www.youtube.com/watch?v=${yt}` : `https://drive.google.com/file/d/${dr}/view`;
    const en = window.MOOD?.lang === 'en';
    const b = $('.pf-cap b', card)?.textContent || '', t = $('.pf-tt', card)?.textContent || '';
    cap.innerHTML = '';
    const tag = document.createElement('span'); tag.textContent = b; cap.append(tag, document.createTextNode(t));
    frame.innerHTML = '';
    // Todo se reproduce aquí mismo, en el visor. Orden de preferencia:
    // 1) el archivo propio (data-mp4, en assets/portfolio): funciona siempre, incluso abriendo el index.html con doble clic;
    // 2) el reproductor de YouTube incrustado: YouTube exige saber desde qué sitio se mira (si no, muestra
    //    "Error de configuración del reproductor", error 153), así que solo funciona con la página servida por http(s);
    // 3) abierta como archivo y sin mp4: el visor muestra la portada y explica cómo verlo.
    const web = /^https?:$/.test(location.protocol);
    const embed = () => {
      frame.innerHTML = '';
      if (!web && yt) return notice();
      const ifr = document.createElement('iframe');
      ifr.src = yt ? `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&modestbranding=1&playsinline=1&origin=${encodeURIComponent(location.origin)}`
                   : `https://drive.google.com/file/d/${dr}/preview`;
      ifr.title = `${b} — ${t}`; ifr.referrerPolicy = 'strict-origin-when-cross-origin';
      ifr.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; ifr.allowFullscreen = true;
      frame.appendChild(ifr);
    };
    const notice = () => {
      const img = $('.pf-media img', card), wrap = document.createElement('div');
      wrap.className = 'pf-lb-note';
      if (img) { const i = document.createElement('img'); i.src = img.currentSrc || img.src; i.alt = ''; wrap.appendChild(i); }
      const p = document.createElement('p');
      p.textContent = en ? 'YouTube only plays inside the page when the site is served (published, or opened with Live Server). Add the spot as an .mp4 in assets/portfolio to play it here always.'
                         : 'YouTube solo se reproduce dentro de la página cuando el sitio está publicado o abierto con Live Server. Para verlo aquí siempre, pon el spot como .mp4 en assets/portfolio.';
      wrap.appendChild(p); frame.appendChild(wrap);
    };
    const mp4 = card.dataset.mp4;
    if (mp4) {
      const v = document.createElement('video');
      v.src = mp4; v.controls = true; v.autoplay = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('aria-label', `${b} — ${t}`);
      v.addEventListener('error', embed, { once: true });   // si el archivo no está, pasa a YouTube
      frame.appendChild(v);
    } else embed();
    opener = card; from = $('.pf-media', card).getBoundingClientRect();
    lb.hidden = false;
    document.documentElement.classList.add('pf-lb-open');
    window.moodLenis?.stop();
    if (!reduce) {
      box.animate([{ transform: flip(from), opacity: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 440, easing: EASE });
      bg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease' });
      closeBtn.animate([{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 200, easing: EASE, fill: 'backwards' });
    }
    closeBtn.focus({ preventScroll: true });
  }
  function closeVideo() {
    if (!lb || lb.hidden) return;
    const done = () => { lb.hidden = true; frame.innerHTML = ''; document.documentElement.classList.remove('pf-lb-open'); window.moodLenis?.start(); $('.pf-media', opener)?.focus({ preventScroll: true }); };
    if (reduce || !from) return done();
    const to = $('.pf-media', opener).getBoundingClientRect();
    const r = to.width ? to : from;
    box.animate([{ transform: 'none', opacity: 1 }, { transform: flip(r), opacity: 0 }], { duration: 240, easing: EASE, fill: 'forwards' }).onfinish = () => { box.getAnimations().forEach((a) => a.cancel()); done(); };
    bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease', fill: 'forwards' }).onfinish = (e) => e.target.cancel?.();
  }
  let goTo = null;   // lo define el recorrido con movimiento: trae una pieza al visor
  let bringLayer = null;   // y este, una imagen de atrás de un grupo al frente
  sec.addEventListener('click', (e) => {
    const back = e.target.closest('.pf-card.is-back');
    if (back && goTo) { e.preventDefault(); goTo(back); return; }
    const layer = e.target.closest('.pf-card.is-on .pf-l');
    if (layer && bringLayer && bringLayer(layer.closest('.pf-card'), layer)) { e.preventDefault(); return; }
    const card = e.target.closest('.pf-video');
    if (card && e.target.closest('.pf-media')) { e.preventDefault(); openVideo(card); }
  });
  lb?.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('.pf-lb-x')) closeVideo(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeVideo(); });

  /* ---------- números: formato con coma decimal, como en las diapositivas ---------- */
  const nums = $$('.pf-num', sec).map((el) => {
    const raw = el.dataset.val, dec = (raw.split(',')[1] || '').length;
    return { el, pre: el.dataset.pre, suf: el.dataset.suf, v: parseFloat(raw.replace(',', '.')), dec, last: '' };
  });
  const fmt = (n) => {
    const s = n.v >= 1000 ? String(Math.round(n.cur)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : n.cur.toFixed(n.dec).replace('.', ',');
    return n.pre + s + n.suf;
  };

  /* ---------- túnel de profundidad conducido por el scroll ---------- */
  ext.portfolio = (core, motion) => {
    if (!motion) return;
    const { clamp, lerp, seg, eio, eout, isMobile, setClass } = core;
    const { gsap } = window;
    const stage = $('.pf-stage', sec), head = $('.pf-head', stage), eye = $('.pf-eye', head), title = $('.pf-tw > span', head), sub = $('.pf-sub', head);
    const lnA = $('.pf-ln-a', stage), lnB = $('.pf-ln-b', stage), track = $('.pf-track', stage);
    const vf = $('.pf-vf', stage), countN = $('.pf-count b', vf), dotsEl = $('.pf-dots', stage), dots = $$('li', dotsEl);
    const cards = $$('.pf-card', track).map((el, k) => ({
      el, k, big: $('.pf-big', el.parentNode), media: $('.pf-media', el), img: $('.pf-media > img', el), layers: $$('.pf-l', el),
      stack: el.classList.contains('pf-stack'), posters: el.classList.contains('pf-posters'),
      nums: nums.filter((n) => el.contains(n.el)), on: false, alt: k % 2 ? 1 : -1,
    }));
    // puesto inicial de cada capa: en los grupos la primera va al frente; en los afiches, la del medio
    cards.forEach((c) => {
      if (!(c.stack || c.posters) || c.layers.length < 2) return;
      c.slots = c.layers.map((_, j) => (c.posters ? [1, 0, 2][j] ?? j : j));
      c.prev = c.slots.slice(); c.sw0 = 0; c.pick = -1;
    });
    const SWAP_MS = 520;
    const DIM = (slot) => [1, 0.7, 0.5][slot] ?? 0.5;
    // pose de un puesto: [x %, y px, giro, escala]. Puesto 0 = al frente; impares a la izquierda, pares a la derecha
    function pose(c, slot, fan) {
      const sd = slot % 2 ? -1 : 1, d = Math.ceil(slot / 2);
      if (c.posters) {
        // en móvil los tres afiches se achican un poco para caber enteros en el ancho
        const o = slot ? sd * d : 0, k = G.mob ? 0.86 : 1;
        return [o * 104 * k * fan, 0, o * (6 * fan + 3 * (1 - fan)), k * lerp(0.94, 1, fan) * (slot ? 1 : lerp(1, 1.05, fan))];
      }
      if (!slot) return [0, 0, 0, 1];
      // en móvil no caben a los lados: quedan detrás de la principal, más chicas, algo más arriba y giradas,
      // como si estuvieran más al fondo (la segunda, todavía más atrás). Se ven a medias y se pueden tocar.
      if (G.mob) {
        // sin pasar nunca por encima del título "Portafolio" (en pantallas bajas se juntan un poco)
        const far = slot > 1, k = far ? 0.68 : 0.76, H = G.vf.h, upFar = Math.min(H * 0.9, G.room - H * 0.44);
        const up = far ? upFar : Math.min(H * 0.7, upFar - H * 0.16);
        return [sd * (far ? 15 : 12) * fan + slot * 3 * (1 - fan), -up * fan - slot * 8 * (1 - fan), sd * (far ? 8 : 6) * fan, lerp(0.96, k, fan)];
      }
      return [sd * d * (G.mob ? 16 : 34) * fan + slot * 3 * (1 - fan), -slot * 8 * (1 - fan), sd * 6 * fan, lerp(0.96, G.mob ? 0.9 : 0.8, fan)];
    }
    // tocar una imagen de atrás: pasa al frente y la que estaba al frente toma su lugar
    bringLayer = (cardEl, layerEl) => {
      const c = cards.find((x) => x.el === cardEl);
      if (!c || !c.slots) return false;
      const j = c.layers.indexOf(layerEl), was = c.slots[j];
      if (j < 0 || was === 0) return false;
      const front = c.slots.indexOf(0);
      c.prev = c.slots.slice();
      c.slots[front] = was; c.slots[j] = 0;
      c.pick = j; c.sw0 = performance.now(); ch.dirty = true;
      return true;
    };
    const N = cards.length;

    // tiempos (unidades de scroll). Cada paso: la pieza viaja (MOVE) y luego queda quieta en el visor.
    const OPEN = 0.6, SHRINK_A = 0.95, SHRINK_B = 1.5, T0 = 1.15, D = 0.95, MOVE = 0.6;
    const OUT_A = T0 + (N + MOVE * 0.6) * D, OUT_B = OUT_A + 0.9, TOTAL = OUT_B + 0.4;
    const tl = gsap.timeline({ paused: true });
    tl.to({}, { duration: TOTAL }, 0);
    // posición continua del túnel: -1 (nada a la vista) … N (la última ya pasó la cámara)
    const P = (T) => {
      const u = clamp((T - T0) / D, 0, N + 1) - 1, i = Math.min(Math.floor(u), N - 1);
      return i + eio(clamp((u - i) / MOVE));
    };

    const G = { ready: false };
    function measure() {
      const W = stage.clientWidth, H = stage.clientHeight;
      G.W = W; G.H = H; G.mob = isMobile();
      [head, ...cards.map((c) => c.el), ...cards.map((c) => c.big)].forEach((el) => { el.style.transform = 'none'; el.__c = ''; });
      // el visor abraza la imagen de la pieza en reposo (todas miden igual)
      const m = cards[0].media.getBoundingClientRect(), s0 = stage.getBoundingClientRect();
      G.vf = { x: m.left - s0.left, y: m.top - s0.top, w: m.width, h: m.height };
      vf.style.cssText = `left:${G.vf.x.toFixed(1)}px;top:${G.vf.y.toFixed(1)}px;width:${G.vf.w.toFixed(1)}px;height:${G.vf.h.toFixed(1)}px`; vf.__c = '';
      // profundidad: cuánto se aleja cada pieza en la fila y cuánto avanza al pasar la cámara
      G.Z = G.mob ? 620 : 950; G.ZF = G.mob ? 560 : 1000; G.XS = W * (G.mob ? 0.5 : 0.3); G.YS = H * (G.mob ? -0.05 : -0.07);
      const hw = head.offsetWidth, hh = head.offsetHeight;
      const pad = parseFloat(getComputedStyle(dotsEl).right) || 24;
      const navh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--navh')) || 70;
      G.hBig = { x: (W - hw) / 2, y: (H - hh) / 2 };
      G.hSmall = { x: G.mob ? 20 : pad, y: navh + H * 0.01, s: G.mob ? 0.34 : 0.22 };
      // espacio libre entre el título ya encogido y el centro de la imagen (para las capas de atrás en móvil)
      G.room = G.vf.y + G.vf.h / 2 - (G.hSmall.y + hh * G.hSmall.s) - 18;
      cards.forEach((c) => { c.vis = null; c.bvis = null; });
      G.ready = true;
    }

    const st = (el, css) => { if (el && el.__c !== css) { el.style.cssText = css; el.__c = css; } };
    const f1 = (v) => v.toFixed(1), f3 = (v) => v.toFixed(3);
    let lastN = -1;
    function render() {
      if (!G.ready) return;
      const T = tl.time(), W = G.W, H = G.H, V = G.vf;
      if (ch.active) core.theme('light');

      // 1 · las líneas de Servicios se abren hasta el borde del visor y se cierran en sus esquinas
      const open = eio(seg(T, 0.02, OPEN)), sh = eio(seg(T, SHRINK_A, SHRINK_B)), out = eio(seg(T, OUT_A + 0.15, OUT_B));
      const kx = V.w / W + 0.02;
      const aY = lerp(H / 2 - 1, V.y - 1, open), bY = lerp(H / 2 - 1, V.y + V.h - 1, open);
      const lnOp = 1 - seg(T, SHRINK_B - 0.25, SHRINK_B);
      st(lnA, `transform:translateY(${f1(aY)}px) scaleX(${f3(lerp(1, kx, sh))});opacity:${f3(lnOp)}`);
      if (T < OUT_A) st(lnB, `transform:translateY(${f1(bY)}px) scaleX(${f3(lerp(1, kx, sh))});opacity:${f3(lnOp)}`);
      else st(lnB, `transform:translateY(${f1(lerp(V.y + V.h - 1, H / 2 - 1, out))}px) scaleX(${f3(lerp(kx, 1, out))});opacity:${f3(seg(T, OUT_A, OUT_A + 0.15))}`);

      // 2 · título: sube por su máscara, se encoge a su esquina; al final se va
      const rise = eout(seg(T, 0.22, 0.7)), hOut = Math.min(seg(T, 0.12, 0.3), 1 - seg(T, OUT_A - 0.3, OUT_A + 0.1));
      const hx = lerp(G.hBig.x, G.hSmall.x, sh), hy = lerp(G.hBig.y, G.hSmall.y, sh), hs = lerp(1, G.hSmall.s, sh);
      st(head, `transform:translate(${f1(hx)}px,${f1(hy)}px) scale(${hs.toFixed(4)});opacity:${f3(hOut)}`);
      st(title, `transform:translateY(${f1((1 - rise) * 105)}%)`);
      const side = seg(T, 0.42, 0.72) * (1 - seg(T, SHRINK_A, SHRINK_A + 0.3));
      st(eye, `opacity:${f3(side)};transform:translateY(${f1((1 - eout(seg(T, 0.42, 0.72))) * 12)}px)`);
      st(sub, `opacity:${f3(side * 0.7)};transform:translateY(${f1((1 - eout(seg(T, 0.5, 0.8))) * 12)}px);filter:blur(${f1((1 - side) * 4)}px)`);

      // 3 · el túnel
      const p = P(T), cur = clamp(Math.round(p), 0, N - 1);
      const near = Math.abs(p - Math.round(p));             // 0 = pieza enfocada · 0.5 = a mitad de camino
      const lineup = eio(seg(T, SHRINK_A - 0.1, T0 + 0.35));  // la fila aparece cuando el título ya dejó el centro
      cards.forEach((c) => {
        const s = c.k - p, as = Math.abs(s);
        const show = s < 2.7 && s > -0.72;
        if (!show) { if (c.vis !== false) { c.vis = false; st(c.el, 'visibility:hidden'); } }
        else {
          c.vis = true;
          let z, x, y, rz, ry, op, blur = 0;
          if (s >= 0) {
            // en la fila: hacia el fondo, alternando a cada lado, ligeramente girada
            z = -s * G.Z; x = c.alt * G.XS * s; y = G.YS * s; rz = c.alt * s * 4; ry = -c.alt * s * 14;
            // en móvil no esperan a los costados (se cortaban): esperan detrás, un poco más arriba y apenas giradas
            if (G.mob) { x = c.alt * W * 0.1 * s; y = -H * 0.2 * s; rz = c.alt * s * 5; ry = -c.alt * s * 6; }
            op = 1 - seg(s, 1.6, 2.6) - (s > 0.05 ? 0.35 * seg(s, 0.05, 1) : 0);
            if (!G.mob) blur = seg(s, 0.25, 2.2) * 6;
          } else {
            // empujada: pasa junto a la cámara y se desvanece
            const q = -s;
            z = q * G.ZF; x = -c.alt * G.XS * 0.35 * q; y = H * 0.06 * q; rz = -c.alt * q * 5; ry = c.alt * q * 10;
            op = 1 - seg(q, 0.25, 0.68);
            if (!G.mob) blur = seg(q, 0.15, 0.6) * 10;
          }
          st(c.el, `visibility:visible;transform:translate3d(${f1(x)}px,${f1(y)}px,${f1(z)}px) rotateZ(${rz.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg);opacity:${f3(clamp(op) * lineup)}` +
            (blur > 0.05 ? `;filter:blur(${f1(blur)}px)` : '') + (as < 0.5 || (s > 0.45 && s < 2.2) ? ';pointer-events:auto' : ''));
          if (c.img) st(c.img, `transform:translateY(${f1(clamp(s, -1, 1) * -5)}%) scale(1.14)`);
        }
        const on = as < 0.3;
        if (on !== c.on) { c.on = on; c.el.classList.toggle('is-on', on); }
        // las piezas que esperan atrás se pueden tocar: pasan al frente
        const back = show && s > 0.45 && s < 2.2;
        if (back !== c.back) { c.back = back; c.el.classList.toggle('is-back', back); }
        // la palabra gigante del cliente: detrás, se desliza desde el lado por el que llega la pieza
        const bv = clamp(1 - as / 0.7);
        if (bv <= 0) { if (c.bvis !== false) { c.bvis = false; st(c.big, 'visibility:hidden'); } }
        else {
          c.bvis = true;
          st(c.big, `visibility:visible;transform:translate3d(calc(-50% + ${f1(s * c.alt * W * 0.22)}px),-50%,-420px) scale(${f3(1 + s * 0.18)});opacity:${f3(eio(bv))}`);
        }
        if (!show) return;
        // abanico: las gráficas se abren cuando la pieza llega al visor
        const fan = eio(clamp(1 - as * 1.6));
        // grupos de imágenes: cada capa ocupa un puesto (0 = al frente); al tocar una de atrás cambian de puesto
        if (c.slots) {
          const q = c.sw0 ? eio(clamp((performance.now() - c.sw0) / SWAP_MS)) : 1;
          if (q < 1) ch.dirty = true; else c.sw0 = 0;
          c.layers.forEach((l, j) => {
            const a = pose(c, c.prev[j], fan), b = pose(c, c.slots[j], fan);
            const lift = j === c.pick && q < 1 ? Math.sin(Math.PI * q) : 0;   // la elegida sube un poco al cruzar
            const x = lerp(a[0], b[0], q), y = lerp(a[1], b[1], q) - lift * 14, r = lerp(a[2], b[2], q), sc = lerp(a[3], b[3], q) * (1 + lift * 0.05);
            const z = j === c.pick && q < 1 ? 30 : 10 - (q < 0.5 ? c.prev[j] : c.slots[j]);
            // en móvil, cuanto más al fondo, más oscura (refuerza la profundidad)
            const dim = G.mob && c.stack ? lerp(1, lerp(DIM(c.prev[j]), DIM(c.slots[j]), q), fan) : 0;
            st(l, `z-index:${z};transform:translate3d(${f1(x)}%,${f1(y)}px,0) rotate(${r.toFixed(2)}deg) scale(${f3(sc)})` + (dim ? `;filter:brightness(${f3(dim)})` : ''));
            const alt = c.slots[j] !== 0 && on;
            if (alt !== l.alt) { l.alt = alt; l.classList.toggle('is-alt', alt); }
          });
        }
        // los números cuentan mientras la pieza llega (y descuentan si retrocedes)
        if (c.nums.length) c.nums.forEach((n) => {
          n.cur = n.v * eout(clamp((1 - as / 0.85)));
          const t = fmt(n);
          if (t !== n.last) { n.last = t; n.el.textContent = t; }
        });
      });

      // 4 · visor: aparece con las líneas, se abre mientras las piezas viajan y se cierra al enfocar
      const vIn = seg(T, SHRINK_A + 0.25, SHRINK_B), vOut = 1 - seg(T, OUT_A - 0.35, OUT_A);
      const lock = 1 - clamp(near / 0.22), vs = lerp(1.06, 1, eout(lock));
      st(vf, `left:${f1(V.x)}px;top:${f1(V.y)}px;width:${f1(V.w)}px;height:${f1(V.h)}px;transform:scale(${f3(vs)});opacity:${f3(vIn * vOut * lerp(0.55, 1, lock))}`);
      st(dotsEl, `opacity:${f3(vIn * vOut)}`);
      if (cur !== lastN) {
        dots.forEach((li, i) => setClass(li, 'is-on', i === cur));
        countN.textContent = String(cur + 1).padStart(2, '0');
        if (lastN >= 0) countN.animate?.([{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
        lastN = cur;
      }
    }

    const ch = core.chapter({ stage, total: TOTAL, tl, measure, render, chainEl: sec });
    // Ancla del menú: aterriza con el visor formado y la primera pieza ya enfocada
    core.anchor('portafolio', () => core.timeY(ch, T0 + D * 0.85));
    // clic en una pieza de atrás: el scroll la trae al visor (igual que si bajaras), con la curva de la inercia
    goTo = (el) => {
      const k = typeof el === 'number' ? el : cards.findIndex((c) => c.el === el);
      if (k < 0) return;
      const y = core.timeY(ch, T0 + D * (k + MOVE) + 0.06);
      if (window.moodLenis) window.moodLenis.scrollTo(y, { duration: 0.9, easing: (t) => 1 - Math.pow(1 - t, 4) });
      else window.scrollTo(0, y);
    };
    // los puntos también llevan a cada pieza
    dots.forEach((li, i) => $('button', li)?.addEventListener('click', () => goTo(i)));
    document.fonts?.ready.then(() => { if (G.ready) { measure(); ch.dirty = true; } });
  };
})();
