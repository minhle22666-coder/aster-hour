// Hand-drawn SVG emblems for Aster & Hour. All use currentColor so CSS sets the gold.
const S = (vb, body, cls = '') => `<svg class="ico ${cls}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const star4 = (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 1.5 C21 13 27 19 38.5 20 C27 21 21 27 20 38.5 C19 27 13 21 1.5 20 C13 19 19 13 20 1.5Z" fill="currentColor"/></svg>`;
export const star8 = (cls = '') => `<svg class="ico ${cls}" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 1 C20.8 14 26 19.2 39 20 C26 20.8 20.8 26 20 39 C19.2 26 14 20.8 1 20 C14 19.2 19.2 14 20 1Z" fill="currentColor"/><path d="M20 9 L22 18 L31 20 L22 22 L20 31 L18 22 L9 20 L18 18Z" fill="currentColor" opacity=".55" transform="rotate(45 20 20)"/></svg>`;

const ARCH = '<path d="M10 92 V40 A30 30 0 0 1 70 40 V92 Z"/><path d="M14 92 V41 A26 26 0 0 1 66 41 V92" opacity=".45"/><circle cx="40" cy="6.5" r="1.6" fill="currentColor" stroke="none"/><path d="M40 8.5 V12"/>';

// Tier emblems (arched frame + inner sigil)
export const emblemArchive = () => S('0 0 80 96', ARCH + `
  <path d="M22 70 C30 66 36 66 40 70 C44 66 50 66 58 70 V50 C50 46 44 46 40 50 C36 46 30 46 22 50 Z"/>
  <path d="M40 50 V70"/><path d="M26 55 C30 53.5 33 53.5 36 55 M26 60 C30 58.5 33 58.5 36 60 M44 55 C47 53.5 50 53.5 54 55 M44 60 C47 58.5 50 58.5 54 60" opacity=".6"/>
  <path d="M40 22 C40.6 29 42.5 31 49 31.6 C42.5 32.2 40.6 34 40 41 C39.4 34 37.5 32.2 31 31.6 C37.5 31 39.4 29 40 22Z" fill="currentColor" stroke="none"/>
  <path d="M30 80 H50" opacity=".5"/>`, 'emblem');

export const emblemConnections = () => S('0 0 80 96', ARCH + `
  <circle cx="33" cy="52" r="14"/><circle cx="47" cy="52" r="14"/>
  <path d="M40 40.5 C43.5 44 43.5 60 40 63.5 C36.5 60 36.5 44 40 40.5Z" fill="currentColor" opacity=".25" stroke="none"/>
  <circle cx="33" cy="52" r="1.6" fill="currentColor" stroke="none"/><circle cx="47" cy="52" r="1.6" fill="currentColor" stroke="none"/>
  <path d="M40 24 C40.5 28.5 41.5 29.5 46 30 C41.5 30.5 40.5 31.5 40 36 C39.5 31.5 38.5 30.5 34 30 C38.5 29.5 39.5 28.5 40 24Z" fill="currentColor" stroke="none"/>
  <path d="M28 78 C34 74 46 74 52 78" opacity=".5"/>`, 'emblem');

export const emblemObservatory = () => S('0 0 80 96', ARCH + `
  <circle cx="40" cy="52" r="11"/>
  <ellipse cx="40" cy="52" rx="22" ry="6.5" transform="rotate(-18 40 52)"/>
  <path d="M29.5 49 C33 47 47 47 50.5 49" opacity=".5"/>
  <circle cx="59" cy="40" r="1.8" fill="currentColor" stroke="none"/><circle cx="22" cy="63" r="1.2" fill="currentColor" stroke="none"/>
  <path d="M40 22 V28 M37 25 H43" /><path d="M26 30 l1.5 1.5 M54 30 l-1.5 1.5" opacity=".6"/>
  <path d="M30 80 H50" opacity=".5"/>`, 'emblem');

// System sigils
export const sigilAstro = (cls = '') => S('0 0 64 64', `
  <circle cx="32" cy="32" r="28"/><circle cx="32" cy="32" r="20"/><circle cx="32" cy="32" r="3" fill="currentColor" stroke="none"/>
  ${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; const x1 = 32 + 20 * Math.cos(a), y1 = 32 + 20 * Math.sin(a), x2 = 32 + 28 * Math.cos(a), y2 = 32 + 28 * Math.sin(a); return `<path d="M${x1.toFixed(2)} ${y1.toFixed(2)} L${x2.toFixed(2)} ${y2.toFixed(2)}"/>`; }).join('')}
  <path d="M32 12 L44 40 L20 40 Z" opacity=".55"/>`, cls);

export const sigilNum = (cls = '') => {
  // Pythagorean tetractys — ten points in four rows
  const pts = []; const rows = [1, 2, 3, 4];
  rows.forEach((n, r) => { for (let i = 0; i < n; i++) pts.push([32 + (i - (n - 1) / 2) * 11, 14 + r * 11]); });
  return S('0 0 64 64', `<path d="M32 6 L58 52 L6 52 Z"/>${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4" fill="currentColor" stroke="none"/>`).join('')}<path d="M10 58 H54" opacity=".45"/>`, cls);
};

export const sigilTuvi = (cls = '') => {
  // the 12-palace ring of a Tử Vi chart: 4x4 grid with the centre left open
  let cells = '';
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    if (r > 0 && r < 3 && c > 0 && c < 3) continue;
    cells += `<rect x="${6 + c * 13}" y="${6 + r * 13}" width="13" height="13"/>`;
  }
  return S('0 0 64 64', `${cells}<path d="M32 22 C32.8 29 35 31.2 42 32 C35 32.8 32.8 35 32 42 C31.2 35 29 32.8 22 32 C29 31.2 31.2 29 32 22Z" fill="currentColor" stroke="none"/>`, cls);
};

// Sub-tier marks
export const markFamily = (cls = '') => S('0 0 48 48', `<path d="M8 40 V22 A16 16 0 0 1 40 22 V40Z"/><path d="M17 40 V28 A7 7 0 0 1 31 28 V40"/><circle cx="24" cy="15" r="1.6" fill="currentColor" stroke="none"/>`, cls);
export const markFriend = (cls = '') => S('0 0 48 48', `<path d="M14 14 C14.6 19 16 20.4 21 21 C16 21.6 14.6 23 14 28 C13.4 23 12 21.6 7 21 C12 20.4 13.4 19 14 14Z" fill="currentColor" stroke="none"/><path d="M34 20 C34.6 25 36 26.4 41 27 C36 27.6 34.6 29 34 34 C33.4 29 32 27.6 27 27 C32 26.4 33.4 25 34 20Z" fill="currentColor" stroke="none"/><path d="M18 24 C22 30 28 30 31 27" stroke-dasharray="1.5 3"/>`, cls);
export const markLover = (cls = '') => S('0 0 48 48', `<path d="M30 9 A15 15 0 1 0 30 39 A12 12 0 1 1 30 9Z"/><path d="M33 20 C33 17 37 17 37 20 C37 17 41 17 41 20 C41 24 37 26 37 28 C37 26 33 24 33 20Z"/>`, cls);
export const markWeekly = (cls = '') => S('0 0 48 48', `<circle cx="24" cy="24" r="8"/>${Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 7; return `<path d="M${(24 + 12 * Math.cos(a)).toFixed(1)} ${(24 + 12 * Math.sin(a)).toFixed(1)} L${(24 + 18 * Math.cos(a)).toFixed(1)} ${(24 + 18 * Math.sin(a)).toFixed(1)}"/><circle cx="${(24 + 21 * Math.cos(a)).toFixed(1)}" cy="${(24 + 21 * Math.sin(a)).toFixed(1)}" r="1.1" fill="currentColor" stroke="none"/>`; }).join('')}`, cls);
export const markCurio = (cls = '') => S('0 0 48 48', `<path d="M4 24 C12 12 36 12 44 24 C36 36 12 36 4 24Z"/><circle cx="24" cy="24" r="7"/><path d="M24 19 C24.4 22.5 25.5 23.6 29 24 C25.5 24.4 24.4 25.5 24 29 C23.6 25.5 22.5 24.4 19 24 C22.5 23.6 23.6 22.5 24 19Z" fill="currentColor" stroke="none"/>`, cls);

// UI glyphs
export const icon = {
  arrow: S('0 0 24 24', '<path d="M4 12 H20 M14 6 L20 12 L14 18"/>'),
  back: S('0 0 24 24', '<path d="M20 12 H4 M10 6 L4 12 L10 18"/>'),
  down: S('0 0 24 24', '<path d="M12 4 V20 M6 14 L12 20 L18 14"/>'),
  user: S('0 0 24 24', '<circle cx="12" cy="8" r="4"/><path d="M4 21 C5 15.5 19 15.5 20 21"/>'),
  lock: S('0 0 24 24', '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10 V7 A4 4 0 0 1 16 7 V10"/>'),
  mail: S('0 0 24 24', '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7 L12 13 L20 7"/>'),
  eye: S('0 0 24 24', '<path d="M2 12 C5 6 19 6 22 12 C19 18 5 18 2 12Z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: S('0 0 24 24', '<path d="M2 12 C5 6 19 6 22 12 C19 18 5 18 2 12Z"/><circle cx="12" cy="12" r="3"/><path d="M4 20 L20 4"/>'),
  globe: S('0 0 24 24', '<circle cx="12" cy="12" r="9"/><path d="M3 12 H21 M12 3 C15 6 15 18 12 21 C9 18 9 6 12 3Z"/>'),
  close: S('0 0 24 24', '<path d="M6 6 L18 18 M18 6 L6 18"/>'),
  ribbon: S('0 0 24 24', '<path d="M7 3 H17 V21 L12 17 L7 21 Z"/>'),
  ribbonFill: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3 H17 V21 L12 17 L7 21 Z" fill="currentColor"/></svg>`,
  download: S('0 0 24 24', '<path d="M12 4 V15 M7 10 L12 15 L17 10 M5 20 H19"/>'),
  upload: S('0 0 24 24', '<path d="M12 20 V9 M7 14 L12 9 L17 14 M5 4 H19"/>'),
  plus: S('0 0 24 24', '<path d="M12 5 V19 M5 12 H19"/>'),
  trash: S('0 0 24 24', '<path d="M5 7 H19 M10 7 V4 H14 V7 M7 7 L8 20 H16 L17 7"/>'),
  edit: S('0 0 24 24', '<path d="M4 20 L8 19 L19 8 L16 5 L5 16 Z"/>'),
  key: S('0 0 24 24', '<circle cx="8" cy="14" r="4"/><path d="M11 11 L20 4 M17 6 L19 8 M15 8 L17 10"/>'),
  menu: S('0 0 24 24', '<path d="M4 7 H20 M4 12 H20 M4 17 H20"/>'),
  gear: S('0 0 24 24', '<circle cx="12" cy="12" r="3"/><path d="M12 2 V5 M12 19 V22 M2 12 H5 M19 12 H22 M4.9 4.9 L7 7 M17 17 L19.1 19.1 M4.9 19.1 L7 17 M17 7 L19.1 4.9"/>'),
  home: S('0 0 24 24', '<path d="M4 11 L12 4 L20 11 V20 H14 V14 H10 V20 H4 Z"/>'),
  book: S('0 0 24 24', '<path d="M3 6 C6 4.5 9 4.5 12 6.5 C15 4.5 18 4.5 21 6 V19 C18 17.5 15 17.5 12 19.5 C9 17.5 6 17.5 3 19 Z"/><path d="M12 6.5 V19.5"/>'),
  link: S('0 0 24 24', '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>'),
  planet: S('0 0 24 24', '<circle cx="12" cy="12" r="5.5"/><ellipse cx="12" cy="12" rx="10.5" ry="3.5" transform="rotate(-20 12 12)"/>'),
  spark: S('0 0 24 24', '<path d="M12 3 C12.5 9 15 11.5 21 12 C15 12.5 12.5 15 12 21 C11.5 15 9 12.5 3 12 C9 11.5 11.5 9 12 3Z" fill="currentColor" stroke="none"/>'),
  desk: S('0 0 24 24', '<path d="M3 9 H21 L19 20 H5 Z"/><path d="M8 9 V5 H16 V9"/><path d="M12 4 V2"/>'),
};

export const flagVN = `<svg class="flag" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#C8102E"/><path d="M15 4 L16.18 7.63 L20 7.63 L16.91 9.87 L18.09 13.5 L15 11.26 L11.91 13.5 L13.09 9.87 L10 7.63 L13.82 7.63Z" fill="#FFCD00"/></svg>`;
export const flagEN = `<svg class="flag" viewBox="0 0 60 40" aria-hidden="true"><clipPath id="fgb"><rect width="60" height="40"/></clipPath><g clip-path="url(#fgb)"><rect width="60" height="40" fill="#012169"/><path d="M0 0 L60 40 M60 0 L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0 L60 40 M60 0 L0 40" stroke="#C8102E" stroke-width="3"/><path d="M30 0 V40 M0 20 H60" stroke="#fff" stroke-width="12"/><path d="M30 0 V40 M0 20 H60" stroke="#C8102E" stroke-width="7"/></g></svg>`;

export const logo = (cls = '') => `<img class="logo ${cls}" src="/assets/logo.png" alt="" width="56" height="56">`;
