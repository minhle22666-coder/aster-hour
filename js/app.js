import { sb, rpc, signedUrl, clearUrlCache } from './sb.js';
import { t, getLang, setLang, onLang } from './i18n.js';
import { initSky, setScene, setMoonAnchor } from './sky.js';
import { playIntro } from './intro.js';
import * as I from './icons.js';
import { esc, $, $$, initials, toast, fail, lightbox, fmtDate } from './ui.js';
import { renderArchive } from './archive.js';
import { openReader, closeReader } from './reader.js';
import { renderAdmin } from './admin.js';

export const state = { session: null, me: null, people: [], online: new Set(), presence: null };
const app = document.getElementById('app');
initSky(document.getElementById('sky'));

// ---------------- language switch ----------------
export function langSwitch() {
  const l = getLang();
  return `<div class="langs" role="group" aria-label="${t('language')}">
    <button type="button" data-lang="en" class="${l === 'en' ? 'on' : ''}" aria-pressed="${l === 'en'}" aria-label="English" title="English">${I.flagEN}</button>
    <button type="button" data-lang="vi" class="${l === 'vi' ? 'on' : ''}" aria-pressed="${l === 'vi'}" aria-label="Tiếng Việt" title="Tiếng Việt">${I.flagVN}</button></div>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-lang]');
  if (b) { setLang(b.dataset.lang); if (state.session) rpc('update_my_settings', { p_email: null, p_lang: b.dataset.lang }).catch(() => {}); }
});
onLang(() => { if (!state.session) renderLogin(); else route(); });
document.addEventListener('click', (e) => { if (!e.target.closest('#userMenu, #userBtn')) document.getElementById('userMenu')?.classList.remove('open'); if (!e.target.closest('#mainNav, #burger')) document.getElementById('mainNav')?.classList.remove('open'); });

// press feedback: a ripple of light from where the finger or cursor touched
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.btn, .f-cta, .topbar nav a, .langs button, .rel-tab, .tabs button, .feature');
  if (!b || b.disabled) return;
  const host = b.classList.contains('feature') ? b.querySelector('.f-cta') : b;
  if (!host) return;
  const r = host.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
  const s = document.createElement('span'); s.className = 'ripple';
  s.style.cssText = `position:absolute;pointer-events:none;width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  host.appendChild(s); setTimeout(() => s.remove(), 750);
});

// ---------------- login ----------------
function renderLogin(errMsg = '') {
  setScene('login'); closeReader(); document.body.dataset.page = 'login';
  const remember = localStorage.getItem('ah_remember') !== '0';
  app.innerHTML = `
  <div class="login-top"><div class="brand">${I.logo()}<span class="wordmark">Aster &amp; Hour</span></div>${langSwitch()}</div>
  <main class="login">
    <section class="hero fade-in">
      <h1 class="title-lux"><span>Aster</span> <span class="amp">&amp;</span><br><span>Hour</span></h1>
      ${slogan()}
      <p>${t('heroBlurb')}</p>
      <div class="sys-row"><span>${I.sigilAstro()} ${t('sysAstro')}</span><span>${I.sigilNum()} ${t('sysNum')}</span><span>${I.sigilTuvi()} ${t('sysTuvi')}</span></div>
    </section>
    <section class="glass login-card fade-in" style="animation-delay:.15s">
      <svg class="corner-fire2" aria-hidden="true"><defs><radialGradient id="cfG" cx="0" cy="0" r="0.5" fx="0" fy="0"><stop offset="0" stop-color="#fff0cf"/><stop offset=".4" stop-color="#ffc47a" stop-opacity=".7"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient></defs><rect x="0" y="0" width="100%" height="100%" rx="24" ry="24" pathLength="100" stroke="url(#cfG)"/></svg><img class="corner-star" src="/assets/glint.webp" alt="" aria-hidden="true"><span class="card-light" aria-hidden="true"></span><svg class="edge-run2" aria-hidden="true"><rect class="er-w" x="0" y="0" width="100%" height="100%" rx="24" ry="24" pathLength="100"/></svg>
      <div class="head"><h2>${t('welcomeBack')}</h2><div class="sub">${t('stepIn')}</div></div>
      <form id="loginForm" autocomplete="on" novalidate>
        <div class="field">${I.icon.user}<input id="u" name="username" autocomplete="username" placeholder="${t('username')}" aria-label="${t('username')}" required></div>
        <div class="field">${I.icon.lock}<input id="p" name="password" type="password" autocomplete="current-password" placeholder="${t('password')}" aria-label="${t('password')}" required>
          <button type="button" class="eye" aria-label="show password">${I.icon.eyeOff}</button></div>
        <label class="check"><input type="checkbox" id="rem" ${remember ? 'checked' : ''}> ${t('remember')}</label>
        <div class="err" role="alert">${esc(errMsg)}</div>
        <button class="btn btn-lux btn-enter" type="submit" id="go"><span>${t('login')}</span><span class="go-ico">${I.icon.arrow}</span></button>
      </form>
      <details class="email-opt">
        <summary>${I.icon.mail}<span>${t('addEmail')}</span><em>${t('optional')}</em></summary>
        <div class="field">${I.icon.mail}<input id="em" name="contact" type="email" autocomplete="off" inputmode="email" placeholder="name@example.com" aria-label="${t('emailOpt')}"></div>
        <p class="why">${t('emailWhy')}</p>
      </details>
      <div class="hint">${t('loginHint')}</div>
    </section>
  </main>`;
  const pw = $('#p');
  $('.eye').addEventListener('click', (e) => { const show = pw.type === 'password'; pw.type = show ? 'text' : 'password'; e.currentTarget.innerHTML = show ? I.icon.eye : I.icon.eyeOff; });
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const u = $('#u').value.trim(), p = pw.value, em = $('#em').value.trim();
    if (!u || !p) return;
    const btn = $('#go'); btn.disabled = true; btn.classList.add('is-loading'); btn.querySelector('span').textContent = t('loggingIn');
    localStorage.setItem('ah_remember', $('#rem').checked ? '1' : '0');
    try {
      const email = await rpc('login_email', { p_name: u });
      if (!email) throw Object.assign(new Error('name'), { kind: 'badName' });
      const { error } = await sb.auth.signInWithPassword({ email, password: p });
      if (error) throw Object.assign(error, { kind: error.code === 'invalid_credentials' ? 'badPw' : 'badLogin' });
      if (em) await rpc('update_my_settings', { p_email: em, p_lang: getLang() }).catch(() => {});
      else await rpc('update_my_settings', { p_email: null, p_lang: getLang() }).catch(() => {});
      await afterSignIn(true);
    } catch (err) {
      console.warn(err);
      renderLogin(t(err.kind || 'badLogin'));
      $('#u').value = u;
    }
  });
}

// ---------------- session ----------------
async function loadPeople() {
  const rows = await rpc('get_people');
  state.people = rows || [];
  state.me = state.people.find(p => p.id === state.session.user.id) || null;
}
export const isAdmin = () => state.me?.role === 'admin';
export const person = (id) => state.people.find(p => p.id === id);
export const nameOf = (p) => p ? p.display_name || p.username : '';
export async function refreshPeople() { await loadPeople(); }

let heartbeat;
export const avIn = (p) => p && p.avatar ? `<img class="ava-img" src="/assets/ava/${p.avatar}.webp" alt="">` : esc(initials(nameOf(p)));

// first visit without a picture: ask them to choose the image that feels most like their soul
const AVAS = Array.from({ length: 12 }, (_, i) => 'ava' + String(i + 1).padStart(2, '0'));
export function askAvatar(force = false) {
  if (!state.me || (!force && (state.me.avatar || sessionStorage.getItem('ah_ava_later_' + state.me.id)))) return;
  if (document.querySelector('.ava-modal')) return;
  const vi = getLang() === 'vi'; let pick = state.me.avatar || '';
  const m = document.createElement('div'); m.className = 'ava-modal';
  m.innerHTML = `<div class="ava-panel glass" role="dialog" aria-modal="true">
    <div class="eyebrow">${vi ? 'Gương mặt của linh hồn' : 'The face of your soul'}</div>
    <h2>${vi ? 'Chọn ảnh đại diện của bạn' : 'Choose your portrait'}</h2>
    <p>${vi ? 'Nhìn lướt qua tất cả, rồi chọn theo bản năng tấm ảnh khiến bạn thấy hạnh phúc, bình yên nhất. Ảnh giúp mọi người nhận ra bạn, và cho thấy năng lượng thật của bạn.' : 'Glance over them all, then choose by instinct the one that makes you feel happiest and most at peace. It helps others know you, and shows your true energy.'}</p>
    <div class="ava-grid">${AVAS.map((a, i) => `<button type="button" class="ava-opt${a === pick ? ' on' : ''}" data-a="${a}" style="animation-delay:${i * 45}ms"><img src="/assets/ava/${a}.webp" alt=""></button>`).join('')}</div>
    <div class="ava-actions"><button type="button" class="btn btn-quiet" id="avaLater">${vi ? 'Để sau' : 'Later'}</button><button type="button" class="btn btn-lux" id="avaOk" ${pick ? '' : 'disabled'}><span>${vi ? 'Đây là mình' : 'This is me'}</span></button></div></div>`;
  document.body.appendChild(m);
  m.querySelectorAll('.ava-opt').forEach(b => b.addEventListener('click', () => {
    m.querySelectorAll('.ava-opt').forEach(x => x.classList.toggle('on', x === b)); pick = b.dataset.a; m.querySelector('#avaOk').disabled = false; }));
  m.querySelector('#avaLater').addEventListener('click', () => { sessionStorage.setItem('ah_ava_later_' + state.me.id, '1'); m.remove(); });
  m.querySelector('#avaOk').addEventListener('click', async () => {
    try { await rpc('set_my_avatar', { p_avatar: pick }); } catch (e) { fail(e); return; }
    state.me.avatar = pick; const pp = state.people.find(x => x.id === state.me.id); if (pp) pp.avatar = pick;
    m.classList.add('out'); setTimeout(() => m.remove(), 400); route();
  });
}

// who else is here right now: a small card with their shortest name and portrait
export const shortName = (p) => [p.display_name, p.username, ...(p.aliases || []), p.full_name].filter(Boolean).map(x => x.trim()).sort((a, b) => a.length - b.length)[0] || '';
let prevOnline = new Set(); const leftAt = {};
function renderOnline() {
  let dock = document.getElementById('onlineDock');
  if (!state.session || !state.me || document.body.dataset.page !== 'app') { dock?.remove(); return; }
  const now = Date.now(), on = new Set(state.online || []), vi = getLang() === 'vi';
  prevOnline.forEach(id => { if (!on.has(id)) leftAt[id] = now; }); prevOnline = on;
  const live = [...on].filter(id => id !== state.me.id).map(person).filter(Boolean).map(p => ({ p, live: true }));
  // also those who were here within the last hour, with how long ago
  const recent = state.people.filter(p => p.id !== state.me.id && !on.has(p.id))
    .map(p => ({ p, ts: Math.max(Date.parse(p.last_seen || '') || 0, leftAt[p.id] || 0) }))
    .filter(x => x.ts && now - x.ts < 3600e3).sort((x, y) => y.ts - x.ts);
  const all = [...live, ...recent];
  if (!all.length) { dock?.remove(); return; }
  if (!dock) { dock = document.createElement('div'); dock.id = 'onlineDock'; document.body.appendChild(dock); }
  const shown = all.slice(0, 5), more = all.length - shown.length;
  const ago = (ts) => { const m = Math.floor((now - ts) / 60000); return m < 1 ? (vi ? 'vừa xong' : 'just now') : vi ? `${m} phút trước` : `${m} min${m > 1 ? 's' : ''} ago`; };
  dock.innerHTML = shown.map(x => `<a class="on-chip${x.live ? '' : ' away'}" href="${x.p.can_view ? '#/profile/' + x.p.id : '#/connections'}" title="${esc(nameOf(x.p))}">
      <i class="live"></i><span class="avatar xs">${avIn(x.p)}</span><span class="nm">${esc(shortName(x.p))}</span><span class="st">${x.live ? 'online' : ago(x.ts)}</span></a>`).join('')
    + (more > 0 ? `<span class="on-chip more">+${more}</span>` : '');
}
setInterval(renderOnline, 60000);
document.addEventListener('presence', renderOnline);
window.addEventListener('hashchange', () => setTimeout(renderOnline, 50));

async function afterSignIn(fresh) {
  const { data } = await sb.auth.getSession();
  state.session = data.session;
  if (!state.session) return renderLogin();
  try { await loadPeople(); } catch (e) { fail(e); }
  if (!state.me) { await sb.auth.signOut(); return renderLogin(); }
  startPresence();
  clearInterval(heartbeat); rpc('touch').catch(() => {});
  heartbeat = setInterval(() => rpc('touch').catch(() => {}), 60000);
  if (fresh) {
    app.innerHTML = '';
    history.replaceState(null, '', '#/home');
    // the home page is drawn underneath while the film dissolves, so there is no jolt at the end
    await playIntro(getLang(), { onReveal: route });
    askAvatar();
    return;
  }
  route();
  askAvatar();
}

function startPresence() {
  if (state.presence) return;
  const ch = sb.channel('aster-online', { config: { presence: { key: state.session.user.id } } });
  ch.on('presence', { event: 'sync' }, () => {
    state.online = new Set(Object.keys(ch.presenceState()));
    document.dispatchEvent(new CustomEvent('presence'));
  });
  ch.subscribe(async (status) => { if (status === 'SUBSCRIBED') await ch.track({ at: Date.now() }); });
  state.presence = ch;
}

export async function signOut() {
  clearInterval(heartbeat);
  if (state.presence) { await sb.removeChannel(state.presence); state.presence = null; }
  await sb.auth.signOut();
  state.session = null; state.me = null; state.people = []; clearUrlCache(); document.getElementById('onlineDock')?.remove();
  location.hash = ''; renderLogin();
}

// ---------------- shell ----------------
function shell(active, inner, scene = 'home') {
  setScene(scene); document.body.dataset.page = 'app'; setTimeout(renderOnline);
  const me = state.me;
  const nav = [['home', t('navHome'), I.icon.home], ['archive', t('navArchive'), I.icon.book], ['connections', t('navConnections'), I.icon.link], ['observatory', t('navObservatory'), I.icon.planet]];
  app.innerHTML = `
  <header class="topbar">
    <a class="brand" href="#/home">${I.logo()}<span>Aster &amp; Hour</span></a>
    <nav id="mainNav">${nav.map(([k, l, ic]) => `<a href="#/${k}" class="${active === k ? 'on' : ''}" ${active === k ? 'aria-current="page"' : ''}>${ic}<span>${l}</span></a>`).join('')}
      ${isAdmin() ? `<a href="#/admin" class="${active === 'admin' ? 'on' : ''}">${I.icon.desk}<span>${t('navAdmin')}</span></a>` : ''}</nav>
    <div class="topright">
      ${langSwitch()}
      <button class="btn btn-icon burger" type="button" aria-label="menu" id="burger">${I.icon.menu}</button>
      <div style="position:relative">
        <button class="userbtn" type="button" id="userBtn" aria-haspopup="true" aria-label="${t('profile')}"><span class="avatar ring"><span>${avIn(me)}</span></span></button>
        <div class="menu card" id="userMenu">
          <a class="m-me" href="#/profile/${me.id}" title="${getLang() === 'vi' ? 'Hồ sơ của tôi' : 'My profile'}"><span class="avatar xs">${avIn(me)}</span><span class="m-me-t"><b>${esc(nameOf(me))}</b><small>${isAdmin() ? t('admin') : t('member')} · ${getLang() === 'vi' ? 'Hồ sơ của tôi' : 'My profile'}</small></span><span class="m-me-go">${I.icon.arrow}</span></a>
          <a href="#/settings">${I.icon.gear} ${t('settings')}</a>
          <a href="#/people">${I.icon.link} ${getLang() === 'vi' ? 'Hồ sơ bạn bè & người thân' : 'Friends’ profiles'}</a>
          ${isAdmin() ? `<a href="#/admin">${I.icon.desk} ${t('navAdmin')}</a>` : ''}
          <button type="button" id="replay">${I.star4()} ${getLang() === 'vi' ? 'Xem lại đoạn mở đầu' : 'Replay the opening'}</button>
          <button type="button" id="logout">${I.icon.back} ${t('signOut')}</button>
        </div>
      </div>
    </div>
  </header>
  <main class="page fade-in" id="page">${inner}</main>`;
  const menu = $('#userMenu');
  $('#userBtn').addEventListener('click', (e) => { e.stopPropagation(); menu.classList.toggle('open'); });
  $('#burger').addEventListener('click', () => $('#mainNav').classList.toggle('open'));
  $('#logout').addEventListener('click', signOut);
  $('#replay').addEventListener('click', async () => { await playIntro(getLang()); });
  return $('#page');
}

// ---------------- views ----------------
const ZODIAC = { aries: '♈', taurus: '♉', gemini: '♊', cancer: '♋', leo: '♌', virgo: '♍', libra: '♎', scorpio: '♏', sagittarius: '♐', capricorn: '♑', aquarius: '♒', pisces: '♓',
  'bạch dương': '♈', 'kim ngưu': '♉', 'song tử': '♊', 'cự giải': '♋', 'sư tử': '♌', 'xử nữ': '♍', 'thiên bình': '♎', 'bọ cạp': '♏', 'thiên yết': '♏', 'nhân mã': '♐', 'ma kết': '♑', 'bảo bình': '♒', 'song ngư': '♓' };
export const zodiacGlyph = (sign) => { const g = ZODIAC[(sign || '').trim().toLowerCase()]; return g ? g + '\uFE0E' : ''; };
function slogan(tag = 'div') {
  return `<${tag} class="slogan"><span class="s1">${t('tagline1')}</span><span class="s2">${t('tagline2')}</span></${tag}>`;
}
// ---- profile insights: the person in a glance, drawn from their book ----
const ZS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const ZVI = { Aries:'Bạch Dương', Taurus:'Kim Ngưu', Gemini:'Song Tử', Cancer:'Cự Giải', Leo:'Sư Tử', Virgo:'Xử Nữ', Libra:'Thiên Bình', Scorpio:'Thiên Yết', Sagittarius:'Nhân Mã', Capricorn:'Ma Kết', Aquarius:'Bảo Bình', Pisces:'Song Ngư' };
const PG = { Sun:'☉', Moon:'☽', Mercury:'☿', Venus:'♀', Mars:'♂', Jupiter:'♃', Saturn:'♄', Uranus:'♅', Neptune:'♆', Pluto:'♇', Chiron:'⚷', 'North Node':'☊' };
const ELEM = { Fire:['Aries','Leo','Sagittarius'], Earth:['Taurus','Virgo','Capricorn'], Air:['Gemini','Libra','Aquarius'], Water:['Cancer','Scorpio','Pisces'] };
const ELVI = { Fire:'Lửa', Earth:'Đất', Air:'Khí', Water:'Nước' };
const ELC = { Fire:'#f08a5d', Earth:'#d6b46a', Air:'#9fc3ff', Water:'#6fa3e0' };
const HANH = { Kim:'#e9e2cf', Mộc:'#7fc58a', Thủy:'#6fa3e0', Hỏa:'#ef7b5a', Thổ:'#d9b26a' };
const L = (o) => o ? (getLang() === 'vi' ? (o.vi || o.en) : (o.en || o.vi)) || '' : '';
const PYM = { 1: ['Khởi đầu, gieo hạt', 'Beginnings, planting seeds'], 2: ['Kết nối, kiên nhẫn', 'Partnership, patience'], 3: ['Sáng tạo, giao tiếp', 'Expression, creativity'], 4: ['Xây nền, làm việc chăm', 'Building foundations'], 5: ['Thay đổi, dịch chuyển', 'Change, movement'], 6: ['Gia đình, trách nhiệm', 'Home, care, duty'], 7: ['Lắng lại, học hỏi', 'Stillness, study'], 8: ['Gặt hái, tiền bạc, vị thế', 'Harvest, money, standing'], 9: ['Khép vòng, buông bỏ', 'Closing a cycle, letting go'], 11: ['Trực giác, cảm hứng (bậc thầy của 2)', 'Intuition, inspiration (master 2)'], 22: ['Kiến tạo lớn (bậc thầy của 4)', 'Master builder (master 4)'], 33: ['Yêu thương, chữa lành (bậc thầy của 6)', 'Love, healing (master 6)'] };
const PYC = ['#ffd27a', '#ffb4a8', '#ff9fd0', '#c9a0ff', '#9fb8ff', '#7fd6e0', '#8fe0b0', '#d6e07f', '#ffbf7f'];
const SERIES = () => { const vi = getLang() === 'vi'; return [
  ['love', vi ? 'Tình cảm' : 'Love', '#ff5c72'], ['work', vi ? 'Sự nghiệp & tiền' : 'Work & money', '#4fd18b'],
  ['home', vi ? 'Nhà & gia đình' : 'Home & family', '#7fb2ff'], ['pressure', vi ? 'Áp lực · cần giữ sức' : 'Pressure · save energy', '#ffd24a']]; };
const ELG = { Fire: ['#ff3d1f', '#ffb066'], Earth: ['#4a3a2c', '#9a8672'], Air: ['#9aa3ad', '#ffffff'], Water: ['#0b4f9c', '#5fb6ff'] };
// smooth line through points
const smooth = (pts) => pts.map((p, i) => { if (!i) return `M${p[0]},${p[1]}`; const p0 = pts[i - 2] || pts[i - 1], p1 = pts[i - 1], p3 = pts[i + 1] || p; const c1 = [p1[0] + (p[0] - p0[0]) / 6, p1[1] + (p[1] - p0[1]) / 6], c2 = [p[0] - (p3[0] - p1[0]) / 6, p[1] - (p3[1] - p1[1]) / 6]; return `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p[0]},${p[1]}`; }).join(' ');

// four-element likeness between everyone (get_elements returns only names, avatars and element shares — no birth data)
const EKEYS = ['Fire', 'Earth', 'Air', 'Water'];
const OPP = { Fire: 'Water', Water: 'Fire', Earth: 'Air', Air: 'Earth' };
const evec = (r) => [r.fire, r.earth, r.air, r.water].map(Number);
// 1 minus half the total gap between the two mixes (same mix = 100%, nothing shared = 0%),
// plus 6 points when the Suns share an element, minus 6 when they sit in opposing ones
function kinScore(a, b) {
  const va = evec(a), vb = evec(b);
  let sim = 1 - va.reduce((t, x, i) => t + Math.abs(x - vb[i]), 0) / 2;
  if (a.sun_el && b.sun_el) sim += a.sun_el === b.sun_el ? 0.06 : OPP[a.sun_el] === b.sun_el ? -0.06 : 0;
  return Math.max(0, Math.min(1, sim));
}
// --- "your circle": three small slides that step through who each person is to you ---
const BOND = {
  mirror: ['Bản sao tâm hồn', 'Nghĩ, cảm và thương giống {w} đến lạ', 'Kindred mirror', 'Thinks, feels and cares much like {w}'],
  opposite: ['Nửa đối lập', 'Khác {w} hẳn, nhưng chính vì thế mà hút và bù cho nhau', 'The other half', 'Unlike {w} in every way — and that is the pull'],
  soul: ['Hiểu không cần nói', 'Cảm xúc cùng một nhịp, nhìn là hiểu', 'Gets it without words', 'Feelings move to the same beat'],
  calm: ['Chốn bình yên', 'Ở cạnh thấy nhẹ lòng, dễ chịu', 'A calm place', 'Being around them simply feels easy'],
  heart: ['Cùng cách thương', 'Quan tâm và thể hiện tình cảm theo cùng một kiểu', 'Same way of caring', 'Show care and affection the same way'],
  spark: ['Người tiếp lửa', 'Mang nguyên tố {w} đang thiếu, kéo ra khỏi vùng quen', 'The spark', 'Brings the element {w} lack, pulls out of old habits'],
  wavelength: ['Nói chuyện hợp gu', 'Nghĩ nhanh như nhau, nói là bắt sóng', 'Same wavelength', 'Talk flows, ideas click'],
  drive: ['Cùng nhịp làm việc', 'Hành động và quyết định cùng một tốc độ', 'Same pace', 'Act and decide at the same speed'],
  grow: ['Cùng nhau trưởng thành', 'Hay khác ý, nhưng nhờ vậy cả hai đều lớn lên', 'Growing together', 'Often disagree — and that is how both grow'],
  protector: ['Người che chở', 'Mặt Trăng của họ sưởi ấm Mặt Trời của {w}: hay để ý, chăm lo', 'The protector', 'Their Moon warms {w}r Sun: they look out for you'],
  lift: ['Người tiếp thêm tự tin', 'Mặt Trời của họ chiếu vào Mặt Trăng của {w}: ở cạnh thấy mình tốt hơn', 'Lifts you up', 'Their Sun lights {w}r Moon: you feel braver around them'],
  firstsight: ['Hợp từ lần đầu', 'Cung Mọc hòa nhau: gặp là thấy quen, dễ mở lời', 'Clicked from the start', 'Rising signs agree: easy from the first hello'],
  motivator: ['Người tiếp sức', 'Sao Hỏa của họ đẩy Mặt Trời của {w}: rủ làm, rủ đi, rủ thử', 'Gets you moving', 'Their Mars pushes {w}r Sun: they get you to act'],
  muse: ['Nguồn cảm hứng', 'Sao Kim của họ chạm vào cách {w} nghĩ: gợi ý tưởng, gu đẹp', 'The muse', 'Their Venus touches how {w} think: ideas and taste'],
  newview: ['Người mở góc nhìn mới', 'Sao Thủy lệch nhau: nghĩ khác, nhờ vậy thấy thêm một phía', 'New perspectives', 'Mercuries clash: they think differently, so you see more'],
  companion: ['Bạn đồng hành', 'Không ồn ào, một mối quan hệ tự nhiên và bền', 'Easy companion', 'Quiet, natural and steady'],
};
const BOND_ORD = ['mirror', 'opposite', 'soul', 'protector', 'lift', 'heart', 'calm', 'firstsight', 'spark', 'motivator', 'muse', 'wavelength', 'newview', 'drive', 'grow', 'companion'];
const EGIFT = { Fire: ['nhiệt huyết, dám làm', 'drive and courage'], Earth: ['sự vững vàng, thực tế', 'steadiness and realism'], Air: ['sự nhẹ nhõm, nhiều ý tưởng', 'lightness and ideas'], Water: ['cảm xúc, sự thấu hiểu', 'feeling and empathy'] };
const bondCache = new Map();
const pvec = (r) => [r.pfire, r.pearth, r.pair, r.pwater].map(x => Number(x) || 0);

function kinMount(box, rows) {
  const vi = getLang() === 'vi', me = state.me.id;
  let base = box.dataset.base, idx = 0, timer = null, hold = 0, hovered = false, visible = true;
  const titles = vi ? ['Họ là ai với {w}', 'Người bù cho {w}', 'Giống nhau về nguyên tố'] : ['Who they are to {w}', 'Who fills the gaps', 'Alike in elements'];
  const R = (id) => rows.find(r => r.id === id);
  const who = () => base === me ? (vi ? 'bạn' : 'you') : (R(base)?.short_name || '');
  const fill = (str) => str.replaceAll('{w}', who());
  const av = (r) => `<span class="avatar">${avIn({ avatar: r.avatar, display_name: r.short_name })}</span>`;
  const chip = (r, extra = '') => `<button type="button" class="kin-chip" data-id="${r.id}">${av(r)}<span class="kc-n">${esc(r.short_name)}${r.id === me ? ` <i>(${vi ? 'bạn' : 'you'})</i>` : ''}</span>${extra}</button>`;
  const row = (lab, sub, list, cls = '') => `<div class="kin-row ${cls}" data-a><div class="kr-l"><b>${lab}</b>${sub ? `<small>${sub}</small>` : ''}</div><div class="kin-list">${list}</div></div>`;

  const tagsOf = (b) => (b.tags || []).length ? `<span class="kc-tags">${b.tags.filter(k => BOND[k]).map(k => `<span title="${esc(fill(vi ? BOND[k][1] : BOND[k][3]))}">${esc(fill(vi ? BOND[k][0] : BOND[k][2]))}</span>`).join('')}</span>` : '';
  async function slideBonds() {
    if (!bondCache.has(base)) bondCache.set(base, await rpc('get_bonds_v2', { base }).catch(() => []));
    const bonds = bondCache.get(base) || [];
    if (!bonds.length) return `<p class="kin-empty" data-a>${vi ? 'Chưa đủ dữ liệu để đọc.' : 'Not enough data yet.'}</p>`;
    const top = bonds.filter(b => b.role !== 'companion').sort((x, y) => y.score - x.score).slice(0, 2), topIds = new Set(top.map(b => b.id));
    const feat = top.map(b => { const r = R(b.id), t4 = BOND[b.role]; return r ? `<button type="button" class="kf" data-id="${r.id}" data-a><span class="kf-star"></span>${av(r)}<span class="kf-t"><b>${esc(r.short_name)}</b><em>${fill(vi ? t4[0] : t4[2])}</em><small>${fill(vi ? t4[1] : t4[3])}</small>${tagsOf(b)}</span></button>` : ''; }).join('');
    const rest = BOND_ORD.map(k => {
      const t4 = BOND[k], ppl = bonds.filter(b => b.role === k && !topIds.has(b.id)).sort((x, y) => y.score - x.score).map(b => [R(b.id), b]).filter(x => x[0]);
      return ppl.length ? row(fill(vi ? t4[0] : t4[2]), fill(vi ? t4[1] : t4[3]), ppl.map(([r, b]) => chip(r, tagsOf(b))).join(''), 'r-bond') : '';
    }).join('');
    return `<div class="kin-feat">${feat}</div>${rest}<p class="kin-note" data-a>${vi ? 'Đọc từ góc giữa Mặt Trời, Mặt Trăng, Sao Thủy, Kim, Hỏa và cung Mọc của hai lá số — chỉ để tham khảo cho vui.' : 'Read from the angles between the Sun, Moon, Mercury, Venus, Mars and Ascendant of two charts — just for fun.'}</p>`;
  }
  function slideGaps() {
    const b = R(base), v = pvec(b);
    const thin = EKEYS.map((e, i) => [e, v[i]]).filter(([, x]) => x <= 0.17).sort((x, y) => x[1] - y[1]).slice(0, 3);
    const lbl = (e) => vi ? ELVI[e] : e;
    const head = `<div class="kin-gap" data-a>${EKEYS.map((e, i) => `<span class="${v[i] <= 0.17 ? 'low' : ''}"><em>${lbl(e)}</em><u><i style="width:${Math.round(v[i] * 100)}%;background:linear-gradient(90deg,${ELG[e][0]},${ELG[e][1]})"></i></u><b>${Math.round(v[i] * 100)}%</b></span>`).join('')}</div>`;
    if (!thin.length) return head + `<p class="kin-empty" data-a>${fill(vi ? 'Bốn nguyên tố của {w} khá cân bằng — không thiếu hẳn phần nào.' : 'The four elements are fairly balanced for {w} — nothing is really missing.')}</p>`;
    const body = thin.map(([e]) => {
      const i = EKEYS.indexOf(e);
      const givers = rows.filter(r => r.id !== base).map(r => [r, pvec(r)[i]]).filter(([, x]) => x >= 0.33).sort((x, y) => y[1] - x[1]).slice(0, 5);
      return givers.length ? row(fill(vi ? `Mang ${lbl(e)} cho {w}` : `Brings ${e}`), vi ? EGIFT[e][0] : EGIFT[e][1], givers.map(([r, x]) => chip(r, `<span class="kc-s">${Math.round(x * 100)}%</span>`)).join(''), 'r-gap e-' + e.toLowerCase()) : '';
    }).join('');
    return head + body + `<p class="kin-note" data-a>${vi ? 'Tính trên các điểm cá nhân (Mặt Trời, Mặt Trăng, Thủy, Kim, Hỏa, cung Mọc). Người có thứ mình thiếu thường là người kéo mình ra khỏi thói quen cũ.' : 'Based on the personal points (Sun, Moon, Mercury, Venus, Mars, Ascendant). People who carry what we lack often pull us out of old habits.'}</p>`;
  }
  function slideAlike() {
    const b = R(base), v = evec(b);
    const desc = rows.filter(r => r.id !== base).map(r => ({ r, s: kinScore(b, r) })).sort((x, y) => y.s - x.s);
    const n = desc.length, ka = n ? Math.max(1, Math.round(n / 3)) : 0, kd = n > 1 ? Math.max(1, Math.round(n / 3)) : 0;
    const gs = [[vi ? 'Giống nhất' : 'Most alike', 'al', desc.slice(0, ka)], [vi ? 'Trung tính' : 'Neutral', 'ne', desc.slice(ka, n - kd)], [vi ? 'Khác nhất' : 'Most different', 'di', desc.slice(n - kd).reverse()]].filter(g => g[2].length);
    return `<div class="kin-mix" data-a>${EKEYS.map((e, i) => `<span class="km" style="flex:${Math.max(v[i], 0.0001)};background:linear-gradient(90deg,${ELG[e][0]},${ELG[e][1]})"></span>`).join('')}</div>
      <div class="kin-legend" data-a>${EKEYS.map((e, i) => `<span><i style="background:${ELG[e][1]}"></i>${vi ? ELVI[e] : e} ${Math.round(v[i] * 100)}%</span>`).join('')}</div>
      ${gs.map(([l, k, xs]) => row(l, '', xs.map(x => chip(x.r, `<span class="kc-s">${Math.round(x.s * 100)}%</span>`)).join(''), 'r-al k-' + k)).join('')}
      <p class="kin-why" data-a>${vi ? 'Điểm đo độ chênh tỉ lệ bốn nguyên tố của 10 hành tinh giữa hai lá số (cùng nguyên tố Mặt Trời được cộng nhẹ, nguyên tố đối nghịch bị trừ nhẹ).' : 'The score measures the gap between the four-element mix of the 10 planets in two charts (a Sun in the same element adds a little, opposing elements take a little away).'}</p>
      <p class="kin-note" data-a>${vi ? 'Chỉ là giống nhau về nguyên tố cho vui, không nói lên tính cách hay chuyện hợp nhau — người “khác nhất” vẫn có thể là người thân nhất.' : 'Just a playful match of elements, not of personality or how well you get along — your “most different” may well be your closest friend.'}</p>`;
  }
  const SL = [slideBonds, slideGaps, slideAlike];

  box.innerHTML = `<div class="kin-top"><div class="kin-base"></div>
      <div class="kin-nav"><span class="kin-dots">${SL.map((_, i) => `<button type="button" data-dot="${i}"></button>`).join('')}</span></div></div>
    <div class="kin-edge l" data-go="-1" aria-label="prev"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></div><div class="kin-edge r" data-go="1" aria-label="next"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></div>
    <div class="kin-stage"><div class="kin-slide"></div></div><div class="kin-tap">${vi ? 'Chạm vào một người để nhìn từ phía họ.' : 'Tap someone to see it from their side.'}</div>`;
  const stage = box.querySelector('.kin-stage'), baseEl = box.querySelector('.kin-base');
  let token = 0;

  async function show(i, dir = 1) {
    idx = (i + SL.length) % SL.length; const my = ++token;
    const b = R(base);
    baseEl.innerHTML = `${av(b)}<div class="kin-who"><small>${vi ? 'Đang nhìn từ' : 'Seen from'}</small><b>${esc(b.short_name)}${base === me ? ` <i>(${vi ? 'bạn' : 'you'})</i>` : ''}</b></div>${base !== me ? `<button type="button" class="kin-back">↺ ${vi ? 'Về tôi' : 'Back to me'}</button>` : ''}`;
    box.querySelectorAll('[data-dot]').forEach((d, j) => d.classList.toggle('on', j === idx));
    const html = await SL[idx](); if (my !== token) return;
    const old = stage.querySelector('.kin-slide'); const h0 = stage.offsetHeight;
    if (old) { old.style.setProperty('--dir', dir); old.classList.add('leaving'); if (dir) old.classList.add('wipe'); await new Promise(r => setTimeout(r, dir ? 420 : 280)); if (my !== token) return; old.remove(); }
    const nx = document.createElement('div'); nx.className = `kin-slide entering s${idx}${dir ? ' wipe' : ''}`; nx.style.setProperty('--dir', dir);
    nx.innerHTML = `<h4 class="ks-t" data-a><span class="ks-n">${idx + 1}/${SL.length}</span>${fill(titles[idx])}</h4>${html}`;
    nx.querySelectorAll('[data-a]').forEach((el, j) => el.style.setProperty('--i', Math.min(j, 12)));
    stage.appendChild(nx);
    const h1 = nx.offsetHeight; stage.style.height = h0 + 'px'; void stage.offsetHeight; stage.style.height = h1 + 'px';
    requestAnimationFrame(() => requestAnimationFrame(() => nx.classList.remove('entering')));
    setTimeout(() => { if (my === token) stage.style.height = ''; }, 650);
    nx.querySelectorAll('[data-id]').forEach(el => el.addEventListener('click', () => { base = el.dataset.id; poke(); show(idx, 0); }));
    baseEl.querySelector('.kin-back')?.addEventListener('click', () => { base = me; poke(); show(idx, 0); });
  }
  const poke = () => { hold = Date.now() + 25000; };
  // hovering an arrow glides one page that way (mouse only; the people inside never trigger it)
  let hoverAt = 0;
  box.querySelectorAll('[data-go]').forEach(b => {
    const d = Number(b.dataset.go); let t = null;
    b.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse') return; t = setTimeout(() => { hoverAt = Date.now(); poke(); show(idx + d, d); }, 220); });
    b.addEventListener('pointerleave', () => clearTimeout(t));
    b.addEventListener('click', () => { if (Date.now() - hoverAt < 1500) return; poke(); show(idx + d, d); });
  });
  box.querySelectorAll('[data-dot]').forEach(b => b.addEventListener('click', () => { const j = Number(b.dataset.dot); if (j !== idx) { poke(); show(j, j > idx ? 1 : -1); } }));
  box.addEventListener('pointerenter', () => { hovered = true; }); box.addEventListener('pointerleave', () => { hovered = false; });
  box.addEventListener('touchstart', poke, { passive: true });
  let sx = null; box.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); }, { passive: true });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(box);
  timer = setInterval(() => { if (!box.isConnected) return clearInterval(timer); if (visible && !hovered && Date.now() > hold && !matchMedia('(prefers-reduced-motion: reduce)').matches) show(idx + 1, 1); }, 9000);
  show(0, 1);
}
async function mountKin(page) {
  const boxes = $$('.kin-wrap', page); if (!boxes.length) return;
  try { const rows = await rpc('get_elements_v2'); if (!page.isConnected) return; boxes.forEach(b => rows?.length > 1 && rows.some(r => r.id === b.dataset.base) ? kinMount(b, rows) : b.closest('.kin-sec')?.remove()); }
  catch (e) { console.warn(e); boxes.forEach(b => b.closest('.kin-sec')?.remove()); }
}

function insightsHtml(p) {
  const s = p.summary || {}, vi = getLang() === 'vi', now = new Date().getFullYear(), narrow = innerWidth < 760;
  const main = (s.planets || []).filter(q => !['Chiron', 'North Node'].includes(q.name));
  const years = s.years || [], pys = s.pyears || [], decs = s.decades || [];
  if (!main.length && !years.length && !pys.length && !decs.length) return '';
  const who = p.id === state.me.id ? (vi ? 'bạn' : 'you') : esc(shortName(p));
  let out = '';

  // 1 — the four elements, each on its own bar out of 100%
  if (main.length) {
    const tot = main.length;
    out += `<div class="card ins-box ins-el"><h4>${vi ? 'Bốn nguyên tố trong lá số' : 'The four elements in the chart'}</h4>
      <p class="ins-sub2">${vi ? `Tỉ lệ ${tot} hành tinh chính rơi vào từng nguyên tố.` : `How the ${tot} main planets fall across the elements.`}</p>
      ${Object.keys(ELEM).map(e => { const v = Math.round(main.filter(q => ELEM[e].includes(q.sign)).length / tot * 100);
        return `<div class="el-line"><span class="el-name">${vi ? ELVI[e] : e}</span><span class="el-track"><b style="width:${v}%;background:linear-gradient(90deg,${ELG[e][0]},${ELG[e][1]})"></b></span><span class="el-pc">${v}%</span></div>`; }).join('')}</div>`;
  }

  // 3 — the nine-year numerology cycle
  if (pys.length) {
    const red = (n) => n === 11 ? 2 : n === 22 ? 4 : n === 33 ? 6 : n;
    const cur = pys.find(r => r.y === now);
    out += `<div class="card ins-box ins-py"><h4>${vi ? 'Vòng 9 năm của thần số' : 'The nine-year numerology cycle'}</h4>
      <p class="ins-sub2">${vi ? 'Thần số chia đời thành những vòng 9 năm: năm 1 gieo hạt, năm 9 khép lại. Mỗi năm mang một nhịp riêng.' : 'Numerology moves in nine-year rounds: year 1 plants, year 9 closes. Each year has its own pace.'}</p>
      <div class="py-row">${pys.map(r => { const n = red(r.py), m = PYM[r.py] || PYM[n] || ['', ''];
        return `<button type="button" class="py-c${r.y === now ? ' now' : ''}" style="--h:${n / 9};--pc:${PYC[n - 1] || '#ccc'}" title="${r.y} · ${r.py} · ${vi ? m[0] : m[1]}" data-y="${r.y}" data-n="${r.py}" data-m="${esc(vi ? m[0] : m[1])}"><span class="py-bar"><b>${r.py}</b></span><span class="py-y">'${String(r.y).slice(2)}</span></button>`; }).join('')}</div>
      <div class="py-read">${cur ? `<b>${now}</b> · ${vi ? 'năm cá nhân' : 'personal year'} <b>${cur.py}</b> — ${esc(vi ? (PYM[cur.py] || PYM[red(cur.py)])[0] : (PYM[cur.py] || PYM[red(cur.py)])[1])}` : ''}</div></div>`;
  }

  // 2 — year by year, four lines
  if (years.length) {
    const W = narrow ? 360 : 1100, H = narrow ? 230 : 330, L = 26, Rr = 10, T = 16, B = 28, iw = W - L - Rr, ih = H - T - B;
    const X = (i) => L + (years.length === 1 ? iw / 2 : i * iw / (years.length - 1)), Y = (v) => T + ih - v / 10 * ih;
    let g = '';
    [0, 5, 10].forEach(v => { g += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" class="lc-grid"/><text x="${L - 6}" y="${Y(v) + 4}" class="lc-ax" text-anchor="end">${v}</text>`; });
    const ni = years.findIndex(r => r.y === now);
    if (ni > -1) g += `<rect x="${X(ni) - iw / (years.length - 1) / 2}" y="${T}" width="${iw / (years.length - 1)}" height="${ih}" class="lc-now"/>`;
    years.forEach((r, i) => { if (!narrow || i % 2 === 0 || r.y === now) g += `<text x="${X(i)}" y="${H - 8}" class="lc-ax${r.y === now ? ' now' : ''}" text-anchor="middle">${narrow ? "'" + String(r.y).slice(2) : r.y}</text>`; });
    SERIES().forEach(([k, , c]) => {
      const pts = years.map((r, i) => r[k] == null ? null : [+X(i).toFixed(1), +Y(r[k]).toFixed(1)]).filter(Boolean); if (pts.length < 2) return;
      if (k !== 'pressure') g += `<path d="${smooth(pts)} L${pts[pts.length - 1][0]},${T + ih} L${pts[0][0]},${T + ih} Z" class="lc-area" data-s="${k}" fill="${c}"/>`;
      g += `<path d="${smooth(pts)}" class="lc-line" data-s="${k}" stroke="${c}"/>`;
      const mx = Math.max(...years.map(r => r[k] ?? -1)), bi = years.findIndex(r => r[k] === mx);
      if (k !== 'pressure') g += `<text x="${X(bi)}" y="${Y(mx) - 9}" class="lc-peak" data-s="${k}" fill="${c}" text-anchor="middle">★</text>`;
      years.forEach((r, i) => { if (r[k] != null) g += `<circle cx="${X(i)}" cy="${Y(r[k])}" r="${narrow ? 2.6 : 3.4}" class="lc-dot" data-s="${k}" data-i="${i}" fill="${c}"/>`; });
    });
    years.forEach((r, i) => { const w = iw / Math.max(1, years.length - 1); g += `<rect x="${X(i) - w / 2}" y="${T}" width="${w}" height="${ih + B}" class="lc-hit" data-i="${i}"/>`; });
    out += `<div class="card ins-box ins-years" data-years='${JSON.stringify(years)}'><h4>${vi ? 'Năm thuận, năm chững' : 'Bright years, quiet years'}</h4>
      <p class="ins-sub2">${vi ? `Mỗi đường là một mảng đời, chấm điểm 1–10 theo sách của ${who}. ★ là năm sáng nhất của mảng đó. Chạm vào một năm để xem điểm.` : `Each line is one part of life, scored 1–10 from ${p.id === state.me.id ? 'your' : who + '’s'} book. ★ marks its brightest year. Tap a year to see the scores.`}</p>
      <div class="lc-legend">${SERIES().map(([k, l, c]) => `<button type="button" class="on" data-s="${k}"><i style="background:${c}"></i>${l}</button>`).join('')}</div>
      <svg class="lc" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${g}<line class="lc-cursor" x1="0" x2="0" y1="${T}" y2="${T + ih}"/></svg>
      <div class="lc-read"></div></div>`;
  }

  // 4 — the ten-year periods of Tử Vi
  if (decs.length) {
    const SE = SERIES().slice(0, 3);
    out += `<div class="card ins-box ins-dec"><h4>${vi ? 'Những chặng 10 năm (đại vận)' : 'The ten-year periods (đại vận)'}</h4>
      <p class="ins-sub2">${vi ? 'Tử Vi chia đời thành từng chặng 10 năm, mỗi chặng do một cung làm chủ — cung ấy cho biết chặng đó đời xoay quanh điều gì.' : 'Tử Vi divides life into ten-year stretches, each ruled by one palace — the palace tells what that stretch of life turns around.'}</p>
      <div class="dec-row">${decs.map((d, i) => { const nx = decs[i + 1]?.y ?? d.y + 10, isNow = now >= d.y && now < nx;
        return `<div class="dec${isNow ? ' now' : ''}"><div class="dec-y">${d.y}–${nx - 1}${isNow ? `<span>${vi ? 'bây giờ' : 'now'}</span>` : ''}</div><div class="dec-p">${esc(L(d.palace) || '')}</div><div class="dec-a">${esc(L(d.age) || '')}</div>
          <div class="dec-bars">${SE.map(([k, l, c]) => `<div title="${l} ${d[k] ?? ''}"><i style="height:${(d[k] || 0) * 10}%;background:linear-gradient(180deg,${c},${c}55)"></i></div>`).join('')}</div></div>`; }).join('')}</div>
      <div class="dec-leg">${SE.map(([, l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}</div></div>`;
  }
  return `<section class="insights">${out}</section>`;
}

// make the charts answer a tap or a hover
function bindCharts(page) {
  const box = page.querySelector('.ins-years');
  if (box) {
    const years = JSON.parse(box.dataset.years), svg = box.querySelector('svg'), read = box.querySelector('.lc-read'), cur = svg.querySelector('.lc-cursor'), off = new Set();
    const show = (i) => {
      const r = years[i]; if (!r) return; const hit = svg.querySelector(`.lc-hit[data-i="${i}"]`);
      const x = +hit.getAttribute('x') + +hit.getAttribute('width') / 2; cur.setAttribute('x1', x); cur.setAttribute('x2', x); cur.style.opacity = 1;
      svg.querySelectorAll('.lc-dot').forEach(d => d.classList.toggle('hot', d.dataset.i == i));
      read.innerHTML = `<b>${r.y}</b>` + SERIES().filter(([k]) => r[k] != null && !off.has(k)).map(([k, l, c]) => `<span><i style="background:${c}"></i>${l} <b>${r[k]}</b></span>`).join('');
    };
    svg.querySelectorAll('.lc-hit').forEach(h => { h.addEventListener('mouseenter', () => show(+h.dataset.i)); h.addEventListener('click', () => show(+h.dataset.i)); });
    box.querySelectorAll('.lc-legend button').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.s; off.has(k) ? off.delete(k) : off.add(k); b.classList.toggle('on', !off.has(k));
      svg.querySelectorAll(`[data-s="${k}"]`).forEach(el => el.classList.toggle('off', off.has(k)));
    }));
    const ni = years.findIndex(r => r.y === new Date().getFullYear()); show(ni > -1 ? ni : 0);
  }
  const py = page.querySelector('.ins-py');
  if (py) py.querySelectorAll('.py-c').forEach(c => { const f = () => { py.querySelectorAll('.py-c').forEach(x => x.classList.toggle('sel', x === c)); py.querySelector('.py-read').innerHTML = `<b>${c.dataset.y}</b> · ${getLang() === 'vi' ? 'năm cá nhân' : 'personal year'} <b>${c.dataset.n}</b> — ${c.dataset.m}`; }; c.addEventListener('mouseenter', f); c.addEventListener('click', f); });
}

const CAN = { Giáp: ['Mộc', 'dương'], Ất: ['Mộc', 'âm'], Bính: ['Hỏa', 'dương'], Đinh: ['Hỏa', 'âm'], Mậu: ['Thổ', 'dương'], Kỷ: ['Thổ', 'âm'], Canh: ['Kim', 'dương'], Tân: ['Kim', 'âm'], Nhâm: ['Thủy', 'dương'], Quý: ['Thủy', 'âm'] };
const CHI = { Tý: ['Chuột', 'Rat'], Sửu: ['Trâu', 'Ox'], Dần: ['Hổ', 'Tiger'], Mão: ['Mèo', 'Cat'], Thìn: ['Rồng', 'Dragon'], Tỵ: ['Rắn', 'Snake'], Ngọ: ['Ngựa', 'Horse'], Mùi: ['Dê', 'Goat'], Thân: ['Khỉ', 'Monkey'], Dậu: ['Gà', 'Rooster'], Tuất: ['Chó', 'Dog'], Hợi: ['Heo', 'Pig'] };
const HEN = { Mộc: 'Wood', Hỏa: 'Fire', Thổ: 'Earth', Kim: 'Metal', Thủy: 'Water' };
function yearNote(y) {
  const [c, h] = (y || '').split(' '); if (!CAN[c] || !CHI[h]) return '';
  return getLang() === 'vi' ? `Tuổi ${CHI[h][0]} · can ${c} thuộc ${CAN[c][0]} (${CAN[c][1]})` : `Year of the ${CHI[h][1]} · stem ${c} is ${HEN[CAN[c][0]]} (${CAN[c][1] === 'dương' ? 'yang' : 'yin'})`;
}
function systemsHtml(p) {
  const s = p.summary || {}; const a = s.astrology || {}, n = s.numerology || {}, v = s.tuvi || {}, vi = getLang() === 'vi';
  const nil = `<dd class="nil">${t('notYet')}</dd>`;
  const row = (label, val, note, ico = '') => `<dt>${ico ? `<span class="row-ico">${ico}</span>` : ''}${label}</dt>${val ? `<dd><span class="row-val">${val}</span>${note ? `<small class="row-note">${esc(note)}</small>` : ''}</dd>` : nil}`;
  const sign = (z) => z ? `<span class="zg-inline">${zodiacGlyph(z)}</span> ${esc(vi ? ZVI[z] || z : z)}` : '';
  const nn = (k) => L((n.notes || {})[k]);
  return `<div class="systems">
    <article class="glass sys sys-astro"><img class="sys-art" src="/assets/zodiac.webp" alt="" aria-hidden="true">${I.sigilAstro('sigil')}<h3>${t('sysAstro')}</h3><div class="s-sub">${t('sysAstroSub')}</div>
      <dl>${row(t('sun'), sign(a.sun))}${row(t('moon'), sign(a.moon))}${row(t('rising'), sign(a.rising))}</dl></article>
    <article class="glass sys sys-num"><img class="sys-art" src="/assets/constellation.webp" alt="" aria-hidden="true">${I.sigilNum('sigil')}<h3>${t('sysNum')}</h3><div class="s-sub">${t('sysNumSub')}</div>
      <dl>${row(t('lifePath'), n.life_path != null ? `<b class="num">${n.life_path}</b>` : '', nn('life_path'), '✧')}${row(t('expression'), n.expression != null ? `<b class="num">${n.expression}</b>` : '', nn('expression'), '❋')}${row(t('soulUrge'), n.soul_urge != null ? `<b class="num">${n.soul_urge}</b>` : '', nn('soul_urge'), '♡')}</dl></article>
    <article class="glass sys sys-tuvi"><img class="sys-art" src="/assets/ziwei.webp" alt="" aria-hidden="true">${I.sigilTuvi('sigil')}<h3>${t('sysTuvi')}</h3><div class="s-sub">${t('sysTuviSub')}</div>
      <dl>${row(t('tvYear'), esc(v.year || ''), yearNote(v.year))}${row(t('tvElement'), esc(v.element || ''), L(v.element_note))}${row(t('tvMain'), esc(v.main_stars || ''), L(v.main_note))}</dl></article>
  </div>`;
}

async function renderHome() {
  const me = state.me;
  const li = (txt) => `<li>${I.icon.spark}<span>${txt}</span></li>`;
  const card = (key, href, art, emblem, tier, title, desc, items, cta, status) => `
    <a class="glass feature f-${key}" href="${href}">
      <div class="f-art"><img src="/assets/${art}" alt=""><span class="f-sink"></span><span class="f-emblem">${emblem}</span></div>
      <div class="f-body"><div class="f-top"><span class="tier-lbl">${tier}</span>${status}</div>
        <h3>${title}</h3><p>${desc}</p>
        <ul class="f-list">${items.map(li).join('')}</ul>
        <span class="f-cta"><span>${cta}</span>${I.icon.arrow}</span></div>
      <span class="spot"></span></a>`;
  const page = shell('home', `
    <section class="home-hero">
      <div class="greeting">
        ${(() => { const sun = me.summary?.astrology?.sun; const g = zodiacGlyph(sun); return `<span class="g-ring" title="${esc(sun || '')}">${g ? `<span class="zg">${g}</span>` : `<span>${avIn(me)}</span>`}</span>`; })()}
        <div><small>${t('welcomeName')}</small><strong>${esc(nameOf(me))}</strong></div>
      </div>
      ${slogan('h1')}
      <p class="lead">${t('homeLead')}</p>
      <div class="cta-row">
        <a class="btn btn-lux btn-lg" href="#/archive">${I.icon.book}<span>${t('ctaMyBook')}</span></a>
        <a class="btn btn-quiet btn-lg" href="#/profile/${me.id}">${I.icon.user}<span>${t('ctaPassport')}</span></a>
      </div>
      <div class="hero-more"><button type="button" id="heroReplay">${I.star4()} ${getLang() === 'vi' ? 'Xem lại đoạn mở đầu' : 'Replay the opening'}</button><a href="#tiers" data-scroll>${getLang() === 'vi' ? 'Tới ba tầng' : 'Go to the three tiers'} ${I.icon.down}</a></div>
    </section>
    <hr class="home-div">
    <section class="kin-sec"><div class="eyebrow">${getLang() === 'vi' ? 'Vòng tròn của bạn' : 'Your circle'}</div><div class="glass kin-wrap" data-base="${me.id}"></div></section>
    <hr class="home-div">
    <section class="features" id="tiers">
      <header class="sec-head"><div class="eyebrow">Aster &amp; Hour</div><h2>${t('whereStart')}</h2><p>${t('whereSub')}</p></header>
      <div class="feature-grid">
        ${card('archive', '#/archive', 'art-archive.webp', I.emblemArchive(), t('tierI'), 'The Archive', t('archiveDesc'), [t('fA1'), t('fA2'), t('fA3')], t('ctaOpenBook'), `<span class="status s-writing" data-fs="book">${t('sWriting')}</span>`)}
        ${card('conn', '#/connections', 'art-connections.webp', I.emblemConnections(), t('tierII'), 'The Connections', t('connectionsDesc'), [t('fC1'), t('fC2'), t('fC3')], t('ctaSeeConn'), `<span class="status s-writing" data-fs="conn">${t('sPreparing')}</span>`)}
        ${card('obs soon', '#/observatory', 'art-observatory.webp', I.emblemObservatory(), t('tierIII'), 'The Observatory', t('observatoryDesc'), [t('fO1'), t('fO2'), t('fO3')], t('ctaPreview'), `<span class="status s-soon">${t('sSoon')}</span>`)}
      </div>
    </section>
    `, 'home');
  mountKin(page);
  $$('.feature', page).forEach(c => c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }));
  $('#heroReplay', page)?.addEventListener('click', () => playIntro(getLang()));
  $('[data-scroll]', page)?.addEventListener('click', (e) => { e.preventDefault(); document.getElementById('tiers')?.scrollIntoView({ behavior: 'smooth' }); });
  try {
    const { data: reps } = await sb.from('reports').select('id,kind,owner_id,partner_id,status');
    if (!page.isConnected) return;
    const mine = (reps || []).filter(r => r.status === 'published');
    const book = mine.some(r => r.kind === 'archive' && r.owner_id === me.id);
    const conns = mine.filter(r => r.kind === 'connection' && (r.owner_id === me.id || r.partner_id === me.id)).length;
    const fb = $('[data-fs="book"]', page); if (fb && book) { fb.className = 'status s-ready'; fb.textContent = t('sReady'); }
    const fc = $('[data-fs="conn"]', page); if (fc && conns) { fc.className = 'status s-ready'; fc.textContent = `${conns} report`; }
  } catch (e) { console.warn(e); }
}

// everyone you are connected to, grouped like the Connections page, each opening their profile
function renderPeople() {
  const vi = getLang() === 'vi', me = state.me;
  const others = state.people.filter(p => p.id !== me.id);
  const kinds = [['family', vi ? 'Gia đình' : 'Family', I.markFamily()], ['friend', vi ? 'Bạn bè' : 'Friends', I.markFriend()]];
  const inKind = (p, k) => (p.groups || []).some(g => g.kind === k);
  const card = (p) => { const a = (p.summary || {}).astrology || {}, n = (p.summary || {}).numerology || {};
    return `<a class="pp-card" style="--d:${(p.id.charCodeAt(0) % 7) * -0.6}s" href="${p.can_view ? '#/profile/' + p.id : '#/connections'}">
      <span class="avatar">${avIn(p)}</span><span class="pp-nm">${esc(shortName(p))}</span>${shortName(p) !== nameOf(p) ? `<span class="pp-full">${esc(nameOf(p))}</span>` : ''}
      <span class="pp-tags">${a.sun ? `<span>${zodiacGlyph(a.sun)} ${esc(vi ? ZVI[a.sun] || a.sun : a.sun)}</span>` : ''}${n.life_path != null ? `<span>✧ ${n.life_path}</span>` : ''}</span>
      ${p.can_view ? '' : `<span class="pp-lock">${vi ? 'Chưa được chia sẻ' : 'Not shared'}</span>`}</a>`; };
  const groups = kinds.map(([k, l, ic]) => { const ps = others.filter(p => inKind(p, k)); return ps.length ? `<section class="pp-group pp-${k}"><h3><span class="grp-ico">${ic}</span>${l}<span class="grp-n">${ps.length}</span></h3><div class="pp-grid">${ps.map(card).join('')}</div></section>` : ''; }).join('');
  const rest = others.filter(p => !kinds.some(([k]) => inKind(p, k)));
  shell('connections', `<div class="page-head"><div class="eyebrow">${vi ? 'Những người của bạn' : 'Your people'}</div><h1>${vi ? 'Hồ sơ bạn bè & người thân' : 'Friends’ profiles'}</h1><p>${vi ? 'Chạm vào một người để xem hồ sơ của họ.' : 'Tap someone to open their profile.'}</p></div>
    ${groups}${rest.length ? `<section class="pp-group"><h3>${vi ? 'Khác' : 'Others'}</h3><div class="pp-grid">${rest.map(card).join('')}</div></section>` : ''}
    ${!others.length ? `<p class="mute" style="text-align:center">${vi ? 'Chưa có ai trong vòng kết nối.' : 'No one in your circle yet.'}</p>` : ''}`);
}

async function renderProfile(id) {
  const p = person(id);
  if (!p || !p.can_view) { shell('', `<div class="empty-state">${I.sigilTuvi()}<p>${t('noAccess')}</p></div>`, 'plain'); return; }
  const lang = getLang();
  const born = p.birth_date ? `${t('born')} ${fmtDate(p.birth_date, lang)}${p.birth_time ? ` ${t('at')} ${p.birth_time.slice(0, 5)}` : ''}${p.birth_place ? ` ${t('in')} ${esc(p.birth_place)}` : ''}` : t('notYet');
  const chips = (p.groups || []).map(g => `<span class="chip ${g.kind}">${t(g.kind)}</span>`).join('');
  const page = shell(id === state.me.id ? '' : 'connections', `
    <section class="profile-head">
      ${id === state.me.id ? `<button type="button" class="ava-edit" id="avaEdit" title="${getLang() === 'vi' ? 'Đổi ảnh đại diện' : 'Change portrait'}"><span class="avatar">${avIn(p)}</span><span class="ava-pen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg></span></button>` : `<span class="avatar">${avIn(p)}</span>`}
      <div><div class="eyebrow">${t('profileOf')}</div><h1>${esc(nameOf(p))}</h1>
      <div class="meta">${p.full_name && p.full_name !== nameOf(p) ? esc(p.full_name) + ' · ' : ''}${born}</div><div style="margin-top:6px">${p.role === 'admin' ? `<span class="chip admin">${t('admin')}</span>` : ''}${chips}</div></div>
    </section>
    ${systemsHtml(p)}
    ${insightsHtml(p)}
    <div class="kin-sec card ins-box"><div class="kin-wrap" data-base="${p.id}"></div></div>
    <div class="chartpair">
      <div class="card chartbox"><h4>${I.sigilTuvi()} ${t('chartTuvi')}${isAdmin() ? `<button type="button" class="chart-pen" data-field="tuvi" title="${getLang() === 'vi' ? 'Đổi ảnh' : 'Change picture'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg></button>` : ''}</h4><div class="frame empty" data-path="${esc(p.tuvi_chart_path || '')}">${I.sigilTuvi()}${t('chartMissing')}</div></div>
      <div class="card chartbox"><h4>${I.sigilAstro()} ${t('chartNatal')}${isAdmin() ? `<button type="button" class="chart-pen" data-field="natal" title="${getLang() === 'vi' ? 'Đổi ảnh' : 'Change picture'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg></button>` : ''}</h4><div class="frame empty" data-path="${esc(p.natal_chart_path || '')}">${I.sigilAstro()}${t('chartMissing')}</div></div>
    </div>`, 'plain');
  bindCharts(page); mountKin(page);
  page.querySelector('#avaEdit')?.addEventListener('click', () => askAvatar(true));
  // a family member's book can be opened from their profile
  sb.from('reports').select('id').eq('kind', 'archive').eq('owner_id', p.id).eq('status', 'published').limit(1).then(({ data }) => {
    if (!data || !data[0] || !page.isConnected) return;
    const vi = getLang() === 'vi', mine = p.id === state.me.id;
    page.querySelector('.profile-head > div')?.insertAdjacentHTML('beforeend', `<div style="margin-top:14px"><a class="btn btn-lux btn-sm" href="#/read/${data[0].id}">${I.icon.book} <span>${mine ? (vi ? 'Mở cuốn sách của tôi' : 'Open my book') : (vi ? 'Đọc cuốn sách của ' : 'Read the book of ') + esc(shortName(p))}</span></a></div>`);
  });
  const showChart = async (fr) => {
    const path = fr.dataset.path; if (!path) return;
    const url = await signedUrl('charts', path); if (!url) return;
    fr.classList.remove('empty'); fr.innerHTML = `<img src="${esc(url)}" alt="" title="${t('enlarge')}">`;
    fr.onclick = () => lightbox(url);
  };
  // the keeper can drop a new chart picture straight onto anyone's profile
  page.querySelectorAll('.chart-pen').forEach(b => b.addEventListener('click', () => {
    const field = b.dataset.field, col = field === 'tuvi' ? 'tuvi_chart_path' : 'natal_chart_path', fr = b.closest('.chartbox').querySelector('.frame');
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => {
      const file = inp.files[0]; if (!file) return;
      fr.classList.add('busy'); b.disabled = true;
      try {
        const path = `people/${p.id}/${field}-${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`;
        const { error } = await sb.storage.from('charts').upload(path, file, { contentType: file.type }); if (error) throw error;
        const old = p[col];
        const { error: e2 } = await sb.from('profiles').update({ [col]: path }).eq('id', p.id); if (e2) throw e2;
        if (old) sb.storage.from('charts').remove([old]);
        p[col] = path; const pp = person(p.id); if (pp) pp[col] = path; fr.dataset.path = path;
        await showChart(fr); toast(getLang() === 'vi' ? 'Đã đổi ảnh' : 'Picture updated');
      } catch (e) { fail(e); } finally { fr.classList.remove('busy'); b.disabled = false; }
    };
    inp.click();
  }));
  for (const fr of $$('.frame[data-path]', page)) await showChart(fr);
}

function renderSettings() {
  const me = state.me;
  const page = shell('', `
    <div class="page-head"><h1>${t('settingsTitle')}</h1><div class="rule">${I.star4()}</div></div>
    <div style="max-width:560px;margin:0 auto">
      <div class="card panel"><h3>${t('email')}</h3><p class="mute" style="margin-top:-6px;font-size:15px">${t('emailWhy')}</p>
        <div class="field">${I.icon.mail}<input id="sEm" type="email" value="${esc(me.contact_email || '')}" placeholder="name@example.com"></div>
        <div style="margin-top:14px"><button class="btn btn-sm btn-gold" id="sEmGo">${t('saveEmail')}</button></div></div>
      <div class="card panel"><h3>${t('changePw')}</h3>
        <form id="pwForm"><input type="text" autocomplete="username" value="${esc(me.username)}" hidden>
        <div class="field">${I.icon.lock}<input id="sPw" type="password" autocomplete="new-password" placeholder="${t('newPassword')}"></div>
        <div style="margin-top:14px"><button class="btn btn-sm btn-gold" type="submit">${t('changePw')}</button></div></form></div>
      <div class="card panel"><h3>${t('language')}</h3>${langSwitch()}</div>
    </div>`, 'plain');
  $('#sEmGo').addEventListener('click', async () => {
    try { await rpc('update_my_settings', { p_email: $('#sEm').value.trim(), p_lang: null }); me.contact_email = $('#sEm').value.trim(); toast(t('emailSaved')); } catch (e) { fail(e); }
  });
  $('#pwForm').addEventListener('submit', async (e) => {
    e.preventDefault(); const v = $('#sPw').value;
    if (v.length < 6) return toast(t('pwShort'), true);
    try { await rpc('change_my_password', { p_password: v }); $('#sPw').value = ''; toast(t('pwChanged')); } catch (err) { fail(err); }
  });
}

// relationship between me and someone, from shared groups
export function relationWith(p) {
  const mine = new Set((state.me.groups || []).map(g => g.id));
  const shared = (p.groups || []).filter(g => mine.has(g.id)).map(g => g.kind);
  if (shared.includes('family')) return 'family';
  if (shared.includes('lover')) return 'lover';
  return 'friend';
}

async function renderConnections(tab) {
  const me = state.me; tab = tab || 'family';
  let reports = [];
  try { const { data, error } = await sb.from('reports').select('id,owner_id,partner_id,relation,title,lang,chart_paths,status').eq('kind', 'connection'); if (error) throw error; reports = data; } catch (e) { fail(e); }
  const books = {}; // their own book, when it can be opened
  try { const { data } = await sb.from('reports').select('id,owner_id').eq('kind', 'archive').eq('status', 'published'); (data || []).forEach(r => { books[r.owner_id] = r.id; }); } catch (e) {}
  const vi = getLang() === 'vi';
  const others = state.people.filter(p => p.id !== me.id).map(p => ({ p, rel: relationWith(p) }))
    // members only see people they are actually linked to by a group (friends: the keeper only)
    .filter(({ p }) => isAdmin() || (p.groups || []).some(g => (me.groups || []).some(m => m.id === g.id)));
  const pairReport = (pid) => {
    const rs = reports.filter(r => (r.owner_id === me.id && r.partner_id === pid) || (r.partner_id === me.id && r.owner_id === pid) || (isAdmin() && (r.owner_id === pid || r.partner_id === pid) && (r.owner_id === me.id || r.partner_id === me.id)));
    return rs.find(r => r.lang === getLang()) || rs[0];
  };
  // admin also sees reports between two other people
  const thirdParty = isAdmin() ? reports.filter(r => r.owner_id !== me.id && r.partner_id !== me.id) : [];
  const list = others.filter(o => o.rel === tab);
  const counts = { family: others.filter(o => o.rel === 'family').length, friend: others.filter(o => o.rel === 'friend').length };
  const tabBtn = (k, mark, extra = '') => `<a class="rel-tab ${tab === k ? 'on' : ''}" href="#/connections/${k}">${mark} ${t(k === 'friend' ? 'friends' : k)} ${extra}</a>`;
  let body;
  if (tab === 'lover') {
    body = `<div class="card obs-card" style="max-width:640px;margin:0 auto"><span class="orbit"></span>${I.markLover('big')}<h3>${t('lover')}</h3><p>${t('loverSoon')}</p><span class="badge">${t('upcoming')}</span></div>`;
  } else if (!list.length) {
    body = `<div class="empty-state">${I.emblemConnections()}<p>${t('noConnections')}</p></div>`;
  } else {
    // constellation layout
    const n = list.length;
    const nodes = list.map((o, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n + (n === 1 ? Math.PI / 2 : 0); return { ...o, x: 50 + Math.cos(a) * 38, y: 50 + Math.sin(a) * 36 }; });
    body = `<div class="constellation">
      <svg class="lines" viewBox="0 0 100 100" preserveAspectRatio="none">${nodes.map(nd => `<line x1="50" y1="50" x2="${nd.x}" y2="${nd.y}" stroke="rgba(216,191,148,.45)" stroke-width=".15" stroke-dasharray=".6 .8" vector-effect="non-scaling-stroke"/>`).join('')}</svg>
      <button class="node me" style="left:50%;top:50%" type="button"><span class="avatar">${avIn(me)}</span><span>${t('you')}</span></button>
      ${nodes.map(nd => `<button class="node" type="button" data-go="${nd.p.id}" style="left:${nd.x}%;top:${nd.y}%"><span class="avatar ghost">${avIn(nd.p)}</span><span>${esc(shortName(nd.p))}</span></button>`).join('')}
    </div>
    <div class="conn-grid">${list.map(({ p, rel }) => {
      const r = pairReport(p.id);
      return `<article class="card conn" id="c-${p.id}">
        <div class="pair"><span class="avatar sm">${avIn(me)}</span><span class="link">${I.star4()}</span><span class="avatar sm ghost">${avIn(p)}</span></div>
        <div><h3>${esc(nameOf(p))}</h3><span class="chip ${rel}">${rel === 'family' ? I.markFamily() : I.markFriend()} ${t(rel)}</span></div>
        ${r && r.chart_paths?.length ? `<div class="thumbs" data-charts='${esc(JSON.stringify(r.chart_paths))}'></div>` : ''}
        <div class="row">
          ${r ? `<a class="btn btn-sm btn-gold" href="#/read/${r.id}">${t('openReport')}</a>` : `<span class="badge">${t('reportSoon')}</span>`}
          ${books[p.id] ? `<a class="btn btn-sm" href="#/read/${books[p.id]}">${vi ? `Xem sách của ${esc(shortName(p))}` : `View ${esc(shortName(p))}’s report`}</a>` : p.can_view ? `<a class="btn btn-sm" href="#/profile/${p.id}">${vi ? `Xem hồ sơ của ${esc(shortName(p))}` : `View ${esc(shortName(p))}’s profile`}</a>` : ''}
        </div></article>`;
    }).join('')}
    ${thirdParty.filter(r => r.relation === tab).map(r => { const a = person(r.owner_id), b = person(r.partner_id); return `<article class="card conn">
        <div class="pair"><span class="avatar sm ghost">${avIn(a)}</span><span class="link">${I.star4()}</span><span class="avatar sm ghost">${avIn(b)}</span></div>
        <div><h3>${esc(nameOf(a))} &amp; ${esc(nameOf(b))}</h3><span class="chip ${r.relation}">${t(r.relation)}</span></div>
        <div class="row"><a class="btn btn-sm btn-gold" href="#/read/${r.id}">${t('openReport')}</a></div></article>`; }).join('')}
    </div>`;
  }
  const page = shell('connections', `
    <div class="page-head"><div class="eyebrow">${t('tierII')}</div><h1>${t('connTitle')}</h1><p>${t('connIntro')}</p><div class="rule">${I.star4()}</div></div>
    <div class="rel-tabs">${tabBtn('family', I.markFamily())}${tabBtn('friend', I.markFriend())}${tabBtn('lover', I.markLover(), `<span class="badge">${t('upcoming')}</span>`)}</div>
    ${body}`, 'plain');
  $$('[data-go]', page).forEach(b => b.addEventListener('click', () => { const el = document.getElementById('c-' + b.dataset.go); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); el?.animate([{ boxShadow: '0 0 0 1px #d8bf94, 0 0 40px rgba(216,191,148,.5)' }, { boxShadow: 'none' }], { duration: 1800 }); }));
  for (const th of $$('.thumbs', page)) {
    for (const path of JSON.parse(th.dataset.charts).slice(0, 4)) {
      const url = await signedUrl('charts', path); if (!url) continue;
      const img = document.createElement('img'); img.src = url; img.alt = ''; img.addEventListener('click', () => lightbox(url)); th.appendChild(img);
    }
  }
}

function renderObservatory() {
  const li = (txt) => `<li>${I.icon.spark}<span>${txt}</span></li>`;
  shell('observatory', `
    <div class="page-head"><div class="eyebrow">${t('tierIII')}</div><h1>${t('obsTitle')}</h1><p>${t('obsIntro')}</p><div class="rule">${I.star4()}</div></div>
    <div class="obs">
      <article class="glass feature f-obs obs-item">
        <div class="f-art"><img src="/assets/art-observatory.webp" alt=""><span class="f-sink"></span><span class="f-emblem f-mark">${I.markWeekly()}</span></div>
        <div class="f-body"><div class="f-top"><span class="tier-lbl">${t('weekly')}</span><span class="status s-soon">${t('upcoming')}</span></div>
          <h3>${t('weekly')}</h3><p>${t('weeklyDesc')}</p>
          <ul class="f-list">${li(t('obsW1'))}${li(t('obsW2'))}</ul></div></article>
      <article class="glass feature f-curio obs-item">
        <div class="f-art"><img class="contain" src="/assets/constellation.webp" alt=""><span class="f-sink"></span><span class="f-emblem f-mark">${I.markCurio()}</span></div>
        <div class="f-body"><div class="f-top"><span class="tier-lbl">${t('curiosities')}</span><span class="status s-soon">${t('upcoming')}</span></div>
          <h3>${t('curiosities')}</h3><p>${t('curiositiesDesc')}</p>
          <div class="curio-row">${I.markCurio()}<span>${t('spiritAnimal')}</span><span class="status s-soon">${t('upcoming')}</span></div></div></article>
    </div>`, 'plain');
}

// ---------------- router ----------------
export async function route() {
  if (!state.session) return renderLogin();
  const parts = (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  const [view, a] = parts;
  if (view !== 'read') closeReader();
  try {
    switch (view) {
      case 'home': return renderHome();
      case 'archive': { const page = shell('archive', '', 'plain'); return renderArchive(page, a); }
      case 'read': return openReader(a);
      case 'connections': return renderConnections(a);
      case 'observatory': return renderObservatory();
      case 'profile': return renderProfile(a || state.me.id);
      case 'settings': return renderSettings();
      case 'people': return renderPeople();
      case 'admin': if (!isAdmin()) { location.hash = '#/home'; return; } { const page = shell('admin', '', 'plain'); return renderAdmin(page, a); }
      default: location.hash = '#/home';
    }
  } catch (e) { fail(e); }
}
addEventListener('hashchange', route);

sb.auth.onAuthStateChange((evt) => { if (evt === 'SIGNED_OUT' && state.session) { state.session = null; renderLogin(); } });

// boot
(async () => {
  const { data } = await sb.auth.getSession();
  if (data.session) await afterSignIn(false); else renderLogin();
})();
