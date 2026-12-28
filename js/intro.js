// Opening film: a vast galaxy → a shooting star crosses the sky and we zoom into where it lands →
// the charts of three systems bind together around that point. Drawn live on canvas (sharp at 2K).
import { INTRO, t } from './i18n.js';

const ZODIAC = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'].map(s => s + '\uFE0E');
const PALACES = ['命', '父母', '福德', '田宅', '官祿', '奴僕', '遷移', '疾厄', '財帛', '子女', '夫妻', '兄弟'];
const NUMS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '11', '22', '33'];
const TOTAL = 18.4;
const REVEAL = 16.9;              // home is rendered underneath from here, then the film fades away
const CUES = [[0, 0, 0.8], [0, 1, 2.0], [0, 2, 3.3], [1, 0, 6.0], [1, 1, 7.2], [2, 0, 10.4], [2, 1, 11.6], [2, 2, 12.6], [2, 3, 13.6]];
const OUTS = [5.4, 9.2, 16.6];
const LAUNCH = 5.4, ARRIVE = 7.3, ZOOM_END = 9.6;

const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

export async function playIntro(lang, { onReveal } = {}) {
  let head = null, streak = null;
  try {
    [head, streak] = await Promise.race([
      Promise.all([loadImg('/assets/glint.webp'), loadImg('/assets/glint-diag.webp'),
        document.fonts.load('40px "Noto Sans Symbols 2"', '\u2648'), document.fonts.load('40px "Noto Serif TC"', '命'), document.fonts.load('italic 40px "Cormorant Garamond"', '1')]),
      new Promise(r => setTimeout(() => r([null, null]), 1800))]);
  } catch (e) { /* the film still plays without them */ }

  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'intro' + (innerWidth > innerHeight * 1.25 ? ' wide' : '');
    const segs = INTRO[lang] || INTRO.en;
    root.innerHTML = `<canvas></canvas>
      <div class="lines">${segs.map((s, i) => `<div class="seg" data-s="${i}">${s.map((l, j) => `<span class="ln" data-l="${j}">${l}</span>`).join('')}</div>`).join('')}</div>
      <div class="progress"><i></i></div>
      <button class="skip" type="button">${t('skip')} ›</button>`;
    document.body.appendChild(root);
    const cvs = root.querySelector('canvas'), ctx = cvs.getContext('2d');
    const bar = root.querySelector('.progress i');
    let W, H, DPR, raf, done = false, revealed = false;
    const small = Math.min(innerWidth, innerHeight) < 700;

    function size() { DPR = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR); }
    size(); addEventListener('resize', size);

    const N = small ? 5000 : 11000, gal = [];
    for (let i = 0; i < N; i++) {
      const arm = i % 3, r = Math.pow(Math.random(), 0.6) * 1000;
      const a = arm * (Math.PI * 2 / 3) + r * 0.0058 + (Math.random() - 0.5) * (0.5 + 180 / (r + 60));
      const spread = (Math.random() - 0.5) * (40 + r * 0.06), core = r < 160;
      gal.push({ x: Math.cos(a) * r + spread, z: Math.sin(a) * r + spread, y: (Math.random() - 0.5) * (core ? 70 : 24) * (1 - r / 1400),
        s: Math.random() < 0.04 ? 2.2 : Math.random() * 1.3 + 0.4, c: core ? (Math.random() < 0.7 ? 0 : 1) : (Math.random() < 0.35 ? 2 : Math.random() < 0.5 ? 1 : 3) });
    }
    const COLORS = ['255,226,180', '245,238,230', '170,170,255', '220,190,240'];
    const nodes = Array.from({ length: 16 }, (_, i) => ({ a: i / 16 * Math.PI * 2 + (i % 3) * 0.21, r: 0.35 + ((i * 37) % 10) / 10 * 0.55 }));
    const edges = [[0, 5], [5, 9], [9, 14], [14, 2], [2, 7], [7, 12], [12, 0], [3, 10], [10, 15], [15, 6], [6, 1], [1, 11], [11, 4], [4, 13], [13, 8], [8, 3], [0, 9], [2, 12], [6, 11]];
    const t0 = performance.now();
    const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
    const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
    const shown = new Set();

    function frame(now) {
      if (done) return;
      const T = (now - t0) / 1000;
      bar.style.width = Math.min(100, T / TOTAL * 100) + '%';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2, F = Math.min(W, H) * 0.9;
      // where the shooting star lands
      const P = small ? [W * 0.62, H * 0.3] : [W * 0.64, H * 0.38];
      const zk = ease((T - ARRIVE) / (ZOOM_END - ARRIVE));
      const zoom = 1 + Math.pow(zk, 3) * 16;

      // --- galaxy (with the zoom into the landing point)
      if (T < ZOOM_END + 0.2) {
        const fly = ease(T / 9);
        const camZ = -2200 + fly * 1500;
        const tilt = 0.95 - fly * 0.45, rot = T * 0.06;
        const fadeIn = ease(T / 1.4), fadeOut = 1 - ease((T - (ZOOM_END - 0.8)) / 1);
        ctx.save(); ctx.translate(P[0], P[1]); ctx.scale(zoom, zoom); ctx.translate(-P[0], -P[1]);
        ctx.globalCompositeOperation = 'lighter';
        const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
        for (let i = 0; i < N; i++) {
          const p = gal[i];
          const x = p.x * cr - p.z * sr, z = p.x * sr + p.z * cr, y = p.y;
          const y2 = y * ct - z * st, z2 = y * st + z * ct;
          const dz = z2 - camZ; if (dz < 20) continue;
          const sx = cx + x / dz * F, sy = cy + y2 / dz * F;
          const sz = Math.min(4, p.s * (700 / dz) + 0.25) / Math.sqrt(zoom);
          const a = Math.min(1, 900 / dz) * fadeIn * fadeOut;
          ctx.fillStyle = `rgba(${COLORS[p.c]},${a * 0.85})`;
          ctx.fillRect(sx, sy, sz, sz);
        }
        const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, F * 0.35);
        cg.addColorStop(0, `rgba(255,220,170,${0.2 * fadeIn * fadeOut})`); cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg; ctx.fillRect(-W, -H, W * 3, H * 3);
        ctx.restore();
      }

      // --- the shooting star
      if (T > LAUNCH && T < ZOOM_END + 0.6) {
        const u = easeOut((T - LAUNCH) / (ARRIVE - LAUNCH));
        const S = [-W * 0.06, H * 0.05], C = [W * 0.28, H * 0.02];
        const qx = (1 - u) * (1 - u) * S[0] + 2 * (1 - u) * u * C[0] + u * u * P[0];
        const qy = (1 - u) * (1 - u) * S[1] + 2 * (1 - u) * u * C[1] + u * u * P[1];
        const dx = 2 * (1 - u) * (C[0] - S[0]) + 2 * u * (P[0] - C[0]), dy = 2 * (1 - u) * (C[1] - S[1]) + 2 * u * (P[1] - C[1]);
        const ang = Math.atan2(dy, dx);
        const speed = 1 - u;                    // trail shortens as it slows down
        const after = 1 - ease((T - ZOOM_END) / 0.6);
        const base = Math.min(W, H) * (small ? 0.16 : 0.13);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        // tail: a tapering gold line + the diagonal glint stretched along the path
        const tail = Math.min(W, H) * 0.55 * speed + 10;
        const tx = qx - Math.cos(ang) * tail, ty = qy - Math.sin(ang) * tail;
        const lg = ctx.createLinearGradient(tx, ty, qx, qy);
        lg.addColorStop(0, 'rgba(255,214,150,0)'); lg.addColorStop(1, `rgba(255,236,200,${0.85 * after})`);
        ctx.strokeStyle = lg; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(qx, qy); ctx.stroke();
        if (streak && speed > 0.05) {
          ctx.save(); ctx.translate(qx, qy); ctx.rotate(ang - Math.PI / 4);
          const sl = base * 2.6 * (0.5 + speed); ctx.globalAlpha = 0.75 * speed * after;
          ctx.drawImage(streak, -sl * 0.9, -sl * 0.9, sl, sl); ctx.restore();
        }
        // head: the four-point star, growing as we fall toward it
        const grow = 1 + Math.pow(zk, 2) * 5;
        const hs = base * (0.8 + 0.12 * Math.sin(T * 9)) * grow;
        if (head) { ctx.globalAlpha = after; ctx.drawImage(head, qx - hs / 2, qy - hs * 0.443, hs, hs * 0.886); }
        const hg = ctx.createRadialGradient(qx, qy, 0, qx, qy, hs * 0.5);
        hg.addColorStop(0, `rgba(255,230,180,${0.75 * after})`); hg.addColorStop(1, 'rgba(255,190,110,0)');
        ctx.globalAlpha = 1; ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(qx, qy, hs * 0.5, 0, 6.29); ctx.fill();
        ctx.restore();
      }
      // --- golden bloom as we arrive
      const fl = ease((T - (ZOOM_END - 0.9)) / 0.9) * (1 - ease((T - ZOOM_END) / 0.9));
      if (fl > 0) {
        const g = ctx.createRadialGradient(P[0], P[1], 0, P[0], P[1], Math.max(W, H) * 0.9);
        g.addColorStop(0, `rgba(255,244,222,${fl})`); g.addColorStop(0.35, `rgba(232,196,140,${fl * 0.75})`); g.addColorStop(1, `rgba(40,28,16,${fl * 0.5})`);
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }

      // --- the charts bind together, born at the landing point
      if (T > ZOOM_END - 0.2) {
        const k = ease((T - (ZOOM_END - 0.2)) / 1.2) * (1 - ease((T - REVEAL) / 1.4));
        const wide = W > H * 1.25;
        const settle = easeOut((T - ZOOM_END) / 1.6);
        const Rf = (wide ? Math.min(W * 0.24, H * 0.4) : Math.min(W * 0.42, H * 0.3));
        const R = Rf * (0.55 + 0.45 * settle) * (1 + ease((T - REVEAL) / 1.5) * 0.12);
        const fx = wide ? W * 0.68 : cx, fy = wide ? cy : H * 0.36;
        const ccx = P[0] + (fx - P[0]) * settle, ccy = P[1] + (fy - P[1]) * settle;
        const spin = (T - ZOOM_END) * 0.07;
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 600; i++) { const p = gal[i * 7 % N]; ctx.fillStyle = `rgba(240,235,225,${0.32 * k})`; ctx.fillRect((p.x * 0.9 + 1000) / 2000 * W, (p.z * 0.6 + 1000) / 2000 * H, 1, 1); }
        ctx.save(); ctx.translate(ccx, ccy);
        const hg = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 1.3);
        hg.addColorStop(0, `rgba(216,191,148,${0.1 * k})`); hg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, R * 1.3, 0, 6.29); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        const gold = (a) => `rgba(216,191,148,${a * k})`;
        const zIn = ease((T - ZOOM_END) / 1.4);
        ctx.save(); ctx.rotate(spin);
        ring(R, gold(0.75 * zIn), 1.2); ring(R * 0.86, gold(0.5 * zIn), 0.8);
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6; ctx.strokeStyle = gold(0.45 * zIn); ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.stroke();
          const am = a + Math.PI / 12;
          ctx.save(); ctx.translate(Math.cos(am) * R * 0.93, Math.sin(am) * R * 0.93); ctx.rotate(am + Math.PI / 2);
          ctx.fillStyle = `rgba(241,223,191,${0.95 * zIn * k})`; ctx.font = `${R * 0.075}px "Noto Sans Symbols 2", "Segoe UI Symbol", serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ZODIAC[i], 0, 0); ctx.restore();
        }
        for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36; ctx.strokeStyle = gold(0.3 * zIn); ctx.beginPath(); ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R); ctx.lineTo(Math.cos(a) * R * 1.025, Math.sin(a) * R * 1.025); ctx.stroke(); }
        ctx.restore();
        const nIn = ease((T - (ZOOM_END + 1.3)) / 1.4);
        ctx.save(); ctx.rotate(-spin * 1.3);
        ring(R * 0.74, gold(0.45 * nIn), 0.8, [2, 6]);
        if (nIn > 0) for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6;
          ctx.save(); ctx.translate(Math.cos(a) * R * 0.74, Math.sin(a) * R * 0.74);
          ctx.fillStyle = `rgba(0,0,0,${nIn * k})`; ctx.beginPath(); ctx.arc(0, 0, R * 0.045, 0, 6.29); ctx.fill();
          ctx.strokeStyle = gold(0.7 * nIn); ctx.lineWidth = 0.8; ctx.stroke();
          ctx.fillStyle = `rgba(241,223,191,${nIn * k})`; ctx.font = `italic ${R * 0.05}px "Cormorant Garamond", serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(NUMS[i], 0, 1); ctx.restore();
        }
        ctx.restore();
        const pIn = ease((T - (ZOOM_END + 2.4)) / 1.4);
        ctx.save(); ctx.rotate(spin * 0.35);
        const S = R * 0.48, c = S / 2;
        const order = [[0, 3], [0, 2], [0, 1], [0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3]];
        order.forEach(([q, r], idx) => {
          const x = -S + q * c, y = -S + r * c;
          ctx.strokeStyle = gold(0.55 * pIn); ctx.lineWidth = 0.8; ctx.strokeRect(x, y, c, c);
          ctx.fillStyle = `rgba(241,223,191,${0.85 * pIn * k})`; ctx.font = `${c * 0.26}px "Noto Serif TC", "Songti SC", "SimSun", serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(PALACES[idx], x + c / 2, y + c / 2);
        });
        ctx.restore();
        const lIn = ease((T - (ZOOM_END + 0.3)) / 4.5);
        const pts = nodes.map(n => [Math.cos(n.a + spin * 0.5) * R * n.r, Math.sin(n.a + spin * 0.5) * R * n.r]);
        ctx.strokeStyle = gold(0.55); ctx.lineWidth = 0.9;
        const nE = edges.length * lIn;
        for (let i = 0; i < Math.ceil(nE); i++) {
          const [a, b] = edges[i]; const f = Math.min(1, nE - i);
          ctx.beginPath(); ctx.moveTo(pts[a][0], pts[a][1]); ctx.lineTo(pts[a][0] + (pts[b][0] - pts[a][0]) * f, pts[a][1] + (pts[b][1] - pts[a][1]) * f); ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        pts.forEach(([x, y], i) => dot(x, y, R * 0.012, lIn * (0.6 + 0.4 * Math.sin(T * 2 + i)) * k));
        // the star that fell now rests at the centre of the chart
        if (head) { const hs = R * 0.32 * (1 + 0.06 * Math.sin(T * 3)); ctx.globalAlpha = k; ctx.drawImage(head, -hs / 2, -hs * 0.443, hs, hs * 0.886); ctx.globalAlpha = 1; }
        ctx.restore();
      }

      for (const [s, l, at] of CUES) {
        const key = s + ':' + l;
        if (T >= at && !shown.has(key)) { shown.add(key); root.querySelector(`.seg[data-s="${s}"] .ln[data-l="${l}"]`)?.classList.add('in'); }
      }
      OUTS.forEach((o, i) => { if (T >= o) root.querySelector(`.seg[data-s="${i}"]`)?.classList.add('out'); });
      if (T >= REVEAL) reveal();
      if (T >= TOTAL) return cleanup();
      raf = requestAnimationFrame(frame);
    }

    function ring(r, color, w, dash) { ctx.strokeStyle = color; ctx.lineWidth = w; if (dash) ctx.setLineDash(dash); ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.29); ctx.stroke(); ctx.setLineDash([]); }
    function dot(x, y, r, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4); g.addColorStop(0, `rgba(255,240,215,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 6.29); ctx.fill(); }
    // render the next page underneath, then let the film dissolve into it
    function reveal() {
      if (revealed) return; revealed = true;
      try { onReveal && onReveal(); } catch (e) { console.error(e); }
      requestAnimationFrame(() => root.classList.add('leaving'));
    }
    function cleanup() {
      if (done) return; done = true; cancelAnimationFrame(raf);
      removeEventListener('resize', size); root.remove(); resolve();
    }
    function skip() { reveal(); setTimeout(cleanup, 1300); }
    root.querySelector('.skip').addEventListener('click', skip);
    addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { removeEventListener('keydown', esc); skip(); } });
    raf = requestAnimationFrame(frame);
  });
}
