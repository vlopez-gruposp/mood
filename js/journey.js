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
  // 1 unidad de animación = este recorrido de scroll. Ajustado para que ningún tramo se sienta vacío.
  const unitPx = () => innerHeight * (isMobile() ? 0.5 : 0.6);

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

  /* ---------- Cerebro de perfil: forma tradicional (lóbulos con pliegues, cerebelo y tronco) ----------
     Coordenadas unitarias, y hacia abajo, lóbulo frontal a la izquierda. La forma se pinta una vez
     en un sprite (relleno luminoso, surcos con relieve, contorno con brillo); encima viven los
     puntos (que llegan desde la interfaz), las trazas de circuito y el chip "AI". */
  const B_CY = 0.07;
  const B_CEREBRUM = [[-0.98, -0.06], [-0.92, -0.38], [-0.74, -0.6], [-0.44, -0.75], [-0.08, -0.81], [0.28, -0.77], [0.58, -0.64], [0.82, -0.43], [0.96, -0.16], [0.98, 0.1], [0.9, 0.29], [0.74, 0.35], [0.5, 0.33], [0.3, 0.39], [0.04, 0.47], [-0.22, 0.48], [-0.42, 0.42], [-0.5, 0.3], [-0.54, 0.22], [-0.68, 0.24], [-0.88, 0.17]];
  const B_CEREB = { x: 0.5, y: 0.5, rx: 0.33, ry: 0.19, rot: -0.1 };
  const B_STEM = [[0.14, 0.42], [0.32, 0.42], [0.33, 0.7], [0.36, 0.96], [0.2, 0.97], [0.19, 0.7]];
  const B_SULCI = [
    [[-0.52, 0.24], [-0.3, 0.12], [-0.05, 0.07], [0.2, 0.02], [0.38, -0.08], [0.5, -0.22]],      // cisura lateral
    [[0.02, -0.8], [-0.05, -0.6], [0.04, -0.42], [-0.03, -0.24], [0.05, -0.06]],                 // central
    [[-0.2, -0.77], [-0.26, -0.57], [-0.18, -0.38], [-0.25, -0.18], [-0.18, 0.02]],             // precentral
    [[0.22, -0.76], [0.17, -0.56], [0.26, -0.4], [0.19, -0.2]],                                 // postcentral
    [[-0.26, -0.56], [-0.45, -0.6], [-0.62, -0.5], [-0.82, -0.44]],                             // frontal superior
    [[-0.24, -0.26], [-0.42, -0.3], [-0.6, -0.2], [-0.78, -0.24], [-0.93, -0.12]],              // frontal inferior
    [[-0.48, -0.44], [-0.6, -0.36], [-0.74, -0.38]], [[-0.44, -0.08], [-0.6, 0.02], [-0.78, -0.01]],
    [[-0.36, -0.68], [-0.42, -0.6]], [[-0.66, -0.62], [-0.7, -0.52]], [[-0.1, -0.44], [-0.12, -0.32], [-0.08, -0.22]],
    [[0.22, -0.42], [0.4, -0.45], [0.55, -0.36], [0.7, -0.41], [0.86, -0.3]],                   // intraparietal
    [[0.4, -0.64], [0.5, -0.55], [0.62, -0.58]], [[0.1, -0.64], [0.12, -0.52]],
    [[0.66, -0.6], [0.68, -0.46]], [[0.36, -0.26], [0.46, -0.3], [0.58, -0.22], [0.7, -0.24]],
    [[-0.42, 0.32], [-0.16, 0.25], [0.1, 0.23], [0.35, 0.16], [0.56, 0.05], [0.72, -0.1]],     // temporal superior
    [[-0.22, 0.4], [0.04, 0.37], [0.28, 0.31], [0.48, 0.27]],                                   // temporal inferior
    [[0.74, -0.1], [0.82, 0.06], [0.88, 0.2]], [[0.6, 0.16], [0.72, 0.21], [0.82, 0.29]],       // occipital
    [[0.12, 0.08], [0.2, 0.14]], [[-0.3, 0.2], [-0.2, 0.17]],
  ];
  const B_TRACES = [
    [[-0.13, -0.18], [-0.36, -0.18], [-0.5, -0.32], [-0.7, -0.32]],
    [[-0.13, -0.1], [-0.46, -0.1], [-0.6, 0.04], [-0.8, 0.04]],
    [[-0.06, -0.24], [-0.06, -0.44], [-0.26, -0.62]],
    [[0.04, -0.24], [0.04, -0.54], [0.18, -0.68]],
    [[0.11, -0.18], [0.3, -0.18], [0.48, -0.36], [0.62, -0.36]],
    [[0.11, -0.1], [0.5, -0.1], [0.66, 0.06]],
    [[0.11, -0.04], [0.26, -0.04], [0.4, 0.12], [0.62, 0.12]],
    [[0.0, -0.02], [0.0, 0.18], [-0.14, 0.31], [-0.34, 0.31]],
    [[-0.08, -0.02], [-0.24, 0.14], [-0.46, 0.14]],
    [[0.06, -0.02], [0.06, 0.16], [0.2, 0.29]],
    [[-0.13, -0.18], [-0.28, -0.4], [-0.5, -0.54]],
    [[0.34, 0.5], [0.58, 0.5], [0.72, 0.44]],
  ];
  const B_CHIP = [-0.01, -0.1, 0.1];
  function inPoly(x, y, P) {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  // curva suave (Catmull-Rom) que pasa por todos los puntos
  function smoothPath(P, closed, path = new Path2D()) {
    const n = P.length, g = (i) => (closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
    path.moveTo(P[0][0], P[0][1]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      path.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
    }
    if (closed) path.closePath();
    return path;
  }
  function smoothPts(P, closed, per = 10) {
    const out = [], n = P.length, g = (i) => (closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
      for (let k = 0; k < per; k++) {
        const t = k / per, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    if (!closed) out.push(P[n - 1]);
    return out;
  }
  function polyLen(P, closed) {
    const seg = [];
    let tot = 0;
    for (let i = 0; i < P.length - (closed ? 0 : 1); i++) {
      const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      seg.push([a, b, l]); tot += l;
    }
    return { seg, tot };
  }
  function polyAt(L, d) {
    for (const [a, b, l] of L.seg) { if (d <= l) return [lerp(a[0], b[0], d / l), lerp(a[1], b[1], d / l)]; d -= l; }
    const [, b] = L.seg[L.seg.length - 1]; return [b[0], b[1]];
  }
  // Contorno con giros: el borde no es liso, se ondula en lóbulos redondeados de tamaño irregular
  function bumpy(P, n, amp, seed) {
    const r = rng(seed), L = polyLen(P, true), out = [], N = n * 9;
    const a = Array.from({ length: n }, () => 0.55 + r() * 0.9);  // amplitud de cada giro
    const w = Array.from({ length: n }, () => 0.8 + r() * 0.4);
    const W = w.reduce((x, y) => x + y, 0);
    let acc = 0; const edges = w.map((v) => (acc += v / W));
    for (let i = 0; i < N; i++) {
      const u = i / N, d = u * L.tot, [x, y] = polyAt(L, d), [x2, y2] = polyAt(L, (d + 0.004) % L.tot);
      let k = edges.findIndex((e) => u < e); if (k < 0) k = n - 1;
      const s0 = k ? edges[k - 1] : 0, t = (u - s0) / (edges[k] - s0);
      const h = Math.pow(Math.sin(t * Math.PI), 0.55) * amp * a[k];
      let nx = y2 - y, ny = -(x2 - x); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      if (inPoly(x + nx * 0.01, y + ny * 0.01, P)) { nx = -nx; ny = -ny; }
      out.push([x + nx * (h - amp * 0.5), y + ny * (h - amp * 0.5)]);
    }
    return out;
  }
  let _bOut = null, _bCer = null;
  const brainOutline = () => _bOut || (_bOut = bumpy(smoothPts(B_CEREBRUM, true, 16), 15, 0.024, 41));
  const cerebOutline = () => _bCer || (_bCer = bumpy(cerebPts(), 10, 0.014, 43));
  const cerebPts = () => Array.from({ length: 40 }, (_, i) => {
    const t = (i / 40) * TAU, c = Math.cos(B_CEREB.rot), s = Math.sin(B_CEREB.rot), x = Math.cos(t) * B_CEREB.rx, y = Math.sin(t) * B_CEREB.ry;
    return [B_CEREB.x + x * c - y * s, B_CEREB.y + x * s + y * c];
  });
  // grosor del cerebro (eje z) en cada punto del perfil: da volumen a la estructura alámbrica
  const bTh = (x, y) => 0.06 + 0.46 * Math.sqrt(Math.max(0, 1 - x * x * 0.88 - ((y + 0.16) / 0.92) ** 2));
  // líneas 3D: cortes del contorno a distintas profundidades + surcos en la cara frontal y trasera
  function brainWires() {
    const W = [], out = brainOutline(), cx = 0, cy = -0.16;
    for (const z of [-0.42, -0.26, 0, 0.26, 0.42]) {
      const k = Math.sqrt(1 - (z / 0.5) ** 2);
      W.push({ p: [...out, out[0]].map(([x, y]) => ({ x: cx + (x - cx) * k, y: cy + (y - cy) * k - B_CY, z })), w: z === 0 ? 1 : 0.55, front: z <= 0, main: z === 0, slice: true });
    }
    const ce = cerebOutline();
    for (const z of [-0.18, 0, 0.18]) {
      const k = Math.sqrt(1 - (z / 0.24) ** 2);
      W.push({ p: [...ce, ce[0]].map(([x, y]) => ({ x: B_CEREB.x + (x - B_CEREB.x) * k, y: B_CEREB.y + (y - B_CEREB.y) * k - B_CY, z })), w: 0.7, front: z <= 0, ext: true });
    }
    for (let j = -3; j <= 4; j++) { // láminas del cerebelo
      const y0 = B_CEREB.y + j * 0.04, P = [];
      for (let t = 0; t <= 12; t++) {
        const u = t / 12, x = lerp(0.2, 0.82, u), y = y0 + Math.sin(u * Math.PI) * 0.04 - u * 0.04;
        if (((x - B_CEREB.x) / B_CEREB.rx) ** 2 + ((y - B_CEREB.y) / B_CEREB.ry) ** 2 < 0.92) P.push({ x, y: y - B_CY, z: -0.17 });
      }
      if (P.length > 2) W.push({ p: P, w: 0.45, front: true, ext: true });
    }
    W.push({ p: smoothPts(B_STEM, true, 4).concat([B_STEM[0]]).map(([x, y]) => ({ x, y: y - B_CY, z: 0 })), w: 0.7, front: true, ext: true });
    const wig = (P, amp, freq, off, ph) => P.map(([x, y], k) => {
      const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const o = off + Math.sin(k * freq + ph) * amp;
      return [x - (dy / l) * o, y + (dx / l) * o];
    });
    const runs = (P) => { // parte una curva en tramos que quedan dentro del cerebro
      const out = []; let cur = [];
      for (const q of P) { if (inPoly(q[0], q[1], B_CEREBRUM)) cur.push(q); else { if (cur.length > 3) out.push(cur); cur = []; } }
      if (cur.length > 3) out.push(cur);
      return out;
    };
    B_SULCI.forEach((sc, i) => {
      const P = wig(smoothPts(sc, false, 10), 0.006, 0.8, 0, i);
      W.push({ p: P.map(([x, y]) => ({ x, y: y - B_CY, z: -bTh(x, y) })), w: i === 0 ? 1 : 0.85, front: true, fold: true });
      W.push({ p: P.map(([x, y]) => ({ x, y: y - B_CY, z: bTh(x, y) })), w: 0.4, front: false, fold: true });
      for (const off of [-0.055, 0.055]) {
        for (const run of runs(wig(smoothPts(sc, false, 10), 0.009, 0.55, off, i * 2 + off * 40))) {
          W.push({ p: run.map(([x, y]) => ({ x, y: y - B_CY, z: -bTh(x, y) * 0.96 })), w: 0.42, front: true, gyr: true });
        }
      }
    });
    return W;
  }
  function brainModel(n) {
    const pts = [], r = rng(7);
    const add = (x, y, o) => pts.push({ x, y: y - B_CY, z: o ? (r() - 0.5) * 0.1 : bTh(x, y) * (r() < 0.6 ? -1 : 1) * (0.8 + r() * 0.2), g: 0, o });
    const nO = Math.round(n * 0.42), nS = Math.round(n * 0.33);
    // contorno: cerebro (70 %), cerebelo y tronco
    const oC = polyLen(brainOutline(), true), oB = polyLen(cerebOutline(), true), oS = polyLen(B_STEM, true);
    const nC = Math.round(nO * 0.7), nB = Math.round(nO * 0.2), nT = nO - nC - nB;
    for (let i = 0; i < nC; i++) { const [x, y] = polyAt(oC, ((i + r() * 0.4) / nC) * oC.tot); add(x, y, true); }
    for (let i = 0; i < nB; i++) { const [x, y] = polyAt(oB, ((i + r() * 0.4) / nB) * oB.tot); if (!inPoly(x, y, B_CEREBRUM)) add(x, y, true); }
    for (let i = 0; i < nT; i++) { const [x, y] = polyAt(oS, ((i + r() * 0.4) / nT) * oS.tot); add(x, y, false); }
    // pliegues
    const sl = B_SULCI.map((s) => polyLen(smoothPts(s, false, 6), false)), sTot = sl.reduce((a, s) => a + s.tot, 0);
    for (let i = 0; i < nS; i++) {
      let d = ((i + 0.5) / nS) * sTot, k = 0;
      while (k < sl.length - 1 && d > sl[k].tot) { d -= sl[k].tot; k++; }
      const [x, y] = polyAt(sl[k], d); add(x, y, false);
    }
    while (pts.length < n) {
      const x = r() * 2 - 1, y = r() * 1.3 - 0.82;
      if (inPoly(x, y, B_CEREBRUM)) add(x, y, false);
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
    const traces = B_TRACES.map((t) => t.map(([x, y]) => ({ x, y: y - B_CY, z: 0 })));
    const [chx, chy, chs] = B_CHIP;
    const bits = [], motes = [], rb = rng(23);
    while (bits.length < 64) {
      const x = rb() * 1.9 - 0.95, y = rb() * 1.2 - 0.8;
      if (inPoly(x, y, B_CEREBRUM)) bits.push({ x, y: y - B_CY, z: -bTh(x, y) * rb() * 0.8, ch: rb() < 0.55 ? '0' : '1', sp: 0.04 + rb() * 0.06, ph: rb(), big: rb() < 0.15 });
    }
    while (motes.length < 170) {
      const x = rb() * 2 - 1, y = rb() * 1.75 - 0.82;
      if (inPoly(x, y, B_CEREBRUM) || ((x - B_CEREB.x) / B_CEREB.rx) ** 2 + ((y - B_CEREB.y) / B_CEREB.ry) ** 2 < 1) motes.push({ x, y: y - B_CY, z: (rb() - 0.5) * 0.8, ph: rb() * TAU, f: 0.8 + rb() * 2.4 });
    }
    return { pts, edges, adj, traces, chip: { x: chx, y: chy - B_CY, z: 0, s: chs }, wires: brainWires(), bits, motes };
  }

  // Cerebro holográfico: solo trazos luminosos (cian/azul), sin relleno. La luz recorre los
  // contornos, las conexiones neuronales aparecen y desaparecen y todo respira suavemente.
  const CY_ = '182,224,3', BL_ = '110,190,20', WH_ = '236,255,196', MI_ = '208,240,110', NE_ = '236,240,234';
  const _wp = { x: 0, y: 0, d: 0 };
  function drawWire(ctx, m, a, tilt, cx, cy, R, A, now) {
    if (A <= 0) return;
    const ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt);
    const breath = 0.82 + 0.18 * Math.sin(now * 1.3);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const proj2 = m.wires.map((w) => w.p.map((p) => { const o = project1(p, _wp, ca, sa, ct, st, cx, cy, R); return [o.x, o.y, o.d]; }));
    // volumen holográfico: relleno muy tenue (translúcido) y todo el interior recortado al contorno
    // silueta = unión de los cortes del cerebro: al girar de frente no se colapsa en una línea
    const shell = new Path2D();
    m.wires.forEach((w, i) => {
      if (!w.slice) return;
      const MP = proj2[i];
      shell.moveTo(MP[0][0], MP[0][1]);
      for (let k = 1; k < MP.length; k++) shell.lineTo(MP[k][0], MP[k][1]);
      shell.closePath();
    });
    // cada trazo sabe si mira al frente según su profundidad media tras girar
    const front = proj2.map((P) => { let d = 0; for (const q of P) d += q[2]; return d / P.length >= 0.55; });
    ctx.save();
    ctx.clip(shell);
    // interior limpio: apenas un velo neutro (sin relleno verde)
    ctx.strokeStyle = `rgba(${NE_},${0.05 * A * breath})`; ctx.lineWidth = R * 0.06; ctx.stroke(shell);
    // código binario que fluye dentro
    const fs = Math.max(8, Math.round(R * 0.06));
    ctx.font = `500 ${fs}px ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const b of m.bits) {
      const t = (now * b.sp + b.ph) % 1, o = project1({ x: b.x, y: b.y + (t - 0.5) * 0.22, z: b.z }, _wp, ca, sa, ct, st, cx, cy, R);
      const al = Math.sin(t * Math.PI) * (0.12 + 0.28 * o.d) * A;
      ctx.fillStyle = `rgba(${NE_},${al})`;
      ctx.font = `500 ${b.big ? Math.round(fs * 1.45) : fs}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.fillText(b.ch, o.x, o.y);
      // estela de lluvia digital bajo cada dígito
      ctx.fillStyle = `rgba(${NE_},${al * 0.3})`;
      for (let q = 1; q <= 3; q++) ctx.fillRect(o.x - 0.5, o.y - fs * 0.5 - q * fs * 0.55, 1, fs * 0.3);
    }
    // chispas de energía breves, contenidas dentro del cerebro
    ctx.lineWidth = 1;
    for (let k = 0; k < 5; k++) {
      const ph = now * 0.9 + k * 0.61, id = Math.floor(ph), life = ph - id;
      const rr = rng(id * 13 + k * 101), mo = m.motes[(rr() * m.motes.length) | 0];
      const p0 = project1(mo, _wp, ca, sa, ct, st, cx, cy, R);
      let x = p0.x, y = p0.y, ang = rr() * TAU;
      ctx.strokeStyle = `rgba(${WH_},${Math.sin(life * Math.PI) * 0.7 * A})`;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let q = 0; q < 6; q++) { ang += (rr() - 0.5) * 1.6; x += Math.cos(ang) * R * 0.035; y += Math.sin(ang) * R * 0.035; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
    // partículas que titilan (dentro del volumen y el cerebelo)
    for (const p of m.motes) {
      const o = project1(p, _wp, ca, sa, ct, st, cx, cy, R), tw = 0.5 + 0.5 * Math.sin(now * p.f + p.ph);
      ctx.fillStyle = `rgba(${NE_},${(0.1 + 0.45 * tw) * (0.4 + 0.6 * o.d) * A})`;
      ctx.fillRect(o.x - 0.7, o.y - 0.7, tw > 0.85 ? 1.9 : 1.3, tw > 0.85 ? 1.9 : 1.3);
    }
    // capa trasera primero (más tenue), luego la frontal con halo; lo interior, recortado a la silueta
    for (const inner of [true, false]) {
    if (inner) { ctx.save(); ctx.clip(shell); }
    for (const pass of [0, 1]) {
      m.wires.forEach((w, i) => {
        if ((pass === 1) !== front[i]) return;
        if (inner === !!(w.main || w.ext || w.slice)) return;
        const P = proj2[i], path = new Path2D();
        path.moveTo(P[0][0], P[0][1]);
        for (let k = 1; k < P.length; k++) path.lineTo(P[k][0], P[k][1]);
        const ww = w.fold ? (pass ? 0.9 : 0.4) : w.w;
        const al = (pass ? 0.75 : 0.28) * ww * A;
        // contornos en verde (con un halo suave); pliegues y surcos interiores en blanco neutro
        const lime = w.slice || w.ext;
        if (pass && lime) { ctx.strokeStyle = `rgba(${CY_},${0.1 * al * breath})`; ctx.lineWidth = w.main ? 5 : 2.6; ctx.stroke(path); }
        ctx.strokeStyle = lime ? `rgba(${CY_},${al})` : `rgba(${NE_},${al * (w.gyr ? 0.55 : 0.7)})`; ctx.lineWidth = w.main ? 1.6 : w.gyr ? 0.7 : pass ? 1.05 : 0.8; ctx.stroke(path);
      });
    }
    if (inner) ctx.restore();
    }
    // luz que recorre los trazos (contorno principal y algunos pliegues)
    m.wires.forEach((w, i) => {
      if (!(w.main || (w.fold && front[i] && i % 3 === 0))) return;
      const P = proj2[i], n = P.length, u = ((now * (w.main ? 0.12 : 0.22) + i * 0.137) % 1) * (n - 1), len = Math.max(3, n * (w.main ? 0.1 : 0.3));
      ctx.beginPath();
      for (let k = Math.max(0, Math.floor(u - len)); k <= Math.min(n - 1, Math.ceil(u)); k++) (k === Math.max(0, Math.floor(u - len)) ? ctx.moveTo : ctx.lineTo).call(ctx, P[k][0], P[k][1]);
      ctx.strokeStyle = `rgba(${WH_},${0.9 * A})`; ctx.lineWidth = w.main ? 2 : 1.5; ctx.stroke();
      const h = P[Math.min(n - 1, Math.round(u))];
      ctx.fillStyle = `rgba(${WH_},${A})`; ctx.beginPath(); ctx.arc(h[0], h[1], 2.2, 0, TAU); ctx.fill();
    });
  }
  // conexiones neuronales que se encienden y se apagan (procesamiento continuo)
  function drawSynapses(ctx, m, P, A, now) {
    if (A <= 0) return;
    ctx.lineWidth = 0.8;
    for (const lvl of [0.35, 0.7]) {
      ctx.strokeStyle = `rgba(${NE_},${0.26 * lvl * A})`;
      ctx.beginPath();
      m.edges.forEach(([i, j], k) => {
        const f = Math.sin(now * 0.8 + k * 2.399) * 0.5 + 0.5;
        if (f < lvl || f >= lvl + 0.35) return;
        ctx.moveTo(P[i].x, P[i].y); ctx.lineTo(P[j].x, P[j].y);
      });
      ctx.stroke();
    }
    // partículas que viajan por las conexiones
    ctx.strokeStyle = `rgba(${WH_},${0.85 * A})`; ctx.lineWidth = 1.3;
    ctx.fillStyle = `rgba(${WH_},${A})`;
  }
  function project1(p, o, ca, sa, ct, st, cx, cy, R) {
    const x = p.x * ca + p.z * sa;
    let z = -p.x * sa + p.z * ca;
    const y = p.y * ct - z * st;
    z = p.y * st + z * ct;
    const f = 3 / (3 + z);
    o.x = cx + x * R * f; o.y = cy + y * R * f; o.d = clamp(0.55 - z * 0.42, 0.12, 1);
    return o;
  }
  function project(m, out, a, tilt, cx, cy, R) {
    const ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let i = 0; i < m.pts.length; i++) project1(m.pts[i], out[i], ca, sa, ct, st, cx, cy, R);
  }
  // Trazas de circuito (verde con brillo) que crecen desde el chip; el chip lleva "AI"
  const _tp = { x: 0, y: 0, d: 0 };
  let _cf = '';
  const chipFont = () => _cf || (_cf = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif');
  function drawCircuit(ctx, m, a, tilt, cx, cy, R, grow, A, now) {
    const ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt);
    const paths = m.traces.map((t) => t.map((p) => { const o = project1(p, _tp, ca, sa, ct, st, cx, cy, R); return [o.x, o.y]; }));
    const ends = [];
    const path = new Path2D();
    paths.forEach((P, k) => {
      const L = polyLen(P, false), g = clamp(grow * 1.25 - (k % 4) * 0.08), d = L.tot * g;
      if (g <= 0) return;
      path.moveTo(P[0][0], P[0][1]);
      let left = d;
      for (const [, b, l] of L.seg) { if (left < l) break; path.lineTo(b[0], b[1]); left -= l; }
      const tip = polyAt(L, d);
      path.lineTo(tip[0], tip[1]);
      ends.push([tip[0], tip[1], g >= 1, L, k]);
    });
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const thin = R < 120;
    ctx.strokeStyle = `rgba(${BL_},${0.1 * A})`; ctx.lineWidth = thin ? 3 : 4; ctx.stroke(path);
    ctx.strokeStyle = `rgba(${CY_},${0.42 * A})`; ctx.lineWidth = thin ? 0.7 : 0.9; ctx.stroke(path);
    ctx.strokeStyle = `rgba(${CY_},${0.6 * A})`; ctx.lineWidth = 1;
    for (const [x, y, done, L, k] of ends) {
      if (done) {
        const pz = 0.6 + 0.4 * Math.sin(now * 2.2 + k * 1.7);
        ctx.beginPath(); ctx.arc(x, y, (thin ? 2 : 2.8) * (0.8 + pz * 0.3), 0, TAU); ctx.stroke();
        // señal que recorre la traza
        const u = (now * 0.5 + k * 0.29) % 1, q = polyAt(L, u * L.tot);
        ctx.fillStyle = `rgba(${WH_},${0.95 * A})`; ctx.beginPath(); ctx.arc(q[0], q[1], 1.8, 0, TAU); ctx.fill();
      } else { ctx.fillStyle = `rgba(${CY_},${A})`; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, TAU); ctx.fill(); }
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
      ctx.strokeStyle = `rgba(${color},${(near ? 0.12 : 0.04) * A})`;
      ctx.lineWidth = near ? 1 : 0.8;
      ctx.beginPath();
      for (const [a, b] of m.edges) {
        if ((P[a].d + P[b].d > 1.1) !== near) continue;
        ctx.moveTo(P[a].x, P[a].y); ctx.lineTo(P[b].x, P[b].y);
      }
      ctx.stroke();
    }
  }
  function drawPulses(ctx, m, P, pulses, A, col = LIME) {
    ctx.strokeStyle = `rgba(${col},${0.8 * A})`; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const s of pulses) {
      const a = P[m.edges[s.e][s.dir]], b = P[m.edges[s.e][1 - s.dir]];
      ctx.moveTo(a.x, a.y); ctx.lineTo(lerp(a.x, b.x, s.p), lerp(a.y, b.y, s.p));
    }
    ctx.stroke();
    ctx.fillStyle = `rgba(${col},${A})`;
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
    const softVids = $$('.ui-vid', stage); // recorridos web de Software
    const N = isMobile() ? 240 : 460;
    const brain = brainModel(N);

    if (!motion) {
      // Estado final, dibujado una vez (y al cambiar el tamaño)
      const aiC = canvas2d($('.ai-canvas', ai)), mkC = canvas2d($('.mk-canvas', mkt));
      const P = brain.pts.map(() => ({ x: 0, y: 0, d: 1 }));
      const draw = () => {
        aiC.size(); aiC.clear();
        const bR = Math.min(aiC.w * 0.3, aiC.h * 0.34);
        project(brain, P, 0.22, 0.08, aiC.w / 2, aiC.h * 0.5, bR);
        drawWire(aiC.ctx, brain, 0.22, 0.08, aiC.w / 2, aiC.h * 0.5, bR, 1, 0);
        for (let i = 0; i < N; i++) {
          const p = P[i], lit = i % 17 === 0;
          if (!lit) continue;
          aiC.ctx.fillStyle = `rgba(${WH_},0.9)`;
          aiC.ctx.beginPath(); aiC.ctx.arc(p.x, p.y, 1.8, 0, TAU); aiC.ctx.fill();
        }
        drawCircuit(aiC.ctx, brain, 0.22, 0.08, aiC.w / 2, aiC.h * 0.5, bR, 1, 1, 0);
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
    const copies = $$('.sc', stage), disc = $('.svc-disc', stage);
    // Software
    const ui3d = $('.ui-3d', soft), win = $('.ui-win', soft), gridI = $$('.ui-grid i', soft);
    const barNav = $$('.ui-bar > *, .ui-nav > *', soft), uiH = $('.ui-h', soft), uiLs = $$('.ui-l', soft), cta = $('.ui-cta', soft);
    const media = $('.ui-media', soft), feats = $$('.ui-feats span', soft), tagWeb = $('.ui-tag-web', soft), tagApp = $('.ui-tag-app', soft);
    const phone = $('.ui-phone', soft), phoneParts = $$('.ui-ph-img, .ui-ph-l, .ui-ph-buy, .ui-ph-tabs', soft);
    const chipDs = $('.ui-ds', soft), chipCode = $('.ui-code', soft), chipApi = $('.ui-api', soft), wires = $$('.ui-wires path', soft);
    const chipsBiz = $$('.ui-crm, .ui-erp, .ui-auto', soft);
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
    gsap.set([chipDs, chipCode, chipApi, ...chipsBiz], { autoAlpha: 0, scale: 0.86, y: 10 });
    gsap.set(wires, { strokeDashoffset: 1 });
    gsap.set(cursor, { autoAlpha: 0, xPercent: 1300, yPercent: 520 });
    gsap.set(ripple, { autoAlpha: 0, scale: 0.4 });
    gsap.set(stat, { autoAlpha: 0, y: 14 });
    aiL.forEach((el) => { el.style.opacity = 0; });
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

    /* --- Línea de tiempo ---
       Se escribe en tiempo "lógico" (L) y se deforma a tiempo real (R): el arranque vacío se
       recorta (la apertura ya ocurrió) y AI Driving se estira para que el cerebro y sus 8
       capacidades tengan su propio recorrido. */
    // Tramos [desde, hasta, factor]: AI Driving se estira mientras aparecen sus capacidades (hasta ~3.4)
    // y, una vez todas en pantalla, la pausa es corta para no demorar el paso a Marketing.
    const LT = 12, WS = 0.28;
    const WARP = [[WS, 2.62, 1], [2.62, 3.34, 3.1], [3.34, 4.06, 0.45], [4.06, LT, 1]];
    const warp = (L) => { let r = 0; for (const [a, b, k] of WARP) { if (L <= a) break; r += (Math.min(L, b) - a) * k; } return r; };
    const unwarp = (R) => { let r = R; for (const [a, b, k] of WARP) { const span = (b - a) * k; if (r <= span) return a + r / k; r -= span; } return LT; };
    const TOTAL = warp(LT);
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
    const at = (t, d, targets, vars) => { const r0 = warp(t); tl.to(targets, { duration: Math.max(0.001, warp(t + d) - r0), ...vars }, r0); };
    tl.to({}, { duration: TOTAL }, 0);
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
    // CRM · ERP · Automatizaciones: el sistema detrás de la interfaz
    at(1.6, 0.3, chipsBiz, { autoAlpha: 1, scale: 1, y: 0, stagger: 0.07, ease: 'back.out(1.6)' });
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
    // la M de marca se apaga justo cuando la M del video (misma forma, encima) empieza a crecer;
    // si seguía visible, asomaba detrás entre las elipses agrandadas
    at(9.5, 0.01, brand, { autoAlpha: 0, ease: 'none' });
    // 05 · Video
    at(9.95, 0.2, hud, { autoAlpha: 1 });
    at(11.22, 0.15, hud, { autoAlpha: 0 });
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
    // Cada capacidad se conecta a una región distinta del cerebro
    // Red radial: 6 nodos (capacidades) en anillo alrededor del cerebro; de cada uno salen ramas
    const HUB_A = [-90, -30, 30, 90, 150, 210].map((d) => (d * Math.PI) / 180);
    const labelNode = aiL.map((_, k) => { const a = HUB_A[k % 6], cx = Math.cos(a), cy = Math.sin(a); let bi = 0, bs = -Infinity; brain.pts.forEach((p, i) => { if (p.o) { const sc = p.x * cx + p.y * cy; if (sc > bs) { bs = sc; bi = i; } } }); return bi; });
    const LBL = aiL.map(() => ({ x: 0, y: 0, o: 0, e: 0 }));
    const TREES = aiL.map((_, k) => {
      const r = rng(31 + k * 7), nodes = [];
      const grow = (px, py, ang, depth, parent) => {
        if (depth > 4) return;
        const len = 0.62 + r() * 0.3, x = px + Math.cos(ang) * len, y = py + Math.sin(ang) * len;
        nodes.push({ x, y, px, py, d: depth, big: r() < 0.22 });
        const zig = (depth % 2 ? 1 : -1) * (0.32 + r() * 0.22);
        grow(x, y, ang + zig, depth + 1, nodes.length - 1);
        if (depth < 4 && r() < 0.42) grow(x, y, ang - zig * 1.9, depth + 1, nodes.length - 1);
        void parent;
      };
      grow(0, 0, -0.95, 1, -1); grow(0, 0, 0.95, 1, -1);
      return nodes;
    });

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
      G.ai = { x: a.x + a.w / 2, y: a.y + a.h * 0.5, R: Math.min(a.w * 0.26, a.h * 0.285), box: a };
      G.stageW = stage.clientWidth;
      G.orbit = { rx: Math.min(a.w * 0.38, G.ai.R * 2.2), ry: Math.min(a.h * 0.37, G.ai.R * 1.95) };
      G.hubs = HUB_A.map((t) => ({ x: G.ai.x + Math.cos(t) * G.orbit.rx, y: G.ai.y + Math.sin(t) * G.orbit.ry, t }));
      G.branch = G.ai.R * (isMobile() ? 0.24 : 0.3);
      aiL.forEach((el, k) => {
        const up = Math.sin(HUB_A[k % 6]) < 0;
        setClass(el, 'is-up', up);
        const icon = el.firstElementChild, ih = icon.offsetHeight;
        el.dataset.oy = String(up ? el.offsetHeight - ih / 2 : ih / 2);
        el.style.transformOrigin = `50% ${el.dataset.oy}px`;
        G.hubs[k].ir = ih / 2;
      });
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
    let lastTheme = '', lastStat = -1, lastCut = -1, lastTc = '', wantPlay = false, loaded = false, softOn = false, softLoaded = false;
    const vcLast = ['', '', ''];
    function render(now, dt) {
      if (!G.ready) return;
      const T = unwarp(tl.time());
      setClass(stage, 'is-paper', T > 4.7 && T < 9.6);
      if (ch.active) { const th = T > 4.85 && T < 9.8 ? 'dark' : 'light'; if (th !== lastTheme) { setTheme(th); lastTheme = th; } } else lastTheme = '';
      setClass(chipDs, 'is-on', T > 1.8);
      const sn = Math.round(seg(T, 1.2, 1.7) * 10);
      if (sn !== lastStat) { statN.textContent = sn; lastStat = sn; }

      // AI Driving: las capacidades salen del cerebro hacia su nodo en el anillo
      if (T > 2.6 && T < 4.35) {
        const exit = 1 - seg(T, 4.06, 4.22);
        aiL.forEach((el, k) => {
          const h = G.hubs[k], e = eout(seg(T, 2.72 + k * 0.05, 3.06 + k * 0.05));
          const x = lerp(G.ai.x, h.x, e), y = lerp(G.ai.y, h.y, e), o = e * exit;
          const L = LBL[k]; L.x = x; L.y = y; L.o = o; L.e = e;
          el.style.transform = `translate(${(x - G.ai.box.x).toFixed(1)}px, ${(y - G.ai.box.y).toFixed(1)}px) translate(-50%, -${el.dataset.oy}px) scale(${lerp(0.5, 1, e).toFixed(3)})`;
          el.style.opacity = o.toFixed(3);
        });
      } else if (G.aiOn !== false) { aiL.forEach((el) => { el.style.opacity = 0; }); }
      G.aiOn = T > 2.6 && T < 4.35;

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
      // Software: los recorridos corren solo mientras la escena 01 está en pantalla
      if (!softLoaded && ch.active) { softLoaded = true; softVids.forEach((v) => { v.preload = 'auto'; v.load(); }); }
      const sOn = ch.active && T > 0.3 && T < 2.3;
      if (sOn !== softOn) { softOn = sOn; softVids.forEach((v) => { if (sOn) v.play().catch(() => {}); else v.pause(); }); }
      if (!loaded && T > 6.2) { loaded = true; vid.preload = 'auto'; vid.load(); }
      const play = ch.active && T > 9.35 && T < 11.8;
      if (play !== wantPlay) { wantPlay = play; if (play) vid.play().catch(() => {}); else vid.pause(); }

      drawCanvas(T, now, dt);
    }

    function drawRadial(ctx, now) {
      const bx = G.ai.box, inBox = (x, y) => x > bx.x - 30 && x < bx.x + bx.w + 30 && y > bx.y + 6 && y < bx.y + bx.h - 6;
      ctx.lineCap = 'round';
      LBL.forEach((L, k) => {
        if (L.o < 0.02) return;
        const h = G.hubs[k], p = proj[labelNode[k]], A = L.o;
        // radio: del borde del cerebro al nodo, con un impulso que viaja
        const mx = lerp(p.x, L.x, 0.5) + (L.y - p.y) * 0.12, my = lerp(p.y, L.y, 0.5) - (L.x - p.x) * 0.12;
        ctx.strokeStyle = `rgba(${LIME},${0.42 * A})`; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(mx, my, L.x, L.y); ctx.stroke();
        const u = (now * 0.55 + k * 0.17) % 1, iu = 1 - u;
        ctx.fillStyle = `rgba(${LIME},${A})`;
        ctx.beginPath();
        ctx.arc(iu * iu * p.x + 2 * iu * u * mx + u * u * L.x, iu * iu * p.y + 2 * iu * u * my + u * u * L.y, 2.2, 0, TAU);
        ctx.arc(p.x, p.y, 2.6, 0, TAU); ctx.fill();
        // anillos del nodo
        const ir = h.ir * lerp(0.5, 1, L.e);
        ctx.strokeStyle = `rgba(${LIME},${0.28 * A})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(L.x, L.y, ir * 1.42, 0, TAU); ctx.stroke();
        ctx.setLineDash([2, 5]); ctx.lineDashOffset = -now * 8;
        ctx.beginPath(); ctx.arc(L.x, L.y, ir * 1.8, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        // ramas: crecen hacia afuera en zigzag, con nodos en cada quiebre
        const S = G.branch * (Math.abs(Math.sin(h.t)) > 0.9 ? 0.72 : 1), g = L.e * 5, c = Math.cos(h.t), sn = Math.sin(h.t), off = ir * 1.8;
        const X = (x, y) => L.x + (x * c - y * sn) * S + c * off, Y = (x, y) => L.y + (x * sn + y * c) * S + sn * off;
        ctx.strokeStyle = `rgba(${PAPER},${0.32 * A})`; ctx.lineWidth = 1;
        ctx.beginPath();
        for (const n of TREES[k]) {
          const v = clamp(g - n.d + 1); if (v <= 0) continue;
          const ex = lerp(n.px, n.x, v), ey = lerp(n.py, n.y, v);
          const tx = X(ex, ey), ty = Y(ex, ey); if (!inBox(tx, ty)) continue;
          ctx.moveTo(X(n.px, n.py), Y(n.px, n.py)); ctx.lineTo(tx, ty);
        }
        ctx.stroke();
        for (const n of TREES[k]) {
          if (g - n.d < 1 || !inBox(X(n.x, n.y), Y(n.x, n.y))) continue;
          const lit = ((now * 0.8 + n.x * 0.3 + k) % 3) < 0.35;
          ctx.fillStyle = lit ? `rgba(${LIME},${A})` : `rgba(${PAPER},${(n.big ? 0.9 : 0.6) * A})`;
          ctx.beginPath(); ctx.arc(X(n.x, n.y), Y(n.x, n.y), n.big ? 2.6 : 1.6, 0, TAU); ctx.fill();
        }
      });
    }

    function drawCanvas(T, now, dt) {
      const ctx = cv.ctx;
      cv.clear();
      if (T < 2.0 || T > 7.46 || (T > 4.62 && T < 4.95)) return;

      if (T < 4.62) {
        // ---- interfaz → red neuronal → colapso ----
        // cerebro de perfil que flota suavemente; los puntos de la interfaz se posan sobre su forma
        // flota y gira apenas en 3D (sin perder el perfil)
        // Giro 3D completo (360°, 0.26 rad/s), pero cada vez que el cerebro aparece arranca de perfil (ángulo 0
        // = vista lateral): el ángulo cuenta desde que entra la escena (también al volver con el scroll) y la
        // velocidad sube suave durante el primer segundo para que empiece tranquilo desde el perfil.
        if (!G.bLast || now - G.bLast > 0.25) G.b0 = now;
        G.bLast = now;
        const el = now - G.b0, ang = 0.26 * (el < 1 ? (el * el) / 2 : el - 0.5);
        const tilt = 0.12 + Math.sin(now * 0.21) * 0.06, by = G.ai.y + Math.sin(now * 0.9) * G.ai.R * 0.02;
        project(brain, proj, ang, tilt, G.ai.x, by, G.ai.R);
        if (T >= 2.4) stepPulses(brain, pulses, dt, pr);
        const eA = seg(T, 2.45, 2.75) * (1 - seg(T, 4.2, 4.36));
        const sA = seg(T, 2.38, 2.78) * (1 - seg(T, 4.1, 4.28));
        // red radial (detrás del cerebro): radios, nodos y ramas
        if (T > 2.7 && T < 4.3) drawRadial(ctx, now);
        drawWire(ctx, brain, ang, tilt, G.ai.x, by, G.ai.R, sA, now);
        drawSynapses(ctx, brain, proj, eA, now);
        if (eA > 0) drawPulses(ctx, brain, proj, pulses, eA * 0.9, WH_);
        if (T < 2.6 && !G.uiOk) buildUiPts();
        const mA = seg(T, 2.04, 2.6), mC = seg(T, 4.2, 4.5), fadeIn = seg(T, 2.0, 2.1), fadeOut = 1 - seg(T, 4.46, 4.6);
        for (let i = 0; i < N; i++) {
          const b = perm[i], p = proj[b];
          // nodos que laten a ritmos distintos; más tenues al fondo
          const beat = 0.55 + 0.45 * Math.sin(now * (1.2 + (b % 5) * 0.35) + b);
          let x = p.x, y = p.y, a = lerp(0.85, (0.18 + 0.5 * p.d) * beat, sA), rad = lerp(1.2, 0.7 + p.d * 1.1, sA);
          if (T < 2.6) {
            const k = eio(stag(mA, dl[i])), u = uiPts[i];
            x = lerp(u.x, p.x, k); y = lerp(u.y, p.y, k); a = lerp(0.85, a, k) * fadeIn; rad = lerp(1.2, rad, k);
          } else if (T >= 4.2) {
            const k = ein(stag(mC, dl[i], 0.3));
            x = lerp(p.x, G.ai.x, k); y = lerp(p.y, G.ai.y, k); a *= fadeOut;
          }
          const g = brain.pts[b].g * eA;
          if (g > 0.05) { ctx.fillStyle = `rgba(${WH_},${Math.min(1, 0.35 + g)})`; rad += g * 2.2; }
          else ctx.fillStyle = sA > 0.5 ? `rgba(${NE_},${a * 0.8})` : `rgba(${PAPER},${a})`;
          ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
        }
        const cA = seg(T, 2.5, 2.7) * (1 - seg(T, 4.12, 4.26));
        // el circuito es plano: se desvanece cuando el cerebro queda de canto
        if (cA > 0) drawCircuit(ctx, brain, ang, tilt, G.ai.x, by, G.ai.R, seg(T, 2.5, 3.0), cA * (0.15 + 0.85 * Math.abs(Math.cos(ang)) ** 2), now);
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

    const ch = chapter({ stage, total: TOTAL, tl, measure, render, chainEl: sec });
  }

  /* HISTORIA: vive en story.js (window.MOOD_EXT.history) */

  /* =========================================================
     NOSOTROS — el punto verde abre a las personas
     ========================================================= */
  function buildTeam(motion) {
    const sec = $('.team');
    if (!sec) return;
    const stage = $('.team-stage', sec), mvx = $('.mvx', stage);
    const items = $$('.mvx-item', mvx), texts = $$('.mvx-t', mvx), keys = $$('.mvx-k', mvx);
    // Cada palabra de Misión/Visión en su propio span (se rehace al cambiar de idioma)
    const W = [[], []];
    let ch = null;
    const split = () => {
      texts.forEach((p, k) => {
        const words = (p.textContent || '').trim().split(/\s+/);
        p.innerHTML = words.map((w) => `<span class="mvx-w">${w.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>`).join(' ');
        W[k] = $$('.mvx-w', p);
        W[k].lit = -1;
      });
    };
    split();
    document.addEventListener('mood:lang', () => { split(); if (ch) { ch.measure(); ch.dirty = true; } });
    if (!motion) return;
    const { gsap } = window;
    const rows = $$('.team-row', stage), rowsWrap = $('.team-rows', stage);
    const dot = $('.team-dot', stage), disc = $('.team-disc', stage), pt = $('.team-pt', stage);
    const copy = [...$('.team-copy', stage).children];
    const rail = $('.mvx-rail', mvx), fill = $('.mvx-fill', mvx), rdot = $('.mvx-dot', mvx);

    gsap.set(rowsWrap, { autoAlpha: 0 });
    gsap.set(rows[0], { xPercent: 0 });
    gsap.set(rows[1], { xPercent: -30 });
    gsap.set(copy, { autoAlpha: 0, y: 30, filter: 'blur(6px)' });
    gsap.set(items, { autoAlpha: 0, y: 24, filter: 'blur(6px)' });
    gsap.set(rail, { autoAlpha: 0 });

    // Tiempos (unidades de scroll): entrada → Misión se lee → Visión se lee → salida hacia Marcas
    const LAND = 0.5, MA = 0.78, MB = 1.32, VA = 1.38, VB = 1.92, EXIT = 2.1, TOTAL = EXIT + 0.44;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
    const at = (t, d, targets, vars) => tl.to(targets, { duration: d, ...vars }, t);
    tl.to({}, { duration: TOTAL }, 0);
    at(0, 0.3, rowsWrap, { autoAlpha: 1 });
    at(0, TOTAL, rows[0], { xPercent: -30, ease: 'none' });
    at(0, TOTAL, rows[1], { xPercent: 0, ease: 'none' });
    copy.forEach((el, k) => at(0.26 + k * 0.08, 0.25, el, { autoAlpha: 1, y: 0, filter: 'blur(0px)' }));
    at(0.52, 0.12, rail, { autoAlpha: 1, ease: 'none' });
    items.forEach((el, k) => at(0.56 + k * 0.07, 0.26, el, { autoAlpha: 1, y: 0, filter: 'blur(0px)' }));
    at(EXIT, 0.16, [...copy, ...items, rail], { autoAlpha: 0, y: -20, filter: 'blur(6px)', ease: 'power2.in' });
    at(EXIT + 0.05, 0.16, rowsWrap, { autoAlpha: 0 });

    const G = { ready: false };
    function measure() {
      const sr = stage.getBoundingClientRect(), r = pt.getBoundingClientRect(), rr = rail.getBoundingClientRect();
      G.W = sr.width; G.H = sr.height;
      G.pt = { x: r.left - sr.left + r.width * 0.5, y: r.top - sr.top + r.height * 0.78 };
      G.ptS = Math.max(0.22, Math.min(1, (r.height * 0.2) / 28));
      G.horiz = rr.width > rr.height; // móvil: la línea es horizontal y Misión/Visión comparten lugar
      G.len = G.horiz ? rr.width : rr.height;
      // en escritorio el punto pasa por la etiqueta de cada bloque
      const k0 = keys[0].getBoundingClientRect(), k1 = keys[1].getBoundingClientRect();
      G.stops = G.horiz ? [0, 0.5 * G.len, G.len] : [k0.top + k0.height / 2 - rr.top, k1.top + k1.height / 2 - rr.top, G.len];
      G.discS = coverScale(G.W / 2, G.H / 2, G.W, G.H, 10);
      G.ready = true;
    }
    const DIM = 0.16;
    const light = (k, u) => {
      const ws = W[k], n = ws.length, lit = Math.round(u * n * 4) / 4; // en cuartos de palabra
      if (ws.lit === lit) return;
      ws.lit = lit;
      for (let i = 0; i < n; i++) ws[i].style.opacity = DIM + (1 - DIM) * clamp(lit - i);
    };
    let lastTheme = '', lastMode = -1, lastFill = '', lastDot = '';
    function render() {
      if (!G.ready) return;
      const T = tl.time();
      if (ch.active) { const th = T > TOTAL - 0.13 ? 'light' : 'dark'; if (th !== lastTheme) { setTheme(th); lastTheme = th; } } else lastTheme = '';
      const C = { x: G.W / 2, y: G.H / 2 };
      // El punto verde nace en el centro y aterriza como el punto final de "Mooders."
      let x = C.x, y = C.y, s = lerp(0.4, 1, eout(seg(T, 0, 0.2))), o = seg(T, 0, 0.12);
      if (T >= 0.2 && T < EXIT) {
        const u = eio(seg(T, 0.2, LAND));
        x = lerp(C.x, G.pt.x, u); y = lerp(C.y, G.pt.y, u) - Math.sin(u * Math.PI) * 60;
        s = lerp(1, G.ptS, u);
        o = 1 - seg(T, LAND - 0.02, LAND + 0.04);
      } else if (T >= EXIT) {
        const u = eio(seg(T, EXIT + 0.04, EXIT + 0.22));
        x = lerp(G.pt.x, C.x, u); y = lerp(G.pt.y, C.y, u); s = lerp(G.ptS, 1, u); o = 1;
      }
      pt.style.opacity = T >= LAND - 0.02 && T < EXIT + 0.04 ? 1 : 0;
      dot.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
      dot.style.opacity = o;
      // Misión y Visión: las palabras se encienden; el punto recorre la línea
      const uM = seg(T, MA, MB), uV = seg(T, VA, VB);
      light(0, uM); light(1, uV);
      const [s0, s1, s2] = G.stops;
      const pos = T < VA ? lerp(s0, s1, eio(uM)) : lerp(s1, s2, eio(uV));
      const sc = (pos / (G.len || 1)).toFixed(4);
      const fv = G.horiz ? `scaleX(${sc})` : `scaleY(${sc})`, dv = G.horiz ? `translateX(${pos.toFixed(1)}px)` : `translateY(${pos.toFixed(1)}px)`;
      if (fv !== lastFill) { fill.style.transform = fv; lastFill = fv; }
      if (dv !== lastDot) { rdot.style.transform = dv; lastDot = dv; }
      const mode = T < (MB + VA) / 2 ? 0 : 1;
      if (mode !== lastMode) {
        lastMode = mode;
        items.forEach((el, k) => setClass(el, 'is-on', k === mode));
        setClass(mvx, 'is-v', mode === 1);
      }
      const dk = eio(seg(T, EXIT + 0.2, EXIT + 0.42));
      disc.style.transform = `translate(${C.x}px, ${C.y}px) scale(${dk * G.discS})`;
    }
    ch = chapter({ stage, total: TOTAL, tl, measure, render, chainEl: sec });
    // Nosotros: aterriza con el título y Misión/Visión ya a la vista, antes de que se enciendan
    ANCHORS.nosotros = () => ch.st.start + (0.8 / TOTAL) * (ch.st.end - ch.st.start);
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
    // entrada corta desde Nosotros: todo lo que sigue a la entrada se adelanta D (antes TOTAL 3.3)
    const D = 0.36, TOTAL = 3.3 - D;
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
    const at = (t, d, targets, vars) => tl.to(targets, { duration: d, ...vars }, t);
    tl.to({}, { duration: TOTAL }, 0);
    at(0.02, 0.05, orbRing, { autoAlpha: 0.9, scale: 1.2, ease: 'none' });
    at(0.07, 0.25, orbRing, { autoAlpha: 0, scale: 2.8 });
    at(0.05, 0.25, head, { autoAlpha: 1, y: 0 });
    at(0.45, 0.15, orbL, { x: -4 });
    at(0.45, 0.15, orbR, { x: 4 });
    at(2.3 - D, 0.15, [orbL, orbR], { x: 0 });
    at(2.6 - D, 0.2, head, { autoAlpha: 0, y: -16, ease: 'power2.in' });
    at(2.7 - D, 0.2, orb, { autoAlpha: 0, scale: 0.6, ease: 'power2.in' });

    const order = shuffle([...Array(n).keys()], rng(28)); // orden de descubrimiento
    const rank = []; order.forEach((idx, r) => (rank[idx] = r));
    const G = { ready: false };
    function measure() {
      const sr = stage.getBoundingClientRect();
      G.W = sr.width; G.H = sr.height; G.c = { x: G.W / 2, y: G.H / 2 };
      G.slot = items.map((li) => { const r = rel(li, stage); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; });
      const dist = G.slot.map((p) => Math.hypot(p.x - G.c.x, p.y - G.c.y)), dmax = Math.max(...dist) || 1;
      G.near = dist.map((d) => d / dmax);
      // la brújula: centro, tamaño y el anillo donde viven los puntos (uno por marca)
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
        const start = 0.76 - D + (rank[k] / (n - 1)) * 1.3, p = seg(T, start, start + 0.3), e = eout(p);
        if (p >= 0.9) found++;
        // logo: sale del punto central y vuela a su lugar
        const q = seg(T, 2.6 - D + G.near[k] * 0.1, 2.8 - D + G.near[k] * 0.1);
        const lo = clamp(p * 3) * (1 - q);
        img.style.opacity = lo;
        img.style.visibility = lo > 0.001 ? 'visible' : 'hidden';
        img.style.transform = `translate(${(1 - e) * (G.c.x - s.x)}px, ${(1 - e) * (G.c.y - s.y)}px) scale(${lerp(0.25, 1, e) * (1 - 0.7 * q)})`;
        // espacio vacío de la colección → destello al capturar → punto verde → órbita
        const appear = eout(seg(T, 0.08 + G.near[k] * 0.18, 0.18 + G.near[k] * 0.18));
        let so = appear * 0.9, ss = lerp(0.4, 1, appear), tx = s.x, ty = s.y;
        if (p > 0.85) { const u = seg(p, 0.85, 1); so = 0.9 * (1 - u); ss = lerp(1, 2.6, u); }
        const asDot = T > 2.6 - D;
        setClass(dot, 'is-dot', asDot);
        if (asDot) {
          const f = eio(seg(T, 2.78 - D + G.ringOrder[k] * 0.12, 3.16 - D + G.ringOrder[k] * 0.12));
          so = seg(T, 2.62 - D, 2.74 - D); ss = lerp(1, G.dotScale, f);
          tx = lerp(s.x, G.ring[k].x, f); ty = lerp(s.y, G.ring[k].y, f);
        }
        dot.style.opacity = so;
        dot.style.transform = `translate(${tx - s.x}px, ${ty - s.y}px) scale(${ss})`;
      }
      if (found !== lastCount) { count.textContent = found; lastCount = found; }
    }
    const ch = chapter({ stage, total: TOTAL, tl, measure, render, chainEl: sec });
    // Clientes: aterriza cuando los espacios de la colección ya están y aún no llega ningún logo
    ANCHORS.clientes = () => ch.st.start + ((0.72 - D) / TOTAL) * (ch.st.end - ch.st.start);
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
      const nDots = document.querySelectorAll('.brands .bd').length || 28; // un punto por marca
      for (let j = 0; j < nDots; j++) {
        const a = -Math.PI / 2 + (j * TAU) / nDots, c = document.createElementNS(NS, 'circle');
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
    // GSAP lee el `translate: -50%` del CSS al tomar control del transform; con la transición de transform
    // de los botones esa lectura salía vacía y "Hablemos" / "Volver al inicio" quedaban descentrados.
    pts.forEach((el) => { el.style.transition = 'none'; });
    gsap.set(pts, { clearProps: 'transform,translate' });
    gsap.set(pts, { autoAlpha: 0, y: 12 });
    void stage.offsetWidth;
    pts.forEach((el) => { el.style.transition = ''; });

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
      // los puntos (las marcas) orbitan despacio una vez armada la brújula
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

  /* Núcleo compartido con intro.js (inicio, manifiesto, apertura de servicios) y story.js (historia) */
  const core = {
    $, $$, clamp, lerp, seg, eio, eout, ein, stag, TAU, isMobile, rng, shuffle, rel, debounce, setClass, coverScale, unitPx, canvas2d,
    PAPER, INK, LIME, ELL, C29, S29,
    chapter: (o) => chapter(o),
    theme: (t) => setTheme(t),
    // posición de scroll que corresponde al tiempo t de un capítulo
    timeY: (ch, t) => ch.st.start + (t / ch.total) * (ch.st.end - ch.st.start),
  };
  const ANCHORS = {};
  core.anchor = (id, fn) => { ANCHORS[id] = fn; };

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
      const ext = window.MOOD_EXT || {};
      ext.intro?.(core, motion);
      buildServices(motion);
      ext.portfolio?.(core, motion);
      ext.history?.(core, motion);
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
  // anchorY(id): posición de scroll exacta donde el contenido de esa sección ya está a la vista
  const anchorY = (id) => (ANCHORS[id] ? ANCHORS[id]() : null);
  window.MOOD_JOURNEY = { build, anchorY, owns: (el) => !!el.closest('.hero, .svc, .chain') };
})();
