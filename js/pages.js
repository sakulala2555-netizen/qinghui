'use strict';
/* ---------- 頁面：新增／複製／刪除／排序、縮圖列、總覽、全螢幕 ---------- */

function addPage(after = S.page) {
  const p = cur();
  const np = newPage(p.w, p.h); np.unit = p.unit; np.dpi = p.dpi;
  S.doc.pages.splice(after + 1, 0, np);
  commit(); setPage(after + 1); scrollToPage(S.page);
  if (S.view === 'grid') renderGridView();
}
function duplicatePage(i = S.page) {
  const c = clone(S.doc.pages[i]); c.id = uid();
  const gmap = {};
  c.els.forEach(e => { e.id = uid(); if (e.group) e.group = gmap[e.group] || (gmap[e.group] = uid()); });
  S.doc.pages.splice(i + 1, 0, c);
  commit(); setPage(i + 1); scrollToPage(S.page);
  if (S.view === 'grid') renderGridView();
}
function deletePage(i = S.page) {
  if (S.doc.pages.length < 2) { toast('至少要保留一頁'); return; }
  S.doc.pages.splice(i, 1);
  S.page = clamp(S.page >= i ? S.page - 1 : S.page, 0, S.doc.pages.length - 1); S.sel = [];
  commit(); scrollToPage(S.page); onSelChanged();
  if (S.view === 'grid') renderGridView();
}
function movePage(i, to) {
  if (to < 0 || to >= S.doc.pages.length || to === i) return;
  const [p] = S.doc.pages.splice(i, 1);
  S.doc.pages.splice(to, 0, p);
  S.page = to; S.sel = [];
  commit(); scrollToPage(to); onSelChanged();
  if (S.view === 'grid') renderGridView();
}
function togglePageHidden(i = S.page) { const p = S.doc.pages[i]; p.hidden = !p.hidden; commit(); toast(p.hidden ? '此頁已隱藏，下載時不會輸出' : '此頁已顯示'); renderCtxbar(true); }
function togglePageLock(i = S.page) { const p = S.doc.pages[i]; p.locked = !p.locked; if (p.locked) setSel([]); commit(); renderCtxbar(true); }
function renamePage(i = S.page) { promptModal(`第 ${i + 1} 頁標題（也會當作下載檔名）`, S.doc.pages[i].title || '', v => { S.doc.pages[i].title = v.trim(); commit(); if (S.view === 'grid') renderGridView(); }); }
/** 改變單頁尺寸（內容等比縮放並置中） */
function resizePage(i, w, hh, scaleContent) {
  const p = S.doc.pages[i];
  if (!w || !hh || (w === p.w && hh === p.h)) return;
  if (scaleContent) {
    const s = Math.min(w / p.w, hh / p.h), ox = (w - p.w * s) / 2, oy = (hh - p.h * s) / 2;
    for (const e of p.els) scaleElement(e, s, ox, oy);
    p.guides = { x: p.guides.x.map(v => v * s + ox), y: p.guides.y.map(v => v * s + oy) };
  }
  p.w = w; p.h = hh;
  commit(); fitView(); updateDocSize();
}
function scaleElement(e, s, ox, oy) {
  e.x = e.x * s + ox; e.y = e.y * s + oy; e.w *= s; e.h *= s;
  if (e.type === 'text') { e.fontSize *= s; e.strokes = (e.strokes || []).map(st => ({ ...st, width: st.width * s })); }
  if (e.label) { e.label.fontSize *= s; if (e.label.strokes) e.label.strokes.forEach(st => st.width *= s); }
  if (e.strokeWidth) e.strokeWidth *= s;
  if (e.radius) e.radius *= s;
  if (e.border && e.border.width) e.border.width *= s;
  if (e.shadow) e.shadow = { ...e.shadow, blur: e.shadow.blur * s, x: e.shadow.x * s, y: e.shadow.y * s };
  if (e.type === 'draw') e.width *= s;
  if (e.type === 'grid') { e.gap *= s; e.radius = (e.radius || 0) * s; }
  if (e.type === 'table') { e.colsW = e.colsW.map(v => v * s); e.rowsH = e.rowsH.map(v => v * s); e.pad *= s; e.cells.forEach(r => r.forEach(c => c.spec.fontSize *= s)); }
  fitAuto(e);
}
function rotatePageOrientation() { const p = cur(); resizePage(S.page, p.h, p.w, true); }

/* ---------- 底部列 ---------- */
let stripOpen = localStorage.getItem('qh-strip') === '1';
function renderBottombar() {
  if (!S.doc) return;
  const bar = $('#bottombar');
  bar.innerHTML = '';
  const n = S.doc.pages.length;
  const z = Math.round(S.zoom * 100);
  const pct = h('input', { class: 'zoom-pct', value: z + '%', 'data-tip': '縮放比例' });
  pct.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') pct.blur(); });
  pct.addEventListener('change', () => { const v = parseFloat(pct.value); if (v > 0) zoomAt(v / 100); });
  const slider = h('input', { type: 'range', class: 'slider zoom-slider', min: 5, max: 400, step: 1, value: clamp(z, 5, 400), 'data-tip': '縮放 (Ctrl + 滾輪)' });
  slider.style.setProperty('--p', ((clamp(z, 5, 400) - 5) / 395 * 100) + '%');
  slider.addEventListener('input', () => zoomAt(+slider.value / 100));
  bar.append(
    h('button', { class: 'bb-btn' + (stripOpen ? ' on' : ''), html: icon('pages', 18) + '<span>頁面</span>', onclick: () => { stripOpen = !stripOpen; localStorage.setItem('qh-strip', stripOpen ? '1' : '0'); renderBottombar(); setTimeout(resizeCanvas, 0); } }),
    h('button', { class: 'bb-btn', 'data-tip': '新增頁面 (Ctrl+Enter)', html: icon('pageAdd', 18), onclick: () => addPage() }),
    h('div', { class: 'bb-grow' }),
    h('button', { class: 'bb-btn', 'data-tip': '縮放選項', html: icon('fit', 18), onclick: ev => { const r = ev.currentTarget.getBoundingClientRect(); showMenu(r.left, r.top - 200, [
      { label: '符合畫面', key: 'Ctrl+Alt+0', fn: () => fitView('fit') }, { label: '填滿畫面', fn: () => fitView('fill') }, { label: '實際大小 100%', key: 'Ctrl+0', fn: () => fitView('actual') },
      '-', ...[25, 50, 75, 150, 200, 300].map(v => ({ label: v + '%', fn: () => zoomAt(v / 100) }))]); } }),
    slider, pct,
    h('span', { class: 'bb-sep' }),
    h('button', { class: 'bb-btn', 'data-tip': '頁面', onclick: () => promptModal('跳到第幾頁？', String(S.page + 1), v => { const n2 = parseInt(v); if (n2 >= 1 && n2 <= S.doc.pages.length) setPageScroll(n2 - 1); }) }, `${S.page + 1} / ${n}`),
    h('button', { class: 'bb-btn' + (S.view === 'grid' ? ' on' : ''), 'data-tip': '頁面總覽', html: icon('grid', 18), onclick: toggleGridView }),
    h('button', { class: 'bb-btn', 'data-tip': '全螢幕播放 (Ctrl+Alt+P)', html: icon('fullscreen', 18), onclick: () => startPresent() }));
  renderStrip();
}
function updateZoomUI() {
  const z = Math.round(S.zoom * 100);
  const pct = $('#bottombar .zoom-pct'), sl = $('#bottombar .zoom-slider');
  if (pct && document.activeElement !== pct) pct.value = z + '%';
  if (sl) { sl.value = clamp(z, 5, 400); sl.style.setProperty('--p', ((clamp(z, 5, 400) - 5) / 395 * 100) + '%'); }
}

/* ---------- 縮圖列 ---------- */
const thumbCache = new Map();   // page id → { key, url }
function pageThumb(i, max = 160) {
  const p = S.doc.pages[i];
  const key = hashStr(JSON.stringify([p.bg, p.els, p.w, p.h])) + '|' + max;
  const c = thumbCache.get(p.id);
  if (c && c.key === key) return c.url;
  let url = '';
  try { url = renderPageToCanvas(i, Math.min(max / p.w, max / p.h)).toDataURL('image/jpeg', .7); } catch (e) { }
  thumbCache.set(p.id, { key, url });
  return url;
}
let stripDrag = null;
const renderStripSoon = debounce(() => renderStrip(), 500);
function renderStrip() {
  let strip = $('#strip');
  if (!stripOpen) { if (strip) { strip.remove(); setTimeout(resizeCanvas, 0); } return; }
  if (!strip) { strip = h('div', { id: 'strip' }); $('#stage').insertBefore(strip, $('#bottombar')); setTimeout(resizeCanvas, 0); }
  strip.innerHTML = '';
  S.doc.pages.forEach((p, i) => {
    const card = h('div', { class: 'strip-page' + (i === S.page ? ' on' : '') + (p.hidden ? ' hidden' : ''), draggable: true },
      h('img', { src: pageThumb(i, 120) }),
      h('span', { class: 'sp-num' }, String(i + 1)),
      p.hidden ? h('span', { class: 'sp-flag', html: icon('eyeoff', 12) }) : null,
      p.locked ? h('span', { class: 'sp-flag l', html: icon('lock', 12) }) : null);
    card.addEventListener('click', () => { setPage(i); scrollToPage(i); renderStrip(); });
    card.addEventListener('contextmenu', ev => { ev.preventDefault(); showMenu(ev.clientX, ev.clientY, pageMenuItems(i)); });
    card.addEventListener('dragstart', ev => { stripDrag = i; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', ''); });
    card.addEventListener('dragover', ev => { ev.preventDefault(); card.classList.add('drop'); });
    card.addEventListener('dragleave', () => card.classList.remove('drop'));
    card.addEventListener('drop', ev => { ev.preventDefault(); card.classList.remove('drop'); if (stripDrag != null) movePage(stripDrag, i); stripDrag = null; });
    strip.append(card);
  });
  strip.append(h('button', { class: 'strip-add', 'data-tip': '新增頁面', html: icon('plus', 20), onclick: () => addPage(S.doc.pages.length - 1) }));
  const on = $('.strip-page.on', strip); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function pageMenuItems(i) {
  const p = S.doc.pages[i];
  return [
    { label: '重新命名…', icon: 'text', fn: () => renamePage(i) },
    { label: '在後面新增頁面', icon: 'pageAdd', fn: () => addPage(i) },
    { label: '複製頁面', icon: 'copy', fn: () => duplicatePage(i) },
    { label: '上移', icon: 'up', fn: () => movePage(i, i - 1), disabled: i === 0 },
    { label: '下移', icon: 'dn', fn: () => movePage(i, i + 1), disabled: i === S.doc.pages.length - 1 },
    '-',
    { label: p.hidden ? '顯示頁面' : '隱藏頁面（不輸出）', icon: p.hidden ? 'eye' : 'eyeoff', fn: () => togglePageHidden(i) },
    { label: p.locked ? '解除鎖定' : '鎖定頁面', icon: p.locked ? 'unlock' : 'lock', fn: () => togglePageLock(i) },
    { label: '刪除頁面', icon: 'trash', fn: () => deletePage(i), disabled: S.doc.pages.length < 2 },
  ];
}

/* ---------- 頁面總覽 ---------- */
function toggleGridView() {
  if (S.editingText) finishTextEdit();
  S.view = S.view === 'grid' ? 'scroll' : 'grid';
  if (S.view === 'grid') { setSel([]); renderGridView(); }
  else { const g = $('#gridview'); if (g) g.remove(); cv.style.display = ''; scrollToPage(S.page); requestRender(); }
  renderBottombar();
}
let gridDrag = null;
function renderGridView() {
  let g = $('#gridview');
  if (!g) { g = h('div', { id: 'gridview' }); $('#viewport').append(g); }
  cv.style.display = 'none';
  g.innerHTML = '';
  S.doc.pages.forEach((p, i) => {
    const title = h('span', { class: 'gv-title', 'data-tip': '點兩下改標題' }, p.title || `第 ${i + 1} 頁`);
    title.addEventListener('dblclick', ev => { ev.stopPropagation(); renamePage(i); });
    const card = h('div', { class: 'gv-page' + (i === S.page ? ' on' : '') + (p.hidden ? ' hidden' : ''), draggable: true },
      h('div', { class: 'gv-img' }, h('img', { src: pageThumb(i, 260) })),
      h('div', { class: 'gv-foot' }, h('span', { class: 'gv-num' }, String(i + 1)), title,
        p.hidden ? h('span', { html: icon('eyeoff', 14) }) : null, p.locked ? h('span', { html: icon('lock', 14) }) : null,
        h('button', { class: 'cb-btn icon sm', html: icon('more', 16), onclick: ev => { ev.stopPropagation(); showMenu(ev.clientX, ev.clientY, pageMenuItems(i)); } })));
    card.addEventListener('click', () => { S.page = i; renderGridView(); renderBottombar(); });
    card.addEventListener('dblclick', () => { S.page = i; toggleGridView(); });
    card.addEventListener('contextmenu', ev => { ev.preventDefault(); showMenu(ev.clientX, ev.clientY, pageMenuItems(i)); });
    card.addEventListener('dragstart', ev => { gridDrag = i; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', ''); card.classList.add('dragging'); });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
    card.addEventListener('dragover', ev => { ev.preventDefault(); card.classList.add('drop'); });
    card.addEventListener('dragleave', () => card.classList.remove('drop'));
    card.addEventListener('drop', ev => { ev.preventDefault(); card.classList.remove('drop'); if (gridDrag != null) movePage(gridDrag, i); gridDrag = null; });
    g.append(card);
  });
  g.append(h('button', { class: 'gv-add', onclick: () => addPage(S.doc.pages.length - 1), html: icon('plus', 28) + '<span>新增頁面</span>' }));
}

/* ---------- 全螢幕播放 ---------- */
function startPresent(from = S.page) {
  if (S.editingText) finishTextEdit();
  const pages = S.doc.pages.map((p, i) => i).filter(i => !S.doc.pages[i].hidden);
  if (!pages.length) { toast('所有頁面都被隱藏了'); return; }
  let k = Math.max(0, pages.indexOf(from)); if (k < 0) k = 0;
  const cvs = h('canvas');
  const counter = h('div', { class: 'present-count' });
  const root = h('div', { class: 'present' }, cvs, counter);
  document.body.append(root);
  const show = () => {
    const i = pages[k], p = S.doc.pages[i];
    const W = innerWidth, H = innerHeight, d = devicePixelRatio || 1;
    const s = Math.min(W / p.w, H / p.h);
    cvs.width = Math.round(p.w * s * d); cvs.height = Math.round(p.h * s * d);
    cvs.style.width = (p.w * s) + 'px'; cvs.style.height = (p.h * s) + 'px';
    const g = cvs.getContext('2d'); g.scale(s * d, s * d);
    renderPage(g, i, s * d);
    counter.textContent = `${k + 1} / ${pages.length}`;
  };
  const end = () => { document.removeEventListener('keydown', key, true); root.remove(); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); };
  const key = ev => {
    ev.stopPropagation(); ev.preventDefault();
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(ev.key)) { if (k < pages.length - 1) { k++; show(); } }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(ev.key)) { if (k > 0) { k--; show(); } }
    else if (ev.key === 'Home') { k = 0; show(); } else if (ev.key === 'End') { k = pages.length - 1; show(); }
    else if (ev.key === 'Escape') end();
  };
  document.addEventListener('keydown', key, true);
  root.addEventListener('click', ev => { if (ev.clientX > innerWidth / 3) { if (k < pages.length - 1) { k++; show(); } else end(); } else if (k > 0) { k--; show(); } });
  document.addEventListener('fullscreenchange', function fc() { if (!document.fullscreenElement) { document.removeEventListener('fullscreenchange', fc); if (root.isConnected) end(); } });
  root.requestFullscreen ? root.requestFullscreen().then(show).catch(show) : show();
  window.addEventListener('resize', function rs() { if (!root.isConnected) { window.removeEventListener('resize', rs); return; } show(); });
  show();
}
