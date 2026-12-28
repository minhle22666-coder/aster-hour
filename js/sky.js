// Persistent celestial backdrop: stars, nebula haze, a hand-shaded moon, orbit lines and low clouds.
let cvs, ctx, W = 0, H = 0, DPR = 1, base, stars = [], scene = 'login', raf = 0, t0 = performance.now();

const rand = (a, b) => a + Math.random() * (b - a);
function seeded(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909), (s >>>= 0) / 4294967296)); }

const SCENES = {
  login: { moon: () => { if (W <= 980) { const r = Math.min(W, H) * 0.13; return [W - r * 0.75, r * 1.25 + 40, r]; } const r = Math.min(W * 0.13, H * 0.17); const cardLeft = anchor ? anchor.left : W * 0.62; const cy = anchor ? anchor.top + r * 0.9 : H * 0.36; return [cardLeft - r * 0.6, cy, r]; }, orbits: true, clouds: 1, glint: 'moon' },
  home: { moon: [0.86, 0.2, 0.14], orbits: true, clouds: 0.8, glint: [0.66, 0.16] },
  plain: { moon: null, orbits: false, clouds: 0.5, glint: null },
  book: { moon: null, orbits: false, clouds: 0, glint: null },
};

export function initSky(canvas) {
  cvs = canvas; ctx = cvs.getContext('2d');
  addEventListener('resize', resize, { passive: true });
  resize();
  const loop = (now) => { draw(now); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf); else raf = requestAnimationFrame(loop);
  });
}

let anchor = null;
export function setMoonAnchor(rect) { anchor = rect ? { left: rect.left, top: rect.top } : null; if (scene === 'login') buildBase(); }
export function setScene(name) { if (SCENES[name] && name !== scene) { scene = name; buildBase(); } }

function resize() {
  DPR = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
  cvs.style.width = W + 'px'; cvs.style.height = H + 'px';
  const n = Math.round(W * H / 2600);
  stars = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() ** 3 * 1.5 + 0.25, a: rand(0.25, 0.95), tw: rand(0.4, 2.2), ph: rand(0, 6.28), warm: Math.random() < 0.3 }));
  buildBase();
}

function moonOf(sc) { if (!sc.moon) return null; if (typeof sc.moon === 'function') return sc.moon(); return [W * sc.moon[0], H * sc.moon[1], Math.min(W, H) * sc.moon[2] * (W < 700 ? 1.4 : 1)]; }

function buildBase() {
  if (!W) return;
  base = document.createElement('canvas'); base.width = cvs.width; base.height = cvs.height;
  const g = base.getContext('2d'); g.scale(DPR, DPR);
  const sc = SCENES[scene];
  // deep gradient
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#07060c'); bg.addColorStop(0.55, '#0c0a13'); bg.addColorStop(1, '#141019');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // nebula haze
  const rnd = seeded(7);
  for (let i = 0; i < 9; i++) {
    const x = W * (0.35 + rnd() * 0.6), y = H * (0.05 + rnd() * 0.55), r = Math.max(W, H) * (0.12 + rnd() * 0.22);
    const hue = rnd() < 0.5 ? '120,110,170' : '190,160,130';
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(${hue},${0.05 + rnd() * 0.05})`); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
  }
  // milky band of dust
  g.save(); g.translate(W * 0.55, H * 0.3); g.rotate(-0.55);
  for (let i = 0; i < 1400; i++) {
    const x = (rnd() - 0.5) * W * 1.6, y = (rnd() + rnd() + rnd() - 1.5) * H * 0.09;
    g.fillStyle = `rgba(235,220,200,${rnd() * 0.25})`; g.fillRect(x, y, 0.7, 0.7);
  }
  g.restore();
  if (sc.orbits) drawOrbits(g, sc);
  const mo = moonOf(sc); if (mo) drawMoon(g, mo[0], mo[1], mo[2]);
  if (sc.clouds) drawClouds(g, sc.clouds);
}

function drawOrbits(g, sc) {
  g.save(); g.strokeStyle = 'rgba(216,191,148,0.16)'; g.lineWidth = 0.8;
  const mo = moonOf(sc); const cx = mo ? mo[0] : W * 0.6, cy = mo ? mo[1] : H * 0.4, R = Math.min(W, H);
  [[0.62, 0.2, -0.35], [0.48, 0.3, 0.42], [0.8, 0.12, -0.12]].forEach(([rx, ry, rot]) => {
    g.beginPath(); g.ellipse(cx, cy, R * rx, R * ry, rot, 0, Math.PI * 2); g.stroke();
  });
  g.restore();
}

function drawMoon(g, x, y, r) {
  const rnd = seeded(42);
  // outer glow
  const gl = g.createRadialGradient(x, y, r * 0.9, x, y, r * 2.4);
  gl.addColorStop(0, 'rgba(230,210,180,0.10)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 2.4, 0, Math.PI * 2); g.fill();
  // disc
  const off = document.createElement('canvas'); const S = Math.ceil(r * 2 * DPR) + 4; off.width = off.height = S;
  const m = off.getContext('2d'); m.scale(DPR, DPR); const c = r + 2 / DPR;
  const body = m.createRadialGradient(c - r * 0.35, c - r * 0.3, r * 0.1, c, c, r);
  body.addColorStop(0, '#d9d1c4'); body.addColorStop(0.6, '#a59d92'); body.addColorStop(1, '#5d5852');
  m.fillStyle = body; m.beginPath(); m.arc(c, c, r, 0, Math.PI * 2); m.fill();
  m.globalCompositeOperation = 'source-atop';
  // maria
  for (let i = 0; i < 9; i++) {
    const a = rnd() * 6.28, d = rnd() * r * 0.65, rr = r * (0.15 + rnd() * 0.3);
    const mx = c + Math.cos(a) * d, my = c + Math.sin(a) * d;
    const mg = m.createRadialGradient(mx, my, 0, mx, my, rr);
    mg.addColorStop(0, 'rgba(60,56,54,0.35)'); mg.addColorStop(1, 'rgba(60,56,54,0)');
    m.fillStyle = mg; m.fillRect(0, 0, S, S);
  }
  // craters
  for (let i = 0; i < 160; i++) {
    const a = rnd() * 6.28, d = Math.sqrt(rnd()) * r * 0.95, rr = r * (0.006 + rnd() ** 4 * 0.07);
    const cx2 = c + Math.cos(a) * d, cy2 = c + Math.sin(a) * d;
    const cg2 = m.createRadialGradient(cx2 + rr * 0.2, cy2 + rr * 0.2, 0, cx2, cy2, rr);
    cg2.addColorStop(0, 'rgba(45,40,38,0.22)'); cg2.addColorStop(0.75, 'rgba(45,40,38,0.08)'); cg2.addColorStop(1, 'rgba(250,240,225,0.06)');
    m.fillStyle = cg2; m.beginPath(); m.arc(cx2, cy2, rr, 0, 6.28); m.fill();
  }
  // crescent terminator
  const sh = m.createRadialGradient(c - r * 1.05, c + r * 0.1, r * 0.2, c - r * 0.95, c + r * 0.05, r * 1.35);
  sh.addColorStop(0, 'rgba(8,7,12,0.96)'); sh.addColorStop(0.6, 'rgba(8,7,12,0.85)'); sh.addColorStop(1, 'rgba(8,7,12,0)');
  m.fillStyle = sh; m.fillRect(0, 0, S, S);
  // rim light
  m.globalCompositeOperation = 'source-over';
  m.strokeStyle = 'rgba(240,225,200,0.35)'; m.lineWidth = 1; m.beginPath(); m.arc(c, c, r - 0.5, -1.2, 1.4); m.stroke();
  g.drawImage(off, x - c, y - c, S / DPR, S / DPR);
}

function drawClouds(g, amt) {
  const rnd = seeded(99);
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < 70 * amt; i++) {
      const fx = side === 0 ? rnd() * 0.42 : 0.58 + rnd() * 0.42;
      const x = W * fx, y = H * (0.86 + rnd() * 0.2) - (side === 0 ? (0.42 - fx) : (fx - 0.58)) * H * 0.55;
      const r = Math.max(W, H) * (0.03 + rnd() * 0.06);
      const cg = g.createRadialGradient(x, y - r * 0.3, 0, x, y, r);
      const l = 150 + rnd() * 60;
      cg.addColorStop(0, `rgba(${l},${l - 12},${l - 20},${0.05 + rnd() * 0.06})`); cg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = cg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  }
  const fade = g.createLinearGradient(0, H * 0.75, 0, H);
  fade.addColorStop(0, 'rgba(10,9,16,0)'); fade.addColorStop(1, 'rgba(10,9,16,0.55)');
  g.fillStyle = fade; g.fillRect(0, H * 0.75, W, H * 0.25);
}

function glint(x, y, s, a) {
  ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y);
  const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.6);
  gl.addColorStop(0, 'rgba(255,236,205,0.85)'); gl.addColorStop(0.15, 'rgba(240,205,160,0.35)'); gl.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, s * 1.6, 0, 6.28); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,215,0.95)';
  ctx.beginPath(); ctx.moveTo(0, -s * 2.2); ctx.quadraticCurveTo(s * 0.08, -s * 0.08, s * 2.2, 0); ctx.quadraticCurveTo(s * 0.08, s * 0.08, 0, s * 2.2);
  ctx.quadraticCurveTo(-s * 0.08, s * 0.08, -s * 2.2, 0); ctx.quadraticCurveTo(-s * 0.08, -s * 0.08, 0, -s * 2.2); ctx.fill();
  ctx.restore();
}

function draw(now) {
  if (!base) return;
  const t = (now - t0) / 1000;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(base, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const s of stars) {
    const a = s.a * (0.65 + 0.35 * Math.sin(t * s.tw + s.ph));
    ctx.fillStyle = s.warm ? `rgba(255,225,190,${a})` : `rgba(235,235,250,${a})`;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  const sc = SCENES[scene];
  if (sc.glint) { let gx, gy; if (sc.glint === 'moon') { const mo = moonOf(sc); gx = mo[0] + mo[2] * 0.45; gy = mo[1] + mo[2] * 0.62; } else { gx = W * sc.glint[0]; gy = H * sc.glint[1]; } glint(gx, gy, Math.min(W, H) * 0.02, 0.75 + 0.25 * Math.sin(t * 1.3)); }
}
