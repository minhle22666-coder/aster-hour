import { t } from './i18n.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function initials(name = '') {
  const parts = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'D').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '✦';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

let toastTimer;
export function toast(msg, isErr = false) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.className = 'show' + (isErr ? ' err' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.className = ''; }, 3200);
}
export const fail = (e) => { console.error(e); toast(`${t('error')}: ${e?.message || e}`, true); };

// simple promise-based modal built on <dialog>
export function modal(title, bodyHtml, { okText = t('save'), danger = false, onOpen } = {}) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog'); d.className = 'modal';
    d.innerHTML = `<form method="dialog" class="card"><h3>${esc(title)}</h3><div class="mb">${bodyHtml}</div>
      <div class="btns"><button class="btn btn-sm" value="cancel" type="submit">${t('cancel')}</button>
      <button class="btn btn-sm ${danger ? '' : 'btn-gold'}" value="ok" type="submit" ${danger ? 'style="border-color:#f0a99a;color:#f0a99a"' : ''}>${esc(okText)}</button></div></form>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => {
      const ok = d.returnValue === 'ok';
      const data = {}; d.querySelectorAll('[name]').forEach(i => { data[i.name] = i.type === 'checkbox' ? i.checked : i.type === 'file' ? i.files : i.value; });
      d.remove(); resolve(ok ? data : null);
    });
    d.showModal(); onOpen && onOpen(d);
  });
}

export function lightbox(src) {
  const el = document.createElement('div'); el.className = 'lightbox';
  el.innerHTML = `<img src="${esc(src)}" alt="">`;
  el.addEventListener('click', () => el.remove());
  addEventListener('keydown', function k(e) { if (e.key === 'Escape') { el.remove(); removeEventListener('keydown', k); } });
  document.body.appendChild(el);
}

export function fmtDate(d, lang) {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  return lang === 'vi' ? `${day}/${m}/${y}` : new Date(d + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}
export function timeAgo(ts, lang) {
  if (!ts) return t('never');
  const s = (Date.now() - new Date(ts).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(lang === 'vi' ? 'vi' : 'en', { numeric: 'auto' });
  if (s < 60) return rtf.format(-Math.round(s), 'second');
  if (s < 3600) return rtf.format(-Math.round(s / 60), 'minute');
  if (s < 86400) return rtf.format(-Math.round(s / 3600), 'hour');
  return rtf.format(-Math.round(s / 86400), 'day');
}
