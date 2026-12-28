// Opening film: a vast galaxy → one hour flares → the charts of three systems bind together.
// Rendered live on canvas at device resolution so it stays sharp on 2K screens.
import { INTRO, t } from './i18n.js';

const ZODIAC = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'].map(s => s + '\uFE0E');
const PALACES = ['命', '父母', '福德', '田宅', '官祿', '奴僕', '遷移', '疾厄', '財帛', '子女', '夫妻', '兄弟'];
const NUMS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '11', '22', '33'];
const TOTAL = 27.5;
// [segment index, line index, show at, ] ; segment out times
const CUES = [
  [0, 0, 1.2], [0, 1, 3.0], [0, 2, 5.0],
  [1, 0, 10.0], [1, 1, 11.8],
  [2, 0, 15.6], [2, 1, 17.6], [2, 2, 19.2], [2, 3, 20.8],
];
const OUTS = [8.6, 14.4, 25.0];

export async function playIntro(lang) {
  try { await Promise.race([Promise.all([document.fonts.load('40px "Noto Sans Symbols 2"', '\u2648'), document.fonts.load('40px "Noto Serif TC"', '命'), document.fonts.load('italic 40px "Cormorant Garamond"', '1')]), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* fonts are a nicety */ }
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
    let W, H, DPR, raf, done = false;
    const small = Math.min(innerWidth, innerHeight) < 700;

    function size() {
      DPR = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
    }
    size(); addEventListener('resize', size);

    // ---- galaxy particles ----
    const N = small ? 5000 : 11000;
    const gal = [];
    for (let i = 0; i < N; i++) {
      const arm = i % 3, r = Math.pow(Math.random(), 0.6) * 1000;
      const a = arm * (Math.PI * 2 / 3) + r * 0.0058 + (Math.random() - 0.5) * (0.5 + 180 / (r + 60));
      const spread = (Math.random() - 0.5) * (40 + r * 0.06);
      const core = r < 160;
      gal.push({ x: Math.cos(a) * r + spread, z: Math.sin(a) * r + spread, y: (Math.random() - 0.5) * (core ? 70 : 24) * (1 - r / 1400),
        s: Math.random() < 0.04 ? 2.2 : Math.random() * 1.3 + 0.4,
        c: core ? (Math.random() < 0.7 ? 0 : 1) : (Math.random() < 0.35 ? 2 : Math.random() < 0.5 ? 1 : 3) });
    }
    const COLORS = ['255,226,180', '245,238,230', '170,170,255', '220,190,240'];
    // ---- warp field ----
    const WN = small ? 900 : 1800;
    const warp = Array.from({ length: WN }, () => ({ x: (Math.random() - 0.5) * 2400, y: (Math.random() - 0.5) * 1600, z: Math.random() * 2000 + 1 }));
    // ---- chart constellation points ----
    const nodes = Array.from({ length: 16 }, (_, i) => {
      const a = i / 16 * Math.PI * 2 + (i % 3) * 0.21, r = 0.35 + ((i * 37) % 10) / 10 * 0.55;
      return { a, r };
    });
    const edges = [[0, 5], [5, 9], [9, 14], [14, 2], [2, 7], [7, 12], [12, 0], [3, 10], [10, 15], [15, 6], [6, 1], [1, 11], [11, 4], [4, 13], [13, 8], [8, 3], [0, 9], [2, 12], [6, 11]];

    const t0 = performance.now();
    const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
    const shown = new Set();

    function frame(now) {
      if (done) return;
      const T = (now - t0) / 1000;
      bar.style.width = Math.min(100, T / TOTAL * 100) + '%';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      const cx = W / 2, cy = H / 2, F = Math.min(W, H) * 0.9;

      // --- Phase 1 & 2: galaxy flight
      if (T < 15.5) {
        const fly = ease(T / 13);
        const camZ = -2200 + fly * 1900 + Math.max(0, T - 9) ** 2.2 * 28;
        const tilt = 0.95 - fly * 0.55;
        const rot = T * 0.05;
        const fadeIn = ease(T / 1.6), fadeOut = 1 - ease((T - 13.2) / 2);
        ctx.globalCompositeOperation = 'lighter';
        const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
        for (let i = 0; i < N; i++) {
          const p = gal[i];
          let x = p.x * cr - p.z * sr, z = p.x * sr + p.z * cr, y = p.y;
          const y2 = y * ct - z * st, z2 = y * st + z * ct;
          const dz = z2 - camZ; if (dz < 20) continue;
          const sx = cx + x / dz * F, sy = cy + y2 / dz * F;
          if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue;
          const sz = Math.min(4, p.s * (700 / dz) + 0.25);
          const a = Math.min(1, 900 / dz) * fadeIn * fadeOut;
          ctx.fillStyle = `rgba(${COLORS[p.c]},${a * 0.85})`;
          ctx.fillRect(sx, sy, sz, sz);
        }
        // core glow
        const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, F * 0.35);
        cg.addColorStop(0, `rgba(255,220,170,${0.22 * fadeIn * fadeOut})`); cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg; ctx.fillRect(0, 0, W, H);
      }
      // --- Phase 2: one hour flares, warp streaks
      if (T > 8.2 && T < 16.5) {
        const k = ease((T - 8.2) / 3) * (1 - ease((T - 15.2) / 1.3));
        const speed = 4 + ease((T - 9.5) / 4) * 60;
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (const s of warp) {
          const pz = s.z; s.z -= speed; if (s.z < 1) { s.z = 2000; s.x = (Math.random() - 0.5) * 2400; s.y = (Math.random() - 0.5) * 1600; continue; }
          const x1 = cx + s.x / pz * F * 0.5, y1 = cy + s.y / pz * F * 0.5, x2 = cx + s.x / s.z * F * 0.5, y2 = cy + s.y / s.z * F * 0.5;
          const a = Math.min(1, (2000 - s.z) / 900) * k;
          ctx.strokeStyle = `rgba(245,230,205,${a * 0.75})`; ctx.lineWidth = Math.min(2.4, 300 / s.z + 0.3);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
        // the hour: a single star igniting
        const fl = ease((T - 9) / 2.5);
        const rad = F * (0.012 + fl * 0.035) * (1 + 0.06 * Math.sin(T * 5));
        star(cx, cy, rad, fl * (1 - ease((T - 15.6) / 0.9)) );
      }
      // --- Phase 3: the charts bind together
      if (T > 14.2) {
        const k = ease((T - 14.2) / 2.2) * (1 - ease((T - 25.6) / 1.4));
        const wide = W > H * 1.25;
        const R = (wide ? Math.min(W * 0.24, H * 0.4) : Math.min(W * 0.42, H * 0.3)) * (0.92 + ease((T - 14.2) / 10) * 0.08);
        const ccx = wide ? W * 0.68 : cx, ccy = wide ? cy : H * 0.36;
        const spin = (T - 14) * 0.06;
        ctx.globalCompositeOperation = 'source-over';
        // faint residual starfield
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 600; i++) { const p = gal[i * 7 % N]; const sx = (p.x * 0.9 + 1000) / 2000 * W, sy = (p.z * 0.6 + 1000) / 2000 * H; ctx.fillStyle = `rgba(240,235,225,${0.35 * k})`; ctx.fillRect(sx, sy, 1, 1); }
        ctx.save(); ctx.translate(ccx, ccy);
        // halo
        const hg = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 1.3);
        hg.addColorStop(0, `rgba(216,191,148,${0.10 * k})`); hg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, R * 1.3, 0, 6.29); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        const gold = (a) => `rgba(216,191,148,${a * k})`;
        // outer zodiac ring (Astrology)
        const zIn = ease((T - 14.6) / 2);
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
        // middle ring — numerology numbers (counter-rotating)
        const nIn = ease((T - 17.4) / 2);
        ctx.save(); ctx.rotate(-spin * 1.3);
        ring(R * 0.74, gold(0.45 * nIn), 0.8, [2, 6]);
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6;
          ctx.save(); ctx.translate(Math.cos(a) * R * 0.74, Math.sin(a) * R * 0.74);
          ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, R * 0.045, 0, 6.29); ctx.fill();
          ctx.strokeStyle = gold(0.7 * nIn); ctx.lineWidth = 0.8; ctx.stroke();
          ctx.fillStyle = `rgba(241,223,191,${nIn * k})`; ctx.font = `italic ${R * 0.05}px "Cormorant Garamond", serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(NUMS[i], 0, 1); ctx.restore();
        }
        ctx.restore();
        // inner — Tử Vi twelve palaces as a square ring
        const pIn = ease((T - 19.0) / 2);
        ctx.save(); ctx.rotate(Math.PI / 4 * 0 + spin * 0.35);
        const S = R * 0.48, c = S * 2 / 4;
        let idx = 0;
        const cells = [];
        for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) { if (r > 0 && r < 3 && q > 0 && q < 3) continue; cells.push([q, r]); }
        // order cells clockwise for palace labels
        const order = [[0, 3], [0, 2], [0, 1], [0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3]];
        for (const [q, r] of order) {
          const x = -S + q * c, y = -S + r * c;
          ctx.strokeStyle = gold(0.55 * pIn); ctx.lineWidth = 0.8; ctx.strokeRect(x, y, c, c);
          ctx.fillStyle = `rgba(241,223,191,${0.85 * pIn * k})`; ctx.font = `${c * 0.26}px "Noto Serif TC", "Songti SC", "SimSun", serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(PALACES[idx++], x + c / 2, y + c / 2);
        }
        ctx.restore();
        // constellation lines binding all three
        const lIn = ease((T - 15.2) / 7);
        const pts = nodes.map(n => [Math.cos(n.a + spin * 0.5) * R * n.r, Math.sin(n.a + spin * 0.5) * R * n.r]);
        ctx.strokeStyle = gold(0.55); ctx.lineWidth = 0.9;
        const nE = edges.length * lIn;
        for (let i = 0; i < Math.ceil(nE); i++) {
          const [a, b] = edges[i]; const f = Math.min(1, nE - i);
          ctx.beginPath(); ctx.moveTo(pts[a][0], pts[a][1]); ctx.lineTo(pts[a][0] + (pts[b][0] - pts[a][0]) * f, pts[a][1] + (pts[b][1] - pts[a][1]) * f); ctx.stroke();
        }
        ctx.globalCompositeOperation = 'lighter';
        pts.forEach(([x, y], i) => { const tw = 0.6 + 0.4 * Math.sin(T * 2 + i); dot(x, y, R * 0.012, lIn * tw * k); });
        // radiant centre — the hour of birth
        star(0, 0, R * 0.045 * (1 + 0.05 * Math.sin(T * 3)), k);
        ctx.restore();
      }
      // --- final bloom
      if (T > 24.8) {
        const b = ease((T - 24.8) / 2.2);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * (0.2 + b));
        g.addColorStop(0, `rgba(255,240,215,${b})`); g.addColorStop(1, `rgba(216,191,148,${b * 0.6})`);
        ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
      // text cues
      for (const [s, l, at] of CUES) {
        const key = s + ':' + l;
        if (T >= at && !shown.has(key)) { shown.add(key); root.querySelector(`.seg[data-s="${s}"] .ln[data-l="${l}"]`)?.classList.add('in'); }
      }
      OUTS.forEach((o, i) => { if (T >= o) root.querySelector(`.seg[data-s="${i}"]`)?.classList.add('out'); });
      if (T >= TOTAL) return finish();
      raf = requestAnimationFrame(frame);
    }

    function ring(r, color, w, dash) { ctx.strokeStyle = color; ctx.lineWidth = w; if (dash) ctx.setLineDash(dash); ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.29); ctx.stroke(); ctx.setLineDash([]); }
    function dot(x, y, r, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4); g.addColorStop(0, `rgba(255,240,215,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, 6.29); ctx.fill(); }
    function star(x, y, r, a) {
      if (a <= 0) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 3);
      g.addColorStop(0, `rgba(255,245,225,${a})`); g.addColorStop(0.2, `rgba(255,215,160,${a * 0.5})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 3, 0, 6.29); ctx.fill();
      ctx.fillStyle = `rgba(255,246,228,${a})`;
      for (let k = 0; k < 2; k++) {
        ctx.save(); ctx.rotate(k * Math.PI / 4); const L = k ? r * 1.6 : r * 3.2, w = k ? r * 0.06 : r * 0.08;
        ctx.beginPath(); ctx.moveTo(0, -L); ctx.quadraticCurveTo(w, -w, L, 0); ctx.quadraticCurveTo(w, w, 0, L); ctx.quadraticCurveTo(-w, w, -L, 0); ctx.quadraticCurveTo(-w, -w, 0, -L); ctx.fill(); ctx.restore();
      }
      ctx.restore();
    }
    function finish() {
      if (done) return; done = true; cancelAnimationFrame(raf);
      root.classList.add('leaving');
      setTimeout(() => { removeEventListener('resize', size); root.remove(); resolve(); }, 1300);
    }
    root.querySelector('.skip').addEventListener('click', finish);
    addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { removeEventListener('keydown', esc); finish(); } });
    raf = requestAnimationFrame(frame);
  });
}
