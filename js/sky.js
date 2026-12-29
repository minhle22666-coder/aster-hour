// Backdrop: the HOME photograph (CSS, #bg) + a transparent canvas of twinkling stars on top,
// and a glint pinned to the bright star painted in the photograph.
let cvs, ctx, W = 0, H = 0, DPR = 1, stars = [], scene = 'photo', raf = 0;
const t0 = performance.now();
// where the bright star sits in home.webp (1672 x 941)
const PHOTO = { w: 1672, h: 941, star: [1105, 277] };

export function initSky(canvas) {
  cvs = canvas; ctx = cvs.getContext('2d');
  // fade the photograph in once it has actually arrived, so the first paint is never half-drawn
  const ph = new Image(); ph.onload = ph.onerror = () => document.body.classList.add('bg-ready'); ph.src = '/assets/home.webp';
  setTimeout(() => document.body.classList.add('bg-ready'), 2500);
  addEventListener('resize', resize, { passive: true });
  // once the reader scrolls into content, the photograph's glint steps back so it never sits on text
  addEventListener('scroll', () => document.body.classList.toggle('scrolled', scrollY > 160), { passive: true });
  resize();
  // the sky rests while a book is open: one less full-screen layer for the phone to hold
  const loop = (now) => { if (!document.body.classList.contains('reading')) draw(now); raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(loop); });
}

// photo: full photograph (login, home) · plain: the same sky, dimmed for reading pages
export function setScene(name) {
  scene = (name === 'login' || name === 'home' || name === 'photo') ? 'photo' : 'plain';
  document.body.dataset.scene = scene;
  requestAnimationFrame(placeGlints);
}
export function setMoonAnchor() { /* the photograph now carries the moon */ }

let lastW = 0;
function resize() {
  // phones: a light canvas (1x), and no rebuild when only the address bar slides in or out
  const phone = innerWidth < 760;
  DPR = phone ? 1 : Math.min(devicePixelRatio || 1, 2);
  if (phone && lastW === innerWidth && stars.length) { placeGlints(); return; }
  lastW = innerWidth;
  W = innerWidth; H = phone ? Math.max(innerHeight, screen.height || 0) : innerHeight;
  cvs.width = Math.round(W * DPR); cvs.height = Math.round(H * DPR);
  cvs.style.width = W + 'px'; cvs.style.height = H + 'px';
  const n = Math.round(W * H / 7000);
  stars = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.85, r: Math.random() ** 3 * 1.6 + 0.3, a: 0.25 + Math.random() * 0.7, tw: 0.4 + Math.random() * 1.8, ph: Math.random() * 6.28, warm: Math.random() < 0.35 }));
  placeGlints();
}

// The photograph is drawn with background-size: cover; mirror that maths (see #bg in styles.css)
function photoPoint(px, py) {
  // #bg is position:fixed, so it is as wide as the viewport *without* the scrollbar
  const BW = document.documentElement.clientWidth || W, BH = document.documentElement.clientHeight || H;
  const s = Math.max(BW / PHOTO.w, BH / PHOTO.h);
  const fx = BW < 760 ? 0.72 : 1;
  const offX = (BW - PHOTO.w * s) * fx;
  return [offX + px * s, py * s, s];
}
function placeGlints() {
  const g = document.getElementById('glint'); if (!g) return;
  const [x, y, s] = photoPoint(...PHOTO.star);
  const w = Math.max(110, 190 * s), h = w * 620 / 700;
  g.style.width = w + 'px'; g.style.left = (x - w / 2) + 'px'; g.style.top = (y - h / 2) + 'px';
  g.classList.add('placed');
}

function draw(now) {
  const t = (now - t0) / 1000;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  const k = scene === 'photo' ? 1 : 0.7;
  for (const s of stars) {
    const a = s.a * k * (0.55 + 0.45 * Math.sin(t * s.tw + s.ph));
    ctx.fillStyle = s.warm ? `rgba(255,226,190,${a})` : `rgba(230,236,255,${a})`;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
}
