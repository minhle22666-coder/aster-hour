import { sb } from './sb.js';
import { t, getLang } from './i18n.js';
import * as I from './icons.js';
import { esc, fail } from './ui.js';
import { state, isAdmin, person, nameOf } from './app.js';

export async function renderArchive(page, whoId) {
  const who = (isAdmin() && whoId && person(whoId)) || state.me;
  let reports = [];
  try {
    const { data, error } = await sb.from('reports').select('id,lang,title,status,updated_at').eq('kind', 'archive').eq('owner_id', who.id).order('updated_at', { ascending: false });
    if (error) throw error; reports = data || [];
  } catch (e) { fail(e); }
  const report = reports.find(r => r.lang === getLang()) || reports[0];
  const seen = localStorage.getItem('ah_letter_' + state.me.id) === '1';

  page.innerHTML = `
    ${isAdmin() ? `<div style="display:flex;justify-content:flex-end;gap:10px;align-items:center;margin-bottom:8px"><span class="mute" style="font-style:italic">${t('preview')}:</span>
      <select class="input" id="whoSel" style="width:auto">${state.people.map(p => `<option value="${p.id}" ${p.id === who.id ? 'selected' : ''}>${esc(nameOf(p))}</option>`).join('')}</select></div>` : ''}
    <div class="page-head" style="margin-bottom:2vh"><div class="eyebrow">${t('tierI')}</div><h1>${t('archiveTitle')}</h1><p>${t('archiveIntro')}</p></div>
    <div class="archive-stage">
      <div class="book3d" id="book" role="button" tabindex="0" aria-label="${t('openBook')}">
        <div class="back"></div><div class="pages"></div><div class="pages-edge"></div><div class="spine"></div>
        <div class="endpaper">
          <div class="letter-tuck" id="letter" role="button" tabindex="0" aria-label="${t('openIt')}">
            <div class="postcard"><div class="pc-img"></div><div class="stamp">${I.star4()}</div></div>
            <div class="envelope"><div class="seal">${I.star4()}</div><div class="open-it">${t('openIt')}</div></div>
          </div>
        </div>
        <div class="cover"><div class="front">
            <div class="emblem-wrap">${I.emblemArchive()}</div>
            <div class="ct foil">${t('archiveOf')}</div>
            <div class="cn foil">${esc(nameOf(who))}</div>
            <div class="rule" style="width:60%;margin:0 auto 10px;color:#c9a46c">${I.star4()}</div>
            <div class="cs">Astrology · Numerology · Tử Vi</div>
          </div><div class="inside"></div></div>
      </div>
    </div>
    <div style="text-align:center;margin-top:-4vh;display:flex;gap:12px;justify-content:center;flex-wrap:wrap" id="belowBook">
      <button class="btn" id="openBtn">${t('openBook')} ${I.star4()}</button>
      ${seen && report ? `<a class="btn btn-gold" href="#/read/${report.id}">${getLang() === 'vi' ? 'Đọc tiếp' : 'Continue reading'} ${I.icon.arrow}</a>` : ''}
    </div>`;

  if (!page.isConnected) return;
  const $ = (sel) => page.querySelector(sel);
  $('#whoSel')?.addEventListener('change', (e) => { location.hash = '#/archive/' + e.target.value; });
  const book = $('#book');
  const open = () => { if (book.classList.contains('open')) return; book.classList.add('open'); $('#openBtn').style.visibility = 'hidden'; };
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
  m.addEventListener('click', (e) => { if (e.target === m) m.remove(); });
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
