'use strict';
/* ---------- 介面基礎：圖示、浮動面板、選單、對話框、顏色、字型 ---------- */

const IC = {
  shapes: '<path d="M8.3 10a.7.7 0 0 1-.6-1L11.4 3a.7.7 0 0 1 1.2 0l3.7 6a.7.7 0 0 1-.6 1z"/><rect x="3" y="14" width="7" height="7" rx="1"/><circle cx="17.5" cy="17.5" r="3.5"/>',
  text: '<path d="M4 7V5h16v2M9 19h6M12 5v14"/>',
  upload: '<path d="M12 15V3m0 0L7 8m5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  bg: '<path d="m19 11-8-8-8.6 8.6a2 2 0 0 0 0 2.8l5.2 5.2c.8.8 2 .8 2.8 0z"/><path d="m5 2 5 5M2 13h15M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  unlock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.9-1"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  bold: '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
  italic: '<path d="M19 5h-9M14 19H5M15 5 9 19"/>',
  underline: '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>',
  alignLeft: '<path d="M4 6h16M4 12h10M4 18h14"/>',
  alignCenter: '<path d="M4 6h16M7 12h10M5 18h14"/>',
  alignRight: '<path d="M4 6h16M10 12h10M6 18h14"/>',
  spacing: '<path d="M11 6h10M11 12h10M11 18h10M3 8l3-3 3 3M3 16l3 3 3-3M6 5v14"/>',
  flip: '<path d="M12 3v18M8 7 3 12l5 5zM16 7l5 5-5 5z"/>',
  crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>',
  adjust: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  opacity: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 3h6v6H3zM9 9h6v6H9zM15 15h6v6h-6zM15 3h6v6h-6zM3 15h6v6H3z" fill="currentColor" stroke="none"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  download: '<path d="M12 3v12m0 0-5-5m5 5 5-5M4 21h16"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  dropper: '<path d="m2 22 1-1h3l9-9M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3z"/>',
  group: '<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 3"/><rect x="7" y="7" width="6" height="6" rx="1"/><rect x="11" y="11" width="6" height="6" rx="1"/>',
  ungroup: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
  alL: '<path d="M4 3v18M8 6h11v5H8zM8 14h7v5H8z"/>',
  alC: '<path d="M12 3v18M6 6h12v5H6zM8 14h8v5H8z"/>',
  alR: '<path d="M20 3v18M5 6h11v5H5zM9 14h7v5H9z"/>',
  alT: '<path d="M3 4h18M6 8h5v11H6zM14 8h5v7h-5z"/>',
  alM: '<path d="M3 12h18M6 6h5v12H6zM14 8h5v8h-5z"/>',
  alB: '<path d="M3 20h18M6 5h5v11H6zM14 9h5v7h-5z"/>',
  distH: '<path d="M4 3v18M20 3v18M10 7h4v10h-4z"/>',
  distV: '<path d="M3 4h18M3 20h18M7 10h10v4H7z"/>',
  border: '<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="4 2.5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  front: '<rect x="9" y="9" width="12" height="12" rx="2" fill="currentColor" fill-opacity=".25"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  back: '<rect x="3" y="3" width="12" height="12" rx="2" fill="currentColor" fill-opacity=".25"/><path d="M19 9h1a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1v-1"/>',
  up: '<path d="M12 19V5m0 0-6 6m6-6 6 6"/>',
  dn: '<path d="M12 5v14m0 0-6-6m6 6 6-6"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
  pageAdd: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M12 9v6M9 12h6"/>',
  resize: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3-3-9 9"/>',
  radius: '<path d="M4 20V10a6 6 0 0 1 6-6h10"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
  arrowEnd: '<path d="M3 12h16M14 7l5 5-5 5"/>',
  arrowStart: '<path d="M21 12H5M10 7l-5 5 5 5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
};
const icon = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[n] || ''}</svg>`;
Object.assign(IC, {
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  highlighter: '<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>',
  eraser: '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7M5 11l9 9"/>',
  table: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  barcode: '<path d="M3 5v14M7 5v14M10 5v14M14 5v14M17 5v14M21 5v14"/>',
  frame: '<circle cx="12" cy="12" r="9"/><path d="m8 15 2.5-3 2 2 1.5-1.5L17 15"/>',
  wand: '<path d="m15 4 5 5M4 20l9.5-9.5M14 3v2M19 8h2M17 5l1.5-1.5M3 14h.01M7 3v.01"/><path d="m14 6 4 4"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  template: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  library: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V21h16v-4"/>',
  palette: '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.3A5.6 5.6 0 0 0 22 10c0-4.4-4.5-8-10-8z"/>',
  ruler: '<path d="M21.3 8.7 8.7 21.3a1 1 0 0 1-1.4 0l-4.6-4.6a1 1 0 0 1 0-1.4L15.3 2.7a1 1 0 0 1 1.4 0l4.6 4.6a1 1 0 0 1 0 1.4z"/><path d="m7.5 10.5 2 2M10.5 7.5l2 2M13.5 4.5l2 2M4.5 13.5l2 2"/>',
  present: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="m10 8 5 2-5 2zM8 21h8M12 17v4"/>',
  fullscreen: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  roller: '<rect x="3" y="3" width="16" height="6" rx="2"/><path d="M19 6h2v5h-9v3M10 14h4v7h-4z"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  listNum: '<path d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>',
  vertical: '<path d="M18 4v16M13 4h-2a3 3 0 0 0 0 6h2zM13 4v12M6 14l-2 4m2-4 2 4M5 17h2"/>',
  textCase: '<path d="m3 15 4-8 4 8M4 13h6M15 11h4.5a2 2 0 0 1 0 4H15V7h4a2 2 0 0 1 0 4"/>',
  strike: '<path d="M16 4H9a3 3 0 0 0-2.8 4M14 12a4 4 0 0 1 0 8H6M4 12h16"/>',
  curve: '<path d="M4 18C4 9 20 9 20 18"/><path d="M8 7h.01M12 6h.01M16 7h.01"/>',
  effects: '<path d="M12 3v3M18.4 5.6l-2.1 2.1M21 12h-3M5.6 5.6l2.1 2.1M3 12h3"/><path d="M7 21h10l-5-9z"/>',
  valignT: '<path d="M4 4h16M12 20V8M8 12l4-4 4 4"/>',
  valignM: '<path d="M4 12h16M12 3v5M12 21v-5M9 6l3 2 3-2M9 18l3-2 3 2"/>',
  valignB: '<path d="M4 20h16M12 4v12M8 12l4 4 4-4"/>',
  justify: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  pin: '<path d="M12 17v5M9 10.8V4h6v6.8l3 3.2H6z"/>',
  page: '<rect x="5" y="3" width="14" height="18" rx="2"/>',
  pages: '<rect x="7" y="3" width="13" height="16" rx="2"/><path d="M4 7v12a2 2 0 0 0 2 2h10"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  scissors: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
  type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  droplet: '<path d="M12 2.7 6.3 8.4a8 8 0 1 0 11.4 0z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  folderOpen: '<path d="M6 14l1.5-2.9A2 2 0 0 1 9.2 10H20a2 2 0 0 1 1.9 2.5l-1.5 6A2 2 0 0 1 18.4 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.7.9l.8 1.2a2 2 0 0 0 1.7.9H18a2 2 0 0 1 2 2v2"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>',
  tidy: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><path d="M3 17h7M6.5 14v7"/>',
  swap: '<path d="M16 3l4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16"/>',
  replace: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
});

function ibtn(name, tip, onclick, opts = {}) {
  const b = h('button', { class: 'cb-btn icon' + (opts.active ? ' on' : '') + (opts.cls ? ' ' + opts.cls : ''), 'data-tip': tip, html: icon(name, opts.size || 20), disabled: opts.disabled });
  if (onclick) b.addEventListener('click', ev => onclick(ev, b));
  return b;
}
function tbtn(label, tip, onclick, opts = {}) {
  const b = h('button', { class: 'cb-btn' + (opts.active ? ' on' : '') + (opts.cls ? ' ' + opts.cls : ''), 'data-tip': tip || null, disabled: opts.disabled });
  b.innerHTML = (opts.icon ? icon(opts.icon, 18) : '') + (label ? `<span>${label}</span>` : '') + (opts.caret ? icon('down', 14) : '');
  if (onclick) b.addEventListener('click', ev => onclick(ev, b));
  return b;
}
const sep = () => h('span', { class: 'cb-sep' });

/* ---------- 浮動面板 ---------- */
let popState = null, ctxPending = false;
function openPop(anchor, content, opts = {}) {
  if (popState && popState.anchor === anchor && !opts.force) { closePop(); return null; }
  closePop();
  const pop = h('div', { class: 'pop' + (opts.cls ? ' ' + opts.cls : '') }, content);
  if (opts.width) pop.style.width = opts.width + 'px';
  $('#pop-root').append(pop);
  placePop(pop, anchor, opts);
  anchor.classList.add('active');
  popState = { pop, anchor, opts };
  return pop;
}
function placePop(pop, anchor, opts = {}) {
  const r = anchor.getBoundingClientRect();
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  let left = opts.alignRight ? r.right - pw : r.left;
  left = clamp(left, 8, innerWidth - pw - 8);
  let top = opts.above ? r.top - ph - 8 : r.bottom + 8;
  if (top + ph > innerHeight - 8) top = Math.max(8, r.top - ph - 8);
  if (top < 8) top = 8;
  pop.style.left = left + 'px'; pop.style.top = top + 'px';
  pop.style.maxHeight = (innerHeight - top - 8) + 'px';
}
function closePop() {
  if (!popState) return false;
  const p = popState; popState = null;
  p.pop.remove(); p.anchor.classList.remove('active');
  if (p.opts.onClose) p.opts.onClose();
  if (ctxPending) { ctxPending = false; renderCtxbar(true); }
  return true;
}
document.addEventListener('pointerdown', ev => {
  if (popState && !popState.pop.contains(ev.target) && !popState.anchor.contains(ev.target) && !ev.target.closest('.pop-keep')) closePop();
  const m = $('#menu-root .ctxmenu');
  if (m && !ev.target.closest('.ctxmenu')) closeMenu();
}, true);
// 編輯文字時，點工具列不要讓文字框失焦
for (const id of ['#ctxbar', '#pop-root']) $(id).addEventListener('mousedown', ev => {
  if (S.editingText && !ev.target.closest('input, select, textarea, [contenteditable]')) ev.preventDefault();
});

/* ---------- 選單 ---------- */
function buildMenu(items) {
  const m = h('div', { class: 'ctxmenu' });
  for (const it of items) {
    if (it === '-') { if (m.lastChild && !m.lastChild.classList.contains('mi-sep')) m.append(h('div', { class: 'mi-sep' })); continue; }
    if (!it) continue;
    if (it.sub) {
      const b = h('div', { class: 'mi has-sub' }, h('span', { class: 'mi-ic', html: it.icon ? icon(it.icon, 16) : '' }), h('span', { class: 'mi-label' }, it.label), h('span', { class: 'mi-key', html: icon('right', 14) }));
      const sub = buildMenu(it.sub); sub.classList.add('submenu');
      b.append(sub);
      b.addEventListener('mouseenter', () => { const r = b.getBoundingClientRect(); sub.style.left = (r.right + sub.offsetWidth > innerWidth ? -sub.offsetWidth : b.offsetWidth) + 'px'; sub.style.top = Math.min(0, innerHeight - r.top - sub.offsetHeight - 8) + 'px'; });
      m.append(b); continue;
    }
    m.append(h('button', { class: 'mi' + (it.checked ? ' checked' : ''), disabled: it.disabled, onclick: () => { closeMenu(); it.fn(); } },
      h('span', { class: 'mi-ic', html: it.checked ? icon('check', 16) : it.icon ? icon(it.icon, 16) : '' }), h('span', { class: 'mi-label' }, it.label), h('span', { class: 'mi-key' }, it.key || '')));
  }
  while (m.lastChild && m.lastChild.classList.contains('mi-sep')) m.lastChild.remove();
  return m;
}
function showMenu(x, y, items) {
  closeMenu();
  const m = buildMenu(items);
  $('#menu-root').append(m);
  const w = m.offsetWidth, hh = m.offsetHeight;
  m.style.left = Math.max(4, Math.min(x, innerWidth - w - 8)) + 'px';
  m.style.top = Math.max(4, Math.min(y, innerHeight - hh - 8)) + 'px';
}
function closeMenu() { const m = $('#menu-root .ctxmenu'); if (m) { m.remove(); return true; } return false; }

cv.addEventListener('contextmenu', ev => {
  ev.preventDefault();
  if (!S.doc) return;
  showMenu(ev.clientX, ev.clientY, contextItems());
});
function contextItems() {
  const els = selEls(), n = els.length, one = n === 1 ? els[0] : null;
  const locked = n && els.every(e => e.locked === true), posLocked = n && els.every(e => e.locked === 'pos');
  const bg = normPaint(cur().bg), bgIsImage = isPaintObj(bg) && bg.type === 'image';
  if (S.tableEdit) {
    const e = getEl(S.tableEdit.id), te = S.tableEdit;
    const multi = te.r2 != null && (te.r2 !== te.r || te.c2 !== te.c);
    const cell = e.cells[te.r][te.c];
    return [
      { label: '在上方插入列', fn: () => { tableInsertRow(e, te.r, te.r); fitTable(e); commit(); requestRender(); } },
      { label: '在下方插入列', fn: () => { tableInsertRow(e, te.r + 1, te.r); fitTable(e); commit(); requestRender(); } },
      { label: '在左側插入欄', fn: () => { tableInsertCol(e, te.c, te.c); fitTable(e); commit(); requestRender(); } },
      { label: '在右側插入欄', fn: () => { tableInsertCol(e, te.c + 1, te.c); fitTable(e); commit(); requestRender(); } },
      '-',
      { label: '上移此列', fn: () => { tableMoveRow(e, te.r, -1); te.r = Math.max(0, te.r - 1); fitTable(e); commit(); requestRender(); }, disabled: te.r === 0 },
      { label: '下移此列', fn: () => { tableMoveRow(e, te.r, 1); te.r = Math.min(e.cells.length - 1, te.r + 1); fitTable(e); commit(); requestRender(); }, disabled: te.r >= e.cells.length - 1 },
      { label: '左移此欄', fn: () => { tableMoveCol(e, te.c, -1); te.c = Math.max(0, te.c - 1); fitTable(e); commit(); requestRender(); }, disabled: te.c === 0 },
      { label: '右移此欄', fn: () => { tableMoveCol(e, te.c, 1); te.c = Math.min(e.colsW.length - 1, te.c + 1); fitTable(e); commit(); requestRender(); }, disabled: te.c >= e.colsW.length - 1 },
      '-',
      { label: '刪除此列', icon: 'trash', fn: () => { tableDeleteRow(e, te.r); te.r = Math.min(te.r, e.cells.length - 1); delete te.r2; fitTable(e); commit(); requestRender(); }, disabled: e.cells.length < 2 },
      { label: '刪除此欄', icon: 'trash', fn: () => { tableDeleteCol(e, te.c); te.c = Math.min(te.c, e.colsW.length - 1); delete te.c2; fitTable(e); commit(); requestRender(); }, disabled: e.colsW.length < 2 },
      '-',
      multi ? { label: '合併儲存格', fn: () => { tableMerge(e, te.r, te.c, te.r2, te.c2); te.r = Math.min(te.r, te.r2); te.c = Math.min(te.c, te.c2); delete te.r2; delete te.c2; fitTable(e); commit(); requestRender(); } } : null,
      (cell.rs > 1 || cell.cs > 1) ? { label: '取消合併', fn: () => { tableUnmerge(e, te.r, te.c); fitTable(e); commit(); requestRender(); } } : null,
      { label: '貼上試算表內容', key: 'Ctrl+V', fn: menuPaste },
    ];
  }
  if (!n) return [
    { label: '貼上', key: 'Ctrl+V', fn: menuPaste },
    { label: '全選', key: 'Ctrl+A', fn: () => setSel(cur().els.filter(e => !e.hidden && e.locked !== true).map(e => e.id)) },
    '-',
    { label: '新增頁面', key: 'Ctrl+Enter', icon: 'pageAdd', fn: addPage },
    { label: '複製此頁', icon: 'copy', fn: duplicatePage },
    { label: cur().hidden ? '顯示此頁' : '隱藏此頁', icon: cur().hidden ? 'eye' : 'eyeoff', fn: togglePageHidden },
    { label: cur().locked ? '解除鎖定此頁' : '鎖定此頁', icon: cur().locked ? 'unlock' : 'lock', fn: togglePageLock },
    { label: '刪除此頁', icon: 'trash', fn: deletePage, disabled: S.doc.pages.length < 2 },
    '-',
    bgIsImage ? { label: '分離背景圖片', icon: 'image', fn: detachBackground } : null,
    { label: '背景顏色…', icon: 'bg', fn: () => openPanel('background') },
    { label: S.rulers ? '隱藏尺規' : '顯示尺規', key: 'Shift+R', icon: 'ruler', fn: () => { S.rulers = !S.rulers; requestRender(); } },
    { label: '參考線', icon: 'grid', sub: guideMenuItems() },
  ];
  const isImg = one && one.type === 'image' && one.asset;
  return [
    { label: '複製', key: 'Ctrl+C', icon: 'copy', fn: () => { copySel(); toast('已複製'); } },
    { label: '貼上', key: 'Ctrl+V', fn: menuPaste },
    { label: '建立副本', key: 'Ctrl+D', icon: 'copy', fn: duplicateSel },
    { label: '刪除', key: 'Delete', icon: 'trash', fn: deleteSel },
    '-',
    { label: '複製樣式', key: 'Ctrl+Alt+C', icon: 'roller', fn: copyStyle },
    { label: '貼上樣式', key: 'Ctrl+Alt+V', fn: pasteStyle, disabled: !styleClip },
    '-',
    { label: '圖層', icon: 'layers', sub: [
      { label: '移到最上層', key: 'Ctrl+Alt+]', icon: 'front', fn: () => arrange('front') },
      { label: '上移一層', key: 'Ctrl+]', icon: 'up', fn: () => arrange('up') },
      { label: '下移一層', key: 'Ctrl+[', icon: 'dn', fn: () => arrange('down') },
      { label: '移到最底層', key: 'Ctrl+Alt+[', icon: 'back', fn: () => arrange('back') },
    ] },
    { label: '對齊頁面', icon: 'alC', sub: [
      { label: '靠左', icon: 'alL', fn: () => alignEls('left', true) }, { label: '水平置中', icon: 'alC', fn: () => alignEls('center', true) }, { label: '靠右', icon: 'alR', fn: () => alignEls('right', true) },
      '-', { label: '靠上', icon: 'alT', fn: () => alignEls('top', true) }, { label: '垂直置中', icon: 'alM', fn: () => alignEls('middle', true) }, { label: '靠下', icon: 'alB', fn: () => alignEls('bottom', true) },
    ] },
    n > 1 ? { label: '對齊元素', icon: 'alL', sub: [
      { label: '靠左', icon: 'alL', fn: () => alignEls('left') }, { label: '水平置中', icon: 'alC', fn: () => alignEls('center') }, { label: '靠右', icon: 'alR', fn: () => alignEls('right') },
      '-', { label: '靠上', icon: 'alT', fn: () => alignEls('top') }, { label: '垂直置中', icon: 'alM', fn: () => alignEls('middle') }, { label: '靠下', icon: 'alB', fn: () => alignEls('bottom') },
      '-', { label: '水平平均分配', icon: 'distH', fn: () => distribute('h') }, { label: '垂直平均分配', icon: 'distV', fn: () => distribute('v') }, { label: '整齊排列', icon: 'tidy', fn: tidyUp },
    ] } : null,
    '-',
    n > 1 && !els.every(e => e.group && e.group === els[0].group) ? { label: '建立群組', key: 'Ctrl+G', icon: 'group', fn: groupSel } : null,
    els.some(e => e.group) && !S.enteredGroup ? { label: '取消群組', key: 'Ctrl+Shift+G', icon: 'ungroup', fn: ungroupSel } : null,
    S.enteredGroup ? { label: '從群組移除', icon: 'ungroup', fn: removeFromGroup } : null,
    { label: locked ? '解除鎖定' : '鎖定', key: 'Alt+Shift+L', icon: locked ? 'unlock' : 'lock', fn: () => toggleLock(true) },
    { label: posLocked ? '解除位置鎖定' : '只鎖定位置', icon: 'pin', fn: () => toggleLock('pos') },
    { label: '隱藏', icon: 'eyeoff', fn: () => { els.forEach(e => e.hidden = true); setSel([]); commit(); } },
    '-',
    isImg ? { label: '裁切', icon: 'crop', fn: () => enterCrop(one) } : null,
    isImg ? { label: '設為背景', icon: 'image', fn: setAsBackground } : null,
    one && one.type === 'image' ? { label: '換圖（保留位置與尺寸）', icon: 'replace', fn: () => pickImageFor(one) } : null,
    one && one.type === 'text' ? { label: '編輯文字', key: 'Enter', icon: 'text', fn: () => startTextEdit(one, true) } : null,
    bgIsImage ? { label: '分離背景圖片', icon: 'image', fn: detachBackground } : null,
    { label: '加入我的元素庫', icon: 'library', fn: addSelToLibrary },
  ];
}
function guideMenuItems() {
  return [
    { label: '12 欄', fn: () => addGuidePreset('12') }, { label: '3 欄', fn: () => addGuidePreset('3') }, { label: '3 × 3 格線', fn: () => addGuidePreset('3x3') },
    '-',
    { label: S.guidesLocked ? '解除鎖定參考線' : '鎖定參考線', fn: () => { S.guidesLocked = !S.guidesLocked; } },
    { label: '清除參考線', fn: () => { cur().guides = { x: [], y: [] }; commit(); requestRender(); } },
    '-',
    { label: '顯示邊界（安全邊距）', checked: S.showMargins, fn: () => { S.showMargins = !S.showMargins; requestRender(); } },
    { label: '顯示出血線', checked: S.showBleed, fn: () => { S.showBleed = !S.showBleed; requestRender(); } },
  ];
}
function addGuidePreset(kind) {
  const p = cur(), g = { x: [], y: [] };
  const m = Math.round(Math.min(p.w, p.h) * .05);
  if (kind === '12' || kind === '3') {
    const n = +kind, gut = kind === '12' ? Math.round(p.w * .015) : Math.round(p.w * .03), inner = p.w - m * 2, cw = (inner - gut * (n - 1)) / n;
    for (let i = 0; i < n; i++) { const x = m + i * (cw + gut); g.x.push(round(x, 1), round(x + cw, 1)); }
  } else { for (const t of [1 / 3, 2 / 3]) { g.x.push(round(p.w * t, 1)); g.y.push(round(p.h * t, 1)); } }
  p.guides = g; S.rulers = true; commit(); requestRender(); toast('已加入參考線（可從尺規拖曳、拖出頁面刪除）');
}

/* ---------- 對話框 ---------- */
function openModal(title, content, opts = {}) {
  closeModal();
  const back = h('div', { class: 'modal-back', onmousedown: ev => { if (ev.target === back && !opts.sticky) closeModal(); } },
    h('div', { class: 'modal' + (opts.cls ? ' ' + opts.cls : ''), style: { width: (opts.width || 640) + 'px' } },
      h('div', { class: 'modal-head' }, h('h2', {}, title), h('button', { class: 'cb-btn icon', html: icon('x'), onclick: closeModal })),
      h('div', { class: 'modal-body' }, content)));
  $('#modal-root').append(back);
  return back;
}
function closeModal() { const m = $('#modal-root'); if (m.firstChild && m.firstChild._onClose) m.firstChild._onClose(); m.innerHTML = ''; }
function promptModal(title, value, onOk, opts = {}) {
  const inp = h(opts.multiline ? 'textarea' : 'input', { class: 'input', value: value || '', placeholder: opts.placeholder || '' });
  const ok = () => { const v = inp.value; closeModal(); onOk(v); };
  inp.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !opts.multiline) ok(); ev.stopPropagation(); });
  openModal(title, h('div', { class: 'col' }, inp, h('div', { class: 'row end' }, h('button', { class: 'btn', onclick: closeModal }, '取消'), h('button', { class: 'btn primary', onclick: ok }, opts.okText || '確定'))), { width: 420 });
  setTimeout(() => { inp.focus(); inp.select && inp.select(); }, 0);
}

/* ---------- 共用控制項 ---------- */
let lastFont = localStorage.getItem('qh-last-font') || null;
let lastFill = null;
/** 對選取元素套用變更 */
function setProps(fn, doCommit = true) {
  const els = selEls().filter(e => !isLocked(e));
  els.forEach(e => { fn(e); fitAuto(e); });
  if (doCommit) commit(); else markDirty();
  requestRender();
}
function sliderRow(label, value, min, max, step, onInput, onCommit, suffix = '') {
  const pct = v => ((v - min) / (max - min) * 100) + '%';
  const num = h('input', { type: 'number', class: 'num', value: round(value, 2), min, max, step });
  const rng = h('input', { type: 'range', class: 'slider', value, min, max, step, style: { '--p': pct(value) } });
  rng.addEventListener('input', () => { num.value = rng.value; rng.style.setProperty('--p', pct(+rng.value)); onInput(+rng.value); });
  rng.addEventListener('change', () => onCommit && onCommit(+rng.value));
  num.addEventListener('change', () => { const v = clamp(+num.value, min, max); num.value = v; rng.value = v; rng.style.setProperty('--p', pct(v)); onInput(v); onCommit && onCommit(v); });
  num.addEventListener('keydown', ev => ev.stopPropagation());
  rng.addEventListener('dblclick', () => { const d = min < 0 ? 0 : value; rng.value = d; num.value = d; rng.style.setProperty('--p', pct(d)); onInput(d); onCommit && onCommit(d); });
  return h('div', { class: 'slider-row' }, h('div', { class: 'sr-top' }, h('label', {}, label), h('span', { class: 'sr-num' }, num, suffix ? h('span', { class: 'suffix' }, suffix) : null)), rng);
}
function toggleRow(label, on, onChange) {
  const cb = h('input', { type: 'checkbox', checked: on });
  cb.addEventListener('change', () => onChange(cb.checked));
  return h('label', { class: 'toggle-row' }, h('span', {}, label), h('span', { class: 'switch' }, cb, h('i')));
}
function selectRow(label, value, options, onChange) {
  const s = h('select', { class: 'input sm' }, options.map(([v, t]) => h('option', { value: v, selected: String(v) === String(value) }, t)));
  s.addEventListener('change', () => onChange(s.value));
  return h('div', { class: 'select-row' }, h('label', {}, label), s);
}
function segmented(options, value, onChange) {
  const box = h('div', { class: 'seg' });
  options.forEach(([v, label, ic]) => box.append(h('button', { class: String(v) === String(value) ? 'on' : '', 'data-tip': ic ? label : null, html: ic ? icon(ic, 18) : label, onclick: () => { $$('button', box).forEach(b => b.classList.remove('on')); box.children[options.findIndex(o => o[0] === v)].classList.add('on'); onChange(v); } })));
  return box;
}
function numInput(value, onChange, opts = {}) {
  const i = h('input', { type: 'number', class: 'num ' + (opts.cls || ''), value: round(value, opts.dec ?? 1), step: opts.step || 1, min: opts.min, max: opts.max });
  i.addEventListener('change', () => onChange(+i.value));
  i.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') i.blur(); });
  return i;
}

/* ---------- 顏色 ---------- */
const PALETTE = ['#000000', '#545454', '#737373', '#a6a6a6', '#d9d9d9', '#ffffff',
  '#ff3131', '#ff5757', '#ff66c4', '#cb6ce6', '#8c52ff', '#5e17eb',
  '#0097b2', '#0cc0df', '#5ce1e6', '#38b6ff', '#5271ff', '#004aad',
  '#00bf63', '#7ed957', '#c1ff72', '#ffde59', '#ffbd59', '#ff914d'];
const GRADIENTS = [
  { type: 'linear', angle: 135, stops: [{ c: '#f093fb', p: 0 }, { c: '#f5576c', p: 1 }] },
  { type: 'linear', angle: 135, stops: [{ c: '#4facfe', p: 0 }, { c: '#00f2fe', p: 1 }] },
  { type: 'linear', angle: 135, stops: [{ c: '#43e97b', p: 0 }, { c: '#38f9d7', p: 1 }] },
  { type: 'linear', angle: 135, stops: [{ c: '#fa709a', p: 0 }, { c: '#fee140', p: 1 }] },
  { type: 'linear', angle: 135, stops: [{ c: '#a18cd1', p: 0 }, { c: '#fbc2eb', p: 1 }] },
  { type: 'linear', angle: 180, stops: [{ c: '#0f2027', p: 0 }, { c: '#203a43', p: .5 }, { c: '#2c5364', p: 1 }] },
  { type: 'linear', angle: 90, stops: [{ c: '#ff9a9e', p: 0 }, { c: '#fecfef', p: 1 }] },
  { type: 'radial', stops: [{ c: '#fdfbfb', p: 0 }, { c: '#c3cfe2', p: 1 }] },
  { type: 'radial', stops: [{ c: '#fff1eb', p: 0 }, { c: '#ace0f9', p: 1 }] },
  { type: 'linear', angle: 45, stops: [{ c: '#8b5cf6', p: 0 }, { c: '#06b6d4', p: 1 }] },
  { type: 'linear', angle: 135, stops: [{ c: '#f6d365', p: 0 }, { c: '#fda085', p: 1 }] },
  { type: 'linear', angle: 160, stops: [{ c: '#000000', p: 0 }, { c: '#434343', p: 1 }] },
];
let recentColors = JSON.parse(localStorage.getItem('qh-recent-colors') || '[]');
function pushRecent(c) {
  if (typeof c !== 'string') return;
  c = c.toLowerCase();
  recentColors = [c, ...recentColors.filter(x => x !== c)].slice(0, 12);
  localStorage.setItem('qh-recent-colors', JSON.stringify(recentColors));
}
const brandColors = () => JSON.parse(localStorage.getItem('qh-brand-colors') || '[]');
function setBrandColors(a) { localStorage.setItem('qh-brand-colors', JSON.stringify(a)); }
function docColors() {
  const set = new Set();
  if (S.doc) forEachColor(S.doc, c => { if (typeof c === 'string' && /^#|^rgb/.test(c)) set.add(toHex(c)); });
  return [...set].slice(0, 24);
}
function swatchEl(color, curC, onClick, title) {
  const b = h('button', { class: 'swatch' + (typeof curC === 'string' && typeof color === 'string' && toHex(curC) === toHex(color) ? ' on' : ''), 'data-tip': title || (typeof color === 'string' ? color : '漸層'), onclick: () => onClick(color) });
  b.style.background = paintCss(color);
  return b;
}
/** 顏色挑選器：onPick(value, final) */
function colorPicker(current, onPick, opts = {}) {
  const root = h('div', { class: 'cp' });
  let val = normPaint(current) || '#000000';
  let mode = isPaintObj(val) ? 'grad' : 'solid';
  let gstop = 0;
  const emit = final => { onPick(clone(val), final); if (final && typeof val === 'string') pushRecent(val); };
  const tabs = opts.gradient ? segmented([['solid', '純色'], ['grad', '漸層']], mode, m => {
    mode = m;
    if (m === 'grad' && !isPaintObj(val)) val = { type: 'linear', angle: 90, stops: [{ c: val, p: 0 }, { c: '#ffffff', p: 1 }] };
    if (m === 'solid' && isPaintObj(val)) val = val.stops[0].c;
    build(); emit(true);
  }) : null;
  const body = h('div');
  root.append(tabs || '', body);
  function curSolid() { return isPaintObj(val) ? val.stops[gstop].c : val; }
  function setSolid(c, final) { if (isPaintObj(val)) val.stops[gstop].c = c; else val = c; emit(final); }
  function solidEditor() {
    let { r, g, b, a } = parseColor(curSolid()) || { r: 0, g: 0, b: 0, a: 1 };
    let hsv = rgbToHsv({ r, g, b });
    const sv = h('canvas', { class: 'cp-sv', width: 232, height: 140 });
    const hue = h('input', { type: 'range', class: 'cp-hue', min: 0, max: 360, step: 1, value: hsv.h });
    const alpha = opts.alpha ? h('input', { type: 'range', class: 'cp-alpha', min: 0, max: 1, step: .01, value: a }) : null;
    const hex = h('input', { class: 'input sm cp-hex', value: rgbToHex({ r, g, b }), spellcheck: 'false' });
    const modeSel = h('select', { class: 'input sm' }, h('option', { value: 'rgb' }, 'RGB'), h('option', { value: 'hsl' }, 'HSL'));
    const nums = [0, 1, 2].map(() => h('input', { type: 'number', class: 'num' }));
    const dot = h('div', { class: 'cp-dot' });
    const paintSV = () => {
      const c = sv.getContext('2d'), W = sv.width, H = sv.height;
      c.fillStyle = `hsl(${hsv.h},100%,50%)`; c.fillRect(0, 0, W, H);
      let gr = c.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
      gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, '#000'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
      dot.style.left = (hsv.s * 100) + '%'; dot.style.top = ((1 - hsv.v) * 100) + '%';
      if (alpha) alpha.style.setProperty('--c', rgbToHex(hsvToRgb(hsv)));
    };
    const syncNums = () => {
      const rgb = hsvToRgb(hsv);
      if (modeSel.value === 'rgb') { nums[0].value = Math.round(rgb.r); nums[1].value = Math.round(rgb.g); nums[2].value = Math.round(rgb.b); }
      else { const hl = rgbToHsl(rgb); nums[0].value = Math.round(hl.h); nums[1].value = Math.round(hl.s * 100); nums[2].value = Math.round(hl.l * 100); }
    };
    const out = final => {
      const rgb = hsvToRgb(hsv);
      const col = alpha && +alpha.value < 1 ? rgbaStr({ ...rgb, a: +alpha.value }) : rgbToHex(rgb);
      hex.value = rgbToHex(rgb); syncNums(); paintSV();
      setSolid(col, final);
      if (stopBar) stopBar.refresh();
    };
    let dragging = false;
    const pickSV = ev => { const rc = sv.getBoundingClientRect(); hsv.s = clamp((ev.clientX - rc.left) / rc.width, 0, 1); hsv.v = clamp(1 - (ev.clientY - rc.top) / rc.height, 0, 1); out(false); };
    sv.addEventListener('pointerdown', ev => { dragging = true; sv.setPointerCapture(ev.pointerId); pickSV(ev); });
    sv.addEventListener('pointermove', ev => { if (dragging) pickSV(ev); });
    sv.addEventListener('pointerup', () => { dragging = false; out(true); });
    hue.addEventListener('input', () => { hsv.h = +hue.value; out(false); });
    hue.addEventListener('change', () => out(true));
    if (alpha) { alpha.addEventListener('input', () => out(false)); alpha.addEventListener('change', () => out(true)); }
    hex.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') hex.blur(); });
    hex.addEventListener('change', () => { const p = parseColor(hex.value.startsWith('#') || !/^[0-9a-f]{3,8}$/i.test(hex.value) ? hex.value : '#' + hex.value); if (p) { hsv = rgbToHsv(p); hue.value = hsv.h; out(true); } });
    modeSel.addEventListener('change', syncNums);
    nums.forEach(n => { n.addEventListener('keydown', ev => ev.stopPropagation()); n.addEventListener('change', () => {
      const v = nums.map(x => +x.value);
      const rgb = modeSel.value === 'rgb' ? { r: clamp(v[0], 0, 255), g: clamp(v[1], 0, 255), b: clamp(v[2], 0, 255) } : hslToRgb({ h: v[0], s: clamp(v[1], 0, 100) / 100, l: clamp(v[2], 0, 100) / 100 });
      hsv = rgbToHsv(rgb); hue.value = hsv.h; out(true);
    }); });
    const drop = window.EyeDropper ? h('button', { class: 'cb-btn icon', 'data-tip': '滴管：從畫面取色', html: icon('dropper', 18), onclick: async () => { try { const r = await new EyeDropper().open(); const p = parseColor(r.sRGBHex); hsv = rgbToHsv(p); hue.value = hsv.h; out(true); } catch (e) { } } }) : null;
    syncNums(); setTimeout(paintSV, 0);
    return h('div', { class: 'cp-solid' }, h('div', { class: 'cp-svwrap' }, sv, dot), hue, alpha || '', h('div', { class: 'row' }, drop || '', hex, modeSel), h('div', { class: 'row cp-nums' }, nums));
  }
  let stopBar = null;
  function gradEditor() {
    const typeSel = segmented([['linear', '線性'], ['radial', '放射']], val.type, t => { val.type = t; emit(true); build(); });
    const bar = h('div', { class: 'cp-stops' });
    const refresh = () => {
      bar.style.background = paintCss({ type: 'linear', angle: 90, stops: val.stops });
      bar.innerHTML = '';
      val.stops.forEach((s, i) => {
        const k = h('div', { class: 'cp-stop' + (i === gstop ? ' on' : ''), style: { left: (s.p * 100) + '%', background: s.c } });
        k.addEventListener('pointerdown', ev => {
          ev.stopPropagation(); gstop = i; refresh(); rebuildSolid();
          k.setPointerCapture(ev.pointerId);
          const mv = e2 => { const r = bar.getBoundingClientRect(); s.p = round(clamp((e2.clientX - r.left) / r.width, 0, 1), 3); k.style.left = (s.p * 100) + '%'; bar.style.background = paintCss({ type: 'linear', angle: 90, stops: [...val.stops].sort((a, b) => a.p - b.p) }); emit(false); };
          const up = () => { k.removeEventListener('pointermove', mv); k.removeEventListener('pointerup', up); emit(true); };
          k.addEventListener('pointermove', mv); k.addEventListener('pointerup', up);
        });
        bar.append(k);
      });
    };
    bar.addEventListener('pointerdown', ev => {
      const r = bar.getBoundingClientRect(), p = clamp((ev.clientX - r.left) / r.width, 0, 1);
      const c = curSolid();
      val.stops.push({ c, p: round(p, 3) }); gstop = val.stops.length - 1; refresh(); rebuildSolid(); emit(true);
    });
    stopBar = { refresh };
    refresh();
    const del = h('button', { class: 'link-btn', onclick: () => { if (val.stops.length > 2) { val.stops.splice(gstop, 1); gstop = 0; refresh(); rebuildSolid(); emit(true); } } }, '刪除此色標');
    const angle = val.type === 'linear' ? sliderRow('角度', val.angle ?? 90, 0, 360, 1, v => { val.angle = v; emit(false); }, () => emit(true), '°') : null;
    const solidBox = h('div');
    const rebuildSolid = () => { solidBox.innerHTML = ''; solidBox.append(solidEditor()); };
    rebuildSolid();
    const presets = h('div', { class: 'swatches' }, GRADIENTS.map(g => swatchEl(g, null, gg => { val = clone(gg); gstop = 0; build(); emit(true); })));
    return h('div', {}, typeSel, h('div', { class: 'cp-label' }, '色標（點長條新增）'), bar, h('div', { class: 'row between' }, h('span', { class: 'muted' }, ''), del), angle || '', solidBox, h('div', { class: 'cp-label' }, '預設漸層'), presets);
  }
  function swatchSection() {
    const box = h('div', { class: 'cp-sw' });
    const pick = c => {
      if (mode === 'grad' && typeof c === 'string') { setSolid(c, true); build(); return; }
      val = clone(c); mode = isPaintObj(val) ? 'grad' : 'solid'; build(); emit(true);
    };
    const dc = docColors();
    if (dc.length) box.append(h('div', { class: 'cp-label' }, '文件中的顏色'), h('div', { class: 'swatches' }, dc.map(c => swatchEl(c, curSolid(), pick))));
    const br = brandColors();
    box.append(h('div', { class: 'cp-label row between' }, h('span', {}, '我的品牌色'), h('button', { class: 'link-btn', onclick: () => { const c = toHex(curSolid()); const a = brandColors(); if (!a.includes(c)) { a.push(c); setBrandColors(a); build(); } } }, '＋ 加入目前顏色')),
      h('div', { class: 'swatches' }, br.length ? br.map(c => { const s = swatchEl(c, curSolid(), pick); s.addEventListener('contextmenu', ev => { ev.preventDefault(); setBrandColors(brandColors().filter(x => x !== c)); build(); }); return s; }) : h('span', { class: 'muted sm' }, '尚未加入（右鍵可刪除）')));
    const imgs = imageColorsSource();
    if (imgs) {
      const row = h('div', { class: 'swatches' });
      box.append(h('div', { class: 'cp-label' }, '從照片擷取'), row);
      try { extractColors(imgs, 6).forEach(c => row.append(swatchEl(c, curSolid(), pick))); } catch (e) { }
    }
    box.append(h('div', { class: 'cp-label' }, '預設色票'), h('div', { class: 'swatches' }, PALETTE.map(c => swatchEl(c, curSolid(), pick))));
    if (recentColors.length) box.append(h('div', { class: 'cp-label' }, '最近使用'), h('div', { class: 'swatches' }, recentColors.map(c => swatchEl(c, curSolid(), pick))));
    if (opts.allowNone) box.append(h('button', { class: 'link-btn', onclick: () => { val = null; onPick(null, true); closePop(); } }, '無（透明）'));
    return box;
  }
  function build() {
    body.innerHTML = '';
    body.append(mode === 'grad' ? gradEditor() : solidEditor(), swatchSection());
  }
  build();
  return root;
}
function imageColorsSource() {
  const e = selEls().find(x => x.type === 'image' && x.asset);
  const img = e ? ensureImage(e.asset) : (S.doc && Object.keys(S.doc.assets).length ? ensureImage(Object.keys(S.doc.assets)[0]) : null);
  return img && img.naturalWidth ? img : null;
}
/** 色塊按鈕；apply(value, final) */
function colorButton(color, tip, apply, opts = {}) {
  const b = h('button', { class: 'cb-btn color-btn' + (opts.text ? ' text-color' : ''), 'data-tip': tip });
  const sw = h('span', { class: 'cbtn-sw' });
  const paint = c => { sw.style.background = c ? paintCss(c) : 'repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0/8px 8px'; };
  paint(color);
  if (opts.text) b.append(h('span', { class: 'tc-a' }, 'A'), sw); else b.append(sw);
  b.addEventListener('click', () => {
    openPop(b, colorPicker(color, (v, final) => { color = v; paint(v); apply(v, final); }, opts), { width: 264, onClose: opts.onClose });
  });
  return b;
}

/* ---------- 字型 ---------- */
const FONT_CANDIDATES = ['Microsoft JhengHei', 'PMingLiU', 'MingLiU', 'DFKai-SB', 'Microsoft YaHei', 'SimSun', 'SimHei', 'KaiTi', 'FangSong',
  'Noto Sans TC', 'Noto Serif TC', 'Noto Sans CJK TC', 'Source Han Sans TC', 'Source Han Serif TC', 'GenSenRounded TW', 'jf-openhuninn-2.0', 'LXGW WenKai TC', 'Iansui', 'Taipei Sans TC Beta',
  'PingFang TC', 'Heiti TC', 'Songti TC', 'Kaiti TC', 'Yu Gothic', 'Meiryo', 'MS Gothic', 'Malgun Gothic',
  'Arial', 'Arial Black', 'Helvetica', 'Segoe UI', 'Segoe UI Black', 'Calibri', 'Cambria', 'Candara', 'Corbel', 'Constantia', 'Bahnschrift',
  'Georgia', 'Times New Roman', 'Garamond', 'Palatino Linotype', 'Book Antiqua', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Century Gothic', 'Franklin Gothic Medium',
  'Gill Sans MT', 'Rockwell', 'Impact', 'Comic Sans MS', 'Courier New', 'Consolas', 'Lucida Console', 'Ink Free', 'Segoe Script', 'Segoe Print', 'Gabriola', 'Brush Script MT', 'Lucida Handwriting', 'Segoe UI Emoji'];
const FONT_NAMES = { 'Microsoft JhengHei': '微軟正黑體', 'PMingLiU': '新細明體', 'MingLiU': '細明體', 'DFKai-SB': '標楷體', 'Microsoft YaHei': '微軟雅黑', 'SimSun': '宋體', 'SimHei': '黑體', 'KaiTi': '楷體', 'FangSong': '仿宋', 'Noto Sans TC': '思源黑體 (Noto Sans TC)', 'Noto Serif TC': '思源宋體 (Noto Serif TC)', 'PingFang TC': '蘋方', 'jf-openhuninn-2.0': 'jf 粉圓', 'LXGW WenKai TC': '霞鶩文楷 TC', 'Iansui': '芫荽' };
const fontLabel = f => FONT_NAMES[f] || f;
let FONTS = [];
let recentFonts = JSON.parse(localStorage.getItem('qh-recent-fonts') || '[]');
function pushRecentFont(f) { recentFonts = [f, ...recentFonts.filter(x => x !== f)].slice(0, 8); localStorage.setItem('qh-recent-fonts', JSON.stringify(recentFonts)); }
function fontAvailable(f) {
  const t = 'mmmmmmmmmlli永遠的字WMw0123';
  for (const base of ['monospace', 'serif', 'sans-serif']) {
    mctx.font = `72px ${base}`; const a = mctx.measureText(t).width;
    mctx.font = `72px "${f}", ${base}`; const b = mctx.measureText(t).width;
    if (Math.abs(a - b) > 0.5) return true;
  }
  return false;
}
function addFontFamilies(list, src) {
  const have = new Set(FONTS.map(f => f.family));
  for (const fam of list) if (!have.has(fam)) { FONTS.push({ family: fam, src }); have.add(fam); }
}
async function initFonts() {
  addFontFamilies(FONT_CANDIDATES.filter(fontAvailable), 'system');
  try { addFontFamilies(JSON.parse(localStorage.getItem('qh-local-fonts') || '[]'), 'local'); } catch (e) { }
  if (IDB.db) {
    try {
      for (const f of await IDB.all('fonts')) {
        try { const ff = new FontFace(f.family, dataURLtoBytes(f.data).buffer); await ff.load(); document.fonts.add(ff); addFontFamilies([f.family], 'upload'); }
        catch (err) { console.warn('font', f.family, err); }
      }
    } catch (e) { }
  }
  if (!FONTS.some(f => f.family === lastFont)) lastFont = FONTS.find(f => f.family === 'Microsoft JhengHei') ? 'Microsoft JhengHei' : (FONTS[0] && FONTS[0].family);
}
async function loadAllLocalFonts() {
  if (!window.queryLocalFonts) { toast('這個瀏覽器不支援讀取電腦字型，請用 Chrome 或 Edge'); return; }
  try {
    const fonts = await window.queryLocalFonts();
    const fams = [...new Set(fonts.map(f => f.family))].sort((a, b) => a.localeCompare(b));
    localStorage.setItem('qh-local-fonts', JSON.stringify(fams));
    const before = FONTS.length;
    addFontFamilies(fams, 'local');
    toast(`已加入 ${FONTS.length - before} 個電腦字型（共 ${FONTS.length} 個）`);
  } catch (err) { toast('未取得字型存取權限'); }
}
async function uploadFontFiles(files) {
  let n = 0;
  for (const f of files) {
    try {
      const data = await readAsDataURL(f);
      const family = f.name.replace(/\.[^.]+$/, '').replace(/[-_](Regular|regular|Bold|Medium|Light)$/, '');
      const ff = new FontFace(family, dataURLtoBytes(data).buffer);
      await ff.load(); document.fonts.add(ff);
      if (IDB.db) await IDB.put('fonts', { id: family, family, data });
      addFontFamilies([family], 'upload'); n++;
    } catch (err) { console.error(err); toast('無法載入字型：' + f.name); }
  }
  if (n) { toast(`已加入 ${n} 個字型`); clearMeasure(); requestRender(); }
}
function docFonts() {
  const s = new Set();
  if (S.doc) for (const p of S.doc.pages) for (const e of p.els) {
    if (e.type === 'text') s.add(e.fontFamily);
    if (e.label) s.add(e.label.fontFamily);
    if (e.type === 'table') e.cells.forEach(r => r.forEach(c => s.add(c.spec.fontFamily)));
  }
  return [...s].filter(Boolean);
}
/** 字型選單：搜尋、最近使用、文件中、即時預覽 */
function fontPop(current, apply, preview) {
  const search = h('input', { class: 'input search', placeholder: '搜尋字型…', spellcheck: 'false' });
  const list = h('div', { class: 'font-list' });
  let previewing = false;
  const item = f => {
    const b = h('button', {
      class: 'font-item' + (f === current ? ' on' : ''), style: { fontFamily: `"${f}", ${FALLBACK_FONTS}` },
      onclick: () => { previewing = false; current = f; apply(f); build(); },
    }, fontLabel(f), f === current ? h('span', { html: icon('check', 16) }) : null);
    if (preview) {
      b.addEventListener('mouseenter', () => { previewing = true; preview(f); });
    }
    return b;
  };
  const build = () => {
    const q = search.value.trim().toLowerCase();
    list.innerHTML = '';
    const match = f => !q || f.toLowerCase().includes(q) || fontLabel(f).toLowerCase().includes(q);
    const have = new Set(FONTS.map(f => f.family));
    if (!q) {
      const rec = recentFonts.filter(f => have.has(f));
      if (rec.length) { list.append(h('div', { class: 'font-sec' }, '最近使用')); rec.forEach(f => list.append(item(f))); }
      const dfs = docFonts().filter(f => have.has(f) && !rec.includes(f));
      if (dfs.length) { list.append(h('div', { class: 'font-sec' }, '文件中使用')); dfs.forEach(f => list.append(item(f))); }
      list.append(h('div', { class: 'font-sec' }, '全部字型'));
    }
    const items = FONTS.map(f => f.family).filter(match);
    items.slice(0, 600).forEach(f => list.append(item(f)));
    if (!items.length) list.append(h('div', { class: 'empty' }, '找不到字型'));
  };
  list.addEventListener('mouseleave', () => { if (previewing && preview) { previewing = false; preview(null); } });
  search.addEventListener('input', build);
  search.addEventListener('keydown', ev => ev.stopPropagation());
  build();
  setTimeout(() => { search.focus(); const on = $('.font-item.on', list); if (on) on.scrollIntoView({ block: 'center' }); }, 0);
  return h('div', { class: 'font-pop' }, search, list,
    h('div', { class: 'font-actions' },
      h('button', { class: 'link-btn', onclick: () => $('#file-font').click() }, '＋ 上傳字型（TTF/OTF/WOFF）'),
      window.queryLocalFonts ? h('button', { class: 'link-btn', onclick: async () => { await loadAllLocalFonts(); build(); } }, '載入電腦全部字型') : null));
}
function openFontMenuShortcut() {
  const b = $('#ctxbar .font-btn');
  if (b) b.click(); else toast('先選取文字');
}

/* ---------- 提示與狀態 ---------- */
function setSaveState(t) { const el = $('#save-state'); if (el) el.textContent = t; }
function updateUndoUI() {
  $('#btn-undo').disabled = Hist.i <= 0;
  $('#btn-redo').disabled = Hist.i >= Hist.stack.length - 1;
}
function updateDocSize() {
  if (!S.doc) return;
  const p = cur();
  $('#doc-size').textContent = p.unit && p.unit !== 'px' ? `${round(pxToUnit(p.w, p.unit, p.dpi), 1)} × ${round(pxToUnit(p.h, p.unit, p.dpi), 1)} ${p.unit}` : `${p.w} × ${p.h} px`;
}
function showHint(t) { const el = $('#hint'); el.textContent = t; el.classList.add('show'); }
function hideHint() { const el = $('#hint'); if (el) el.classList.remove('show'); }
