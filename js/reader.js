// Reader: opens a report's HTML book inside the site, adds passage bookmarks and a plain-text copy.
import { sb, bookCache } from './sb.js';
import { t, getLang } from './i18n.js';
import * as I from './icons.js';
import { esc, toast, fail } from './ui.js';
import { state, person, nameOf } from './app.js';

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
 linear-gradient(180deg,transparent calc(33.33% - 22px),rgba(110,80,38,.05) calc(33.33% - 6px),rgba(92,64,28,.17) calc(33.33% - .5px),rgba(255,252,244,.9) calc(33.33% + .6px),rgba(255,252,244,.25) calc(33.33% + 8px),transparent calc(33.33% + 18px)),
 linear-gradient(180deg,transparent calc(66.67% - 16px),rgba(255,252,244,.3) calc(66.67% - 6px),rgba(255,252,244,.85) calc(66.67% - .6px),rgba(92,64,28,.16) calc(66.67% + .5px),rgba(110,80,38,.05) calc(66.67% + 8px),transparent calc(66.67% + 24px)),
 linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,0) 30%,rgba(120,88,45,.035) 33%,rgba(255,255,255,.1) 50%,rgba(120,88,45,.04) 66%,rgba(255,255,255,.14) 68%,rgba(120,88,45,.06) 100%),
 radial-gradient(ellipse 75% 70% at 50% 48%,rgba(0,0,0,0) 60%,rgba(140,100,48,.16) 100%),
 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='600'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.008 .012' numOctaves='4' seed='5' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .55 0 0 0 0 .42 0 0 0 0 .22 0 0 0 .16 -.03'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23m%29'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.012 .35' numOctaves='2' seed='9' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .4 0 0 0 0 .25 0 0 0 .07 -.02'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23f%29'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .42 0 0 0 0 .33 0 0 0 0 .2 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23g%29'/%3E%3C/svg%3E")!important;
 background-size:100% 100%,100% 100%,100% 100%,100% 100%,600px 600px,400px 400px,240px 240px!important}
.lwrap .flap{background-image:radial-gradient(ellipse 80% 90% at 50% 50%,rgba(0,0,0,0) 55%,rgba(140,100,48,.18) 100%),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='600'%3E%3Cfilter id='m'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.008 .012' numOctaves='4' seed='5' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .55 0 0 0 0 .42 0 0 0 0 .22 0 0 0 .16 -.03'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23m%29'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.012 .35' numOctaves='2' seed='9' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .4 0 0 0 0 .25 0 0 0 .07 -.02'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23f%29'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .42 0 0 0 0 .33 0 0 0 0 .2 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url%28%23g%29'/%3E%3C/svg%3E")!important;background-size:100% 100%,600px 600px,400px 400px,240px 240px!important;box-shadow:inset 0 0 22px rgba(120,85,40,.12)!important}
.lwrap .lcontent:before,.lwrap .flap:before{border-color:rgba(160,128,80,.28)!important}
/* before the letter is opened, no line of it peeks over the fold */
.letter:not(.o1):not(.o2) .lcontent>*{visibility:hidden}
/* wax seal: deep burgundy, pressed monogram */
.lwrap .seal{width:80px!important;height:80px!important;margin-left:-40px!important;bottom:-36px!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;border-radius:50%!important;animation:none!important;
 filter:drop-shadow(0 6px 7px rgba(45,4,12,.45)) drop-shadow(0 1px 1px rgba(0,0,0,.35));transition:transform .4s cubic-bezier(.3,.7,.3,1),filter .4s}
.lwrap .seal:hover{transform:translateY(-2px) rotate(-4deg) scale(1.04);filter:drop-shadow(0 10px 12px rgba(45,4,12,.45)) drop-shadow(0 1px 1px rgba(0,0,0,.35))}
.lwrap .seal svg{width:100%!important;height:100%!important;display:block}
/* flip cards: no 'turn back' label; opening another card turns the last one back */
.fcb .fct{display:none!important}.fcb{padding-bottom:16px!important}
@media (max-width:979px){.edgeT{width:20px;opacity:.5}.edgeT.r{right:0}}
`;
const BOOK_JS = `(function(){
  var bar=document.querySelector('.bar'),sr=document.getElementById('srch'),lang=bar&&bar.querySelector('.lang');
  if(bar&&sr){bar.insertBefore(sr,lang||null);}
  document.addEventListener('click',function(e){var c=e.target.closest&&e.target.closest('.fc');if(!c)return;document.querySelectorAll('.fc.on').forEach(function(x){if(x!==c){x.classList.remove('on');x.setAttribute('aria-pressed','false');}});},true);
  var se=document.getElementById('seal');if(se)se.innerHTML='<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><radialGradient id="ahWx" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#8f2234"/><stop offset=".5" stop-color="#6b1324"/><stop offset="1" stop-color="#3c0611"/></radialGradient><radialGradient id="ahFld" cx="45%" cy="40%" r="65%"><stop offset="0" stop-color="#6e1626"/><stop offset="1" stop-color="#4d0b18"/></radialGradient><filter id="ahUp" x="-30%" y="-30%" width="160%" height="160%"><feOffset in="SourceAlpha" dx="1" dy="1.2" result="a"/><feFlood flood-color="#22020a" flood-opacity=".9"/><feComposite in2="a" operator="in" result="s"/><feOffset in="SourceAlpha" dx="-.8" dy="-.9" result="b"/><feFlood flood-color="#e58a96" flood-opacity=".55"/><feComposite in2="b" operator="in" result="h"/><feMerge><feMergeNode in="s"/><feMergeNode in="h"/><feMergeNode in="SourceGraphic"/></feMerge></filter><filter id="ahIn" x="-10%" y="-10%" width="120%" height="120%"><feOffset in="SourceAlpha" dx="-1.2" dy="-1.4" result="a"/><feComposite in="SourceAlpha" in2="a" operator="out" result="e"/><feFlood flood-color="#1c0108" flood-opacity=".8"/><feComposite in2="e" operator="in" result="s"/><feGaussianBlur in="s" stdDeviation=".8" result="sb"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="sb"/></feMerge></filter><filter id="ahSoft"><feGaussianBlur stdDeviation="3"/></filter></defs><path d="M117.1 64.5 Q117.1 69.0 116.5 73.6 Q115.9 78.1 113.5 82.1 Q111.2 86.1 108.6 89.8 Q106.1 93.5 103.0 96.7 Q99.8 99.8 96.0 102.0 Q92.1 104.2 88.5 106.5 Q84.8 108.7 80.8 110.3 Q76.9 111.9 72.7 113.0 Q68.6 114.2 64.3 114.0 Q60.0 113.7 55.7 114.0 Q51.4 114.2 47.2 113.4 Q42.9 112.5 38.4 111.9 Q33.8 111.3 29.9 109.1 Q25.9 106.9 22.9 103.5 Q19.8 100.2 16.2 97.3 Q12.5 94.5 10.3 90.5 Q8.1 86.4 7.1 82.0 Q6.0 77.5 5.4 73.1 Q4.8 68.7 5.4 64.4 Q5.9 60.0 6.6 55.8 Q7.4 51.7 7.9 47.4 Q8.4 43.2 10.4 39.5 Q12.3 35.7 14.2 31.9 Q16.0 28.0 18.5 24.5 Q20.9 20.9 24.1 17.9 Q27.3 15.0 30.6 12.0 Q34.0 9.0 38.1 7.1 Q42.2 5.2 46.5 3.7 Q50.8 2.2 55.4 2.4 Q60.0 2.6 64.5 3.1 Q68.9 3.7 73.1 5.3 Q77.3 6.9 81.2 8.7 Q85.2 10.6 88.6 13.3 Q92.0 16.0 95.0 19.0 Q98.0 22.0 101.4 24.7 Q104.8 27.4 107.3 31.0 Q109.8 34.6 111.7 38.6 Q113.6 42.6 114.9 46.9 Q116.2 51.1 116.6 55.6 Q117.1 60.0 117.1 64.5Z" fill="url(#ahWx)"/><path d="M111.4 64.1 Q111.4 68.1 110.8 72.2 Q110.3 76.3 108.2 79.9 Q106.1 83.5 103.8 86.8 Q101.5 90.1 98.7 93.0 Q95.9 95.9 92.4 97.8 Q88.9 99.8 85.6 101.8 Q82.3 103.8 78.8 105.3 Q75.2 106.7 71.4 107.7 Q67.7 108.8 63.9 108.6 Q60.0 108.4 56.1 108.6 Q52.3 108.8 48.5 108.0 Q44.6 107.3 40.6 106.7 Q36.5 106.2 32.9 104.2 Q29.3 102.2 26.6 99.2 Q23.9 96.1 20.6 93.6 Q17.2 91.1 15.3 87.4 Q13.3 83.8 12.4 79.8 Q11.4 75.8 10.9 71.8 Q10.4 67.9 10.8 63.9 Q11.3 60.0 12.0 56.2 Q12.6 52.5 13.1 48.7 Q13.6 44.9 15.3 41.5 Q17.1 38.1 18.8 34.7 Q20.4 31.2 22.6 28.0 Q24.8 24.8 27.7 22.2 Q30.6 19.5 33.6 16.8 Q36.6 14.1 40.3 12.4 Q44.0 10.7 47.9 9.3 Q51.8 8.0 55.9 8.2 Q60.0 8.3 64.0 8.8 Q68.0 9.3 71.8 10.8 Q75.5 12.2 79.1 13.9 Q82.6 15.6 85.7 18.0 Q88.8 20.4 91.5 23.1 Q94.2 25.8 97.3 28.2 Q100.4 30.7 102.6 33.9 Q104.8 37.2 106.5 40.7 Q108.2 44.3 109.4 48.2 Q110.5 52.0 110.9 56.0 Q111.3 60.0 111.4 64.1Z" fill="none" stroke="#a83446" stroke-opacity=".35" stroke-width="1.4" filter="url(#ahSoft)"/><path d="M117.1 64.5 Q117.1 69.0 116.5 73.6 Q115.9 78.1 113.5 82.1 Q111.2 86.1 108.6 89.8 Q106.1 93.5 103.0 96.7 Q99.8 99.8 96.0 102.0 Q92.1 104.2 88.5 106.5 Q84.8 108.7 80.8 110.3 Q76.9 111.9 72.7 113.0 Q68.6 114.2 64.3 114.0 Q60.0 113.7 55.7 114.0 Q51.4 114.2 47.2 113.4 Q42.9 112.5 38.4 111.9 Q33.8 111.3 29.9 109.1 Q25.9 106.9 22.9 103.5 Q19.8 100.2 16.2 97.3 Q12.5 94.5 10.3 90.5 Q8.1 86.4 7.1 82.0 Q6.0 77.5 5.4 73.1 Q4.8 68.7 5.4 64.4 Q5.9 60.0 6.6 55.8 Q7.4 51.7 7.9 47.4 Q8.4 43.2 10.4 39.5 Q12.3 35.7 14.2 31.9 Q16.0 28.0 18.5 24.5 Q20.9 20.9 24.1 17.9 Q27.3 15.0 30.6 12.0 Q34.0 9.0 38.1 7.1 Q42.2 5.2 46.5 3.7 Q50.8 2.2 55.4 2.4 Q60.0 2.6 64.5 3.1 Q68.9 3.7 73.1 5.3 Q77.3 6.9 81.2 8.7 Q85.2 10.6 88.6 13.3 Q92.0 16.0 95.0 19.0 Q98.0 22.0 101.4 24.7 Q104.8 27.4 107.3 31.0 Q109.8 34.6 111.7 38.6 Q113.6 42.6 114.9 46.9 Q116.2 51.1 116.6 55.6 Q117.1 60.0 117.1 64.5Z" fill="none" stroke="#2a030b" stroke-opacity=".5" stroke-width="1.2"/><circle cx="60" cy="60" r="41" fill="url(#ahFld)" filter="url(#ahIn)"/><circle cx="60" cy="60" r="42.5" fill="none" stroke="#7d1a2b" stroke-width="2.6" filter="url(#ahUp)"/><circle cx="60" cy="60" r="36.5" fill="none" stroke="#741627" stroke-width="1.1" filter="url(#ahUp)"/><g fill="#7a1828" filter="url(#ahUp)"><g transform="translate(45 79) rotate(-26) scale(-.85 .85)"><path d="M0 0C6-8 10-18 9-30" fill="none" stroke="#7a1828" stroke-width="1.6" stroke-linecap="round"/><path d="M0 0C3-5 9-8 15-7C11-3 6 0 0 0Z" transform="translate(3 -9) rotate(-20)"/><path d="M0 0C3-5 9-8 15-7C11-3 6 0 0 0Z" transform="translate(7 -17) rotate(-55) scale(.9)"/><path d="M0 0C3-5 9-8 15-7C11-3 6 0 0 0Z" transform="translate(6 -20) rotate(200) scale(.8)"/><path d="M0 0C3-5 9-8 15-7C11-3 6 0 0 0Z" transform="translate(9 -29) rotate(-80) scale(.75)"/></g><g transform="translate(75 79) rotate(26) scale(.85 .85)"><path d="M0 0C6-8 10-18 9-30" fill="none" stroke="#7a1828" stroke-width="1.6" stroke-linecap="round"/><path d="M0 0C3-5 9-8 15-7C11-3 6 0 0 0Z" transform="translate(3 -9) rotate(-20)"/><path d="M0 0C3-5 9-8 15-7C11-3 6 0 0 0Z" transform="translate(7 -17) rotate(-55) scale(.9)"/><path d="M0 0C3-5 9-8 15-7C11-3 6 0 0 0Z" transform="translate(6 -20) rotate(200) scale(.8)"/><path d="M0 0C3-5 9-8 15-7C11-3 6 0 0 0Z" transform="translate(9 -29) rotate(-80) scale(.75)"/></g><text x="60" y="63" text-anchor="middle" dominant-baseline="central" font-size="60" style="font-family:var(--ny),Georgia,serif" fill="#80192b">A</text></g><ellipse cx="44" cy="36" rx="20" ry="11" fill="#ffd6dc" opacity=".16" filter="url(#ahSoft)" transform="rotate(-30 44 36)"/></svg>';
  if(window.__ahAuto){var cb=document.querySelector('.cbook');if(cb)setTimeout(function(){cb.click();},350);}
  var bk=document.querySelector('.book'),cp=document.getElementById('cPrev'),cn=document.getElementById('cNext');
  if(!bk||!cp||!cn)return;
  function mk(side,btn){var d=document.createElement('div');d.className='edgeT '+side;d.setAttribute('role','button');d.setAttribute('aria-label',btn.getAttribute('aria-label'));
    d.innerHTML='<svg viewBox="0 0 24 24"><path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    d.addEventListener('click',function(e){e.stopPropagation();btn.click();});bk.appendChild(d);return d;}
  var l=mk('l',cp),r=mk('r',cn);
  setInterval(function(){l.classList.toggle('off',cp.classList.contains('off'));r.classList.toggle('off',cn.classList.contains('off'));},400);
})();`;

let root = null, current = null, bookmarks = [], iframe = null, floatBtn = null;

export function closeReader() { if (root) { root.remove(); root = null; current = null; } }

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
  document.body.appendChild(root);
  setTimeout(() => root?.querySelector('.page-turn')?.remove(), 1300);
  root.querySelector('#rBack').addEventListener('click', () => { if (history.length > 1) history.back(); else location.hash = r.kind === 'archive' ? '#/home' : '#/connections'; });
  root.querySelector('#rBm').addEventListener('click', toggleBookmarks);
  root.querySelector('#rPlain').addEventListener('click', () => downloadPlain(title));

  iframe = root.querySelector('iframe');
  try {
    let html = bookCache.get(r.id);
    if (!html) { const { data: blob, error: e2 } = await sb.storage.from('reports').download(r.storage_path); if (e2) throw e2; html = await blob.text(); bookCache.set(r.id, html); }
    // books keep their own place; remember which key, and clear it when the reader asked to start over
    const bid = (html.match(/const BID='([^']+)'/) || [])[1];
    if (bid) {
      try { localStorage.setItem('ah_bid_' + r.id, bid); if (sessionStorage.getItem('ah_start') === r.id) { localStorage.removeItem('aster2:' + bid + ':ch'); localStorage.removeItem('aster2:' + bid + ':read'); } } catch (e) {}
    }
    sessionStorage.removeItem('ah_start');
    // arriving from the Archive cover: skip the book's own cover and go straight into its opening
    const auto = sessionStorage.getItem('ah_auto') === r.id; sessionStorage.removeItem('ah_auto');
    if (auto) html = html.replace('</head>', '<script>window.__ahAuto=1<\/script></head>');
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
