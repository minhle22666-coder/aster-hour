// Keeper's Desk — accounts, reports, relationships, profile data & charts.
import { sb, rpc, signedUrl } from './sb.js';
import { t, getLang } from './i18n.js';
import * as I from './icons.js';
import { esc, $, $$, initials, toast, fail, modal, timeAgo } from './ui.js';
import { state, refreshPeople, nameOf, person, relationWith } from './app.js';

let page, tab = 'accounts';
const isOnline = (p) => state.online.has(p.id) || (p.last_seen && Date.now() - new Date(p.last_seen).getTime() < 150000);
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
      <td><div class="nm">${esc(nameOf(p))}</div><div class="sub">${esc(p.username)}${p.aliases?.length ? ' · ' + esc(p.aliases.join(', ')) : ''}</div></td>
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
  if (error) return fail(error);
  body.innerHTML = `
    <div class="card panel"><h3>${I.icon.upload} ${t('uploadReport')}</h3>
      <form id="upForm" class="form-grid">
        <label>${t('reportKind')}<select class="input" name="kind"><option value="archive">${t('archiveKind')}</option><option value="connection">${t('connectionKind')}</option></select></label>
        <label>${t('owner')}<select class="input" name="owner">${opts(state.me.id)}</select></label>
        <label class="conn-only" hidden>${t('partner')}<select class="input" name="partner">${opts('', true)}</select></label>
        <label class="conn-only" hidden>${t('tabRelations')}<select class="input" name="relation"><option value="family">${t('family')}</option><option value="friend">${t('friend')}</option><option value="lover">${t('lover')}</option></select></label>
        <label>${t('title')}<input class="input" name="title"></label>
        <label>${t('lang')}<select class="input" name="lang"><option value="vi">Tiếng Việt</option><option value="en">English</option></select></label>
        <label>${t('status')}<select class="input" name="status"><option value="published">${t('published')}</option><option value="draft">${t('draft')}</option></select></label>
        <label>${t('file')}<input class="input" type="file" name="file" accept=".html,.htm,text/html" required></label>
        <div><button class="btn btn-sm btn-gold" type="submit">${I.icon.upload} ${t('upload')}</button></div>
      </form></div>
    <div class="card scroll-x">${list.length ? `<table class="tbl"><thead><tr><th>${t('title')}</th><th>${t('reportKind')}</th><th>${t('lang')}</th><th>${t('status')}</th><th>${t('charts')}</th><th>${t('actions')}</th></tr></thead><tbody>
      ${list.map(r => `<tr data-id="${r.id}">
        <td><div class="nm">${esc(r.title || '—')}</div><div class="sub">${esc(nameOf(person(r.owner_id)))}${r.partner_id ? ' & ' + esc(nameOf(person(r.partner_id))) : ''} · ${new Date(r.updated_at).toLocaleDateString()}</div></td>
        <td>${r.kind === 'archive' ? `<span class="chip">Archive</span>` : `<span class="chip ${r.relation}">${t(r.relation || 'friend')}</span>`}</td>
        <td>${r.lang.toUpperCase()}</td>
        <td><button class="chip" data-act="status" style="cursor:pointer">${r.status === 'published' ? t('published') : t('draft')}</button></td>
        <td><div class="mini-charts" data-charts='${esc(JSON.stringify(r.chart_paths || []))}'></div></td>
        <td><div class="acts">
          <a class="btn btn-sm" href="#/read/${r.id}">${t('preview')}</a>
          <label class="btn btn-sm">${t('replaceFile')}<input type="file" accept=".html,.htm,text/html" data-act="replace" hidden></label>
          ${r.kind === 'connection' ? `<label class="btn btn-sm">${t('addCharts')}<input type="file" accept="image/*" multiple data-act="charts" hidden></label>` : ''}
          <button class="btn btn-sm" data-act="del" style="color:#f0a99a">${I.icon.trash}</button></div></td></tr>`).join('')}</tbody></table>` : `<div class="empty-state">${I.emblemArchive()}<p>${t('noReports')}</p></div>`}</div>`;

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
    try {
      const fields = { kind: f.kind.value, owner_id: f.owner.value, partner_id: conn ? f.partner.value : null, relation: conn ? f.relation.value : null, title: f.title.value.trim() || file.name.replace(/\.html?$/i, ''), lang: f.lang.value, status: f.status.value };
      // a new upload replaces the earlier book for the same person (and partner):
      // same language always; every language when the new file is bilingual
      const bilingual = await isBilingual(file);
      let q = sb.from('reports').select('*').eq('kind', fields.kind).eq('owner_id', fields.owner_id);
      q = fields.partner_id ? q.eq('partner_id', fields.partner_id) : q.is('partner_id', null);
      if (!bilingual) q = q.eq('lang', fields.lang);
      const { data: olds, error: e0 } = await q.order('updated_at', { ascending: false });
      if (e0) throw e0;
      let row;
      if (olds && olds.length) {
        const keep = olds.find(o => o.lang === fields.lang) || olds[0];
        const { data, error } = await sb.from('reports').update({ ...fields, chart_paths: keep.chart_paths }).eq('id', keep.id).select().single();
        if (error) throw error; row = data;
        await uploadHtml(row.id, file, keep.storage_path);
        for (const o of olds) if (o.id !== keep.id) await removeReport(o);
        toast(t('replacedOld'));
      } else {
        const { data, error } = await sb.from('reports').insert(fields).select().single();
        if (error) throw error; row = data;
        await uploadHtml(row.id, file);
        toast(t('saved'));
      }
      renderAdmin(page, 'reports');
    } catch (err) { fail(err); btn.disabled = false; }
  });

  for (const el of $$('.mini-charts', body)) for (const p of JSON.parse(el.dataset.charts)) { const u = await signedUrl('charts', p); if (u) el.insertAdjacentHTML('beforeend', `<img src="${esc(u)}" alt="">`); }

  $$('[data-act]', body).forEach(b => {
    const r = list.find(x => x.id === b.closest('tr')?.dataset.id); if (!r) return;
    const act = b.dataset.act;
    if (act === 'replace') b.addEventListener('change', async () => { try { await uploadHtml(r.id, b.files[0], r.storage_path); toast(t('replacedOld')); renderAdmin(page, 'reports'); } catch (e) { fail(e); } });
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
      try { await removeReport(r); } catch (e) { return fail(e); }
      toast(t('deleted')); renderAdmin(page, 'reports');
    });
  });
}
const safe = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.\-]+/g, '_').slice(-80);
// every upload gets a fresh file name, so no cache can serve the old book; the old file is then removed
async function uploadHtml(id, file, oldPath) {
  const path = `${id}-${Date.now()}.html`;
  const { error } = await sb.storage.from('reports').upload(path, file, { contentType: 'text/html;charset=utf-8', cacheControl: '0' });
  if (error) throw error;
  const { error: e2 } = await sb.from('reports').update({ storage_path: path, updated_at: new Date().toISOString() }).eq('id', id);
  if (e2) { await sb.storage.from('reports').remove([path]); throw e2; }
  if (oldPath && oldPath !== path) await sb.storage.from('reports').remove([oldPath]);
}
async function removeReport(r) {
  if (r.storage_path) await sb.storage.from('reports').remove([r.storage_path]);
  if (r.chart_paths?.length) await sb.storage.from('charts').remove(r.chart_paths);
  await sb.from('bookmarks').delete().eq('report_id', r.id);
  const { error } = await sb.from('reports').delete().eq('id', r.id); if (error) throw error;
}
async function isBilingual(file) {
  const head = await file.slice(0, 4000).text().catch(() => '');
  if (/data-aster-bm=["']native["']/.test(head)) return true;
  const txt = await file.text().catch(() => '');
  return /class=["'][^"']*\blang\b/.test(txt) && /data-l=["']en["']|class=["']en["']/.test(txt) && /data-l=["']vi["']|class=["']vi["']/.test(txt);
}

// ---------------- relationships ----------------
async function relations(body) {
  const groups = await groupsList();
  const { data: gm } = await sb.from('group_members').select('*');
  const { data: grants } = await sb.from('view_grants').select('*').order('created_at');
  body.innerHTML = `
    <div class="grp-cols">${groups.map(g => {
      const mem = (gm || []).filter(m => m.group_id === g.id).map(m => person(m.profile_id)).filter(Boolean);
      return `<div class="card panel" data-g="${g.id}"><h3>${g.kind === 'family' ? I.markFamily() : g.kind === 'friend' ? I.markFriend() : I.markLover()} ${esc(g.name)} <span class="chip ${g.kind}">${t(g.kind)}</span></h3>
        <div style="margin-bottom:14px">${mem.map(p => `<span class="chip">${esc(nameOf(p))}<button data-rm="${p.id}" aria-label="${t('remove')}">${I.icon.close}</button></span>`).join('') || '<span class="mute">—</span>'}</div>
        <div style="display:flex;gap:8px"><select class="input" data-add>${state.people.filter(p => !mem.includes(p)).map(p => `<option value="${p.id}">${esc(nameOf(p))}</option>`).join('')}</select>
        <button class="btn btn-sm" data-addbtn>${I.icon.plus} ${t('addMember')}</button></div></div>`;
    }).join('')}
      <div class="card panel"><h3>${I.icon.plus} ${getLang() === 'vi' ? 'Nhóm mới' : 'New group'}</h3>
        <div class="form-grid"><label>${t('name')}<input class="input" id="ngName"></label>
        <label>${t('reportKind')}<select class="input" id="ngKind"><option value="family">${t('family')}</option><option value="friend">${t('friend')}</option><option value="lover">${t('lover')}</option></select></label>
        <div><button class="btn btn-sm btn-gold" id="ngGo">${t('create')}</button></div></div></div>
    </div>
    <div class="card panel" style="margin-top:8px"><h3>${t('grants')}</h3><p class="mute" style="margin-top:-6px;font-size:15px">${t('grantsHint')}</p>
      <div class="form-grid" style="margin-bottom:16px"><label>${t('viewer')}<select class="input" id="gV">${opts()}</select></label>
        <label>${t('target')}<select class="input" id="gT">${opts()}</select></label>
        <label class="check" style="text-transform:none;letter-spacing:0;font-size:15px"><input type="checkbox" id="gBoth" checked> ${getLang() === 'vi' ? 'Cả hai chiều' : 'Both ways'}</label>
        <div><button class="btn btn-sm btn-gold" id="gGo">${t('grant')}</button></div></div>
      <table class="tbl"><tbody>${(grants || []).map(g => `<tr><td class="nm">${esc(nameOf(person(g.viewer_id)))}</td><td class="gold">${I.icon.arrow}</td><td class="nm">${esc(nameOf(person(g.target_id)))}</td>
        <td style="text-align:right"><button class="btn btn-sm" data-ungrant="${g.viewer_id}|${g.target_id}">${t('remove')}</button></td></tr>`).join('') || `<tr><td class="mute">—</td></tr>`}</tbody></table></div>`;

  $$('[data-g]', body).forEach(card => {
    const gid = card.dataset.g;
    card.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', async () => { const { error } = await sb.from('group_members').delete().eq('group_id', gid).eq('profile_id', b.dataset.rm); if (error) return fail(error); renderAdmin(page, 'relations'); }));
    card.querySelector('[data-addbtn]').addEventListener('click', async () => { const v = card.querySelector('[data-add]').value; if (!v) return; const { error } = await sb.from('group_members').insert({ group_id: gid, profile_id: v }); if (error) return fail(error); renderAdmin(page, 'relations'); });
  });
  $('#ngGo', body).addEventListener('click', async () => { const n = $('#ngName', body).value.trim(); if (!n) return; const { error } = await sb.from('groups').insert({ name: n, kind: $('#ngKind', body).value }); if (error) return fail(error); renderAdmin(page, 'relations'); });
  $('#gGo', body).addEventListener('click', async () => {
    const v = $('#gV', body).value, tg = $('#gT', body).value; if (v === tg) return;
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
    <div style="display:flex;gap:12px;align-items:center;margin-bottom:18px"><span class="avatar">${esc(initials(nameOf(p)))}</span>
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
