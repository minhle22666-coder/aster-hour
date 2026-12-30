// Reader: opens a report's HTML book inside the site, adds passage bookmarks and a plain-text copy.
import { sb, bookCache } from './sb.js';
import { t, getLang } from './i18n.js';
import * as I from './icons.js';
import { esc, toast, fail } from './ui.js';
import { state, person, nameOf, isAdmin } from './app.js';

// ---- chapter pictures shared by every Archive book ----
async function loadChapterArt() {
  try {
    const { data } = await sb.from('chapter_art').select('key,path');
    if (!data?.length) return {};
    const { data: urls } = await sb.storage.from('art').createSignedUrls(data.map(d => d.path), 60 * 60 * 12);
    const out = {}; data.forEach((d, i) => { const u = urls?.[i]?.signedUrl; if (u) out[d.key] = u; });
    return out;
  } catch (e) { console.warn(e); return {}; }
}
// the keeper clicks a chapter picture inside any book: frame it (drag, zoom), or pick another, and every Archive shows it
window.addEventListener('message', (ev) => {
  const m = ev.data; if (!m || m.type !== 'aster:art' || !isAdmin()) return;
  const frame = document.querySelector('.reader iframe'); if (!frame || ev.source !== frame.contentWindow) return;
  openCropper(m.key, m.src, frame);
});

export function openCropper(key, src, frame) {
  const vi = getLang() === 'vi', W = 1200, H = 900; // the chapter frame is 4:3
  const ov = document.createElement('div'); ov.className = 'crop-modal';
  ov.innerHTML = `<div class="crop-panel glass" role="dialog" aria-modal="true">
    <div class="eyebrow">${vi ? 'Ảnh chương' : 'Chapter picture'}</div>
    <h3>${vi ? 'Kéo để căn, cuộn hoặc kéo thanh để phóng to' : 'Drag to place, scroll or slide to zoom'}</h3>
    <div class="crop-frame"><img alt="" draggable="false"><div class="crop-grid"></div></div>
    <div class="crop-zoom"><span>−</span><input type="range" min="1" max="4" step="0.01" value="1"><span>+</span></div>
    <div class="crop-actions">
      <button type="button" class="btn btn-quiet" data-pick>${I.icon.upload} ${vi ? 'Chọn ảnh khác' : 'Choose another'}</button>
      <span style="flex:1"></span>
      <button type="button" class="btn btn-quiet" data-cancel>${vi ? 'Huỷ' : 'Cancel'}</button>
      <button type="button" class="btn btn-lux" data-save><span>${vi ? 'Lưu ảnh' : 'Save'}</span></button>
    </div></div>`;
  document.body.appendChild(ov);
  const box = ov.querySelector('.crop-frame'), img = ov.querySelector('img'), zr = ov.querySelector('input[type=range]');
  let nw = 0, nh = 0, base = 1, z = 1, x = 0, y = 0, fileBlob = null;
  const fw = () => box.clientWidth, fh = () => box.clientHeight;
  const clamp = () => { const s = base * z, w = nw * s, h = nh * s; x = Math.min(0, Math.max(fw() - w, x)); y = Math.min(0, Math.max(fh() - h, y)); };
  const draw = () => { clamp(); const s = base * z; img.style.width = nw * s + 'px'; img.style.height = nh * s + 'px'; img.style.transform = `translate(${x}px,${y}px)`; };
  const zoomAt = (nz, cx, cy) => { nz = Math.max(1, Math.min(4, nz)); const s0 = base * z, s1 = base * nz; x = cx - (cx - x) * s1 / s0; y = cy - (cy - y) * s1 / s0; z = nz; zr.value = z; draw(); };
  const load = (url, cors) => new Promise((res, rej) => { img.onload = () => { nw = img.naturalWidth; nh = img.naturalHeight; base = Math.max(fw() / nw, fh() / nh); z = 1; zr.value = 1; x = (fw() - nw * base) / 2; y = (fh() - nh * base) / 2; draw(); res(); }; img.onerror = rej; if (cors) img.crossOrigin = 'anonymous'; else img.removeAttribute('crossorigin'); img.src = url; });
  if (src) load(src, /^https?:/.test(src)).catch(() => {});
  // drag with a mouse or a finger; two fingers pinch
  const pts = new Map(); let pinch0 = 0, z0 = 1;
  box.addEventListener('pointerdown', (e) => { box.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = z; } });
  box.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], r = box.getBoundingClientRect(); zoomAt(z0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch0, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); }
    else { x += e.clientX - prev[0]; y += e.clientY - prev[1]; draw(); }
  });
  const up = (e) => pts.delete(e.pointerId); box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  box.addEventListener('wheel', (e) => { e.preventDefault(); const r = box.getBoundingClientRect(); zoomAt(z * Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  zr.addEventListener('input', () => zoomAt(+zr.value, fw() / 2, fh() / 2));
  ov.querySelector('[data-pick]').onclick = () => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.onchange = () => { const f = inp.files[0]; if (!f) return; fileBlob = f; load(URL.createObjectURL(f), false); }; inp.click(); };
  const close = () => ov.remove();
  ov.querySelector('[data-cancel]').onclick = close;
  ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  if (!src) ov.querySelector('[data-pick]').click();
  ov.querySelector('[data-save]').onclick = async () => {
    if (!nw) return;
    const btn = ov.querySelector('[data-save]'); btn.disabled = true; btn.classList.add('is-loading');
    try {
      // paint exactly what the frame shows, at full size
      const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), k = W / fw(), s = base * z;
      g.imageSmoothingQuality = 'high'; g.drawImage(img, x * k, y * k, nw * s * k, nh * s * k);
      const blob = await new Promise((res) => c.toBlob(res, 'image/webp', 0.9));
      if (!blob) throw new Error('canvas');
      frame.contentWindow.postMessage({ type: 'aster:art-busy', key }, '*'); close();
      const path = `${key}-${Date.now()}.webp`;
      const { error } = await sb.storage.from('art').upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000' }); if (error) throw error;
      const { data: old } = await sb.from('chapter_art').select('path').eq('key', key).maybeSingle();
      const { error: e2 } = await sb.from('chapter_art').upsert({ key, path, updated_at: new Date().toISOString() }); if (e2) throw e2;
      if (old?.path && old.path !== path) sb.storage.from('art').remove([old.path]);
      const { data: su } = await sb.storage.from('art').createSignedUrl(path, 60 * 60 * 12);
      frame.contentWindow.postMessage({ type: 'aster:art-set', key, url: su?.signedUrl }, '*');
      toast(vi ? 'Đã đổi ảnh chương cho mọi cuốn sách' : 'Chapter picture changed in every book');
    } catch (e) {
      frame.contentWindow.postMessage({ type: 'aster:art-set', key }, '*'); btn.disabled = false; btn.classList.remove('is-loading');
      fail(e.message === 'canvas' || /tainted|SecurityError/i.test(String(e)) ? new Error(vi ? 'Không đọc được ảnh hiện tại, hãy chọn ảnh khác.' : 'Could not read the current picture, please choose another.') : e);
    }
  };
}

// small fixes laid over every book from the same template
const BOOK_CSS = `
@media (min-width:900px){.lwrap .postcard{right:-230px;bottom:125px}}
.bar .srch{margin:0;width:auto;flex:0 1 400px;height:40px;padding:3px 4px 3px 12px;box-shadow:0 6px 18px #0006}
.bar .srch[hidden]{display:none!important}
.bar:has(.srch:not([hidden])) .rt{flex:0 1 auto}.bar .lang{margin-left:auto}
@media (min-width:768px){.bar .srch{margin-left:6px}}
@media (max-width:767px){.bar .srch{position:absolute;left:110px;right:10px;top:7px;z-index:9}}
.edgeT{position:absolute;top:0;bottom:64px;width:30px;z-index:7;cursor:pointer;-webkit-tap-highlight-color:transparent;display:grid;place-items:center;opacity:0;transition:opacity .25s,background .25s}
.edgeT.l{left:0;background:linear-gradient(90deg,#c9b48c40,transparent)}.edgeT.r{right:14px;background:linear-gradient(270deg,#c9b48c40,transparent)}
.edgeT svg{width:18px;height:18px;color:#8a6d3f}.edgeT.r svg{transform:scaleX(-1)}
.edgeT:hover,.edgeT:active{opacity:1}.edgeT.off{display:none}

/* letter: real paper — warm fibres, soft foxing, aged edges, folds that dip and catch light */
.lwrap .lcontent,.lwrap .flap{background-color:#f3ead7!important;background-image:
 linear-gradient(180deg,transparent calc(33.33% - 22px),rgba(110,80,38,0.025) calc(33.33% - 6px),rgba(92,64,28,0.085) calc(33.33% - .5px),rgba(255,252,244,0.45) calc(33.33% + .6px),rgba(255,252,244,0.125) calc(33.33% + 8px),transparent calc(33.33% + 18px)),
 linear-gradient(180deg,transparent calc(66.67% - 16px),rgba(255,252,244,0.15) calc(66.67% - 6px),rgba(255,252,244,0.425) calc(66.67% - .6px),rgba(92,64,28,0.08) calc(66.67% + .5px),rgba(110,80,38,0.025) calc(66.67% + 8px),transparent calc(66.67% + 24px)),
 linear-gradient(180deg,rgba(255,255,255,0.11),rgba(255,255,255,0.0) 30%,rgba(120,88,45,0.018) 33%,rgba(255,255,255,0.05) 50%,rgba(120,88,45,0.02) 66%,rgba(255,255,255,0.07) 68%,rgba(120,88,45,0.03) 100%),
 radial-gradient(ellipse 75% 70% at 50% 48%,rgba(0,0,0,0) 60%,rgba(140,100,48,.16) 100%),
 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='600'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.008 .012' numOctaves='4' seed='5' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .55 0 0 0 0 .42 0 0 0 0 .22 0 0 0 .16 -.03'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23m%29'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.012 .35' numOctaves='2' seed='9' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .4 0 0 0 0 .25 0 0 0 .07 -.02'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23f%29'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .42 0 0 0 0 .33 0 0 0 0 .2 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23g%29'/%3E%3C/svg%3E")!important;
 background-size:100% 100%,100% 100%,100% 100%,100% 100%,600px 600px,400px 400px,240px 240px!important}
.lwrap .flap{background-image:radial-gradient(ellipse 80% 90% at 50% 50%,rgba(0,0,0,0) 55%,rgba(140,100,48,.18) 100%),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='600'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.008 .012' numOctaves='4' seed='5' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .55 0 0 0 0 .42 0 0 0 0 .22 0 0 0 .16 -.03'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23m%29'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.012 .35' numOctaves='2' seed='9' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .4 0 0 0 0 .25 0 0 0 .07 -.02'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23f%29'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .42 0 0 0 0 .33 0 0 0 0 .2 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23g%29'/%3E%3C/svg%3E")!important;background-size:100% 100%,600px 600px,400px 400px,240px 240px!important;box-shadow:inset 0 0 22px rgba(120,85,40,.12)!important}
.lwrap .lcontent:before,.lwrap .flap:before{border-color:rgba(160,128,80,.28)!important}
.lwrap .lcontent:before{inset:16px!important;border:1px solid rgba(168,132,63,.5)!important;outline:1px solid rgba(168,132,63,.28);outline-offset:4px}
.lwrap .lcontent:after{content:"";position:absolute;inset:8px;pointer-events:none;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='74' height='74' viewBox='0 0 74 74'%3E%3Cg transform='translate(0 0)'%3E%3Cg fill='none' stroke='%23a8843f' stroke-linecap='round'%3E%3Cpath d='M3 70 V16 Q3 3 16 3 H70' stroke-width='1.1'/%3E%3Cpath d='M9 70 V22 Q9 9 22 9 H70' stroke-width='.6' opacity='.7'/%3E%3Cpath d='M16 40 C16 26 22 18 33 16 C42 14.5 47 20 43 25.5 C40 29.5 33.5 27.5 35 23 C36 20 40 20.5 40.5 22.5' stroke-width='.9'/%3E%3Cpath d='M40 16 C26 16 18 22 16 33 C14.5 42 20 47 25.5 43 C29.5 40 27.5 33.5 23 35 C20 36 20.5 40 22.5 40.5' stroke-width='.9'/%3E%3Cpath d='M46 9.5 C52 6 58 6 62 9' stroke-width='.7'/%3E%3Cpath d='M9.5 46 C6 52 6 58 9 62' stroke-width='.7'/%3E%3C/g%3E%3Cpath d='M16 16 l2.6 -1.2 l1.2 -2.6 l1.2 2.6 l2.6 1.2 l-2.6 1.2 l-1.2 2.6 l-1.2 -2.6 Z' fill='%23a8843f' transform='translate(-3 -3)'/%3E%3Ccircle cx='70' cy='3' r='1.3' fill='%23a8843f'/%3E%3Ccircle cx='3' cy='70' r='1.3' fill='%23a8843f'/%3E%3C/g%3E%3C/svg%3E") left top/74px no-repeat,url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='74' height='74' viewBox='0 0 74 74'%3E%3Cg transform='translate(74 0) scale(-1 1)'%3E%3Cg fill='none' stroke='%23a8843f' stroke-linecap='round'%3E%3Cpath d='M3 70 V16 Q3 3 16 3 H70' stroke-width='1.1'/%3E%3Cpath d='M9 70 V22 Q9 9 22 9 H70' stroke-width='.6' opacity='.7'/%3E%3Cpath d='M16 40 C16 26 22 18 33 16 C42 14.5 47 20 43 25.5 C40 29.5 33.5 27.5 35 23 C36 20 40 20.5 40.5 22.5' stroke-width='.9'/%3E%3Cpath d='M40 16 C26 16 18 22 16 33 C14.5 42 20 47 25.5 43 C29.5 40 27.5 33.5 23 35 C20 36 20.5 40 22.5 40.5' stroke-width='.9'/%3E%3Cpath d='M46 9.5 C52 6 58 6 62 9' stroke-width='.7'/%3E%3Cpath d='M9.5 46 C6 52 6 58 9 62' stroke-width='.7'/%3E%3C/g%3E%3Cpath d='M16 16 l2.6 -1.2 l1.2 -2.6 l1.2 2.6 l2.6 1.2 l-2.6 1.2 l-1.2 2.6 l-1.2 -2.6 Z' fill='%23a8843f' transform='translate(-3 -3)'/%3E%3Ccircle cx='70' cy='3' r='1.3' fill='%23a8843f'/%3E%3Ccircle cx='3' cy='70' r='1.3' fill='%23a8843f'/%3E%3C/g%3E%3C/svg%3E") right top/74px no-repeat,url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='74' height='74' viewBox='0 0 74 74'%3E%3Cg transform='translate(0 74) scale(1 -1)'%3E%3Cg fill='none' stroke='%23a8843f' stroke-linecap='round'%3E%3Cpath d='M3 70 V16 Q3 3 16 3 H70' stroke-width='1.1'/%3E%3Cpath d='M9 70 V22 Q9 9 22 9 H70' stroke-width='.6' opacity='.7'/%3E%3Cpath d='M16 40 C16 26 22 18 33 16 C42 14.5 47 20 43 25.5 C40 29.5 33.5 27.5 35 23 C36 20 40 20.5 40.5 22.5' stroke-width='.9'/%3E%3Cpath d='M40 16 C26 16 18 22 16 33 C14.5 42 20 47 25.5 43 C29.5 40 27.5 33.5 23 35 C20 36 20.5 40 22.5 40.5' stroke-width='.9'/%3E%3Cpath d='M46 9.5 C52 6 58 6 62 9' stroke-width='.7'/%3E%3Cpath d='M9.5 46 C6 52 6 58 9 62' stroke-width='.7'/%3E%3C/g%3E%3Cpath d='M16 16 l2.6 -1.2 l1.2 -2.6 l1.2 2.6 l2.6 1.2 l-2.6 1.2 l-1.2 2.6 l-1.2 -2.6 Z' fill='%23a8843f' transform='translate(-3 -3)'/%3E%3Ccircle cx='70' cy='3' r='1.3' fill='%23a8843f'/%3E%3Ccircle cx='3' cy='70' r='1.3' fill='%23a8843f'/%3E%3C/g%3E%3C/svg%3E") left bottom/74px no-repeat,url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='74' height='74' viewBox='0 0 74 74'%3E%3Cg transform='translate(74 74) scale(-1 -1)'%3E%3Cg fill='none' stroke='%23a8843f' stroke-linecap='round'%3E%3Cpath d='M3 70 V16 Q3 3 16 3 H70' stroke-width='1.1'/%3E%3Cpath d='M9 70 V22 Q9 9 22 9 H70' stroke-width='.6' opacity='.7'/%3E%3Cpath d='M16 40 C16 26 22 18 33 16 C42 14.5 47 20 43 25.5 C40 29.5 33.5 27.5 35 23 C36 20 40 20.5 40.5 22.5' stroke-width='.9'/%3E%3Cpath d='M40 16 C26 16 18 22 16 33 C14.5 42 20 47 25.5 43 C29.5 40 27.5 33.5 23 35 C20 36 20.5 40 22.5 40.5' stroke-width='.9'/%3E%3Cpath d='M46 9.5 C52 6 58 6 62 9' stroke-width='.7'/%3E%3Cpath d='M9.5 46 C6 52 6 58 9 62' stroke-width='.7'/%3E%3C/g%3E%3Cpath d='M16 16 l2.6 -1.2 l1.2 -2.6 l1.2 2.6 l2.6 1.2 l-2.6 1.2 l-1.2 2.6 l-1.2 -2.6 Z' fill='%23a8843f' transform='translate(-3 -3)'/%3E%3Ccircle cx='70' cy='3' r='1.3' fill='%23a8843f'/%3E%3Ccircle cx='3' cy='70' r='1.3' fill='%23a8843f'/%3E%3C/g%3E%3C/svg%3E") right bottom/74px no-repeat}
.lwrap .l-title:after{content:"";display:block;width:120px;height:14px;margin:12px 0 4px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='14' viewBox='0 0 120 14'%3E%3Cg stroke='%23a8843f' fill='none' stroke-width='.8'%3E%3Cpath d='M2 7 H46'/%3E%3Cpath d='M74 7 H118'/%3E%3Cpath d='M46 7 C52 1 56 1 60 7 C64 1 68 1 74 7'/%3E%3Cpath d='M46 7 C52 13 56 13 60 7 C64 13 68 13 74 7'/%3E%3C/g%3E%3Ccircle cx='60' cy='7' r='1.6' fill='%23a8843f'/%3E%3C/svg%3E") center/contain no-repeat}
.lwrap .lcontent{padding:58px 52px 38px!important}
.lwrap .lcontent p:not(.l-to):not(.l-sign):not(.l-last){text-align:justify;text-justify:inter-word;hyphens:auto;-webkit-hyphens:auto}
.lwrap .l-to{font:42px/1.15 var(--hand)!important;font-style:normal!important;color:var(--navy)!important;margin-bottom:6px!important}
.lwrap .l-to>span{font:inherit;vertical-align:baseline}
.lwrap .l-last{font:37px/1.25 var(--hand)!important;margin-top:8px}
.lwrap .cta{position:relative;overflow:hidden;border-radius:2px;transition:transform .35s cubic-bezier(.3,.7,.3,1),box-shadow .35s,background .35s,letter-spacing .35s!important;box-shadow:0 6px 16px rgba(19,28,48,.25)}
.lwrap .cta:before{content:"";position:absolute;top:0;bottom:0;left:-60%;width:40%;transform:skewX(-20deg);background:linear-gradient(90deg,transparent,rgba(255,236,200,.35),transparent);animation:ctaSheen 3.6s ease-in-out infinite}
@keyframes ctaSheen{0%,60%{left:-60%}90%,100%{left:130%}}
.lwrap .cta:hover{transform:translateY(-2px);background:#22314f!important;box-shadow:0 10px 24px rgba(19,28,48,.35),0 0 0 1px rgba(201,169,110,.6) inset;letter-spacing:.24em}
.lwrap .cta:active{transform:translateY(0) scale(.97);box-shadow:0 3px 8px rgba(19,28,48,.3)}
.lwrap .cta:after{content:"";position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:rgba(255,226,170,.55);opacity:0;pointer-events:none}
.lwrap .cta.go{background:#2b3c5e!important;box-shadow:0 0 0 1px #c9a96e inset,0 0 26px rgba(201,169,110,.55)}
.lwrap .cta.go:after{animation:ctaRing .7s ease-out forwards}
@keyframes ctaRing{0%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(28)}}
@media (max-width:560px){.lwrap .l-to{font-size:36px!important}.lwrap .l-last{font-size:32px!important}.lwrap .lcontent{padding:48px 34px 30px!important}.lwrap .lcontent:after{inset:6px;background-size:56px,56px,56px,56px}}
/* before the letter is opened, no line of it peeks over the fold */
.letter:not(.o1):not(.o2) .lcontent>*{visibility:hidden}
/* wax seal: deep burgundy, pressed monogram */
.lwrap .seal{width:86px!important;height:84px!important;margin-left:-43px!important;bottom:-40px!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;border-radius:50%!important;animation:none!important;
 filter:drop-shadow(0 6px 7px rgba(45,4,12,.45)) drop-shadow(0 1px 1px rgba(0,0,0,.35));transition:transform .4s cubic-bezier(.3,.7,.3,1),filter .4s}
.lwrap .seal:hover{transform:translateY(-2px) rotate(-4deg) scale(1.04);filter:drop-shadow(0 10px 12px rgba(45,4,12,.45)) drop-shadow(0 1px 1px rgba(0,0,0,.35))}
.lwrap .seal img,.lwrap .seal svg{width:100%!important;height:100%!important;display:block;object-fit:contain;pointer-events:none}
/* handwriting (Whitegone) about a third larger everywhere, ruled lines kept in step */
.ft .to{font-size:35px!important}
.l-sign{font-size:38px!important}
.postcard .pcw{font-size:25px!important;line-height:1.3!important}
.note .nb p{font-size:34px!important;line-height:50px!important}
.note{background-image:repeating-linear-gradient(180deg,transparent 0 49px,#b7c4d655 49px 50px)!important;background-position:0 6px!important}
.ena p{--lh:50px!important;font-size:33px!important}
@media (max-width:979px){.note .nb p{font-size:31px!important;line-height:46px!important}.note{background-image:repeating-linear-gradient(180deg,transparent 0 45px,#b7c4d655 45px 46px)!important;background-position:0 12px!important}.ena p{--lh:46px!important;font-size:29px!important}.ft .to{font-size:31px!important}}
/* contents: a round picture per chapter */
.toc .ti.ah-pic{width:52px;height:52px;border-radius:50%;overflow:hidden;opacity:1;padding:2px;background:linear-gradient(135deg,#e8cf97,#a8843f);box-shadow:0 3px 10px rgba(60,40,10,.22);transition:transform .3s,box-shadow .3s}
.toc .ti.ah-pic img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;border:2px solid #fbf6ea}
.toc button:hover .ti.ah-pic{transform:scale(1.08);box-shadow:0 6px 16px rgba(60,40,10,.3)}
@media (max-width:979px){.toc .ti.ah-pic{width:44px;height:44px}}
/* keeper: chapter pictures can be swapped with one click */
.ah-keeper .opener .theme{cursor:pointer;transition:box-shadow .3s,transform .3s}
.ah-keeper .opener .theme:hover{box-shadow:0 0 0 2px #c9a96e,0 10px 26px rgba(40,30,10,.25);transform:translateY(-2px)}
.ah-tip{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);z-index:3;padding:7px 14px;border-radius:999px;background:rgba(19,28,48,.88);color:#f6dfb0;font:500 13px/1 var(--sc),serif;letter-spacing:.08em;white-space:nowrap;opacity:0;transition:opacity .3s;pointer-events:none}
.ah-keeper .opener .theme:hover .ah-tip,.opener .theme.ah-busy .ah-tip{opacity:1}
.opener .theme.ah-busy img{opacity:.5;transition:opacity .3s}
/* flip cards: no 'turn back' label; opening another card turns the last one back */
.fcb .fct{display:none!important}.fcb{padding-bottom:16px!important}
@media (max-width:979px){.edgeT{width:20px;opacity:.5}.edgeT.r{right:0}}
`;
const BOOK_JS = `(function(){
  var bar=document.querySelector('.bar'),sr=document.getElementById('srch'),lang=bar&&bar.querySelector('.lang');
  if(bar&&sr){bar.insertBefore(sr,lang||null);}
  document.addEventListener('click',function(e){var c=e.target.closest&&e.target.closest('.fc');if(!c)return;document.querySelectorAll('.fc.on').forEach(function(x){if(x!==c){x.classList.remove('on');x.setAttribute('aria-pressed','false');}});},true);
  var se=document.getElementById('seal');if(se){var o='';try{o=parent.location.origin;}catch(e){}se.innerHTML='<img src="'+o+'/assets/seal.webp" alt="" draggable="false">';}
  var ct=document.getElementById('cta');if(ct)ct.addEventListener('click',function(){ct.classList.remove('go');void ct.offsetWidth;ct.classList.add('go');},true);
  (function(){
    var art=window.__ahArt||{},keyOf={};
    document.querySelectorAll('.chap[data-i]').forEach(function(c){keyOf[c.dataset.i]=c.dataset.key||('i'+c.dataset.i);});
    var own={};document.querySelectorAll('.chap[data-i] .opener .theme img').forEach(function(im){own[im.closest('.chap').dataset.i]=im.getAttribute('src');});
    function apply(){document.querySelectorAll('.opener[data-i] .theme img').forEach(function(im){var k=keyOf[im.closest('.opener').dataset.i];if(k&&art[k]&&im.getAttribute('src')!==art[k]){im.src=art[k];im.parentNode.style.display='';}});
      /* the contents list shows each chapter's picture in place of its icon */
      document.querySelectorAll('.toc button[data-go] .ti').forEach(function(ti){var i=ti.closest('button').dataset.go,src=art[keyOf[i]]||own[i];if(!src)return;var im=ti.querySelector('img');if(im&&im.getAttribute('src')===src)return;ti.innerHTML='';im=document.createElement('img');im.alt='';im.src=src;ti.appendChild(im);ti.classList.add('ah-pic');});}
    apply();new MutationObserver(apply).observe(document.body,{childList:true,subtree:true});
    window.addEventListener('message',function(e){var m=e.data||{};
      if(m.type==='aster:art-busy')document.querySelectorAll('.opener .theme').forEach(function(t){if(keyOf[t.closest('.opener').dataset.i]===m.key)t.classList.add('ah-busy');});
      if(m.type==='aster:art-set'){if(m.url)art[m.key]=m.url;document.querySelectorAll('.ah-busy').forEach(function(t){t.classList.remove('ah-busy');});apply();}});
    if(!window.__ahAdmin)return;
    document.body.classList.add('ah-keeper');
    function tips(){document.querySelectorAll('.opener .theme').forEach(function(t){if(!t.querySelector('.ah-tip')){var sp=document.createElement('span');sp.className='ah-tip';sp.textContent=window.__ahVi?'Đổi ảnh chương này':'Change this chapter picture';t.appendChild(sp);}});}
    tips();new MutationObserver(tips).observe(document.body,{childList:true,subtree:true});
    document.addEventListener('click',function(e){if(e.button!==0)return;var t=e.target.closest&&e.target.closest('.opener .theme');if(!t)return;e.preventDefault();e.stopPropagation();var k=keyOf[t.closest('.opener').dataset.i];var im=t.querySelector('img');if(k)parent.postMessage({type:'aster:art',key:k,src:im?im.getAttribute('src'):''},'*');},true);
  })();
  if(window.__ahAuto){setTimeout(function(){var sc=document.getElementById('scene-cover'),cb=document.querySelector('.cbook');if(cb&&sc&&!sc.classList.contains('off')&&!sc.hidden&&getComputedStyle(sc).display!=='none')cb.click();},350);}
  var bk=document.querySelector('.book'),cp=document.getElementById('cPrev'),cn=document.getElementById('cNext');
  if(!bk||!cp||!cn)return;
  function mk(side,btn){var d=document.createElement('div');d.className='edgeT '+side;d.setAttribute('role','button');d.setAttribute('aria-label',btn.getAttribute('aria-label'));
    d.innerHTML='<svg viewBox="0 0 24 24"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    d.addEventListener('click',function(e){e.stopPropagation();btn.click();});bk.appendChild(d);return d;}
  var l=mk('l',cp),r=mk('r',cn);
  setInterval(function(){l.classList.toggle('off',cp.classList.contains('off'));r.classList.toggle('off',cn.classList.contains('off'));},400);
})();`;

let root = null, current = null, bookmarks = [], iframe = null, floatBtn = null;

export function closeReader() { if (root) { root.remove(); root = null; current = null; } document.body.classList.remove('reading'); }

const BLOCKS = 'p,li,blockquote,h1,h2,h3,h4,h5,h6,figcaption,dd,dt,td,th,pre,summary';
const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();

export async function openReader(id) {
  if (!id) { location.hash = '#/archive'; return; }
  let { data: r, error } = await sb.from('reports').select('*').eq('id', id).maybeSingle();
  if (error || !r) { fail(error || new Error('not found')); location.hash = '#/home'; return; }
  // prefer the version in the current language when the same book exists in both
  if (r.lang !== getLang()) {
    let q = sb.from('reports').select('id').eq('kind', r.kind).eq('owner_id', r.owner_id).eq('lang', getLang());
    q = r.partner_id ? q.eq('partner_id', r.partner_id) : q.is('partner_id', null);
    const { data: alt } = await q.limit(1);
    if (alt && alt[0]) { location.replace('#/read/' + alt[0].id); return; }
  }
  closeReader(); current = r;
  const title = r.title || (r.kind === 'archive' ? `${t('archiveOf')} ${nameOf(person(r.owner_id))}` : `${nameOf(person(r.owner_id))} & ${nameOf(person(r.partner_id))}`);
  root = document.createElement('div'); root.className = 'reader' + (sessionStorage.getItem('ah_arrive') ? ' arrive' : ''); sessionStorage.removeItem('ah_arrive');
  root.innerHTML = `
    <div class="reader-bar">
      <button class="btn btn-sm" id="rBack">${I.icon.back} <span>${t('back')}</span></button>
      <div class="title">${esc(title)}</div>
      <div class="tools">
        <button class="btn btn-icon" id="rPlain" title="${t('downloadPlain')}" aria-label="${t('downloadPlain')}">${I.icon.download}</button>
        <button class="btn btn-icon ribbon-btn" id="rBm" title="${t('bookmarks')}" aria-label="${t('bookmarks')}">${I.icon.ribbon}<span class="count" hidden>0</span></button>
      </div>
    </div>
    <div class="reader-body"><div class="loading">${t('readerLoading')}</div><iframe title="${esc(title)}"></iframe>
      <div class="page-turn"><div class="leaf"></div></div></div>`;
  document.body.appendChild(root); document.body.classList.add('reading'); // the page underneath rests while a book is open
  setTimeout(() => root?.querySelector('.page-turn')?.remove(), 1300);
  root.querySelector('#rBack').addEventListener('click', () => { if (history.length > 1) history.back(); else location.hash = r.kind === 'archive' ? '#/home' : '#/connections'; });
  root.querySelector('#rBm').addEventListener('click', toggleBookmarks);
  root.querySelector('#rPlain').addEventListener('click', () => downloadPlain(title));

  iframe = root.querySelector('iframe');
  try {
    if (!r.storage_path) throw new Error(getLang() === 'vi' ? 'Sách này chưa có file. Hãy tải lại file trong Keeper’s Desk.' : 'This book has no file yet. Please upload it again in the Keeper’s Desk.');
    let html = bookCache.get(r.id);
    if (!html) { const { data: blob, error: e2 } = await sb.storage.from('reports').download(r.storage_path); if (e2) throw e2; html = await blob.text(); bookCache.set(r.id, html); }
    // books keep their own place; remember which key, and clear it when the reader asked to start over
    const bid = (html.match(/const BID='([^']+)'/) || [])[1];
    if (bid) {
      try { localStorage.setItem('ah_bid_' + r.id, bid); if (sessionStorage.getItem('ah_start') === r.id) { localStorage.removeItem('aster2:' + bid + ':ch'); localStorage.removeItem('aster2:' + bid + ':read'); } } catch (e) {}
    }
    sessionStorage.removeItem('ah_start');
    // arriving from the Archive cover: skip the book's own cover and go straight into its opening
    // the site already shows its own cover, so the book never waits on a "tap the cover" screen
    sessionStorage.removeItem('ah_auto');
    html = html.replace('</head>', '<style>#scene-cover .chint{display:none!important}</style><script>window.__ahAuto=1<\/script></head>');
    // chapter pictures chosen by the keeper replace the book's own, in every Archive
    if (r.kind === 'archive') {
      const art = await loadChapterArt();
      html = html.replace('</head>', `<script>window.__ahArt=${JSON.stringify(art).replace(/</g, '\\u003c')};window.__ahAdmin=${isAdmin() ? 1 : 0};window.__ahVi=${getLang() === 'vi' ? 1 : 0}<\/script></head>`);
    }
    // the postcard lands beside the letter's lower corner, not underneath it
    html = html.replace('</head>', `<style>${BOOK_CSS}</style></head>`).replace(/<\/body>(?![\s\S]*<\/body>)/, `<script>${BOOK_JS}<\/script></body>`);
    iframe.addEventListener('load', onFrameLoad, { once: true });
    iframe.srcdoc = html;
  } catch (e) { fail(e); root.querySelector('.loading').textContent = t('error'); }
  await loadBookmarks();
}

async function loadBookmarks() {
  const { data } = await sb.from('bookmarks').select('id,quote,created_at').eq('report_id', current.id).eq('user_id', state.me.id).order('created_at');
  bookmarks = data || [];
  const c = root?.querySelector('.count'); if (c) { c.hidden = !bookmarks.length; c.textContent = bookmarks.length; }
  root?.querySelector('#rBm') && (root.querySelector('#rBm').firstElementChild.outerHTML = bookmarks.length ? I.icon.ribbonFill : I.icon.ribbon);
}

function onFrameLoad() {
  const doc = iframe.contentDocument; if (!doc) return;
  iframe.classList.add('ready'); window.dispatchEvent(new Event('aster:reader-ready')); root.querySelector('.loading')?.remove();
  const st = doc.createElement('style');
  st.textContent = `.ah-marked{box-shadow:inset 3px 0 0 #c9a46c !important;background-image:linear-gradient(90deg,rgba(216,191,148,.16),rgba(216,191,148,0) 70%) !important}
  .ah-flash{animation:ahflash 2.6s ease-out !important}
  @keyframes ahflash{0%{background-color:rgba(216,191,148,.6);box-shadow:0 0 0 6px rgba(216,191,148,.35)}100%{background-color:transparent;box-shadow:inset 3px 0 0 #c9a46c}}`;
  doc.head?.appendChild(st);
  // plain reports with no background of their own get a parchment page instead of the dark frame
  const bg = doc.defaultView.getComputedStyle(doc.body).backgroundColor, hbg = doc.defaultView.getComputedStyle(doc.documentElement).backgroundColor;
  if (/rgba\(0, 0, 0, 0\)|transparent/.test(bg) && /rgba\(0, 0, 0, 0\)|transparent/.test(hbg)) { doc.documentElement.style.background = '#f3ead8'; doc.body.style.color = doc.body.style.color || '#2e2318'; }
  paintMarks();
  const onSelect = () => setTimeout(() => showFloat(doc), 10);
  doc.addEventListener('mouseup', onSelect);
  doc.addEventListener('touchend', onSelect);
  doc.addEventListener('scroll', hideFloat, true);
  doc.addEventListener('mousedown', (e) => { if (!e.target.closest?.('.ah-float')) hideFloat(); });
}

function blockOf(node) {
  let el = node.nodeType === 3 ? node.parentElement : node;
  const b = el?.closest(BLOCKS);
  if (b) return b;
  while (el && el.parentElement && getComputedStyle(el).display.startsWith('inline')) el = el.parentElement;
  return el;
}

function findBlock(doc, quote) {
  const q = norm(quote).slice(0, 160);
  for (const el of doc.querySelectorAll(BLOCKS)) if (norm(el.innerText || el.textContent).startsWith(q)) return el;
  for (const el of doc.querySelectorAll(BLOCKS)) if (norm(el.textContent).includes(q.slice(0, 60))) return el;
  return null;
}

function paintMarks() {
  const doc = iframe?.contentDocument; if (!doc) return;
  doc.querySelectorAll('.ah-marked').forEach(e => e.classList.remove('ah-marked'));
  bookmarks.forEach(b => findBlock(doc, b.quote)?.classList.add('ah-marked'));
}

function showFloat(doc) {
  const sel = doc.getSelection();
  if (!sel || sel.isCollapsed || norm(sel.toString()).length < 3) return hideFloat();
  const range = sel.getRangeAt(0); const rect = range.getBoundingClientRect(); const fr = iframe.getBoundingClientRect();
  const block = blockOf(range.startContainer); if (!block) return;
  hideFloat();
  floatBtn = document.createElement('button');
  floatBtn.className = 'mark-btn'; floatBtn.style.cssText = `position:fixed;z-index:50;left:${Math.max(10, fr.left + rect.left + rect.width / 2 - 90)}px;top:${Math.max(70, fr.top + rect.top - 48)}px`;
  floatBtn.innerHTML = `${I.icon.ribbon} ${t('markPassage')}`;
  floatBtn.addEventListener('mousedown', (e) => e.preventDefault());
  floatBtn.addEventListener('click', async () => {
    const quote = norm(block.innerText || block.textContent).slice(0, 2000);
    hideFloat(); sel.removeAllRanges();
    if (bookmarks.some(b => norm(b.quote) === quote)) return toast(t('marked'));
    const { error } = await sb.from('bookmarks').insert({ report_id: current.id, quote });
    if (error) return fail(error);
    block.classList.add('ah-marked'); toast(t('marked')); await loadBookmarks();
    if (root.querySelector('.bm-pop')) renderPop();
  });
  document.body.appendChild(floatBtn);
}
function hideFloat() { floatBtn?.remove(); floatBtn = null; }

function toggleBookmarks() {
  const ex = root.querySelector('.bm-pop'); if (ex) return ex.remove();
  renderPop();
}
function renderPop() {
  root.querySelector('.bm-pop')?.remove();
  const pop = document.createElement('div'); pop.className = 'card bm-pop';
  pop.innerHTML = `<header>${I.icon.ribbonFill}<h3>${t('bookmarks')}</h3><button class="btn btn-icon" style="width:32px;height:32px" aria-label="${t('close')}">${I.icon.close}</button></header>
    <div class="list">${bookmarks.length ? bookmarks.map(b => `<div class="bm-item" data-id="${b.id}"><div class="q">${esc(b.quote)}</div><button class="x" title="${t('unmark')}" aria-label="${t('unmark')}">${I.icon.trash}</button></div>`).join('') : `<div class="bm-empty">${t('noBookmarks')}</div>`}</div>`;
  root.appendChild(pop);
  pop.querySelector('header button').addEventListener('click', () => pop.remove());
  pop.querySelectorAll('.bm-item').forEach(it => {
    const b = bookmarks.find(x => x.id === it.dataset.id);
    it.addEventListener('click', (e) => {
      if (e.target.closest('.x')) return;
      goTo(b.quote);
    });
    it.querySelector('.x').addEventListener('click', async () => {
      await sb.from('bookmarks').delete().eq('id', b.id);
      await loadBookmarks(); paintMarks(); renderPop();
    });
  });
}

function goTo(quote) {
  const doc = iframe.contentDocument; const el = doc && findBlock(doc, quote);
  if (!el) return;
  // let a paged book bring the right spread forward first (hook for the HTML books)
  const ev = new CustomEvent('aster:goto', { detail: { element: el, text: quote }, bubbles: true });
  el.dispatchEvent(ev);
  iframe.contentWindow.postMessage({ type: 'aster:goto', text: quote.slice(0, 200) }, '*');
  setTimeout(() => {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('ah-flash'); void el.offsetWidth; el.classList.add('ah-flash');
    setTimeout(() => el.classList.remove('ah-flash'), 2700);
  }, 250);
}

function downloadPlain(title) {
  const doc = iframe?.contentDocument; if (!doc) return;
  const out = [];
  const walk = (el) => {
    for (const n of el.children) {
      const tag = n.tagName.toLowerCase();
      if (['script', 'style', 'noscript', 'svg', 'button', 'canvas'].includes(tag)) continue;
      const cs = doc.defaultView.getComputedStyle(n);
      if (/^h[1-6]$/.test(tag)) { const lvl = +tag[1]; const txt = norm(n.textContent); if (txt) out.push('', '#'.repeat(lvl) + ' ' + txt, ''); continue; }
      if (tag === 'li') { const txt = norm(n.textContent); if (txt) out.push('  • ' + txt); continue; }
      if (['p', 'blockquote', 'figcaption', 'dd', 'dt'].includes(tag)) { const txt = norm(n.textContent); if (txt) out.push((tag === 'blockquote' ? '> ' : '') + txt, ''); continue; }
      if (n.children.length) walk(n); else { const txt = norm(n.textContent); if (txt && cs.display !== 'inline') out.push(txt, ''); }
    }
  };
  walk(doc.body);
  const text = `${title}\n${'='.repeat(Math.min(60, title.length))}\nAster & Hour — ${new Date().toLocaleDateString()}\n\n` + out.join('\n').replace(/\n{3,}/g, '\n\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  a.download = (title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\- ]+/g, '').trim() || 'Aster Hour report') + '.txt';
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
