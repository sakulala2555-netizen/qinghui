'use strict';
/* ---------- 介面：工具列、側欄、浮動面板、對話框 ---------- */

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
function ibtn(name, tip, onclick, opts = {}) {
  const b = h('button', { class: 'cb-btn icon' + (opts.active ? ' on' : '') + (opts.cls ? ' ' + opts.cls : ''), 'data-tip': tip, html: icon(name, opts.size || 20) });
  if (onclick) b.addEventListener('click', ev => onclick(ev, b));
  return b;
}
function tbtn(label, tip, onclick, opts = {}) {
  const b = h('button', { class: 'cb-btn' + (opts.active ? ' on' : '') + (opts.cls ? ' ' + opts.cls : ''), 'data-tip': tip || null });
  b.innerHTML = (opts.icon ? icon(opts.icon, 18) : '') + `<span>${label}</span>` + (opts.caret ? icon('down', 14) : '');
  if (onclick) b.addEventListener('click', ev => onclick(ev, b));
  return b;
}
const sep = () => h('span', { class: 'cb-sep' });

/* ---------- 浮動面板 ---------- */
let popState = null, ctxPending = false;
function openPop(anchor, content, opts = {}) {
  if (popState && popState.anchor === anchor) { closePop(); return null; }
  closePop();
  const pop = h('div', { class: 'pop' + (opts.cls ? ' ' + opts.cls : '') }, content);
  if (opts.width) pop.style.width = opts.width + 'px';
  $('#pop-root').append(pop);
  const r = anchor.getBoundingClientRect();
  const pw = pop.offsetWidth, ph = pop.offsetHeight;
  let left = opts.alignRight ? r.right - pw : r.left;
  left = clamp(left, 8, innerWidth - pw - 8);
  let top = r.bottom + 8;
  if (top + ph > innerHeight - 8) top = Math.max(8, r.top - ph - 8);
  pop.style.left = left + 'px'; pop.style.top = top + 'px';
  anchor.classList.add('active');
  popState = { pop, anchor };
  return pop;
}
function closePop() {
  if (!popState) return false;
  popState.pop.remove(); popState.anchor.classList.remove('active');
  popState = null;
  if (ctxPending) { ctxPending = false; renderCtxbar(true); }
  return true;
}
document.addEventListener('pointerdown', ev => {
  if (popState && !popState.pop.contains(ev.target) && !popState.anchor.contains(ev.target)) closePop();
  const m = $('#menu-root .ctxmenu');
  if (m && !m.contains(ev.target)) closeMenu();
}, true);
// 編輯文字時，點工具列不要讓文字框失焦
for (const id of ['#ctxbar', '#pop-root']) $(id).addEventListener('mousedown', ev => {
  if (S.editingText && !ev.target.closest('input, select, textarea')) ev.preventDefault();
});

/* ---------- 右鍵選單 ---------- */
function showMenu(x, y, items) {
  closeMenu();
  const m = h('div', { class: 'ctxmenu' });
  for (const it of items) {
    if (it === '-') { m.append(h('div', { class: 'mi-sep' })); continue; }
    if (!it) continue;
    m.append(h('button', { class: 'mi', disabled: it.disabled, onclick: () => { closeMenu(); it.fn(); } },
      h('span', { class: 'mi-ic', html: it.icon ? icon(it.icon, 16) : '' }), h('span', { class: 'mi-label' }, it.label), h('span', { class: 'mi-key' }, it.key || '')));
  }
  $('#menu-root').append(m);
  const w = m.offsetWidth, hh = m.offsetHeight;
  m.style.left = Math.min(x, innerWidth - w - 8) + 'px';
  m.style.top = Math.min(y, innerHeight - hh - 8) + 'px';
}
function closeMenu() { const m = $('#menu-root .ctxmenu'); if (m) { m.remove(); return true; } return false; }

cv.addEventListener('contextmenu', ev => {
  ev.preventDefault();
  if (!S.doc) return;
  const els = selEls(), n = els.length, one = n === 1 ? els[0] : null;
  const locked = n && els.every(e => e.locked);
  const items = n ? [
    { label: '複製', key: 'Ctrl+C', icon: 'copy', fn: () => { copySel(); toast('已複製'); } },
    { label: '貼上', key: 'Ctrl+V', fn: menuPaste },
    { label: '建立副本', key: 'Ctrl+D', icon: 'copy', fn: duplicateSel },
    { label: '刪除', key: 'Delete', icon: 'trash', fn: deleteSel },
    '-',
    { label: '移到最上層', key: 'Ctrl+Alt+]', icon: 'front', fn: () => arrange('front') },
    { label: '上移一層', key: 'Ctrl+]', icon: 'up', fn: () => arrange('up') },
    { label: '下移一層', key: 'Ctrl+[', icon: 'dn', fn: () => arrange('down') },
    { label: '移到最底層', key: 'Ctrl+Alt+[', icon: 'back', fn: () => arrange('back') },
    '-',
    n > 1 && !els.every(e => e.group && e.group === els[0].group) ? { label: '建立群組', key: 'Ctrl+G', icon: 'group', fn: groupSel } : null,
    els.some(e => e.group) ? { label: '取消群組', key: 'Ctrl+Shift+G', icon: 'ungroup', fn: ungroupSel } : null,
    { label: locked ? '解除鎖定' : '鎖定', key: 'Ctrl+Shift+L', icon: locked ? 'unlock' : 'lock', fn: toggleLock },
    one && one.type === 'image' ? '-' : null,
    one && one.type === 'image' ? { label: '裁切', icon: 'crop', fn: () => enterCrop(one) } : null,
    one && one.type === 'image' ? { label: '設為背景', icon: 'image', fn: setAsBackground } : null,
    one && one.type === 'text' ? '-' : null,
    one && one.type === 'text' ? { label: '編輯文字', key: 'Enter', icon: 'text', fn: () => startTextEdit(one, true) } : null,
  ] : [
    { label: '貼上', key: 'Ctrl+V', fn: menuPaste },
    { label: '全選', key: 'Ctrl+A', fn: () => setSel(cur().els.filter(e => !e.hidden && !e.locked).map(e => e.id)) },
    '-',
    { label: '新增頁面', icon: 'pageAdd', fn: addPage },
    { label: '複製此頁', icon: 'copy', fn: duplicatePage },
    { label: '刪除此頁', icon: 'trash', fn: deletePage, disabled: S.doc.pages.length < 2 },
    '-',
    { label: '背景顏色…', icon: 'bg', fn: () => openPanel('background') },
  ];
  showMenu(ev.clientX, ev.clientY, items);
});

/* ---------- 顏色挑選 ---------- */
const PALETTE = ['#000000', '#545454', '#737373', '#a6a6a6', '#d9d9d9', '#ffffff',
  '#ff3131', '#ff5757', '#ff66c4', '#cb6ce6', '#8c52ff', '#5e17eb',
  '#0097b2', '#0cc0df', '#5ce1e6', '#38b6ff', '#5271ff', '#004aad',
  '#00bf63', '#7ed957', '#c1ff72', '#ffde59', '#ffbd59', '#ff914d'];
const GRADIENTS = [
  { g: ['#ff9a9e', '#fecfef'], a: 135 }, { g: ['#a18cd1', '#fbc2eb'], a: 135 }, { g: ['#84fab0', '#8fd3f4'], a: 120 },
  { g: ['#fccb90', '#d57eeb'], a: 135 }, { g: ['#4facfe', '#00f2fe'], a: 90 }, { g: ['#43e97b', '#38f9d7'], a: 90 },
  { g: ['#fa709a', '#fee140'], a: 90 }, { g: ['#30cfd0', '#330867'], a: 180 }, { g: ['#667eea', '#764ba2'], a: 135 },
  { g: ['#f6d365', '#fda085'], a: 120 }, { g: ['#0f2027', '#2c5364'], a: 135 }, { g: ['#ee9ca7', '#ffdde1'], a: 180 },
];
let recentColors = JSON.parse(localStorage.getItem('qh-recent-colors') || '[]');
function pushRecent(c) {
  if (!c || typeof c !== 'string') return;
  recentColors = [c, ...recentColors.filter(x => x !== c)].slice(0, 10);
  localStorage.setItem('qh-recent-colors', JSON.stringify(recentColors));
}
function docColors() {
  const s = new Set();
  if (!S.doc) return [];
  for (const p of S.doc.pages) {
    if (typeof p.bg === 'string') s.add(p.bg.toLowerCase());
    for (const e of p.els) for (const k of ['fill', 'stroke', 'color']) if (e[k] && typeof e[k] === 'string' && (k !== 'stroke' || e.type === 'line' || e.strokeWidth > 0)) s.add(e[k].toLowerCase());
  }
  return [...s].slice(0, 14);
}
const toHex = c => {
  if (!c || c === 'transparent') return '#ffffff';
  if (/^#[0-9a-f]{6}$/i.test(c)) return c;
  if (/^#[0-9a-f]{3}$/i.test(c)) return '#' + c.slice(1).split('').map(x => x + x).join('');
  mctx.fillStyle = '#000'; mctx.fillStyle = c; const v = mctx.fillStyle;
  return /^#/.test(v) ? v : '#000000';
};
function swatchEl(color, cur, onClick, title) {
  const none = !color;
  const b = h('button', { class: 'sw' + (none ? ' none' : '') + ((cur || '').toLowerCase() === (color || '').toLowerCase() ? ' on' : ''), title: title || color || '無', onclick: () => onClick(color) });
  if (!none) b.style.background = typeof color === 'string' ? color : '';
  return b;
}
/** onPick(color, final) */
function colorPicker(current, onPick, opts = {}) {
  let curColor = current;
  const pick = (c, final) => { curColor = c; onPick(c, final); if (final) { pushRecent(c); refreshSel(); } hex.value = c ? toHex(c) : ''; };
  const native = h('input', { type: 'color', value: toHex(current) });
  native.addEventListener('input', () => pick(native.value, false));
  native.addEventListener('change', () => pick(native.value, true));
  const hex = h('input', { class: 'hex', value: current ? toHex(current) : '', placeholder: '#000000', spellcheck: 'false' });
  hex.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); hex.blur(); } });
  hex.addEventListener('change', () => { let v = hex.value.trim(); if (!v.startsWith('#')) v = '#' + v; if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) pick(toHex(v), true); });
  const grids = [];
  const sw = list => h('div', { class: 'sw-grid' }, list.map(c => swatchEl(c, curColor, c2 => pick(c2, true))));
  const refreshSel = () => grids.forEach(g => $$('.sw', g).forEach(b => b.classList.toggle('on', (b.title || '').toLowerCase() === (curColor || '').toLowerCase())));
  const addBtn = h('label', { class: 'sw add', title: '自訂顏色', html: icon('plus', 16) }, native);
  const first = h('div', { class: 'sw-grid' }, addBtn, opts.allowNone ? swatchEl(null, curColor, () => pick(null, true), '無') : null, docColors().map(c => swatchEl(c, curColor, c2 => pick(c2, true))));
  grids.push(first);
  const parts = [h('div', { class: 'pop-title' }, '文件中的顏色'), first];
  if (recentColors.length) { const g = sw(recentColors); grids.push(g); parts.push(h('div', { class: 'pop-title' }, '最近使用'), g); }
  const pg = sw(PALETTE); grids.push(pg);
  parts.push(h('div', { class: 'pop-title' }, '預設顏色'), pg);
  const row = h('div', { class: 'cp-row' }, h('span', { class: 'cp-hash' }, 'HEX'), hex);
  if (window.EyeDropper) row.append(h('button', {
    class: 'cb-btn icon', 'data-tip': '滴管：從畫面取色', html: icon('dropper', 18),
    onclick: async () => { try { const r = await new EyeDropper().open(); pick(r.sRGBHex, true); } catch (e) { } },
  }));
  parts.push(row);
  return h('div', { class: 'cp' }, parts);
}
function colorButton(color, tip, apply, opts = {}) {
  const b = h('button', { class: 'cb-btn icon color-btn', 'data-tip': tip });
  const paint = c => {
    if (opts.textA) b.innerHTML = `<span class="text-a">A<i style="background:${c || 'transparent'}"></i></span>`;
    else b.innerHTML = `<span class="color-dot${c ? '' : ' none'}" style="background:${c || '#fff'}"></span>`;
  };
  paint(color);
  b.addEventListener('click', () => openPop(b, colorPicker(color, (c, final) => { color = c; paint(c); apply(c, final); }, opts), { width: 264 }));
  return b;
}

/* ---------- 屬性設定 ---------- */
let lastFont = localStorage.getItem('qh-last-font') || null;
let lastFill = null;
function setProps(fn, doCommit = true) {
  for (const e of selEls()) { fn(e); if (e.type === 'text') fitText(e); }
  requestRender();
  if (doCommit) commit();
}
function toggleTextStyle(kind) {
  const ts = selEls().filter(e => e.type === 'text'); if (!ts.length) return;
  if (kind === 'bold') { const on = ts.every(e => e.fontWeight >= 600); setProps(e => { if (e.type === 'text') e.fontWeight = on ? 400 : 700; }); }
  if (kind === 'italic') { const on = ts.every(e => e.italic); setProps(e => { if (e.type === 'text') e.italic = !on; }); }
  if (kind === 'underline') { const on = ts.every(e => e.underline); setProps(e => { if (e.type === 'text') e.underline = !on; }); }
}
function sliderRow(label, value, min, max, step, onInput, onCommit, suffix = '') {
  const num = h('input', { type: 'number', class: 'num', value: round(value, 2), min, max, step });
  const rng = h('input', { type: 'range', value, min, max, step });
  const paintFill = () => rng.style.setProperty('--p', ((rng.value - min) / (max - min) * 100) + '%');
  paintFill();
  rng.addEventListener('input', () => { num.value = rng.value; paintFill(); onInput(+rng.value); });
  rng.addEventListener('change', () => onCommit && onCommit());
  num.addEventListener('change', () => { const v = clamp(+num.value || 0, min, max); rng.value = v; num.value = v; paintFill(); onInput(v); onCommit && onCommit(); });
  return h('div', { class: 'slider-row' }, h('div', { class: 'sr-top' }, h('label', null, label), h('span', { class: 'sr-num' }, num, suffix)), rng);
}
function toggleRow(label, on, onChange) {
  const cb = h('input', { type: 'checkbox', checked: on });
  cb.addEventListener('change', () => onChange(cb.checked));
  return h('label', { class: 'toggle-row' }, h('span', null, label), h('span', { class: 'switch' }, cb, h('i')));
}

/* ---------- 共用浮動面板內容 ---------- */
function opacityPop() {
  const e0 = selEls()[0];
  return h('div', { class: 'pop-pad' }, sliderRow('透明度', Math.round((e0.opacity ?? 1) * 100), 0, 100, 1,
    v => setProps(e => e.opacity = v / 100, false), () => commit(), '%'));
}
function shadowPop() {
  const els = selEls(); const e0 = els[0];
  const box = h('div', { class: 'pop-pad' });
  const build = () => {
    box.innerHTML = '';
    const sh = e0.shadow;
    box.append(h('div', { class: 'pop-title big' }, '效果'));
    box.append(toggleRow('陰影', !!sh, on => { setProps(e => e.shadow = on ? clone(e0.shadow || DEFAULT_SHADOW) : null); build(); }));
    if (sh) {
      box.append(
        sliderRow('模糊', sh.blur, 0, 200, 1, v => setProps(e => e.shadow && (e.shadow.blur = v), false), commit),
        sliderRow('水平位移', sh.x, -200, 200, 1, v => setProps(e => e.shadow && (e.shadow.x = v), false), commit),
        sliderRow('垂直位移', sh.y, -200, 200, 1, v => setProps(e => e.shadow && (e.shadow.y = v), false), commit),
        sliderRow('濃度', Math.round(parseAlpha(sh.color) * 100), 0, 100, 1, v => setProps(e => { if (e.shadow) e.shadow.color = withAlpha(e.shadow.color, v / 100); }, false), commit, '%'),
        h('div', { class: 'row-between' }, h('span', { class: 'lbl' }, '陰影顏色'),
          colorButton(toHex(stripAlpha(sh.color)), '陰影顏色', (c, final) => setProps(e => { if (e.shadow) e.shadow.color = withAlpha(c, parseAlpha(e.shadow.color)); }, final))),
      );
    }
    if (e0.type === 'text') {
      box.append(h('div', { class: 'pop-sep' }));
      box.append(toggleRow('文字外框', e0.strokeW > 0, on => { setProps(e => { if (e.type === 'text') e.strokeW = on ? Math.max(1, Math.round(e.fontSize * 0.06)) : 0; }); build(); }));
      if (e0.strokeW > 0) box.append(
        sliderRow('外框粗細', e0.strokeW, 0.5, Math.max(40, Math.round(e0.fontSize * 0.3)), 0.5, v => setProps(e => { if (e.type === 'text') e.strokeW = v; }, false), commit),
        h('div', { class: 'row-between' }, h('span', { class: 'lbl' }, '外框顏色'), colorButton(e0.strokeColor, '外框顏色', (c, final) => setProps(e => { if (e.type === 'text') e.strokeColor = c; }, final))),
      );
    }
  };
  build();
  return box;
}
function parseAlpha(c) { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return 1; const p = m[1].split(','); return p.length > 3 ? +p[3] : 1; }
function stripAlpha(c) { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return c; const p = m[1].split(',').map(s => s.trim()); return `rgb(${p[0]},${p[1]},${p[2]})`; }
function withAlpha(c, a) { const hx = toHex(stripAlpha(c)); const n = parseInt(hx.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${round(a, 2)})`; }

function positionPop() {
  const els = selEls();
  const box = h('div', { class: 'pop-pad' });
  const single = els.length === 1;
  box.append(h('div', { class: 'pop-title big' }, '排列'));
  box.append(h('div', { class: 'btn-grid two' },
    tbtn('移到最上層', null, () => arrange('front'), { icon: 'front' }),
    tbtn('上移一層', null, () => arrange('up'), { icon: 'up' }),
    tbtn('移到最底層', null, () => arrange('back'), { icon: 'back' }),
    tbtn('下移一層', null, () => arrange('down'), { icon: 'dn' })));
  box.append(h('div', { class: 'pop-title' }, single ? '對齊頁面' : '對齊選取範圍'));
  box.append(h('div', { class: 'btn-grid three' },
    tbtn('靠左', null, () => alignEls('left'), { icon: 'alL' }), tbtn('置中', null, () => alignEls('center'), { icon: 'alC' }), tbtn('靠右', null, () => alignEls('right'), { icon: 'alR' }),
    tbtn('靠上', null, () => alignEls('top'), { icon: 'alT' }), tbtn('中間', null, () => alignEls('middle'), { icon: 'alM' }), tbtn('靠下', null, () => alignEls('bottom'), { icon: 'alB' })));
  if (!single) box.append(h('div', { class: 'btn-grid two' },
    tbtn('水平平均分配', null, () => distribute('h'), { icon: 'distH' }), tbtn('垂直平均分配', null, () => distribute('v'), { icon: 'distV' })));
  if (single) {
    const e = els[0];
    const field = (label, key, step = 1) => {
      const inp = h('input', { type: 'number', value: round(e[key], 1), step });
      inp.addEventListener('change', () => {
        const v = +inp.value; if (!isFinite(v)) return;
        if (key === 'w' && e.type === 'text') { e.w = Math.max(10, v); fitText(e); }
        else if (key === 'w' || key === 'h') {
          if (key === 'h' && (e.type === 'text' || e.type === 'line')) { inp.value = round(e.h, 1); return; }
          const c = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
          e[key] = Math.max(1, v); e.x = c.x - e.w / 2; e.y = c.y - e.h / 2;
        } else if (key === 'rot') e.rot = ((v % 360) + 360) % 360;
        else e[key] = v;
        commit(); requestRender();
      });
      return h('label', { class: 'field' }, h('span', null, label), inp);
    };
    box.append(h('div', { class: 'pop-title' }, '進階'));
    box.append(h('div', { class: 'field-grid' }, field('寬', 'w'), field('高', 'h'), field('X', 'x'), field('Y', 'y'), field('旋轉', 'rot')));
  }
  return box;
}
function alignPop() {
  return h('div', { class: 'pop-pad' },
    h('div', { class: 'pop-title big' }, '對齊'),
    h('div', { class: 'btn-grid three' },
      tbtn('靠左', null, () => alignEls('left'), { icon: 'alL' }), tbtn('置中', null, () => alignEls('center'), { icon: 'alC' }), tbtn('靠右', null, () => alignEls('right'), { icon: 'alR' }),
      tbtn('靠上', null, () => alignEls('top'), { icon: 'alT' }), tbtn('中間', null, () => alignEls('middle'), { icon: 'alM' }), tbtn('靠下', null, () => alignEls('bottom'), { icon: 'alB' })),
    h('div', { class: 'pop-title' }, '間距'),
    h('div', { class: 'btn-grid two' }, tbtn('水平平均分配', null, () => distribute('h'), { icon: 'distH' }), tbtn('垂直平均分配', null, () => distribute('v'), { icon: 'distV' })));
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
    if (S.panel === 'text') renderPanel();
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
  if (n) { toast(`已加入 ${n} 個字型`); layoutCache.clear(); requestRender(); if (S.panel === 'text') renderPanel(); }
}
function fontPop(current, apply) {
  const search = h('input', { class: 'search', placeholder: '搜尋字型…', spellcheck: 'false' });
  const list = h('div', { class: 'font-list' });
  const build = () => {
    const q = search.value.trim().toLowerCase();
    list.innerHTML = '';
    const items = FONTS.filter(f => !q || f.family.toLowerCase().includes(q) || fontLabel(f.family).toLowerCase().includes(q));
    const usedInDoc = new Set();
    if (S.doc) for (const p of S.doc.pages) for (const e of p.els) if (e.type === 'text') usedInDoc.add(e.fontFamily);
    items.sort((a, b) => (usedInDoc.has(b.family) - usedInDoc.has(a.family)));
    for (const f of items.slice(0, 400)) {
      list.append(h('button', {
        class: 'font-item' + (f.family === current ? ' on' : ''), style: { fontFamily: `"${f.family}", ${FALLBACK_FONTS}` },
        onclick: () => { current = f.family; apply(f.family); build(); },
      }, fontLabel(f.family), f.family === current ? h('span', { html: icon('check', 16) }) : null));
    }
    if (!items.length) list.append(h('div', { class: 'empty' }, '找不到字型'));
  };
  search.addEventListener('input', build);
  build();
  setTimeout(() => { search.focus(); const on = $('.font-item.on', list); if (on) on.scrollIntoView({ block: 'center' }); }, 0);
  return h('div', { class: 'font-pop' }, search, list,
    h('div', { class: 'font-actions' },
      h('button', { class: 'link-btn', onclick: () => $('#file-font').click() }, '＋ 上傳字型檔'),
      window.queryLocalFonts ? h('button', { class: 'link-btn', onclick: loadAllLocalFonts }, '載入電腦全部字型') : null));
}

/* ---------- 情境工具列 ---------- */
let ctxSig = '';
function renderCtxbar(force) {
  const bar = $('#ctxbar');
  if (!S.doc) return;
  const els = selEls();
  const sig = JSON.stringify([S.page, S.sel, S.cropping, S.editingText ? 1 : 0, cur().bg, els.map(e => { const o = { ...e }; delete o.text; delete o.x; delete o.y; delete o.w; delete o.h; delete o.crop; return o; })]);
  if (!force && sig === ctxSig) return;
  if (popState && bar.contains(popState.anchor)) { ctxPending = true; return; }
  ctxSig = sig;
  bar.innerHTML = '';
  const L = h('div', { class: 'cb-left' }), R = h('div', { class: 'cb-right' });
  bar.append(L, R);
  const one = els.length === 1 ? els[0] : null;
  const types = new Set(els.map(e => e.type));

  if (S.cropping) {
    L.append(h('span', { class: 'cb-label' }, '裁切圖片'), sep(), tbtn('重設裁切', null, () => { exitCrop(); resetCrop(); }), tbtn('完成', null, exitCrop, { cls: 'primary', icon: 'check' }));
    return;
  }
  if (!els.length) {
    const pg = cur();
    L.append(h('span', { class: 'cb-label' }, '頁面背景'));
    if (typeof pg.bg === 'string' || !pg.bg) L.append(colorButton(pg.bg || '#ffffff', '背景顏色', (c, final) => { cur().bg = c; requestRender(); if (final) commit(); }));
    else L.append(tbtn('漸層', '背景', () => openPanel('background')));
    L.append(sep(), tbtn('調整尺寸', null, () => openResizeModal(), { icon: 'resize' }));
    R.append(h('span', { class: 'cb-hint' }, '提示：雙擊文字可編輯 · 拖曳圖片到畫布 · 按住空白鍵拖曳可平移'));
    return;
  }

  if (one && one.type === 'text' || (types.size === 1 && types.has('text'))) {
    const e = els[0];
    const fontBtn = h('button', { class: 'cb-btn font-btn', 'data-tip': '字型' });
    fontBtn.innerHTML = `<span style="font-family:'${e.fontFamily}', ${FALLBACK_FONTS.replace(/"/g, "'")}">${fontLabel(e.fontFamily)}</span>` + icon('down', 14);
    fontBtn.addEventListener('click', () => openPop(fontBtn, fontPop(e.fontFamily, fam => {
      lastFont = fam; localStorage.setItem('qh-last-font', fam);
      setProps(x => { if (x.type === 'text') x.fontFamily = fam; });
      fontBtn.querySelector('span').textContent = fontLabel(fam);
      fontBtn.querySelector('span').style.fontFamily = `"${fam}"`;
    }), { width: 280 }));
    const size = h('input', { class: 'size-input', type: 'number', value: round(e.fontSize, 1), min: 1, max: 2000, step: 1 });
    const setSize = v => { v = clamp(round(v, 1), 1, 3000); size.value = v; setProps(x => { if (x.type === 'text') x.fontSize = v; }); };
    size.addEventListener('change', () => setSize(+size.value));
    size.addEventListener('keydown', ev => { if (ev.key === 'Enter') size.blur(); ev.stopPropagation(); });
    L.append(fontBtn,
      h('div', { class: 'size-group' }, ibtn('minus', '縮小字級', () => setSize(+size.value - 1), { size: 16 }), size, ibtn('plus', '放大字級', () => setSize(+size.value + 1), { size: 16 })),
      colorButton(e.color, '文字顏色', (c, final) => setProps(x => { if (x.type === 'text') x.color = c; }, final), { textA: true }),
      ibtn('bold', '粗體 (Ctrl+B)', () => toggleTextStyle('bold'), { active: e.fontWeight >= 600 }),
      ibtn('italic', '斜體 (Ctrl+I)', () => toggleTextStyle('italic'), { active: e.italic }),
      ibtn('underline', '底線 (Ctrl+U)', () => toggleTextStyle('underline'), { active: e.underline }),
      ibtn({ left: 'alignLeft', center: 'alignCenter', right: 'alignRight' }[e.align] || 'alignLeft', '對齊方式', () => {
        const next = { left: 'center', center: 'right', right: 'left' }[e.align] || 'left';
        setProps(x => { if (x.type === 'text') x.align = next; });
      }),
      ibtn('spacing', '字距與行距', (ev, b) => openPop(b, h('div', { class: 'pop-pad' },
        sliderRow('字元間距', e.letterSpacing || 0, -200, 800, 10, v => setProps(x => { if (x.type === 'text') x.letterSpacing = v; }, false), commit),
        sliderRow('行距', e.lineHeight, 0.5, 3, 0.05, v => setProps(x => { if (x.type === 'text') x.lineHeight = v; }, false), commit)), { width: 260 })),
      sep(),
      tbtn('效果', null, (ev, b) => openPop(b, shadowPop(), { width: 270 }), { icon: 'sparkle' }));
  } else if (one && one.type === 'shape' || (types.size === 1 && types.has('shape'))) {
    const e = els[0];
    L.append(colorButton(e.fill, '填色', (c, final) => { if (c) lastFill = c; setProps(x => { if (x.type === 'shape') x.fill = c; }, final); }, { allowNone: true }),
      ibtn('border', '框線樣式', (ev, b) => openPop(b, borderPop(), { width: 270 })),
      sep(), tbtn('效果', null, (ev, b) => openPop(b, shadowPop(), { width: 270 }), { icon: 'sparkle' }));
  } else if (one && one.type === 'line' || (types.size === 1 && types.has('line'))) {
    const e = els[0];
    L.append(colorButton(e.stroke, '線條顏色', (c, final) => setProps(x => { if (x.type === 'line') x.stroke = c; }, final)),
      ibtn('border', '線條樣式', (ev, b) => openPop(b, linePop(), { width: 270 })),
      ibtn('arrowStart', '起點箭頭', () => setProps(x => { if (x.type === 'line') x.arrowStart = !e.arrowStart; }), { active: e.arrowStart }),
      ibtn('arrowEnd', '終點箭頭', () => setProps(x => { if (x.type === 'line') x.arrowEnd = !e.arrowEnd; }), { active: e.arrowEnd }),
      sep(), tbtn('效果', null, (ev, b) => openPop(b, shadowPop(), { width: 270 }), { icon: 'sparkle' }));
  } else if (one && one.type === 'image') {
    L.append(tbtn('編輯圖片', null, (ev, b) => openPop(b, imagePop(), { width: 300 }), { icon: 'adjust' }),
      sep(),
      tbtn('裁切', '裁切 (雙擊圖片)', () => enterCrop(one), { icon: 'crop' }),
      tbtn('翻轉', null, (ev, b) => openPop(b, h('div', { class: 'pop-pad' }, h('div', { class: 'btn-grid one' },
        tbtn('水平翻轉', null, () => setProps(x => x.flipX = !x.flipX)), tbtn('垂直翻轉', null, () => setProps(x => x.flipY = !x.flipY)))), { width: 180 }), { icon: 'flip' }),
      ibtn('radius', '圓角', (ev, b) => openPop(b, h('div', { class: 'pop-pad' }, sliderRow('圓角', one.radius || 0, 0, Math.round(Math.min(one.w, one.h) / 2), 1, v => setProps(x => x.radius = v, false), commit)), { width: 250 })),
      tbtn('設為背景', null, setAsBackground),
      sep(), tbtn('效果', null, (ev, b) => openPop(b, shadowPop(), { width: 270 }), { icon: 'sparkle' }));
  } else if (els.length > 1) {
    const grouped = els.every(e => e.group && e.group === els[0].group);
    L.append(h('span', { class: 'cb-label' }, `已選取 ${els.length} 個`),
      grouped ? tbtn('取消群組', 'Ctrl+Shift+G', ungroupSel, { icon: 'ungroup' }) : tbtn('建立群組', 'Ctrl+G', groupSel, { icon: 'group' }),
      tbtn('對齊', null, (ev, b) => openPop(b, alignPop(), { width: 270 }), { icon: 'alC' }),
      sep(), tbtn('效果', null, (ev, b) => openPop(b, shadowPop(), { width: 270 }), { icon: 'sparkle' }));
  }

  const locked = els.every(e => e.locked);
  R.append(
    tbtn('位置', null, (ev, b) => openPop(b, positionPop(), { width: 290, alignRight: true })),
    ibtn('opacity', '透明度', (ev, b) => openPop(b, opacityPop(), { width: 250, alignRight: true })),
    ibtn(locked ? 'lock' : 'unlock', locked ? '解除鎖定' : '鎖定', toggleLock, { active: locked }),
    ibtn('copy', '建立副本 (Ctrl+D)', duplicateSel),
    ibtn('trash', '刪除 (Delete)', deleteSel));
}
function borderPop() {
  const e0 = selEls()[0];
  const box = h('div', { class: 'pop-pad' });
  const styles = h('div', { class: 'seg' });
  const opts = [['none', '無'], ['solid', '實線'], ['dashed', '虛線'], ['dotted', '點線']];
  const curStyle = !e0.strokeWidth ? 'none' : (e0.dash || 'solid');
  for (const [k, lab] of opts) styles.append(h('button', {
    class: curStyle === k ? 'on' : '', onclick: () => {
      setProps(e => { if (e.type !== 'shape') return; if (k === 'none') e.strokeWidth = 0; else { e.dash = k; if (!e.strokeWidth) e.strokeWidth = Math.max(2, Math.round(Math.min(e.w, e.h) * 0.03)); } });
      $$('button', styles).forEach(b => b.classList.toggle('on', b.textContent === lab));
    },
  }, lab));
  box.append(h('div', { class: 'pop-title big' }, '框線'), styles,
    sliderRow('框線粗細', e0.strokeWidth || 0, 0, 100, 1, v => setProps(e => { if (e.type === 'shape') { e.strokeWidth = v; if (v && !e.dash) e.dash = 'solid'; } }, false), commit),
    h('div', { class: 'row-between' }, h('span', { class: 'lbl' }, '框線顏色'), colorButton(e0.stroke, '框線顏色', (c, final) => setProps(e => { if (e.type === 'shape') e.stroke = c; }, final))));
  if (e0.kind === 'rect') box.append(sliderRow('圓角', e0.radius || 0, 0, Math.round(Math.min(e0.w, e0.h) / 2), 1, v => setProps(e => { if (e.type === 'shape') e.radius = v; }, false), commit));
  return box;
}
function linePop() {
  const e0 = selEls()[0];
  const styles = h('div', { class: 'seg' });
  for (const [k, lab] of [['solid', '實線'], ['dashed', '虛線'], ['dotted', '點線']]) styles.append(h('button', {
    class: (e0.dash || 'solid') === k ? 'on' : '', onclick: () => { setProps(e => { if (e.type === 'line') e.dash = k; }); $$('button', styles).forEach(b => b.classList.toggle('on', b.textContent === lab)); },
  }, lab));
  return h('div', { class: 'pop-pad' }, h('div', { class: 'pop-title big' }, '線條樣式'), styles,
    sliderRow('粗細', e0.strokeWidth, 1, 100, 1, v => setProps(e => { if (e.type === 'line') { e.strokeWidth = v; const c = e.y + e.h / 2; e.h = Math.max(v, 2); e.y = c - e.h / 2; } }, false), commit));
}
const FILTERS = [
  ['原始', {}], ['黑白', { grayscale: 100, contrast: 110 }], ['復古', { sepia: 60, contrast: 95, brightness: 105 }], ['鮮豔', { saturate: 150, contrast: 110 }],
  ['冷調', { hue: 15, saturate: 90, brightness: 102 }], ['暖調', { sepia: 25, saturate: 130 }], ['淡雅', { contrast: 85, brightness: 112, saturate: 80 }], ['戲劇', { contrast: 140, saturate: 85, brightness: 95 }],
];
function imagePop() {
  const e = selEls()[0];
  const box = h('div', { class: 'pop-pad' });
  const base = { brightness: 100, contrast: 100, saturate: 100, blur: 0, grayscale: 0, sepia: 0, hue: 0 };
  const build = () => {
    box.innerHTML = '';
    box.append(h('div', { class: 'pop-title big' }, '濾鏡'));
    const fg = h('div', { class: 'filter-grid' });
    const img = ensureImage(e.asset);
    FILTERS.forEach(([name, f]) => {
      const c = h('canvas', { width: 64, height: 64 });
      if (img && img.naturalWidth) {
        const g = c.getContext('2d'); const fake = { adj: { ...base, ...f } };
        g.filter = imgFilter(fake, 1);
        const s = Math.max(64 / img.naturalWidth, 64 / img.naturalHeight);
        g.drawImage(img, (64 - img.naturalWidth * s) / 2, (64 - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
      }
      fg.append(h('button', { class: 'filter-item', onclick: () => { e.adj = { ...base, ...f }; commit(); requestRender(); build(); } }, c, h('span', null, name)));
    });
    box.append(fg, h('div', { class: 'pop-title big' }, '調整'));
    const a = e.adj || (e.adj = { ...base });
    const row = (label, key, min, max, suffix) => sliderRow(label, a[key] ?? base[key], min, max, 1, v => { e.adj[key] = v; requestRender(); }, commit, suffix);
    box.append(row('亮度', 'brightness', 0, 200, '%'), row('對比', 'contrast', 0, 200, '%'), row('飽和度', 'saturate', 0, 200, '%'),
      row('色相', 'hue', -180, 180, '°'), row('懷舊', 'sepia', 0, 100, '%'), row('黑白', 'grayscale', 0, 100, '%'), row('模糊', 'blur', 0, 50, ''),
      h('button', { class: 'btn ghost full', onclick: () => { e.adj = { ...base }; commit(); requestRender(); build(); } }, '重設調整'));
  };
  build();
  return box;
}

/* ---------- 左側面板 ---------- */
function openPanel(name) {
  S.panel = S.panel === name ? null : name;
  renderPanel();
  setTimeout(resizeCanvas, 0);
}
function renderPanel() {
  $$('#rail button').forEach(b => b.classList.toggle('on', b.dataset.panel === S.panel));
  const panel = $('#panel'), inner = $('#panel-inner');
  panel.classList.toggle('open', !!S.panel);
  if (!S.panel || !S.doc) return;
  const keep = inner.scrollTop;
  inner.innerHTML = '';
  const fn = { elements: panelElements, text: panelText, uploads: panelUploads, background: panelBackground, layers: panelLayers }[S.panel];
  if (fn) fn(inner);
  if (S.panel === 'layers') inner.scrollTop = keep;
}
function draggableTile(el, spec, onClick) {
  el.draggable = true;
  el.addEventListener('dragstart', ev => { ev.dataTransfer.setData('text/x-qh', JSON.stringify(spec)); ev.dataTransfer.effectAllowed = 'copy'; });
  el.addEventListener('click', onClick);
  return el;
}
function shapeThumb(kind) {
  const c = h('canvas', { width: 128, height: 128 }), g = c.getContext('2d');
  g.translate(64, 64);
  const w = kind === 'arrow' ? 104 : 92, hh = kind === 'arrow' ? 62 : 92;
  shapePath(g, kind === 'roundrect' ? 'rect' : kind, w, hh, kind === 'roundrect' ? 18 : 0);
  g.fillStyle = '#9aa0b4'; g.fill();
  return c;
}
const EMOJIS = '😀😂🥰😍😎🤩🥳😭😡👍👏🙏💪🔥✨⭐🌟💯❤️🧡💛💚💙💜🖤🤍💖🎉🎁🎈🎂☕🍰🌸🌈☀️🌙⚡❄️🍀🌿🌊📌📍📣💡✅❌⚠️➡️⬅️⬆️⬇️💬🏷️🛒💰📷🎵'.match(/\p{Extended_Pictographic}(️)?/gu);
function panelElements(box) {
  box.append(h('div', { class: 'panel-title' }, '元素'));
  box.append(h('div', { class: 'sec-title' }, '形狀'));
  const g = h('div', { class: 'tile-grid' });
  const names = { rect: '矩形', roundrect: '圓角矩形', ellipse: '圓形', triangle: '三角形', diamond: '菱形', pentagon: '五邊形', hexagon: '六邊形', star: '星形', heart: '愛心', arrow: '箭頭' };
  for (const k of SHAPE_KINDS) g.append(draggableTile(h('button', { class: 'tile', title: names[k] }, shapeThumb(k)), { t: 'shape', kind: k }, () => addShape(k)));
  box.append(g);
  box.append(h('div', { class: 'sec-title' }, '線條'));
  const lg = h('div', { class: 'tile-grid' });
  const lines = [['實線', {}], ['虛線', { dash: 'dashed' }], ['點線', { dash: 'dotted' }], ['箭頭', { arrowEnd: true }], ['雙箭頭', { arrowEnd: true, arrowStart: true }]];
  for (const [n, o] of lines) {
    const c = h('canvas', { width: 128, height: 128 }), gg = c.getContext('2d');
    gg.translate(14, 64);
    drawEl(gg, Object.assign(makeEl('line', { x: 0, y: -4, w: 100, h: 8, strokeWidth: 7, stroke: '#9aa0b4' }), o), 1);
    lg.append(draggableTile(h('button', { class: 'tile', title: n }, c), { t: 'line', opts: o }, () => addLine(o)));
  }
  box.append(lg);
  box.append(h('div', { class: 'sec-title' }, '表情符號'));
  const eg = h('div', { class: 'emoji-grid' });
  for (const ch of EMOJIS) eg.append(draggableTile(h('button', { class: 'emoji' }, ch), { t: 'emoji', ch }, () => addEmoji(ch)));
  box.append(eg);
}
const COMBOS = [
  { name: '夏日特賣', parts: [{ text: '夏日特賣', k: 0.13, fontWeight: 900, letterSpacing: 60 }, { text: 'SUMMER SALE · 全館 7 折起', k: 0.035, letterSpacing: 300, fontWeight: 600 }] },
  { name: 'Grand Opening', parts: [{ text: 'Grand Opening', k: 0.09, fontFamily: 'Georgia', italic: true }, { text: '盛大開幕 · 歡迎光臨', k: 0.04, letterSpacing: 200 }] },
  { name: '引言', parts: [{ text: '「把日子過成\n自己喜歡的樣子」', k: 0.065, fontWeight: 700, lineHeight: 1.35 }, { text: '— 寫給忙碌的你', k: 0.03 }] },
  { name: '活動資訊', parts: [{ text: 'WORKSHOP', k: 0.03, letterSpacing: 500, fontWeight: 700, color: '#8c52ff' }, { text: '手作花藝體驗課', k: 0.08, fontWeight: 700 }, { text: '12.28 SAT  14:00 – 17:00', k: 0.032, letterSpacing: 100 }] },
];
function addCombo(i, at) {
  const cb = COMBOS[i]; const m = Math.min(S.doc.w, S.doc.h);
  const gid = uid(); let y = 0; const els = [];
  for (const p of cb.parts) {
    const extra = { ...p }; delete extra.text; delete extra.k;
    const e = makeText(p.text, Math.round(m * p.k), Object.assign({ align: 'center' }, extra));
    e.group = gid; e.y = y; y += e.h + m * 0.012; els.push(e);
  }
  const W = Math.max(...els.map(e => e.w));
  const cx = at ? at.x : S.doc.w / 2, top = (at ? at.y : S.doc.h / 2) - y / 2;
  els.forEach(e => { e.w = W; fitText(e); e.x = cx - W / 2; e.y += top; });
  addEls(els);
}
function panelText(box) {
  box.append(h('div', { class: 'panel-title' }, '文字'));
  box.append(draggableTile(h('button', { class: 'btn primary full big' }, h('span', { html: icon('text', 18) }), '新增文字方塊'), { t: 'text', kind: 'body' }, () => addText('body')));
  box.append(h('div', { class: 'sec-title' }, '預設文字樣式'));
  box.append(draggableTile(h('button', { class: 'text-preset h1' }, '新增標題'), { t: 'text', kind: 'heading' }, () => addText('heading')));
  box.append(draggableTile(h('button', { class: 'text-preset h2' }, '新增副標題'), { t: 'text', kind: 'sub' }, () => addText('sub')));
  box.append(draggableTile(h('button', { class: 'text-preset h3' }, '新增一段內文'), { t: 'text', kind: 'body' }, () => addText('body')));
  box.append(h('div', { class: 'sec-title' }, '文字組合'));
  const g = h('div', { class: 'combo-grid' });
  COMBOS.forEach((cb, i) => {
    const t = h('button', { class: 'combo' });
    cb.parts.forEach(p => t.append(h('div', {
      style: {
        fontSize: Math.max(8, Math.round(p.k * 150)) + 'px', fontWeight: p.fontWeight || 400, fontStyle: p.italic ? 'italic' : 'normal',
        letterSpacing: (p.letterSpacing || 0) / 1000 + 'em', fontFamily: p.fontFamily ? `"${p.fontFamily}"` : 'inherit', color: p.color || '#222', whiteSpace: 'pre-line', lineHeight: 1.25,
      },
    }, p.text)));
    g.append(draggableTile(t, { t: 'combo', i }, () => addCombo(i)));
  });
  box.append(g);
  box.append(h('div', { class: 'sec-title' }, `字型（${FONTS.length} 個可用）`));
  box.append(h('button', { class: 'btn ghost full', onclick: () => $('#file-font').click() }, '＋ 上傳字型檔 (.ttf / .otf / .woff)'));
  if (window.queryLocalFonts) box.append(h('button', { class: 'btn ghost full', onclick: loadAllLocalFonts }, '載入電腦裡全部字型'));
  const up = FONTS.filter(f => f.src === 'upload');
  if (up.length) box.append(h('div', { class: 'muted small' }, '已上傳：' + up.map(f => f.family).join('、')));
}

/* 上傳圖庫 */
async function saveUpload(url, w, hh, name) {
  if (!IDB.db) return;
  try {
    const all = await IDB.all('uploads');
    if (all.some(u => u.url === url)) return;
    const img = await loadImg(url);
    const s = Math.min(1, 240 / Math.max(img.naturalWidth || 240, img.naturalHeight || 240));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round((img.naturalWidth || 240) * s)); c.height = Math.max(1, Math.round((img.naturalHeight || 240) * s));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    await IDB.put('uploads', { id: uid(), url, w, h: hh, name, added: Date.now(), thumb: c.toDataURL(url.startsWith('data:image/png') || url.startsWith('data:image/svg') ? 'image/png' : 'image/jpeg', 0.8) });
    if (S.panel === 'uploads') renderPanel();
  } catch (err) { console.warn(err); }
}
async function useUpload(id, at) {
  const u = await IDB.get('uploads', id);
  if (u) addImageEl(u.url, u.w, u.h, at);
}
function panelUploads(box) {
  box.append(h('div', { class: 'panel-title' }, '上傳'));
  box.append(h('button', { class: 'btn primary full big', onclick: () => $('#file-img').click() }, h('span', { html: icon('upload', 18) }), '上傳圖片'));
  box.append(h('div', { class: 'muted small center' }, '也可以直接把圖片拖到畫布，或複製後按 Ctrl+V 貼上'));
  const grid = h('div', { class: 'masonry' });
  box.append(grid);
  if (!IDB.db) return;
  IDB.all('uploads').then(list => {
    list.sort((a, b) => b.added - a.added);
    if (!list.length) grid.append(h('div', { class: 'empty' }, '還沒有上傳的圖片'));
    for (const u of list) {
      const item = draggableTile(h('div', { class: 'up-item', title: u.name || '' }, h('img', { src: u.thumb, draggable: 'false' }),
        h('button', {
          class: 'up-del', title: '從圖庫移除', html: icon('x', 14), onclick: async ev => {
            ev.stopPropagation();
            await IDB.del('uploads', u.id); renderPanel();
          },
        })), { t: 'upload', id: u.id }, () => useUpload(u.id));
      grid.append(item);
    }
  });
}
function panelBackground(box) {
  box.append(h('div', { class: 'panel-title' }, '背景'));
  const pg = cur();
  const setBg = (bg, final = true) => { cur().bg = bg; requestRender(); if (final) { commit(); renderPanel(); } };
  box.append(h('div', { class: 'sec-title' }, '純色'));
  const cb = colorPicker(typeof pg.bg === 'string' ? pg.bg : null, (c, final) => setBg(c || '#ffffff', final));
  box.append(cb);
  box.append(h('div', { class: 'sec-title' }, '漸層'));
  const gg = h('div', { class: 'grad-grid' });
  for (const g of GRADIENTS) gg.append(h('button', { class: 'grad', style: { background: `linear-gradient(${g.a}deg, ${g.g.join(',')})` }, onclick: () => setBg(clone(g)) }));
  box.append(gg);
  if (pg.bg && typeof pg.bg === 'object') {
    box.append(h('div', { class: 'grad-edit' },
      h('span', { class: 'lbl' }, '漸層顏色'),
      colorButton(pg.bg.g[0], '起始顏色', (c, final) => { cur().bg.g[0] = c; requestRender(); if (final) commit(); }),
      colorButton(pg.bg.g[pg.bg.g.length - 1], '結束顏色', (c, final) => { cur().bg.g[cur().bg.g.length - 1] = c; requestRender(); if (final) commit(); })),
      sliderRow('角度', pg.bg.a ?? 135, 0, 360, 5, v => { cur().bg.a = v; requestRender(); }, commit, '°'));
  }
  if (S.doc.pages.length > 1) box.append(h('button', {
    class: 'btn ghost full', onclick: () => { const bg = cur().bg; S.doc.pages.forEach(p => p.bg = clone(bg)); commit(); requestRender(); toast('已套用到所有頁面'); },
  }, '套用到所有頁面'));
}
const SHAPE_NAMES = { rect: '矩形', ellipse: '圓形', triangle: '三角形', diamond: '菱形', pentagon: '五邊形', hexagon: '六邊形', star: '星形', heart: '愛心', arrow: '箭頭', roundrect: '圓角矩形' };
function elName(e) {
  if (e.type === 'text') return (e.text || '').replace(/\s+/g, ' ').slice(0, 24) || '文字';
  if (e.type === 'image') return '圖片';
  if (e.type === 'line') return e.arrowEnd || e.arrowStart ? '箭頭' : '線條';
  return SHAPE_NAMES[e.kind] || '形狀';
}
function elThumb(e) {
  const c = h('canvas', { width: 72, height: 72, class: 'layer-thumb' }), g = c.getContext('2d');
  if (e.type === 'text') {
    const ch = graphemes((e.text || 'T').trim())[0] || 'T';
    g.font = `${e.italic ? 'italic ' : ''}${e.fontWeight || 400} 44px "${e.fontFamily}", ${FALLBACK_FONTS}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = (e.color || '#000').toLowerCase() === '#ffffff' ? '#cfd0d8' : e.color;
    g.fillText(ch, 36, 38);
    return c;
  }
  const b = elBox(e); const s = Math.min(60 / Math.max(b.w, 1), 60 / Math.max(b.h, 1));
  g.translate(36 - (b.x + b.w / 2) * s, 36 - (b.y + b.h / 2) * s); g.scale(s, s);
  const copy = { ...e, hidden: false, shadow: null };
  if (e.type === 'text') { copy.id = '__thumb_' + e.id; }
  drawEl(g, copy, s);
  return c;
}
let layerDragId = null;
function panelLayers(box) {
  box.append(h('div', { class: 'panel-title' }, '圖層'));
  box.append(h('div', { class: 'muted small' }, `第 ${S.page + 1} 頁 · 拖曳可調整前後順序`));
  const list = h('div', { class: 'layer-list' });
  const els = cur().els.slice().reverse();
  if (!els.length) list.append(h('div', { class: 'empty' }, '這一頁還沒有任何元素'));
  for (const e of els) {
    const row = h('div', { class: 'layer' + (S.sel.includes(e.id) ? ' on' : '') + (e.hidden ? ' hidden' : ''), draggable: 'true' },
      elThumb(e), h('span', { class: 'layer-name' }, elName(e), e.group ? h('span', { class: 'tag' }, '群組') : null),
      h('button', { class: 'layer-btn' + (e.locked ? ' on' : ''), title: e.locked ? '解除鎖定' : '鎖定', html: icon(e.locked ? 'lock' : 'unlock', 15), onclick: ev => { ev.stopPropagation(); e.locked = !e.locked; commit(); requestRender(); } }),
      h('button', { class: 'layer-btn' + (e.hidden ? ' on' : ''), title: e.hidden ? '顯示' : '隱藏', html: icon(e.hidden ? 'eyeoff' : 'eye', 15), onclick: ev => { ev.stopPropagation(); e.hidden = !e.hidden; if (e.hidden) S.sel = S.sel.filter(x => x !== e.id); commit(); requestRender(); } }));
    row.addEventListener('click', ev => {
      if (ev.shiftKey || ev.ctrlKey || ev.metaKey) setSel(S.sel.includes(e.id) ? S.sel.filter(x => x !== e.id) : [...S.sel, e.id]);
      else setSel([e.id]);
    });
    row.addEventListener('dblclick', () => { if (e.type === 'text') startTextEdit(e, true); });
    row.addEventListener('mouseenter', () => { S.hover = e.id; requestRender(); });
    row.addEventListener('mouseleave', () => { S.hover = null; requestRender(); });
    row.addEventListener('dragstart', ev => { layerDragId = e.id; ev.dataTransfer.effectAllowed = 'move'; row.classList.add('dragging'); });
    row.addEventListener('dragend', () => { layerDragId = null; row.classList.remove('dragging'); });
    row.addEventListener('dragover', ev => {
      if (!layerDragId) return; ev.preventDefault();
      const r = row.getBoundingClientRect(); const above = ev.clientY < r.top + r.height / 2;
      row.classList.toggle('drop-above', above); row.classList.toggle('drop-below', !above);
    });
    row.addEventListener('dragleave', () => row.classList.remove('drop-above', 'drop-below'));
    row.addEventListener('drop', ev => {
      ev.preventDefault(); row.classList.remove('drop-above', 'drop-below');
      if (!layerDragId || layerDragId === e.id) return;
      const r = row.getBoundingClientRect(); const above = ev.clientY < r.top + r.height / 2;
      const pg = cur(); const moving = pg.els.find(x => x.id === layerDragId);
      const arr = pg.els.filter(x => x !== moving);
      const ti = arr.indexOf(e);
      arr.splice(above ? ti + 1 : ti, 0, moving);       // 列表是反序：上方 = 陣列後面
      pg.els = arr; commit(); requestRender();
    });
    list.append(row);
  }
  box.append(list);
}

/* ---------- 底部列 ---------- */
function addPage() {
  const p = newPage(); p.bg = clone(cur().bg);
  S.doc.pages.splice(S.page + 1, 0, p);
  S.page++; S.sel = []; commit(); scrollToPage(S.page); onSelChanged();
}
function duplicatePage() {
  const p = clone(cur()); p.id = uid();
  const gmap = {};
  p.els.forEach(e => { e.id = uid(); if (e.group) e.group = gmap[e.group] || (gmap[e.group] = uid()); });
  S.doc.pages.splice(S.page + 1, 0, p);
  S.page++; S.sel = []; commit(); scrollToPage(S.page); onSelChanged();
}
function deletePage() {
  if (S.doc.pages.length < 2) { toast('至少要保留一頁'); return; }
  if (cur().els.length && !confirm(`確定刪除第 ${S.page + 1} 頁？（可用 Ctrl+Z 復原）`)) return;
  S.doc.pages.splice(S.page, 1);
  S.page = Math.min(S.page, S.doc.pages.length - 1); S.sel = [];
  commit(); scrollToPage(S.page); onSelChanged();
}
function movePage(d) {
  const i = S.page, j = i + d;
  if (j < 0 || j >= S.doc.pages.length) return;
  const P = S.doc.pages;[P[i], P[j]] = [P[j], P[i]];
  S.page = j; commit(); scrollToPage(j); onSelChanged();
}
function renderBottombar() {
  const bb = $('#bottombar'); if (!S.doc) return;
  bb.innerHTML = '';
  const n = S.doc.pages.length;
  const left = h('div', { class: 'bb-left' },
    ibtn('left', '上一頁', () => { if (S.page > 0) { setPage(S.page - 1); scrollToPage(S.page); } }, { size: 16 }),
    h('span', { class: 'bb-page' }, `第 ${S.page + 1} / ${n} 頁`),
    ibtn('right', '下一頁', () => { if (S.page < n - 1) { setPage(S.page + 1); scrollToPage(S.page); } }, { size: 16 }),
    sep(),
    tbtn('新增頁面', null, addPage, { icon: 'pageAdd' }),
    ibtn('copy', '複製此頁', duplicatePage, { size: 18 }),
    ibtn('up', '頁面上移', () => movePage(-1), { size: 18 }),
    ibtn('dn', '頁面下移', () => movePage(1), { size: 18 }),
    ibtn('trash', '刪除此頁', deletePage, { size: 18 }));
  const zr = h('input', { type: 'range', id: 'zoom-range', min: 5, max: 400, step: 1, value: Math.round(S.zoom * 100) });
  zr.addEventListener('input', () => zoomAt(+zr.value / 100));
  const zl = h('button', { class: 'cb-btn zoom-label', id: 'zoom-label' }, Math.round(S.zoom * 100) + '%');
  zl.addEventListener('click', () => openPop(zl, h('div', { class: 'menu-list' },
    [['符合畫面', () => fitView()], ['50%', () => zoomAt(.5)], ['100%', () => zoomAt(1)], ['200%', () => zoomAt(2)], ['300%', () => zoomAt(3)]]
      .map(([l, f]) => h('button', { class: 'mi', onclick: () => { closePop(); f(); } }, l))), { width: 140, alignRight: true }));
  const right = h('div', { class: 'bb-right' },
    ibtn('keyboard', '快捷鍵', () => openShortcuts(), { size: 18 }), sep(),
    ibtn('minus', '縮小 (Ctrl -)', () => zoomAt(S.zoom / 1.25), { size: 16 }), zr, ibtn('plus', '放大 (Ctrl +)', () => zoomAt(S.zoom * 1.25), { size: 16 }),
    zl, ibtn('fit', '符合畫面 (Ctrl+0)', fitView, { size: 18 }));
  bb.append(left, right);
}
function updateZoomUI() {
  const zr = $('#zoom-range'), zl = $('#zoom-label');
  if (zr) zr.value = Math.round(S.zoom * 100);
  if (zl) zl.textContent = Math.round(S.zoom * 100) + '%';
}

/* ---------- 對話框 ---------- */
function openModal(title, content, opts = {}) {
  closeModal();
  const m = h('div', { class: 'modal' + (opts.cls ? ' ' + opts.cls : ''), style: { width: (opts.width || 640) + 'px' } },
    h('div', { class: 'modal-head' }, h('h2', null, title), h('button', { class: 'cb-btn icon', html: icon('x'), onclick: closeModal })),
    h('div', { class: 'modal-body' }, content));
  const back = h('div', { class: 'modal-back' }, m);
  back.addEventListener('mousedown', ev => { if (ev.target === back) closeModal(); });
  $('#modal-root').append(back);
  return m;
}
function closeModal() { $('#modal-root').innerHTML = ''; }

function sizePicker(onPick, opts = {}) {
  const wIn = h('input', { type: 'number', value: opts.w || 1080, min: 16, max: 10000 });
  const hIn = h('input', { type: 'number', value: opts.h || 1080, min: 16, max: 10000 });
  const grid = h('div', { class: 'preset-grid' });
  for (const p of PRESETS) {
    const s = 44 / Math.max(p.w, p.h);
    grid.append(h('button', { class: 'preset', onclick: ev => { wIn.value = p.w; hIn.value = p.h; $$('.preset', grid).forEach(b => b.classList.remove('on')); grid.lastSelected = p; ev.currentTarget.classList.add('on'); } },
      h('div', { class: 'preset-ic' }, h('i', { style: { width: p.w * s + 'px', height: p.h * s + 'px' } })),
      h('div', null, h('div', { class: 'preset-name' }, p.name), h('div', { class: 'muted small' }, `${p.w} × ${p.h} px`))));
  }
  const extra = opts.extra || null;
  return h('div', { class: 'size-picker' }, grid,
    h('div', { class: 'custom-size' }, h('span', { class: 'lbl' }, '自訂尺寸'), wIn, h('span', null, '×'), hIn, h('span', { class: 'muted' }, 'px'), extra,
      h('button', {
        class: 'btn primary', onclick: () => {
          const w = clamp(Math.round(+wIn.value), 16, 10000), hh = clamp(Math.round(+hIn.value), 16, 10000);
          onPick(w, hh, grid.lastSelected && grid.lastSelected.w === w && grid.lastSelected.h === hh ? grid.lastSelected.name : null);
        },
      }, opts.action || '建立設計')));
}
function openNewDesignModal() {
  openModal('建立新設計', sizePicker(async (w, hh, name) => { closeModal(); await saveDesign(); await createDesign(w, hh, name ? name : '未命名設計'); }));
}
function openResizeModal() {
  const cb = h('input', { type: 'checkbox', checked: true });
  openModal('調整尺寸', sizePicker((w, hh) => { closeModal(); resizeDoc(w, hh, cb.checked); }, {
    w: S.doc.w, h: S.doc.h, action: '調整尺寸', extra: h('label', { class: 'check' }, cb, '等比縮放內容'),
  }));
}
function resizeDoc(w, hh, scaleContent) {
  if (scaleContent) {
    const s = Math.min(w / S.doc.w, hh / S.doc.h), ox = (w - S.doc.w * s) / 2, oy = (hh - S.doc.h * s) / 2;
    for (const p of S.doc.pages) for (const e of p.els) {
      e.x = e.x * s + ox; e.y = e.y * s + oy; e.w *= s; e.h *= s;
      if (e.type === 'text') { e.fontSize *= s; e.strokeW *= s; }
      if (e.strokeWidth) e.strokeWidth *= s;
      if (e.radius) e.radius *= s;
      if (e.shadow) { e.shadow.blur *= s; e.shadow.x *= s; e.shadow.y *= s; }
    }
  }
  S.doc.w = w; S.doc.h = hh;
  layoutCache.clear();
  for (const p of S.doc.pages) for (const e of p.els) fitText(e);
  commit(); fitView(); updateDocSize();
}
async function openHome() {
  if (S.dirty) await saveDesign();
  const list = IDB.db ? await IDB.all('designs') : [];
  list.sort((a, b) => b.updated - a.updated);
  const grid = h('div', { class: 'design-grid' });
  grid.append(h('button', { class: 'design-card new', onclick: openNewDesignModal }, h('div', { class: 'dc-thumb', html: icon('plus', 36) }), h('div', { class: 'dc-name' }, '建立新設計')));
  for (const d of list) {
    const card = h('div', { class: 'design-card' + (d.id === S.designId ? ' current' : '') },
      h('div', { class: 'dc-thumb' }, d.thumb ? h('img', { src: d.thumb }) : null),
      h('div', { class: 'dc-name' }, d.name || '未命名設計'),
      h('div', { class: 'muted small' }, `${d.w} × ${d.h} · ${d.pages || 1} 頁 · ${new Date(d.updated).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`),
      h('div', { class: 'dc-actions' },
        h('button', {
          class: 'cb-btn icon', 'data-tip': '建立副本', html: icon('copy', 16), onclick: async ev => {
            ev.stopPropagation();
            const rec = await IDB.get('designData', d.id); if (!rec) return;
            const nid = uid(); const doc = rec.doc; doc.name = (doc.name || '未命名設計') + ' 副本';
            await IDB.put('designData', { id: nid, doc });
            await IDB.put('designs', { ...d, id: nid, name: doc.name, updated: Date.now() });
            openHome();
          },
        }),
        h('button', {
          class: 'cb-btn icon', 'data-tip': '刪除', html: icon('trash', 16), onclick: async ev => {
            ev.stopPropagation();
            if (!confirm(`確定要永久刪除「${d.name}」嗎？`)) return;
            await IDB.del('designs', d.id); await IDB.del('designData', d.id);
            if (d.id === S.designId) { S.designId = null; await createDesign(1080, 1080); }
            openHome();
          },
        })));
    card.addEventListener('click', async () => { closeModal(); if (d.id !== S.designId) await openDesign(d.id); });
    grid.append(card);
  }
  openModal('我的設計', grid, { width: 920, cls: 'home' });
}
function openShortcuts() {
  const rows = [
    ['T / R / C / L', '新增文字 / 矩形 / 圓形 / 線條'], ['雙擊文字 或 Enter', '編輯文字'], ['雙擊圖片', '裁切圖片'],
    ['Ctrl + Z / Ctrl + Y', '復原 / 重做'], ['Ctrl + C / X / V', '複製 / 剪下 / 貼上（也可貼上外部圖片、文字）'], ['Ctrl + D', '建立副本'],
    ['Alt + 拖曳', '拖出副本'], ['Shift + 點選', '多選'], ['Shift + 拖曳', '水平 / 垂直移動'], ['Ctrl + 拖曳', '暫時關閉對齊吸附'],
    ['拖曳角落', '等比縮放（形狀按 Shift 可自由縮放）'], ['旋轉時按 Shift', '每 15° 旋轉'], ['方向鍵 / Shift + 方向鍵', '移動 1px / 10px'],
    ['Ctrl + G / Ctrl + Shift + G', '群組 / 取消群組'], ['Ctrl + ] / [', '上移 / 下移一層（加 Alt 到最上 / 最下）'], ['Ctrl + Shift + L', '鎖定'],
    ['Ctrl + B / I / U', '粗體 / 斜體 / 底線'], ['Ctrl + 滾輪 / Ctrl + + -', '縮放畫面'], ['Ctrl + 0', '符合畫面'], ['空白鍵 + 拖曳 / 滾輪', '平移畫面'],
    ['Ctrl + S', '立即儲存'], ['Delete', '刪除'], ['Esc', '取消選取'],
  ];
  openModal('快捷鍵', h('div', { class: 'shortcut-list' }, rows.map(([k, d]) => h('div', { class: 'sc-row' }, h('kbd', null, k), h('span', null, d)))), { width: 560 });
}

/* ---------- 頂部列 ---------- */
function fileMenu(btn) {
  openPop(btn, h('div', { class: 'menu-list' },
    [['建立新設計…', 'plus', openNewDesignModal], ['我的設計', 'grid', openHome], '-',
     ['開啟專案檔…', 'file', () => $('#file-proj').click()], ['匯出專案檔（備份）', 'download', exportProject], '-',
     ['調整尺寸…', 'resize', openResizeModal], ['快捷鍵', 'keyboard', openShortcuts]]
      .map(it => it === '-' ? h('div', { class: 'mi-sep' }) : h('button', { class: 'mi', onclick: () => { closePop(); it[2](); } }, h('span', { class: 'mi-ic', html: icon(it[1], 16) }), h('span', { class: 'mi-label' }, it[0])))), { width: 220 });
}
function setSaveState(t) { const el = $('#save-state'); if (el) el.textContent = t; }
function updateUndoUI() {
  $('#btn-undo').disabled = Hist.i <= 0;
  $('#btn-redo').disabled = Hist.i >= Hist.stack.length - 1;
}
function updateDocSize() { if (S.doc) $('#doc-size').textContent = `${S.doc.w} × ${S.doc.h} px`; }
function showHint(t) { const el = $('#hint'); el.textContent = t; el.classList.add('show'); }
function hideHint() { $('#hint').classList.remove('show'); }

function onSelChanged() {
  renderCtxbar();
  if (S.panel === 'layers') renderPanel();
  requestRender();
}
function refreshUI() {
  if (!S.doc) return;
  renderCtxbar();
  if (S.panel === 'layers' || S.panel === 'background') renderPanel();
  renderBottombar();
  updateUndoUI();
  updateDocSize();
}

function buildStaticUI() {
  $('#btn-home').innerHTML = `<span class="logo-mark"></span><span>輕繪</span>`;
  $('#btn-undo').innerHTML = icon('undo');
  $('#btn-redo').innerHTML = icon('redo');
  $('#btn-export').innerHTML = icon('download', 18) + '<span>下載</span>';
  $('#btn-file').innerHTML = '<span>檔案</span>' + icon('down', 14);
  $('#btn-resize').innerHTML = icon('resize', 16) + '<span>調整尺寸</span>';
  const railIcons = { elements: 'shapes', text: 'text', uploads: 'upload', background: 'bg', layers: 'layers' };
  $$('#rail button').forEach(b => { b.insertAdjacentHTML('afterbegin', icon(railIcons[b.dataset.panel], 22)); b.addEventListener('click', () => openPanel(b.dataset.panel)); });
  $('#panel-close').innerHTML = icon('left', 16);
  $('#panel-close').addEventListener('click', () => { S.panel = null; renderPanel(); setTimeout(resizeCanvas, 0); });
  $('#btn-home').addEventListener('click', openHome);
  $('#btn-file').addEventListener('click', ev => fileMenu(ev.currentTarget));
  $('#btn-resize').addEventListener('click', openResizeModal);
  $('#btn-undo').addEventListener('click', undo);
  $('#btn-redo').addEventListener('click', redo);
  $('#btn-export').addEventListener('click', ev => openExportPop(ev.currentTarget));
  const dn = $('#doc-name');
  dn.addEventListener('input', () => { S.doc.name = dn.value; markDirty(); });
  dn.addEventListener('keydown', ev => { if (ev.key === 'Enter') dn.blur(); });
  $('#file-img').addEventListener('change', async ev => { for (const f of Array.from(ev.target.files)) await addImageFile(f); ev.target.value = ''; });
  $('#file-font').addEventListener('change', async ev => { await uploadFontFiles(Array.from(ev.target.files)); ev.target.value = ''; });
  $('#file-proj').addEventListener('change', async ev => { const f = ev.target.files[0]; if (f) await importProjectFile(f); ev.target.value = ''; });

  // 工具提示
  const tip = $('#tooltip'); let tipTimer = null;
  document.addEventListener('mouseover', ev => {
    const t = ev.target.closest('[data-tip]');
    clearTimeout(tipTimer); tip.classList.remove('show');
    if (!t) return;
    tipTimer = setTimeout(() => {
      tip.textContent = t.dataset.tip; tip.classList.add('show');
      const r = t.getBoundingClientRect();
      const tw = tip.offsetWidth;
      let top = r.bottom + 6; if (top + 30 > innerHeight) top = r.top - 30;
      tip.style.left = clamp(r.left + r.width / 2 - tw / 2, 6, innerWidth - tw - 6) + 'px'; tip.style.top = top + 'px';
    }, 450);
  });
  document.addEventListener('mousedown', () => { clearTimeout(tipTimer); tip.classList.remove('show'); });
}
