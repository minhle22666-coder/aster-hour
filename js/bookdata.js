// Reads the key facts out of an Archive book (HTML) so a profile can show them.
const Z = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const ZRE = Z.join('|');
const NAPAM = 'Giản Hạ|Tuyền Trung|Dương Liễu|Đại Khê|Trường Lưu|Thiên Hà|Đại Hải|Hải Trung|Lư Trung|Sơn Đầu|Tích Lịch|Sơn Hạ|Phúc Đăng|Thiên Thượng|Tang Đố|Thạch Lựu|Bình Địa|Tùng Bách|Đại Lâm|Bạch Lạp|Kiếm Phong|Sa Trung|Kim Bạc|Thoa Xuyến|Lộ Bàng|Đại Trạch|Thành Đầu|Ốc Thượng|Bích Thượng|Đại Dịch|Dương Liễu';
const NUMKEY = { 'life path': 'life_path', expression: 'expression', soul: 'soul_urge', 'soul urge': 'soul_urge', personality: 'personality', maturity: 'maturity', birthday: 'birthday' };

const txt = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const bi = (el) => {
  if (!el) return null;
  const vi = el.querySelector(':scope > .vi, .vi'), en = el.querySelector(':scope > .en, .en');
  return vi || en ? { vi: txt(vi), en: txt(en) } : { vi: txt(el), en: txt(el) };
};
// a few sentences, cut at a sentence end
const brief = (s, max = 280) => {
  s = (s || '').replace(/\s+/g, ' ').trim(); if (s.length <= max) return s;
  const cut = s.slice(0, max); const i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return (i > 80 ? cut.slice(0, i + 1) : cut.replace(/\s\S*$/, '') + '…');
};

export function readBook(html) {
  const doc = new DOMParser().parseFromString(html.replace(/data:image\/[^"')]{200,}/g, ''), 'text/html');
  const all = doc.body ? doc.body.textContent.replace(/\s+/g, ' ') : '';
  const out = { astrology: {}, numerology: { notes: {} }, tuvi: {}, planets: [] };

  // birth line on the title page: "12 · 6 · 1996 · 10:45 · Biên Hòa"
  const t4 = txt(doc.querySelector('.t4 .vi')) || txt(doc.querySelector('.t4'));
  const parts = t4.split('·').map(x => x.trim()).filter(Boolean);
  if (parts.length >= 3 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1]) && /^\d{4}$/.test(parts[2])) {
    out.birth_date = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    const tm = (parts[3] || '').match(/(\d{1,2}):(\d{2})/);
    if (tm) out.birth_time = `${tm[1].padStart(2, '0')}:${tm[2]}`;
    const place = parts.slice(tm ? 4 : 3).join(' · ');
    if (place) out.birth_place = place;
  }

  // planets: "Sun · Gemini 21° · house 10"
  doc.querySelectorAll('.dt[data-k^="p"] .dh .en').forEach(el => {
    const m = txt(el).match(new RegExp(`^([A-Za-z ]+?) · (${ZRE}) (\\d+)°(?:.*?house (\\d+))?`));
    if (!m) return;
    const p = { name: m[1].trim(), sign: m[2], deg: +m[3], house: m[4] ? +m[4] : null, rx: /retrograde/.test(txt(el)) };
    if (!out.planets.find(q => q.name === p.name)) out.planets.push(p);
    if (p.name === 'Sun') out.astrology.sun = p.sign;
    if (p.name === 'Moon') out.astrology.moon = p.sign;
  });
  const asc = all.match(new RegExp(`Ascendant (?:is )?(?:at )?[0-9°′ ]*(${ZRE})`)) || all.match(new RegExp(`(${ZRE}) (?:rising|Ascendant)`));
  if (asc) out.astrology.rising = asc[1];
  const ascDeg = all.match(new RegExp(`Ascendant is at (\\d+)°[0-9′]* (${ZRE})`));
  if (ascDeg) out.astrology.rising_deg = +ascDeg[1];

  // numerology block: label + number + meaning
  doc.querySelectorAll('.port > div').forEach(d => {
    const label = txt(d.querySelector('b .en') || d.querySelector('b')).toLowerCase();
    const key = NUMKEY[label]; if (!key) return;
    const n = txt(d.querySelector('p b')); if (!/^\d+$/.test(n)) return;
    out.numerology[key] = +n;
    const pv = txt(d.querySelector('p .vi')), pe = txt(d.querySelector('p .en'));
    const mean = (s) => { const i = s.lastIndexOf('. ', s.length - 2); return (i > -1 ? s.slice(i + 2) : s).trim(); };
    out.numerology.notes[key] = { vi: mean(pv), en: mean(pe) };
  });

  // Tử Vi: year, element, main stars of the Life palace
  const yr = all.match(/(Giáp|Ất|Bính|Đinh|Mậu|Kỷ|Canh|Tân|Nhâm|Quý) (Tý|Sửu|Dần|Mão|Thìn|Tỵ|Ngọ|Mùi|Thân|Dậu|Tuất|Hợi)/);
  if (yr) out.tuvi.year = yr[0];
  const el = all.match(new RegExp(`(${NAPAM}) (Thủy|Hỏa|Mộc|Kim|Thổ)`));
  if (el) out.tuvi.element = el[0];

  // the self chapter: one line that sums the person up, and the eight loudest points
  const self = doc.querySelector('.chap[data-key="self"]') || doc;
  const hv = self.querySelector('p.vi .hl'), he = self.querySelector('p.en .hl');
  if (hv || he) out.essence = { vi: txt(hv), en: txt(he) };
  out.eight = [...self.querySelectorAll('.cc-grid .cc')].slice(0, 8).map(c => {
    const k = c.dataset.k, box = c.closest('[data-ix]') || self;
    const dt = k ? box.querySelector(`.dt[data-k="${k}"]`) : null;
    const sysEl = c.querySelector('.cs');
    return {
      sys: /i-tv/.test(sysEl?.innerHTML || '') ? 'tuvi' : /i-ct/.test(sysEl?.innerHTML || '') ? 'astro' : 'num',
      v: txt(c.querySelector('.cv')), label: bi(c.querySelector('.cl2')), gist: bi(c.querySelector('.cg2')),
      head: dt ? bi(dt.querySelector('.dh')) : null,
      text: dt ? { vi: brief(txt(dt.querySelector('p.vi'))), en: brief(txt(dt.querySelector('p.en'))) } : null,
    };
  }).filter(x => x.v);
  // short glosses for the Tử Vi lines, taken from the matching card
  const elCard = out.eight.find(x => x.sys === 'tuvi' && out.tuvi.element && (x.label?.vi || '').includes(out.tuvi.element));
  if (elCard?.gist) out.tuvi.element_note = elCard.gist;
  // year-by-year scores (love, work, home, pressure) from the timeline chart
  const SER = { love: 'love', 'work & money': 'work', 'home & family': 'home', 'pressure, conserve': 'pressure' };
  let best = [];
  doc.querySelectorAll('.lcov').forEach(ov => {
    const rows = [...ov.querySelectorAll('.lcol')].map(b => {
      const y = +(b.getAttribute('aria-label') || '').trim(); const r = { y };
      b.querySelectorAll('.tip > span').forEach(sp => { const k = SER[txt(sp.querySelector('.en')).toLowerCase()]; const v = sp.querySelector(':scope > b'); if (k && v) r[k] = +txt(v); });
      return r;
    }).filter(r => r.y && r.love != null);
    const yearly = rows.length > 1 && rows.every((r, i) => !i || r.y - rows[i - 1].y === 1);
    if (yearly && rows.length > best.length) best = rows;
  });
  if (best.length) out.years = best;
  // the numerology cycle (personal year) and the ten-year Tử Vi periods
  doc.querySelectorAll('.lcov').forEach(ov => {
    const cols = [...ov.querySelectorAll('.lcol')];
    const py = cols.map(b => { const sp = [...b.querySelectorAll('.tip > span')].find(x => /personal year/i.test(txt(x.querySelector('.en')))); return sp ? { y: +b.getAttribute('aria-label'), py: +txt(sp.querySelector(':scope > b')) } : null; }).filter(Boolean);
    if (py.length > 3 && !out.pyears) out.pyears = py;
    const dec = cols.map(b => {
      const y = +b.getAttribute('aria-label'); const r = { y };
      b.querySelectorAll('.tip > span').forEach(sp => { const k = SER[txt(sp.querySelector('.en')).toLowerCase()]; const v = sp.querySelector(':scope > b'); if (k && v) r[k] = +txt(v); });
      return r;
    }).filter(r => r.y && r.love != null);
    if (dec.length > 3 && dec.every((r, i) => !i || r.y - dec[i - 1].y === 10) && !out.decades) out.decades = dec;
  });
  if (out.decades) {
    const rows = [...doc.querySelectorAll('.vt .row')];
    out.decades.forEach(d => {
      const r = rows.find(x => +txt(x.querySelector('.yr')) === d.y); if (!r) return;
      d.palace = bi(r.querySelector('.lb > b')); d.age = bi(r.querySelector('.lb small'));
    });
  }
  const ms = out.eight.find(x => x.sys === 'tuvi' && /Mệnh/.test(x.label?.vi || '') && !/Thủy|Hỏa|Mộc|Kim|Thổ/.test(x.v));
  if (ms) { out.tuvi.main_stars = /vô chính diệu/i.test(ms.label?.vi || '') ? 'Vô chính diệu' : ms.v; if (ms.gist) out.tuvi.main_note = ms.gist; }
  return out;
}

// merge what the book says into a profile (book wins for what it states; anything it doesn't say is kept)
export function mergeSummary(old = {}, b, stamp) {
  const s = { ...(old || {}) };
  s.astrology = { ...(s.astrology || {}), ...Object.fromEntries(Object.entries(b.astrology).filter(([, v]) => v != null && v !== '')) };
  const { notes, ...nums } = b.numerology;
  s.numerology = { ...(s.numerology || {}), ...nums, notes: { ...((s.numerology || {}).notes || {}), ...notes } };
  s.tuvi = { ...(s.tuvi || {}), ...Object.fromEntries(Object.entries(b.tuvi).filter(([, v]) => v)) };
  if (b.planets.length) s.planets = b.planets;
  if (b.essence) s.essence = b.essence;
  if (b.eight?.length) s.eight = b.eight;
  if (b.years?.length) s.years = b.years;
  if (b.pyears?.length) s.pyears = b.pyears;
  if (b.decades?.length) s.decades = b.decades;
  s.book_sync = stamp;
  return s;
}
