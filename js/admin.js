// Keeper's Desk — accounts, reports, relationships, profile data & charts.
import { sb, rpc, signedUrl, SUPABASE_KEY } from './sb.js';
import { t, getLang } from './i18n.js';
import * as I from './icons.js';
import { esc, $, $$, initials, toast, fail, modal, timeAgo } from './ui.js';
import { readBook, mergeSummary } from './bookdata.js';
import { state, refreshPeople, nameOf, person, relationWith, avIn } from './app.js';

let page, tab = 'accounts';
const isOnline = (p) => state.online.has(p.id) || (p.last_seen && Date.now() - new Date(p.last_seen).getTime() < 150000);
// a small portrait beside a name, so everyone is recognisable at a glance
const who = (p, cls = '') => p ? `<span class="who ${cls}"><span class="avatar xs">${avIn(p)}</span><span>${esc(nameOf(p))}</span></span>` : '—';
const pick = (label) => `<option value="" selected disabled>${label}</option>`;
const choose = () => getLang() === 'vi' ? 'Chọn một người…' : 'Choose a person…';
const opts = (sel, withNone) => (withNone ? `<option value="">—</option>` : '') + state.people.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(nameOf(p))}</option>`).join('');

export async function renderAdmin(el, which) {
  page = el; tab = which || tab;
  await refreshPeople().catch(fail);
  page.innerHTML = `
    <div class="page-head" style="margin-bottom:4vh"><div class="eyebrow">${I.icon.desk}</div><h1>${t('adminTitle')}</h1><p>${t('adminIntro')}</p></div>
    <div class="tabs">${[['accounts', t('tabAccounts')], ['reports', t('tabReports')], ['relations', t('tabRelations')], ['profiles', t('tabProfiles')]]
      .map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div id="tabBody"></div>`;
  $$('[data-tab]', page).forEach(b => b.addEventListener('click', () => { location.hash = '#/admin/' + b.dataset.tab; }));
  const body = $('#tabBody', page);
  ({ accounts, reports, relations, profiles })[tab](body);
}

// ---------------- accounts ----------------
function accounts(body) {
  const lang = getLang();
  const rows = state.people;
  body.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;gap:12px;flex-wrap:wrap">
      <div class="mute"><span class="dot on"></span><span id="onCount">${rows.filter(isOnline).length}</span> ${t('online').toLowerCase()} · ${rows.length} ${t('tabAccounts').toLowerCase()}</div>
      <button class="btn btn-sm btn-gold" id="newAcc">${I.icon.plus} ${t('newAccount')}</button></div>
    <div class="card scroll-x"><table class="tbl"><thead><tr><th></th><th>${t('name')}</th><th>${t('groups')}</th><th>${t('email')}</th><th>${t('lastSeen')}</th><th>${t('actions')}</th></tr></thead>
    <tbody>${rows.map(p => `<tr data-id="${p.id}">
      <td><span class="dot ${isOnline(p) ? 'on' : ''}" data-dot="${p.id}" title="${isOnline(p) ? t('online') : t('offline')}"></span></td>
      <td><div class="nm">${who(p)}</div><div class="sub" style="padding-left:40px">${esc(p.username)}${p.aliases?.length ? ' · ' + esc(p.aliases.join(', ')) : ''}</div></td>
      <td>${p.role === 'admin' ? `<span class="chip admin">${t('admin')}</span>` : ''}${(p.groups || []).map(g => `<span class="chip ${g.kind}">${t(g.kind)}</span>`).join('')}</td>
      <td class="sub">${esc(p.contact_email || '—')}</td>
      <td class="sub" data-seen="${p.id}">${isOnline(p) ? `<span class="gold">${t('online')}</span>` : timeAgo(p.last_seen, lang)}</td>
      <td><div class="acts">
        <button class="btn btn-sm" data-act="edit">${I.icon.edit} ${t('rename')}</button>
        <button class="btn btn-sm" data-act="pw">${I.icon.key} ${t('resetPw')}</button>
        ${p.id !== state.me.id ? `<button class="btn btn-sm" data-act="del" style="color:#f0a99a">${I.icon.trash}</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>`;

  const onPresence = () => { if (!document.body.contains(body)) return document.removeEventListener('presence', onPresence);
    state.people.forEach(p => { const d = body.querySelector(`[data-dot="${p.id}"]`); if (d) d.className = 'dot' + (isOnline(p) ? ' on' : ''); const s = body.querySelector(`[data-seen="${p.id}"]`); if (s) s.innerHTML = isOnline(p) ? `<span class="gold">${t('online')}</span>` : timeAgo(p.last_seen, lang); });
    const c = body.querySelector('#onCount'); if (c) c.textContent = state.people.filter(isOnline).length; };
  document.addEventListener('presence', onPresence);

  $('#newAcc', body).addEventListener('click', async () => {
    const fams = await groupsList();
    const d = await modal(t('newAccount'), `<div class="form-grid">
      <label>${t('username')}<input class="input" name="u" required></label>
      <label>${t('displayName')}<input class="input" name="d"></label>
      <label>${t('fullName')}<input class="input" name="f"></label>
      <label>${t('aliases')}<input class="input" name="a" placeholder="Nguyen Van A, ..."></label>
      <label>${t('password')}<input class="input" name="p" value="123456"></label>
      <label>${t('groups')}<select class="input" name="g"><option value="">—</option>${fams.map(g => `<option value="${g.id}">${esc(g.name)} (${t(g.kind)})</option>`).join('')}</select></label></div>`, { okText: t('create') });
    if (!d) return;
    try {
      const id = await rpc('admin_create_account', { p_username: d.u, p_display_name: d.d || d.u, p_password: d.p, p_full_name: d.f || null, p_aliases: d.a ? d.a.split(',').map(s => s.trim()).filter(Boolean) : [], p_role: 'member' });
      if (d.g) await sb.from('group_members').insert({ group_id: d.g, profile_id: id });
      toast(t('created')); renderAdmin(page, 'accounts');
    } catch (e) { fail(e); }
  });

  $$('[data-act]', body).forEach(b => b.addEventListener('click', async () => {
    const p = person(b.closest('tr').dataset.id);
    if (b.dataset.act === 'edit') {
      const d = await modal(`${t('rename')} — ${nameOf(p)}`, `<div class="form-grid">
        <label>${t('username')}<input class="input" name="u" value="${esc(p.username)}"></label>
        <label>${t('displayName')}<input class="input" name="d" value="${esc(p.display_name)}"></label>
        <label>${t('fullName')}<input class="input" name="f" value="${esc(p.full_name || '')}"></label>
        <label>${t('aliases')}<input class="input" name="a" value="${esc((p.aliases || []).join(', '))}"></label>
        <label>${t('email')}<input class="input" name="e" value="${esc(p.contact_email || '')}"></label></div>`);
      if (!d) return;
      const { error } = await sb.from('profiles').update({ username: d.u.trim(), display_name: d.d.trim() || d.u.trim(), full_name: d.f.trim() || null, aliases: d.a.split(',').map(s => s.trim()).filter(Boolean), contact_email: d.e.trim() || null }).eq('id', p.id);
      if (error) return fail(error); toast(t('saved')); renderAdmin(page, 'accounts');
    }
    if (b.dataset.act === 'pw') {
      const d = await modal(`${t('resetPw')} — ${nameOf(p)}`, `<label class="mute" style="display:grid;gap:6px">${t('newPassword')}<input class="input" name="p" autocomplete="new-password"></label>`);
      if (!d) return; if ((d.p || '').length < 6) return toast(t('pwShort'), true);
      try { await rpc('admin_set_password', { p_user: p.id, p_password: d.p }); toast(t('pwChanged')); } catch (e) { fail(e); }
    }
    if (b.dataset.act === 'del') {
      const d = await modal(`${t('del')} — ${nameOf(p)}`, `<p>${t('confirmDelete')}</p>`, { okText: t('del'), danger: true });
      if (!d) return;
      try { await rpc('admin_delete_account', { p_user: p.id }); toast(t('deleted')); renderAdmin(page, 'accounts'); } catch (e) { fail(e); }
    }
  }));
}

async function groupsList() { const { data } = await sb.from('groups').select('*').order('created_at'); return data || []; }

// ---------------- reports ----------------
async function reports(body) {
  const { data: list, error } = await sb.from('reports').select('*').order('updated_at', { ascending: false });
  if (!error && list) setTimeout(() => syncAllBooks(list), 400);
  if (error) return fail(error);
  body.innerHTML = `
    <div class="card panel"><h3>${I.icon.upload} ${t('uploadReport')}</h3>
      <form id="upForm" class="form-grid">
        <label>${t('reportKind')}<select class="input" name="kind"><option value="archive">${t('archiveKind')}</option><option value="connection">${t('connectionKind')}</option></select></label>
        <label>${t('owner')}<select class="input" name="owner">${opts(state.me.id)}</select></label>
        <label class="conn-only" hidden>${t('partner')}<select class="input" name="partner">${opts('', true)}</select></label>
        <label class="conn-only" hidden>${t('tabRelations')}<select class="input" name="relation"><option value="family">${t('family')}</option><option value="friend">${t('friend')}</option><option value="lover">${t('lover')}</option></select></label>
        <label>${t('title')}<input class="input" name="title"></label>
        <label>${t('status')}<select class="input" name="status"><option value="published">${t('published')}</option><option value="draft">${t('draft')}</option></select></label>
        <label>${t('file')}<span class="file-pick"><input type="file" name="file" accept=".html,.htm,text/html" required><span class="fp-btn">${I.icon.upload} ${getLang() === 'vi' ? 'Chọn file' : 'Choose file'}</span><span class="fp-name">${getLang() === 'vi' ? 'Chưa chọn file' : 'No file yet'}</span></span></label>
        <div><button class="btn btn-sm btn-gold" type="submit">${I.icon.upload} ${t('upload')}</button></div>
      </form></div>
    <div class="card scroll-x">${list.length ? `<table class="tbl"><thead><tr><th>${t('title')}</th><th>${t('reportKind')}</th><th>${t('status')}</th><th>${t('charts')}</th><th>${t('actions')}</th></tr></thead><tbody>
      ${list.map(r => `<tr data-id="${r.id}">
        <td><div class="nm">${esc(r.title || '—')}</div><div class="sub who-row">${who(person(r.owner_id))}${r.partner_id ? ' <span class="amp">&amp;</span> ' + who(person(r.partner_id)) : ''} <span>· ${new Date(r.updated_at).toLocaleDateString()}</span></div></td>
        <td>${r.kind === 'archive' ? `<span class="chip">Archive</span>` : `<span class="chip ${r.relation}">${t(r.relation || 'friend')}</span>`}</td>
        <td><button class="chip" data-act="status" style="cursor:pointer">${r.status === 'published' ? t('published') : t('draft')}</button></td>
        <td><div class="mini-charts" data-charts='${esc(JSON.stringify(r.chart_paths || []))}'></div></td>
        <td><div class="acts">
          <a class="btn btn-sm" href="#/read/${r.id}">${t('preview')}</a>
          <label class="btn btn-sm">${t('replaceFile')}<input type="file" accept=".html,.htm,text/html" data-act="replace" hidden></label>
          ${r.kind === 'connection' ? `<label class="btn btn-sm">${t('addCharts')}<input type="file" accept="image/*" multiple data-act="charts" hidden></label>` : ''}
          <button class="btn btn-sm" data-act="del" style="color:#f0a99a">${I.icon.trash}</button></div></td></tr>`).join('')}</tbody></table>` : `<div class="empty-state">${I.emblemArchive()}<p>${t('noReports')}</p></div>`}</div>`;

  const fi = body.querySelector('.file-pick input'); fi?.addEventListener('change', () => { const n = fi.files[0]?.name; const nm = body.querySelector('.fp-name'); nm.textContent = n || (getLang() === 'vi' ? 'Chưa chọn file' : 'No file yet'); nm.classList.toggle('has', !!n); });
  const f = $('#upForm', body);
  const syncKind = () => { const c = f.kind.value === 'connection'; $$('.conn-only', f).forEach(l => l.hidden = !c); if (c) syncRel(); };
  const syncRel = () => { const p = person(f.partner.value), o = person(f.owner.value); if (p && o) { const fam = (o.groups || []).some(g => g.kind === 'family' && (p.groups || []).some(x => x.id === g.id)); f.relation.value = fam ? 'family' : 'friend'; } };
  f.kind.addEventListener('change', syncKind); f.partner.addEventListener('change', syncRel); f.owner.addEventListener('change', syncRel);
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const file = f.file.files[0]; if (!file) return;
    const conn = f.kind.value === 'connection';
    if (conn && (!f.partner.value || f.partner.value === f.owner.value)) return toast(t('partner') + '?', true);
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    const vi = getLang() === 'vi', label = btn.innerHTML;
    btn.classList.add('up-busy'); btn.style.setProperty('--p', '0%');
    btn.innerHTML = `<span class="up-fill"></span><span class="up-txt">${vi ? 'Đang tải lên' : 'Uploading'} <b>0%</b></span>`;
    const setP = (p) => { const v = Math.round(p * 100); btn.style.setProperty('--p', v + '%'); const b = btn.querySelector('b'); if (b) b.textContent = v + '%'; };
    try {
      const { data: row, error } = await sb.from('reports').insert({ kind: f.kind.value, owner_id: f.owner.value, partner_id: conn ? f.partner.value : null, relation: conn ? f.relation.value : null, title: f.title.value.trim() || file.name.replace(/\.html?$/i, ''), lang: 'vi', status: f.status.value }).select().single();
      if (error) throw error;
      try { await uploadHtml(row.id, file, setP); } catch (upErr) { await sb.from('reports').delete().eq('id', row.id); throw upErr; }
      if (row.kind === 'archive') { try { const { data: fresh } = await sb.from('reports').select('updated_at').eq('id', row.id).single(); await syncFromBook(row.owner_id, await file.text(), (fresh?.updated_at || '') + '#3'); } catch (e) { console.warn('profile sync', e); } }
      // a new book replaces the older one for the same person (or the same pair)
      let q = sb.from('reports').select('id,storage_path').eq('kind', row.kind).eq('owner_id', row.owner_id).neq('id', row.id);
      q = row.partner_id ? q.eq('partner_id', row.partner_id) : q.is('partner_id', null);
      const { data: olds } = await q;
      if (olds?.length) {
        const paths = olds.map(o => o.storage_path).filter(Boolean); if (paths.length) await sb.storage.from('reports').remove(paths);
        await sb.from('reports').delete().in('id', olds.map(o => o.id));
      }
      btn.classList.remove('up-busy'); btn.classList.add('up-done'); btn.innerHTML = `${I.icon.check || '✓'} ${vi ? 'Đã đăng' : 'Published'}`;
      toast(vi ? `Đã đăng “${row.title}”` : `“${row.title}” is live`);
      setTimeout(async () => { await renderAdmin(page, 'reports'); const tr = page.querySelector(`tr[data-id="${row.id}"]`); tr?.classList.add('fresh'); tr?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 650);
    } catch (err) { fail(err); btn.disabled = false; btn.classList.remove('up-busy'); btn.innerHTML = label; }
  });

  for (const el of $$('.mini-charts', body)) for (const p of JSON.parse(el.dataset.charts)) { const u = await signedUrl('charts', p); if (u) el.insertAdjacentHTML('beforeend', `<img src="${esc(u)}" alt="">`); }

  $$('[data-act]', body).forEach(b => {
    const r = list.find(x => x.id === b.closest('tr')?.dataset.id); if (!r) return;
    const act = b.dataset.act;
    if (act === 'replace') b.addEventListener('change', async () => { const lab = b.closest('label') || b.parentElement; lab?.classList.add('up-busy'); try { await uploadHtml(r.id, b.files[0], (p) => lab?.style.setProperty('--p', Math.round(p * 100) + '%')); toast(t('saved')); await renderAdmin(page, 'reports'); page.querySelector(`tr[data-id="${r.id}"]`)?.classList.add('fresh'); } catch (e) { fail(e); lab?.classList.remove('up-busy'); } });
    if (act === 'charts') b.addEventListener('change', async () => {
      try {
        const paths = [...(r.chart_paths || [])];
        for (const file of b.files) { const p = `connections/${r.id}/${Date.now()}-${safe(file.name)}`; const { error } = await sb.storage.from('charts').upload(p, file, { contentType: file.type }); if (error) throw error; paths.push(p); }
        const { error } = await sb.from('reports').update({ chart_paths: paths }).eq('id', r.id); if (error) throw error;
        toast(t('saved')); renderAdmin(page, 'reports');
      } catch (e) { fail(e); }
    });
    if (act === 'status') b.addEventListener('click', async () => { const { error } = await sb.from('reports').update({ status: r.status === 'published' ? 'draft' : 'published' }).eq('id', r.id); if (error) return fail(error); renderAdmin(page, 'reports'); });
    if (act === 'del') b.addEventListener('click', async () => {
      const d = await modal(t('del'), `<p>${t('confirmDeleteReport')}</p>`, { okText: t('del'), danger: true }); if (!d) return;
      if (r.storage_path) await sb.storage.from('reports').remove([r.storage_path]);
      if (r.chart_paths?.length) await sb.storage.from('charts').remove(r.chart_paths);
      const { error } = await sb.from('reports').delete().eq('id', r.id); if (error) return fail(error);
      toast(t('deleted')); renderAdmin(page, 'reports');
    });
  });
}
const safe = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.\-]+/g, '_').slice(-80);
// what a personal book says about its owner goes onto their profile
async function syncFromBook(ownerId, html, stamp) {
  const b = readBook(html); const p = person(ownerId); if (!p) return false;
  const upd = { summary: mergeSummary(p.summary, b, stamp) };
  if (b.birth_date) upd.birth_date = b.birth_date;
  if (b.birth_time) upd.birth_time = b.birth_time;
  if (b.birth_place) upd.birth_place = b.birth_place;
  const { error } = await sb.from('profiles').update(upd).eq('id', ownerId); if (error) throw error;
  Object.assign(p, upd); return true;
}
// books uploaded before this existed (or edited since) are read once, quietly, when the Reports tab opens
let syncing = false;
async function syncAllBooks(reports) {
  if (syncing) return; syncing = true; let n = 0;
  try {
    for (const r of reports.filter(r => r.kind === 'archive' && r.storage_path)) {
      const p = person(r.owner_id); if (!p || p.summary?.book_sync === r.updated_at + '#3') continue;
      try { const { data: blob } = await sb.storage.from('reports').download(r.storage_path); if (blob && await syncFromBook(r.owner_id, await blob.text(), r.updated_at + '#3')) n++; } catch (e) { console.warn('sync', e); }
    }
    if (n) { toast(getLang() === 'vi' ? `Đã cập nhật hồ sơ của ${n} người từ sách` : `Updated ${n} profile${n > 1 ? 's' : ''} from their books`); await refreshPeople(); }
  } finally { syncing = false; }
}

async function uploadHtml(id, file, onProgress) {
  const path = `${id}.html`;
  // a signed upload lets us watch the bytes go, so the button can show real progress
  let done = false;
  try {
    const { data: su, error: se } = await sb.storage.from('reports').createSignedUploadUrl(path, { upsert: true });
    if (se) throw se;
    const { data: { session } } = await sb.auth.getSession();
    await new Promise((res, rej) => {
      const x = new XMLHttpRequest(); x.open('PUT', su.signedUrl);
      x.setRequestHeader('x-upsert', 'true'); x.setRequestHeader('apikey', SUPABASE_KEY);
      if (session?.access_token) x.setRequestHeader('authorization', 'Bearer ' + session.access_token);
      x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
      x.onload = () => (x.status < 300 ? res() : rej(new Error(x.responseText || ('HTTP ' + x.status))));
      x.onerror = () => rej(new Error('network'));
      const fd = new FormData(); fd.append('cacheControl', '0'); fd.append('', new Blob([file], { type: 'text/html;charset=utf-8' }), file.name); x.send(fd);
    });
    done = true;
  } catch (e) { console.warn('signed upload fell back', e); }
  if (!done) {
    const { error } = await sb.storage.from('reports').upload(path, file, { upsert: true, contentType: 'text/html;charset=utf-8', cacheControl: '0' });
    if (error) throw error;
  }
  onProgress?.(1);
  const { error: e2 } = await sb.from('reports').update({ storage_path: path, updated_at: new Date().toISOString() }).eq('id', id);
  if (e2) throw e2;
}

// ---------------- relationships ----------------
async function relations(body) {
  const groups = await groupsList();
  const { data: gm } = await sb.from('group_members').select('*');
  const { data: grants } = await sb.from('view_grants').select('*').order('created_at');
  body.innerHTML = `
    <div class="grp-cols">${groups.map(g => {
      const mem = (gm || []).filter(m => m.group_id === g.id).map(m => person(m.profile_id)).filter(Boolean);
      return `<div class="card panel grp grp-${g.kind}" data-g="${g.id}"><h3><span class="grp-ico">${g.kind === 'family' ? I.markFamily() : g.kind === 'friend' ? I.markFriend() : I.markLover()}</span> ${esc(g.name)} <span class="grp-n">${mem.length}</span></h3>
        <div class="mem">${mem.map(p => `<span class="chip pchip"><span class="avatar xs">${avIn(p)}</span>${esc(nameOf(p))}<button data-rm="${p.id}" aria-label="${t('remove')}">${I.icon.close}</button></span>`).join('') || '<span class="mute">—</span>'}</div>
        <div class="add-row"><select class="input" data-add>${pick(choose())}${state.people.filter(p => !mem.includes(p)).map(p => `<option value="${p.id}">${esc(nameOf(p))}</option>`).join('')}</select>
        <button class="icon-btn" data-addbtn title="${t('addMember')}" aria-label="${t('addMember')}">${I.icon.plus}</button></div></div>`;
    }).join('')}
      <div class="card panel"><h3>${I.icon.plus} ${getLang() === 'vi' ? 'Nhóm mới' : 'New group'}</h3>
        <div class="form-grid"><label>${t('name')}<input class="input" id="ngName"></label>
        <label>${t('reportKind')}<select class="input" id="ngKind"><option value="family">${t('family')}</option><option value="friend">${t('friend')}</option><option value="lover">${t('lover')}</option></select></label>
        <div><button class="btn btn-sm btn-gold" id="ngGo">${t('create')}</button></div></div></div>
    </div>
    <div class="card panel" style="margin-top:8px"><h3>${t('grants')}</h3><p class="mute" style="margin-top:-6px;font-size:15px">${t('grantsHint')}</p>
      <div class="form-grid" style="margin-bottom:16px"><label>${t('viewer')}<select class="input" id="gV">${pick(choose())}${opts()}</select></label>
        <label>${t('target')}<select class="input" id="gT">${pick(choose())}${opts()}</select></label>
        <label class="check" style="text-transform:none;letter-spacing:0;font-size:15px"><input type="checkbox" id="gBoth" checked> ${getLang() === 'vi' ? 'Cả hai chiều' : 'Both ways'}</label>
        <div><button class="btn btn-sm btn-gold" id="gGo">${t('grant')}</button></div></div>
      <table class="tbl"><tbody>${(grants || []).map(g => `<tr><td class="nm">${who(person(g.viewer_id))}</td><td class="gold">${I.icon.arrow}</td><td class="nm">${who(person(g.target_id))}</td>
        <td style="text-align:right"><button class="btn btn-sm" data-ungrant="${g.viewer_id}|${g.target_id}">${t('remove')}</button></td></tr>`).join('') || `<tr><td class="mute">—</td></tr>`}</tbody></table></div>`;

  $$('[data-g]', body).forEach(card => {
    const gid = card.dataset.g;
    card.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', async () => { const { error } = await sb.from('group_members').delete().eq('group_id', gid).eq('profile_id', b.dataset.rm); if (error) return fail(error); renderAdmin(page, 'relations'); }));
    card.querySelector('[data-addbtn]').addEventListener('click', async () => { const v = card.querySelector('[data-add]').value; if (!v) return; const { error } = await sb.from('group_members').insert({ group_id: gid, profile_id: v }); if (error) return fail(error); renderAdmin(page, 'relations'); });
  });
  $('#ngGo', body).addEventListener('click', async () => { const n = $('#ngName', body).value.trim(); if (!n) return; const { error } = await sb.from('groups').insert({ name: n, kind: $('#ngKind', body).value }); if (error) return fail(error); renderAdmin(page, 'relations'); });
  $('#gGo', body).addEventListener('click', async () => {
    const v = $('#gV', body).value, tg = $('#gT', body).value; if (!v || !tg || v === tg) return;
    const rows = [{ viewer_id: v, target_id: tg }]; if ($('#gBoth', body).checked) rows.push({ viewer_id: tg, target_id: v });
    const { error } = await sb.from('view_grants').upsert(rows, { onConflict: 'viewer_id,target_id', ignoreDuplicates: true }); if (error) return fail(error);
    toast(t('saved')); renderAdmin(page, 'relations');
  });
  $$('[data-ungrant]', body).forEach(b => b.addEventListener('click', async () => { const [v, tg] = b.dataset.ungrant.split('|'); const { error } = await sb.from('view_grants').delete().eq('viewer_id', v).eq('target_id', tg); if (error) return fail(error); renderAdmin(page, 'relations'); }));
}

// ---------------- profiles & charts ----------------
async function profiles(body) {
  const sel = sessionStorage.getItem('ah_admin_prof') || state.me.id;
  const p = person(sel) || state.me;
  const s = p.summary || {}; const a = s.astrology || {}, n = s.numerology || {}, v = s.tuvi || {};
  const inp = (name, label, val, type = 'text') => `<label>${label}<input class="input" name="${name}" type="${type}" value="${esc(val ?? '')}"></label>`;
  body.innerHTML = `
    <div style="display:flex;gap:12px;align-items:center;margin-bottom:18px"><span class="avatar">${avIn(p)}</span>
      <select class="input" id="pSel" style="max-width:320px">${opts(p.id)}</select>
      <a class="btn btn-sm" href="#/profile/${p.id}">${t('preview')}</a></div>
    <form id="pForm">
      <div class="card panel"><h3>${t('born')}</h3><div class="form-grid">
        ${inp('birth_date', t('birthDate'), p.birth_date, 'date')}${inp('birth_time', t('birthTime'), p.birth_time?.slice(0, 5), 'time')}${inp('birth_place', t('birthPlace'), p.birth_place)}</div></div>
      <div class="systems">
        <div class="card sys">${I.sigilAstro('sigil')}<h3>${t('sysAstro')}</h3><div class="form-grid" style="grid-template-columns:1fr">${inp('a_sun', t('sun'), a.sun)}${inp('a_moon', t('moon'), a.moon)}${inp('a_rising', t('rising'), a.rising)}</div></div>
        <div class="card sys">${I.sigilNum('sigil')}<h3>${t('sysNum')}</h3><div class="form-grid" style="grid-template-columns:1fr">${inp('n_life_path', t('lifePath'), n.life_path)}${inp('n_expression', t('expression'), n.expression)}${inp('n_soul_urge', t('soulUrge'), n.soul_urge)}</div></div>
        <div class="card sys">${I.sigilTuvi('sigil')}<h3>${t('sysTuvi')}</h3><div class="form-grid" style="grid-template-columns:1fr">${inp('v_year', t('tvYear'), v.year)}${inp('v_element', t('tvElement'), v.element)}${inp('v_main_stars', t('tvMain'), v.main_stars)}</div></div>
      </div>
      <div class="chartpair">
        <div class="card chartbox"><h4>${I.sigilTuvi()} ${t('uploadTuvi')}</h4><div class="frame empty" id="fT">${t('chartMissing')}</div><input type="file" accept="image/*" name="tuvi" class="input" style="margin-top:10px"></div>
        <div class="card chartbox"><h4>${I.sigilAstro()} ${t('uploadNatal')}</h4><div class="frame empty" id="fN">${t('chartMissing')}</div><input type="file" accept="image/*" name="natal" class="input" style="margin-top:10px"></div>
      </div>
      <div style="margin-top:22px;text-align:right"><button class="btn btn-gold" type="submit">${t('save')}</button></div>
    </form>`;
  $('#pSel', body).addEventListener('change', (e) => { sessionStorage.setItem('ah_admin_prof', e.target.value); renderAdmin(page, 'profiles'); });
  for (const [id, path] of [['fT', p.tuvi_chart_path], ['fN', p.natal_chart_path]]) { const u = await signedUrl('charts', path); if (u) { const fr = $('#' + id, body); fr.classList.remove('empty'); fr.innerHTML = `<img src="${esc(u)}" alt="">`; } }
  $('#pForm', body).addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target; const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    const val = (k) => f[k].value.trim() || undefined;
    const summary = { ...s,
      astrology: { ...a, sun: val('a_sun'), moon: val('a_moon'), rising: val('a_rising') },
      numerology: { ...n, life_path: val('n_life_path'), expression: val('n_expression'), soul_urge: val('n_soul_urge') },
      tuvi: { ...v, year: val('v_year'), element: val('v_element'), main_stars: val('v_main_stars') } };
    const upd = { birth_date: f.birth_date.value || null, birth_time: f.birth_time.value || null, birth_place: f.birth_place.value.trim() || null, summary: JSON.parse(JSON.stringify(summary)) };
    try {
      for (const [field, col] of [['tuvi', 'tuvi_chart_path'], ['natal', 'natal_chart_path']]) {
        const file = f[field].files[0]; if (!file) continue;
        const path = `people/${p.id}/${field}-${Date.now()}-${safe(file.name)}`;
        const { error } = await sb.storage.from('charts').upload(path, file, { contentType: file.type }); if (error) throw error;
        if (p[col]) await sb.storage.from('charts').remove([p[col]]);
        upd[col] = path;
      }
      const { error } = await sb.from('profiles').update(upd).eq('id', p.id); if (error) throw error;
      toast(t('saved')); renderAdmin(page, 'profiles');
    } catch (err) { fail(err); btn.disabled = false; }
  });
}
