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
      <span class="corner-fire" aria-hidden="true"></span><img class="corner-star" src="/assets/glint.webp" alt="" aria-hidden="true"><span class="card-light" aria-hidden="true"></span><span class="edge-run" aria-hidden="true"><i></i></span>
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
          <div class="who">${esc(nameOf(me))}<div class="mute" style="font-size:13px;font-family:var(--serif)">${isAdmin() ? t('admin') : t('member')}</div></div>
          <div class="m-nav">${nav.map(([k, l, ic]) => `<a href="#/${k}" class="${active === k ? 'on' : ''}">${ic} ${l}</a>`).join('')}</div>
          <a href="#/profile/${me.id}">${I.icon.user} ${t('profile')}</a>
          <a href="#/settings">${I.icon.gear} ${t('settings')}</a>
          ${isAdmin() ? `<a href="#/admin">${I.icon.desk} ${t('navAdmin')}</a>` : ''}
          <button type="button" id="pickAva">${I.icon.user} ${getLang() === 'vi' ? 'Đổi ảnh đại diện' : 'Change portrait'}</button>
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
  $('#pickAva').addEventListener('click', () => askAvatar(true));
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
function miniWheel(s) {
  const a = s.astrology || {}, P = (s.planets || []).filter(p => PG[p.name]);
  if (!P.length) return '';
  const R = 110, c = 120, ai = ZS.indexOf(a.rising), ascLon = ai < 0 ? 0 : ai * 30 + (a.rising_deg ?? 15);
  const pt = (lon, r) => { const th = (180 + (lon - ascLon)) * Math.PI / 180; return [c + r * Math.cos(th), c - r * Math.sin(th)]; };
  let g = `<circle cx="${c}" cy="${c}" r="${R}" class="w-o"/><circle cx="${c}" cy="${c}" r="${R - 22}" class="w-i"/><circle cx="${c}" cy="${c}" r="34" class="w-c"/>`;
  ZS.forEach((z, k) => {
    const [x1, y1] = pt(k * 30, R), [x2, y2] = pt(k * 30, R - 22); g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="w-l"/>`;
    const [tx, ty] = pt(k * 30 + 15, R - 11); const el = Object.keys(ELEM).find(e => ELEM[e].includes(z));
    g += `<text x="${tx}" y="${ty}" class="w-z" fill="${ELC[el]}">${zodiacGlyph(z)}</text>`;
  });
  if (ai >= 0) { const [x1, y1] = pt(ascLon, R), [x2, y2] = pt(ascLon + 180, R); g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="w-asc"/><text x="${x1 - 4}" y="${y1 - 6}" class="w-at">ASC</text>`; }
  const ord = P.map(p => ({ ...p, lon: ZS.indexOf(p.sign) * 30 + p.deg })).sort((x, y) => x.lon - y.lon);
  let prev = -99, lane = 0;
  ord.forEach(p => {
    lane = p.lon - prev < 9 ? (lane + 1) % 3 : 0; prev = p.lon;
    const r = R - 36 - lane * 15, [x, y] = pt(p.lon, r), [dx, dy] = pt(p.lon, R - 22);
    g += `<line x1="${dx}" y1="${dy}" x2="${x}" y2="${y}" class="w-t"/><text x="${x}" y="${y}" class="w-p${p.name === 'Sun' || p.name === 'Moon' ? ' big' : ''}"><title>${p.name} · ${p.sign} ${p.deg}°</title>${PG[p.name]}</text>`;
  });
  return `<svg viewBox="0 0 240 240" class="mini-wheel" role="img" aria-label="Birth chart">${g}</svg>`;
}
function insightsHtml(p) {
  const s = p.summary || {}, vi = getLang() === 'vi', a = s.astrology || {}, n = s.numerology || {}, v = s.tuvi || {};
  if (!s.essence && !(s.planets || []).length && !(s.eight || []).length) return '';
  // elements of the ten planets
  const main = (s.planets || []).filter(q => !['Chiron', 'North Node'].includes(q.name));
  const cnt = Object.fromEntries(Object.keys(ELEM).map(e => [e, main.filter(q => ELEM[e].includes(q.sign)).length]));
  const tot = Math.max(1, main.length);
  const bars = main.length ? `<div class="el-bars">${Object.keys(ELEM).map(e => `<div class="el-row"><span>${vi ? ELVI[e] : e}</span><i><b style="width:${cnt[e] / tot * 100}%;background:${ELC[e]}"></b></i><em>${cnt[e]}</em></div>`).join('')}</div>` : '';
  const big3 = [['☉', vi ? 'Mặt Trời' : 'Sun', a.sun], ['☽', vi ? 'Mặt Trăng' : 'Moon', a.moon], ['↑', vi ? 'Cung mọc' : 'Rising', a.rising]].filter(x => x[2])
    .map(([g, l, z]) => `<div class="b3"><span class="b3g">${g}</span><span class="b3l">${l}</span><span class="b3z">${zodiacGlyph(z)} ${vi ? ZVI[z] || z : z}</span></div>`).join('');
  const NL = [['life_path', vi ? 'Chủ đạo' : 'Life path'], ['expression', vi ? 'Sứ mệnh' : 'Expression'], ['soul_urge', vi ? 'Linh hồn' : 'Soul'], ['personality', vi ? 'Nhân cách' : 'Personality']];
  const nums = NL.filter(([k]) => n[k] != null).map(([k, l]) => `<div class="nm-m"><span class="nm-n">${n[k]}</span><span class="nm-l">${l}</span><span class="nm-t">${esc(L((n.notes || {})[k]))}</span></div>`).join('');
  const hanh = (v.element || '').split(' ').pop(), hc = HANH[hanh] || '#d8bf94';
  const tv = v.element || v.year || v.main_stars ? `<div class="tv-badge" style="--hc:${hc}"><span class="tv-orb">${esc(hanh || '')}</span><div><b>${esc(v.element || '')}</b><span>${esc(v.year || '')}</span>${v.main_stars ? `<em>${vi ? 'Mệnh' : 'Life palace'}: ${esc(v.main_stars)}</em>` : ''}</div></div>` : '';
  const SYS = { tuvi: ['Tử Vi', '#e0b470'], astro: [vi ? 'Bản đồ sao' : 'Birth chart', '#9fc3ff'], num: [vi ? 'Thần số' : 'Numerology', '#c9a0ff'] };
  const eight = (s.eight || []).map((c, i) => `<button type="button" class="ins-card" style="--sc:${SYS[c.sys]?.[1] || '#d8bf94'};animation-delay:${i * 50}ms">
      <span class="ic-sys">${SYS[c.sys]?.[0] || ''} · ${esc(L(c.label))}</span><span class="ic-v">${esc(c.v)}</span><span class="ic-g">${esc(L(c.gist))}</span>
      <span class="ic-more"><b>${esc(L(c.head))}</b>${esc(L(c.text))}</span></button>`).join('');
  return `<section class="insights">
    ${s.essence ? `<blockquote class="ins-essence">${esc(L(s.essence))}</blockquote>` : ''}
    <div class="ins-row">
      ${main.length ? `<div class="card ins-box"><h4>${I.sigilAstro()} ${vi ? 'Bầu trời lúc bạn sinh' : 'The sky you were born under'}</h4><div class="ins-astro">${miniWheel(s)}<div>${big3}${bars}</div></div></div>` : ''}
      ${nums ? `<div class="card ins-box"><h4>${I.sigilNum ? I.sigilNum() : '✦'} ${vi ? 'Những con số của bạn' : 'Your numbers'}</h4><div class="nm-grid">${nums}</div></div>` : ''}
      ${tv ? `<div class="card ins-box"><h4>${I.sigilTuvi()} ${vi ? 'Tử Vi trong một dòng' : 'Tử Vi in a line'}</h4>${tv}</div>` : ''}
    </div>
    ${eight ? `<h3 class="ins-h">${vi ? 'Tám điều làm nên ' : 'Eight things that make '}${p.id === state.me.id ? (vi ? 'bạn' : 'you') : esc(shortName(p))}</h3><p class="ins-sub">${vi ? 'Chạm vào từng thẻ để đọc vì sao.' : 'Tap a card to read why.'}</p><div class="ins-grid">${eight}</div>` : ''}
  </section>`;
}

function systemsHtml(p) {
  const s = p.summary || {}; const a = s.astrology || {}, n = s.numerology || {}, v = s.tuvi || {};
  const row = (label, val) => `<dt>${label}</dt><dd class="${val ? '' : 'nil'}">${val ? esc(val) : t('notYet')}</dd>`;
  return `<div class="systems">
    <article class="glass sys sys-astro"><img class="sys-art" src="/assets/zodiac.webp" alt="" aria-hidden="true">${I.sigilAstro('sigil')}<h3>${t('sysAstro')}</h3><div class="s-sub">${t('sysAstroSub')}</div>
      <dl>${a.sun ? `<dt>${t('sun')}</dt><dd><span class="zg-inline">${zodiacGlyph(a.sun)}</span> ${esc(a.sun)}</dd>` : row(t('sun'), a.sun)}${row(t('moon'), a.moon)}${row(t('rising'), a.rising)}</dl></article>
    <article class="glass sys sys-num"><img class="sys-art" src="/assets/constellation.webp" alt="" aria-hidden="true">${I.sigilNum('sigil')}<h3>${t('sysNum')}</h3><div class="s-sub">${t('sysNumSub')}</div>
      <dl>${row(t('lifePath'), n.life_path)}${row(t('expression'), n.expression)}${row(t('soulUrge'), n.soul_urge)}</dl></article>
    <article class="glass sys sys-tuvi"><img class="sys-art" src="/assets/ziwei.webp" alt="" aria-hidden="true">${I.sigilTuvi('sigil')}<h3>${t('sysTuvi')}</h3><div class="s-sub">${t('sysTuviSub')}</div>
      <dl>${row(t('tvYear'), v.year)}${row(t('tvElement'), v.element)}${row(t('tvMain'), v.main_stars)}</dl></article>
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
      <a class="scroll-cue" href="#tiers" data-scroll>${t('scroll')} ${I.icon.down}</a>
    </section>
    <section class="features" id="tiers">
      <header class="sec-head"><div class="eyebrow">Aster &amp; Hour</div><h2>${t('whereStart')}</h2><p>${t('whereSub')}</p></header>
      <div class="feature-grid">
        ${card('archive', '#/archive', 'art-archive.webp', I.emblemArchive(), t('tierI'), 'The Archive', t('archiveDesc'), [t('fA1'), t('fA2'), t('fA3')], t('ctaOpenBook'), `<span class="status s-writing" data-fs="book">${t('sWriting')}</span>`)}
        ${card('conn', '#/connections', 'art-connections.webp', I.emblemConnections(), t('tierII'), 'The Connections', t('connectionsDesc'), [t('fC1'), t('fC2'), t('fC3')], t('ctaSeeConn'), `<span class="status s-writing" data-fs="conn">${t('sPreparing')}</span>`)}
        ${card('obs soon', '#/observatory', 'art-observatory.webp', I.emblemObservatory(), t('tierIII'), 'The Observatory', t('observatoryDesc'), [t('fO1'), t('fO2'), t('fO3')], t('ctaPreview'), `<span class="status s-soon">${t('sSoon')}</span>`)}
      </div>
    </section>
    <section class="passport">
      <header class="sec-head left"><div class="eyebrow">${t('journey')}</div><h2>${esc(nameOf(me))}</h2><p>${t('passportSub')} <a href="#/profile/${me.id}" class="gold">${t('viewProfile')} ${I.icon.arrow}</a></p></header>
      ${systemsHtml(me)}
    </section>`, 'home');
  $$('.feature', page).forEach(c => c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }));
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

async function renderProfile(id) {
  const p = person(id);
  if (!p || !p.can_view) { shell('', `<div class="empty-state">${I.sigilTuvi()}<p>${t('noAccess')}</p></div>`, 'plain'); return; }
  const lang = getLang();
  const born = p.birth_date ? `${t('born')} ${fmtDate(p.birth_date, lang)}${p.birth_time ? ` ${t('at')} ${p.birth_time.slice(0, 5)}` : ''}${p.birth_place ? ` ${t('in')} ${esc(p.birth_place)}` : ''}` : t('notYet');
  const chips = (p.groups || []).map(g => `<span class="chip ${g.kind}">${t(g.kind)}</span>`).join('');
  const page = shell(id === state.me.id ? '' : 'connections', `
    <section class="profile-head">
      <span class="avatar">${avIn(p)}</span>
      <div><div class="eyebrow">${t('profileOf')}</div><h1>${esc(nameOf(p))}</h1>
      <div class="meta">${p.full_name && p.full_name !== nameOf(p) ? esc(p.full_name) + ' · ' : ''}${born}</div><div style="margin-top:6px">${p.role === 'admin' ? `<span class="chip admin">${t('admin')}</span>` : ''}${chips}</div></div>
    </section>
    ${insightsHtml(p)}
    ${systemsHtml(p)}
    <div class="chartpair">
      <div class="card chartbox"><h4>${I.sigilTuvi()} ${t('chartTuvi')}</h4><div class="frame empty" data-path="${esc(p.tuvi_chart_path || '')}">${I.sigilTuvi()}${t('chartMissing')}</div></div>
      <div class="card chartbox"><h4>${I.sigilAstro()} ${t('chartNatal')}</h4><div class="frame empty" data-path="${esc(p.natal_chart_path || '')}">${I.sigilAstro()}${t('chartMissing')}</div></div>
    </div>`, 'plain');
  page.querySelectorAll('.ins-card').forEach(b => b.addEventListener('click', () => b.classList.toggle('open')));
  // a family member's book can be opened from their profile
  sb.from('reports').select('id').eq('kind', 'archive').eq('owner_id', p.id).eq('status', 'published').limit(1).then(({ data }) => {
    if (!data || !data[0] || !page.isConnected) return;
    const vi = getLang() === 'vi', mine = p.id === state.me.id;
    page.querySelector('.profile-head > div')?.insertAdjacentHTML('beforeend', `<div style="margin-top:14px"><a class="btn btn-lux btn-sm" href="#/read/${data[0].id}">${I.icon.book} <span>${mine ? (vi ? 'Mở cuốn sách của tôi' : 'Open my book') : (vi ? 'Đọc cuốn sách của ' : 'Read the book of ') + esc(shortName(p))}</span></a></div>`);
  });
  for (const fr of $$('.frame[data-path]', page)) {
    const path = fr.dataset.path; if (!path) continue;
    const url = await signedUrl('charts', path);
    if (!url) continue;
    fr.classList.remove('empty'); fr.innerHTML = `<img src="${esc(url)}" alt="" title="${t('enlarge')}">`;
    fr.addEventListener('click', () => lightbox(url));
  }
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
