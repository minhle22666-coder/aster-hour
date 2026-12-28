import { sb, bookCache } from './sb.js';
import { t, getLang } from './i18n.js';
import * as I from './icons.js';
import { esc, fail } from './ui.js';
import { state, isAdmin, person, nameOf } from './app.js';

export async function renderArchive(page, whoId) {
  const who = (isAdmin() && whoId && person(whoId)) || state.me;
  let reports = [];
  try {
    const { data, error } = await sb.from('reports').select('id,lang,title,status,updated_at,storage_path').eq('kind', 'archive').eq('owner_id', who.id).order('updated_at', { ascending: false });
    if (error) throw error; reports = data || [];
  } catch (e) { fail(e); }
  const report = reports.find(r => r.lang === getLang()) || reports[0];
  const seen = localStorage.getItem('ah_letter_' + state.me.id) === '1';

  page.innerHTML = `
    ${isAdmin() ? `<div style="display:flex;justify-content:flex-end;gap:10px;align-items:center;margin-bottom:8px"><span class="mute" style="font-style:italic">${t('preview')}:</span>
      <select class="input" id="whoSel" style="width:auto">${state.people.map(p => `<option value="${p.id}" ${p.id === who.id ? 'selected' : ''}>${esc(nameOf(p))}</option>`).join('')}</select></div>` : ''}
    ${report ? `<div class="page-head arc-head"><div class="eyebrow">${t('tierI')}</div></div>` : `<div class="page-head" style="margin-bottom:2vh"><div class="eyebrow">${t('tierI')}</div><h1>${t('archiveTitle')}</h1><p>${t('archiveIntro')}</p></div>`}
    <div class="archive-stage${report ? ' has-book' : ''}" id="stage">
      <div class="book-glow" aria-hidden="true"></div>
      <div class="bk-sparks" aria-hidden="true">${[[6,18,0],[90,10,1.3],[97,52,2.6],[3,64,.7],[88,86,3.4],[14,92,1.9],[52,2,4.1],[70,96,.4]].map(([x,y,d])=>`<span style="left:${x}%;top:${y}%;animation-delay:${d}s">${I.star4()}</span>`).join('')}</div>
      <div class="book-zoom"><div class="book-float">
      <div class="book3d${report ? ' idle art-wait' : ''}" id="book" role="button" tabindex="0" aria-label="${t('openBook')}">
        <div class="back"></div><div class="pages"></div><div class="pages-edge"></div><div class="spine"></div>
        <div class="endpaper">
          <div class="letter-tuck" id="letter" role="button" tabindex="0" aria-label="${t('openIt')}">
            <div class="postcard"><div class="pc-img"></div><div class="stamp">${I.star4()}</div></div>
            <div class="envelope"><div class="seal">${I.star4()}</div><div class="open-it">${t('openIt')}</div></div>
          </div>
        </div>
        <div class="cover"><div class="front${report ? ' has-art' : ''}">
            <div class="emblem-wrap">${I.emblemArchive()}</div>
            <div class="ct foil">${t('archiveOf')}</div>
            <div class="cn foil">${esc(nameOf(who))}</div>
            <div class="rule" style="width:60%;margin:0 auto 10px;color:#c9a46c">${I.star4()}</div>
            <div class="cs">Astrology · Numerology · Tử Vi</div>
            <span class="sheen" aria-hidden="true"></span>
          </div><div class="inside"></div></div>
      </div>
      </div></div>
    </div>
    <div style="text-align:center;margin-top:-4vh;display:flex;gap:12px;justify-content:center;flex-wrap:wrap" id="belowBook">
      ${report ? `<p class="arc-hint" id="openBtn">${getLang() === 'vi' ? 'Chạm vào bìa để mở sách' : 'Tap the cover to open the book'}</p>` : `<button class="btn" id="openBtn">${t('openBook')} ${I.star4()}</button>`}
    </div>`;

  if (!page.isConnected) return;
  const $ = (sel) => page.querySelector(sel);
  $('#whoSel')?.addEventListener('change', (e) => { location.hash = '#/archive/' + e.target.value; });
  const book = $('#book');
  // dress the cover with the book's own cover art, and keep the download for the reader
  const artKey = report ? 'ah_cover_' + report.id + '_' + report.updated_at : '';
  const showArt = (art) => { const f = book.querySelector('.cover .front'); f.style.backgroundImage = `url("${art}")`; book.classList.remove('art-wait'); };
  if (report) { try { const c = localStorage.getItem(artKey); if (c) showArt(c); } catch (e) {} }
  if (report) (async () => {
    try {
      if (!book.classList.contains('art-wait')) return;
      let html = bookCache.get(report.id);
      if (!html) { const { data: blob } = await sb.storage.from('reports').download(report.storage_path); html = await blob.text(); bookCache.set(report.id, html); }
      const art = (html.match(/class="cfront"><img[^>]*?src="(data:image\/[^"]+)"/) || [])[1];
      if (art && page.isConnected) { showArt(art); try { Object.keys(localStorage).filter(k => k.startsWith('ah_cover_' + report.id)).forEach(k => localStorage.removeItem(k)); localStorage.setItem(artKey, art); } catch (e) {} }
      else book.classList.remove('art-wait');
    } catch (e) { console.warn(e); book.classList.remove('art-wait'); }
  })();
  // with a real book: the camera dives into the cover instead of opening a second, empty book
  const dive = () => {
    if (book.classList.contains('diving')) return; book.classList.remove('idle'); book.classList.add('diving');
    $('#stage').classList.add('dive'); $('#openBtn').style.visibility = 'hidden';
    const veil = document.createElement('div'); veil.className = 'dive-veil'; document.body.appendChild(veil);
    requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.add('on')));
    // the veil stays until the book has finished loading behind it, then lifts
    let lifted = false; const lift = () => { if (lifted) return; lifted = true; veil.classList.add('out'); veil.classList.remove('on'); setTimeout(() => veil.remove(), 900); };
    window.addEventListener('aster:reader-ready', () => setTimeout(lift, 120), { once: true }); setTimeout(lift, 6000);
    setTimeout(() => { if (!page.isConnected) { lift(); return; } sessionStorage.setItem('ah_start', report.id); sessionStorage.setItem('ah_auto', report.id); location.hash = '#/read/' + report.id; }, 950);
  };
  const open = () => { if (report) return dive(); if (book.classList.contains('open')) return; starDust(book); $('#stage').classList.add('zoom'); book.classList.remove('idle'); book.classList.add('open');
    // after the cover settles, go straight on: the letter the first time, the real book after that
    setTimeout(() => { if (!page.isConnected) return; if (report) { sessionStorage.setItem('ah_start', report.id); sessionStorage.setItem('ah_auto', report.id); location.hash = '#/read/' + report.id; } else openLetter(report, who, page); }, report ? 1150 : 1700); $('#openBtn').style.visibility = 'hidden'; };
  book.addEventListener('click', (e) => { if (!e.target.closest('#letter')) open(); });
  book.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); });
  $('#openBtn').addEventListener('click', open);
  const letter = $('#letter');
  const showLetter = (e) => { e.stopPropagation(); if (book.classList.contains('open')) openLetter(report, who, page); };
  letter.addEventListener('click', showLetter);
  letter.addEventListener('keydown', (e) => { if (e.key === 'Enter') showLetter(e); });
}

function openLetter(report, who, page) {
  const m = document.createElement('div'); m.className = 'letter-modal';
  m.innerHTML = `<div class="paper" role="dialog" aria-modal="true" aria-label="${t('letterTitle')}">
    <div class="fold top"><div class="orn">${I.star8()}</div><h2>${t('letterTitle')}</h2><p>${t('letter1')}</p></div>
    <div class="fold mid"><p>${t('letter2')}</p><p>${t('letter3')}</p></div>
    <div class="fold bot"><p>${t('letter4')}</p><div class="sign">— Aster &amp; Hour</div>
      <div class="cta"><button class="btn" id="agree">${t('letterCta')}</button></div></div></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', (e) => { if (e.target === m) { m.remove(); if (!page.querySelector('#book')) location.hash = '#/home'; } });
  m.querySelector('#agree').addEventListener('click', () => {
    localStorage.setItem('ah_letter_' + state.me.id, '1');
    m.remove();
    const turn = document.createElement('div'); turn.className = 'page-turn'; turn.style.position = 'fixed'; turn.innerHTML = '<div class="leaf"></div>';
    document.body.appendChild(turn); setTimeout(() => turn.remove(), 1250);
    if (report) setTimeout(() => { location.hash = '#/read/' + report.id; }, 450);
    else setTimeout(() => {
      page.innerHTML = `<div class="written fade-in"><div class="card obs-card" style="max-width:620px"><span class="orbit"></span>${I.emblemArchive()}
        <h3 style="margin-top:10px">${t('beingWritten')}</h3><p>${t('beingWrittenSub')}</p><span class="badge">${t('upcoming')}</span>
        <a class="btn btn-sm" style="margin-top:22px" href="#/home">${I.icon.back} ${t('back')}</a></div></div>`;
      page.querySelector('.emblem').style.cssText = 'width:90px;height:108px;color:var(--gold)';
    }, 500);
  });
}

// a burst of gold star dust lifting off the cover as the book opens
function starDust(el) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  const c = document.createElement('canvas'); c.className = 'dust-fx';
  c.width = innerWidth * dpr; c.height = innerHeight * dpr; document.body.appendChild(c);
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2, P = [];
  for (let i = 0; i < 190; i++) {
    const edge = Math.random() < .55; // half rise from the opening edge, half from the whole cover
    const x = edge ? r.right - Math.random() * r.width * .18 : r.left + Math.random() * r.width;
    const y = r.top + Math.random() * r.height;
    const a = Math.atan2(y - cy, x - cx) + (Math.random() - .5) * .9, sp = 40 + Math.random() * 230;
    P.push({ x, y, vx: Math.cos(a) * sp + (edge ? 60 : 0), vy: Math.sin(a) * sp - 40 - Math.random() * 90,
      s: Math.random() < .12 ? 3 + Math.random() * 3.5 : .6 + Math.random() * 1.9,
      life: 1.3 + Math.random() * 1.4, tw: Math.random() * 6, hue: Math.random() < .3 ? '255,246,226' : '255,' + (196 + Math.random() * 30 | 0) + ',' + (120 + Math.random() * 50 | 0) });
  }
  const t0 = performance.now(); let last = t0;
  const frame = (now) => {
    const dt = Math.min(.05, (now - last) / 1000), el2 = (now - t0) / 1000; last = now;
    g.clearRect(0, 0, innerWidth, innerHeight); g.globalCompositeOperation = 'lighter'; let alive = 0;
    for (const p of P) {
      const k = el2 / p.life; if (k >= 1) continue; alive++;
      p.vx *= 1 - 1.6 * dt; p.vy = p.vy * (1 - 1.6 * dt) - 26 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const a = Math.sin(Math.min(1, k * 6) * Math.PI / 2) * (1 - k) * (.6 + .4 * Math.sin(el2 * 14 + p.tw));
      if (p.s > 3) { // a four-point sparkle
        const L = p.s * 3 * (1 - k * .5); g.strokeStyle = `rgba(${p.hue},${a})`; g.lineWidth = 1;
        g.beginPath(); g.moveTo(p.x - L, p.y); g.lineTo(p.x + L, p.y); g.moveTo(p.x, p.y - L); g.lineTo(p.x, p.y + L); g.stroke();
      }
      const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s * 3);
      gr.addColorStop(0, `rgba(${p.hue},${a})`); gr.addColorStop(1, `rgba(${p.hue},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.s * 3, 0, 7); g.fill();
    }
    if (alive) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}
