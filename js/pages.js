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
  toast(`已刪除第 ${i + 1} 頁（Ctrl+Z 可復原）`);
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
let stripOpen = localStorage.getItem('qh-strip') !== '0';
function setStripOpen(v) { stripOpen = v; localStorage.setItem('qh-strip', v ? '1' : '0'); renderBottombar(); setTimeout(resizeCanvas, 0); }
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
    h('div', { class: 'bb-grow' }),
    h('button', { class: 'bb-btn', 'data-tip': '縮放選項', html: icon('fit', 18), onclick: ev => { const r = ev.currentTarget.getBoundingClientRect(); showMenu(r.left, r.top - 230, [
      { label: '符合畫面', key: 'Ctrl+Alt+0', fn: () => fitView('fit') }, { label: '填滿畫面', fn: () => fitView('fill') }, { label: '實際大小 100%', key: 'Ctrl+0', fn: () => fitView('actual') },
      '-', ...[25, 50, 75, 150, 200, 300].map(v => ({ label: v + '%', fn: () => zoomAt(v / 100) }))]); } }),
    slider, pct,
    h('span', { class: 'bb-sep' }),
    h('button', { class: 'bb-btn bb-pages' + (stripOpen && S.view !== 'grid' ? ' on' : ''), 'data-tip': stripOpen ? '收合頁面縮圖' : '展開頁面縮圖', html: icon('pages', 18) + `<span>頁面 ${S.page + 1} / ${n}</span>`, onclick: () => { if (S.view === 'grid') { toggleGridView(); setStripOpen(true); } else setStripOpen(!stripOpen); } }),
    h('button', { class: 'bb-btn' + (S.view === 'grid' ? ' on' : ''), 'data-tip': '格狀總覽', html: icon('grid', 18), onclick: toggleGridView }),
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
function clearDropMarks(strip) { $$('.strip-page', strip).forEach(c => c.classList.toggle('drop-l', false) || c.classList.toggle('drop-r', false)); }
function renderStrip() {
  let strip = $('#strip');
  if (!stripOpen || S.view === 'grid') { if (strip) { strip.parentNode.removeChild(strip); setTimeout(resizeCanvas, 0); } return; }
  if (!strip) {
    strip = h('div', { id: 'strip', tabindex: '-1' });
    strip.addEventListener('dragover', ev => ev.preventDefault());
    $('#stage').insertBefore(strip, $('#bottombar')); setTimeout(resizeCanvas, 0);
  }
  const sl = strip.scrollLeft;
  strip.innerHTML = '';
  const n = S.doc.pages.length;
  S.doc.pages.forEach((p, i) => {
    const more = h('button', { class: 'sp-more', 'data-tip': '頁面選項', html: icon('more', 16) });
    more.addEventListener('click', ev => { ev.stopPropagation(); const r = more.getBoundingClientRect(); S.stripFocus = true; if (S.page !== i) setPage(i); showMenu(r.left, r.top, pageMenuItems(i)); const m = $('#menu-root .ctxmenu'); if (m) m.style.top = Math.max(4, r.top - m.offsetHeight - 6) + 'px'; });
    const card = h('div', { class: 'strip-page' + (i === S.page ? ' on' : '') + (i === S.page && S.stripFocus ? ' focus' : '') + (p.hidden ? ' hidden' : ''), draggable: true, 'data-tip': p.title || `第 ${i + 1} 頁` },
      h('div', { class: 'sp-img' }, h('img', { src: pageThumb(i, 120), draggable: false })),
      h('span', { class: 'sp-num' }, String(i + 1)),
      p.hidden ? h('span', { class: 'sp-flag', html: icon('eyeoff', 12) }) : null,
      p.locked ? h('span', { class: 'sp-flag l', html: icon('lock', 12) }) : null,
      more);
    card.addEventListener('click', () => { S.stripFocus = true; if (S.page !== i) setPage(i); scrollToPage(i); renderStrip(); });
    card.addEventListener('contextmenu', ev => { ev.preventDefault(); S.stripFocus = true; if (S.page !== i) setPage(i); renderStrip(); showMenu(ev.clientX, ev.clientY, pageMenuItems(i)); });
    card.addEventListener('dragstart', ev => { stripDrag = i; card.classList.add('dragging'); ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', ''); });
    card.addEventListener('dragend', () => { card.classList.toggle('dragging', false); clearDropMarks(strip); });
    card.addEventListener('dragover', ev => {
      if (stripDrag == null) return;
      ev.preventDefault();
      const r = card.getBoundingClientRect(), right = ev.clientX > r.left + r.width / 2;
      clearDropMarks(strip);
      card.classList.add(right ? 'drop-r' : 'drop-l');
    });
    card.addEventListener('drop', ev => {
      ev.preventDefault();
      if (stripDrag == null) return;
      const r = card.getBoundingClientRect(), right = ev.clientX > r.left + r.width / 2;
      let to = i + (right ? 1 : 0);
      if (stripDrag < to) to--;
      const from = stripDrag; stripDrag = null;
      if (to !== from) movePage(from, to); else renderStrip();
    });
    strip.append(card);
  });
  strip.append(h('button', { class: 'strip-add', 'data-tip': '新增頁面 (Ctrl+Enter)', html: icon('plus', 22), onclick: () => addPage(n - 1) }));
  strip.scrollLeft = sl;
  const on = $('.strip-page.on', strip); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function pageMenuItems(i) {
  const p = S.doc.pages[i], n = S.doc.pages.length;
  return [
    { label: '複製頁面', icon: 'copy', key: 'Ctrl+D', fn: () => duplicatePage(i) },
    { label: '刪除頁面', icon: 'trash', key: 'Delete', fn: () => deletePage(i), disabled: n < 2 },
    { label: p.hidden ? '顯示頁面' : '隱藏頁面（下載時不輸出）', icon: p.hidden ? 'eye' : 'eyeoff', fn: () => togglePageHidden(i) },
    { label: p.locked ? '解除鎖定頁面' : '鎖定頁面', icon: p.locked ? 'unlock' : 'lock', fn: () => togglePageLock(i) },
    '-',
    { label: '在後面新增空白頁', icon: 'pageAdd', key: 'Ctrl+Enter', fn: () => addPage(i) },
    { label: '上移', icon: 'up', fn: () => movePage(i, i - 1), disabled: i === 0 },
    { label: '下移', icon: 'dn', fn: () => movePage(i, i + 1), disabled: i === n - 1 },
    '-',
    { label: '重新命名…', icon: 'text', fn: () => renamePage(i) },
  ];
}

/* ---------- 頁面總覽 ---------- */
function toggleGridView() {
  if (S.editingText) finishTextEdit();
  S.view = S.view === 'grid' ? 'scroll' : 'grid';
  if (S.view === 'grid') { setSel([]); renderGridView(); }
  else { const g = $('#gridview'); if (g) g.remove(); cv.style.display = ''; scrollToPage(S.page); requestRender(); }
  positionPageHeads();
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
    card.addEventListener('click', () => { S.page = i; S.stripFocus = true; renderGridView(); renderBottombar(); });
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

/* ---------- 捲動檢視：每頁頁首、最下方「新增頁面」 ---------- */
let pageHeadKey = '';
function pageLayer() {
  let L = $('#page-layer');
  if (!L) {
    L = h('div', { id: 'page-layer' });
    // 滾輪事件轉給畫布，頁首上也能捲動／縮放
    L.addEventListener('wheel', ev => { ev.preventDefault(); cv.dispatchEvent(new WheelEvent('wheel', ev)); }, { passive: false });
    $('#viewport').append(L);
  }
  return L;
}
function buildPageHeads(L) {
  L.innerHTML = '';
  const n = S.doc.pages.length;
  S.doc.pages.forEach((p, i) => {
    const title = h('input', { class: 'ph-title', value: p.title || '', placeholder: '加頁面標題', spellcheck: false, 'data-tip': '點一下改頁面標題（也會當作下載檔名）' });
    title.addEventListener('focus', () => { if (S.page !== i) setPage(i); title.select(); });
    title.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') title.blur(); if (ev.key === 'Escape') { title.value = p.title || ''; title.blur(); } });
    title.addEventListener('blur', () => { const v = title.value.trim(); if (v !== (p.title || '')) { p.title = v; commit(); } });
    const b = (ic, tip, fn, opts = {}) => h('button', { class: 'ph-btn' + (opts.on ? ' on' : ''), 'data-tip': tip, disabled: opts.disabled, html: icon(ic, 16), onclick: ev => { ev.stopPropagation(); fn(); } });
    const head = h('div', { class: 'page-head', 'data-i': i },
      h('span', { class: 'ph-num' }, `第 ${i + 1} 頁`), h('span', { class: 'ph-dash' }, '–'), title,
      p.hidden ? h('span', { class: 'ph-flag', html: icon('eyeoff', 14), 'data-tip': '此頁已隱藏，下載時不會輸出' }) : null,
      p.locked ? h('span', { class: 'ph-flag', html: icon('lock', 14), 'data-tip': '此頁已鎖定' }) : null,
      h('span', { class: 'ph-grow' }),
      h('span', { class: 'ph-tools' },
        b('up', '上移頁面', () => movePage(i, i - 1), { disabled: i === 0 }),
        b('dn', '下移頁面', () => movePage(i, i + 1), { disabled: i === n - 1 }),
        b(p.hidden ? 'eyeoff' : 'eye', p.hidden ? '顯示頁面' : '隱藏頁面（下載時不輸出）', () => togglePageHidden(i), { on: p.hidden }),
        b(p.locked ? 'lock' : 'unlock', p.locked ? '解除鎖定頁面' : '鎖定頁面', () => togglePageLock(i), { on: p.locked }),
        b('copy', '複製頁面', () => duplicatePage(i)),
        b('trash', '刪除頁面', () => deletePage(i), { disabled: n < 2 }),
        b('pageAdd', '在後面新增頁面', () => addPage(i))));
    head.addEventListener('mousedown', ev => { if (ev.target === head || ev.target.classList.contains('ph-num') || ev.target.classList.contains('ph-grow')) { if (S.page !== i) setPage(i); } });
    head.addEventListener('contextmenu', ev => { ev.preventDefault(); showMenu(ev.clientX, ev.clientY, pageMenuItems(i)); });
    L.append(head);
  });
  L.append(h('button', { class: 'page-add-wide', html: icon('plus', 18) + '<span>新增頁面</span>', 'data-tip': '新增頁面 (Ctrl+Enter)', onclick: () => addPage(S.doc.pages.length - 1) }));
}
function positionPageHeads() {
  const L = pageLayer();
  if (!S.doc || S.view === 'grid') { L.style.display = 'none'; return; }
  L.style.display = '';
  const key = S.doc.pages.map(p => [p.id, p.title, p.hidden ? 1 : 0, p.locked ? 1 : 0].join(':')).join('|');
  const focused = L.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
  if (key !== pageHeadKey && !focused) { pageHeadKey = key; buildPageHeads(L); }
  const z = S.zoom, heads = L.children;
  const top0 = S.rulers ? RULER : 0;
  S.doc.pages.forEach((pg, i) => {
    const el = heads[i]; if (!el) return;
    el.classList.toggle('on', i === S.page);
    const o = pageOrigin(i), sx = S.panX + o.x * z, sy = S.panY + o.y * z, w = Math.max(pg.w * z, 300);
    const y = sy - 40;
    if (y > VH || y + 34 < top0 || sx > VW || sx + w < 0) { el.style.display = 'none'; return; }
    el.style.display = '';
    el.style.transform = `translate(${Math.round(sx)}px, ${Math.round(y)}px)`;
    el.style.width = Math.round(w) + 'px';
  });
  // 最後一頁下方的寬按鈕
  const add = heads[S.doc.pages.length];
  if (add) {
    const L2 = pagesLayout(), last = S.doc.pages.length - 1, o = pageOrigin(last);
    const y = S.panY + (o.y + S.doc.pages[last].h) * z + 18, x = S.panX + 0 * z, w = Math.max(L2.maxW * z, 300);
    const x0 = S.panX + L2.maxW * z / 2 - w / 2;
    if (y > VH || y + 44 < 0) add.style.display = 'none';
    else { add.style.display = ''; add.style.transform = `translate(${Math.round(x0)}px, ${Math.round(y)}px)`; add.style.width = Math.round(w) + 'px'; }
  }
}
