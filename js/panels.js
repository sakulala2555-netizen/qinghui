'use strict';
/* ---------- 側邊面板 ---------- */

const PANEL_TITLES = { templates: '我的範本', elements: '元素', text: '文字', uploads: '上傳', draw: '繪圖', background: '背景', layers: '圖層', library: '我的元素庫', ai: 'AI 工具', fx: '文字特效', imgedit: '編輯圖片', position: '位置' };
function openPanel(name) {
  if (S.panel === name && !['fx', 'imgedit', 'position'].includes(name)) S.panel = null; else S.panel = name;
  renderPanel();
  setTimeout(resizeCanvas, 0);
}
function renderPanel() {
  const p = $('#panel'), inner = $('#panel-inner');
  $$('#rail button').forEach(b => b.classList.toggle('on', b.dataset.panel === S.panel));
  if (!S.panel) { p.classList.remove('open'); inner.innerHTML = ''; return; }
  p.classList.add('open');
  const keepScroll = inner.dataset.panel === S.panel ? inner.scrollTop : 0;
  inner.innerHTML = ''; inner.dataset.panel = S.panel;
  inner.append(h('div', { class: 'panel-title' }, PANEL_TITLES[S.panel] || ''));
  const box = h('div', { class: 'panel-body' });
  inner.append(box);
  const fn = { templates: panelTemplates, elements: panelElements, text: panelText, uploads: panelUploads, draw: panelDraw, background: panelBackground, layers: panelLayers, library: panelLibrary, ai: panelAI, fx: panelFx, imgedit: panelImgEdit, position: panelPosition }[S.panel];
  if (fn) fn(box);
  inner.scrollTop = keepScroll;
}
function section(title, ...kids) { return h('div', { class: 'psec' }, title ? h('div', { class: 'psec-title' }, title) : null, ...kids); }
function draggableTile(el, spec, onClick) {
  el.draggable = true;
  el.addEventListener('dragstart', ev => { ev.dataTransfer.setData('text/x-qh', JSON.stringify(spec)); ev.dataTransfer.effectAllowed = 'copy'; });
  el.addEventListener('click', onClick);
  return el;
}

/* ---------- 元素 ---------- */
const EMOJIS = '😀😂🥰😍😎🤩🥳😭😡👍👏🙏💪🔥✨⭐🌟💯❤️🧡💛💚💙💜🖤🤍💖🎉🎁🎈🎂☕🍰🌸🌈☀️🌙⚡❄️🍀🌿🌊📌📍📣💡✅❌⚠️➡️⬅️⬆️⬇️💬🏷️🛒💰📷🎵📦🚚💳🧧🎀🛍️🔖'.match(/\p{Extended_Pictographic}(️)?/gu);
let iconQuery = '', iconLimit = 120;
function panelElements(box) {
  const search = h('input', { class: 'input search', placeholder: '搜尋形狀、圖示（英文關鍵字，如 star、heart、cart）', value: iconQuery });
  search.addEventListener('keydown', ev => ev.stopPropagation());
  const results = h('div');
  const refresh = () => {
    results.innerHTML = '';
    const q = iconQuery.trim().toLowerCase();
    if (q) { results.append(iconSection(q)); return; }
    results.append(
      section('形狀', h('div', { class: 'tile-grid' }, SHAPE_KINDS.map(k => draggableTile(h('button', { class: 'tile', 'data-tip': SHAPE_NAMES[k], html: shapeThumbSvg(k) }), { t: 'shape', kind: k }, () => addShape(k))))),
      section('線條', h('div', { class: 'tile-grid' }, LINE_PRESETS.map(lp => draggableTile(h('button', { class: 'tile', 'data-tip': lp.n, html: lp.svg }), { t: 'line', opts: lp.o }, () => addLine(lp.o))))),
      section('繪圖', h('button', { class: 'btn wide', html: icon('pen', 18) + '<span>畫筆／螢光筆（D）</span>', onclick: () => openPanel('draw') })),
      section('相框（把圖片拖進去）', h('div', { class: 'tile-grid' }, MASKS.filter(Boolean).map(m => draggableTile(h('button', { class: 'tile', 'data-tip': SHAPE_NAMES[m], html: shapeThumbSvg(m, '#c4c6d0') }), { t: 'frame', mask: m }, () => addFrame(m))))),
      section('格線拼貼', h('div', { class: 'tile-grid' }, Object.keys(GRID_LAYOUTS).map(k => draggableTile(h('button', { class: 'tile', html: gridThumbSvg(k) }), { t: 'grid', layout: k }, () => addGridEl(k))))),
      section('表格', h('div', { class: 'tile-grid' }, [[2, 2], [3, 3], [4, 3], [5, 4]].map(([r, c]) => draggableTile(h('button', { class: 'tile tile-text' }, `${r}×${c}`), { t: 'table', r, c }, () => addTableEl(r, c)))),
        h('button', { class: 'link-btn', onclick: () => promptModal('表格列數 × 欄數（例如 6x4）', '6x4', v => { const m = /(\d+)\s*[x×*]\s*(\d+)/.exec(v); if (m) addTableEl(clamp(+m[1], 1, 50), clamp(+m[2], 1, 20)); }) }, '自訂列欄數…'),
        h('div', { class: 'muted sm' }, '從 Excel／Google 試算表複製後，直接 Ctrl+V 貼上就會變成表格')),
      section('QR code 與條碼', h('div', { class: 'row' },
        h('button', { class: 'btn', html: icon('qr', 18) + '<span>QR code</span>', onclick: () => promptModal('QR code 內容（網址或文字）', 'https://', v => v && addQr(v)) }),
        h('button', { class: 'btn', html: icon('barcode', 18) + '<span>條碼</span>', onclick: () => promptModal('條碼內容（EAN-13 輸入 12 位數字自動補檢查碼；其他文字用 Code 128）', '471000000000', v => v && addBarcode(v, /^\d{12,13}$/.test(v.trim()) ? 'ean13' : 'code128')) }))),
      iconSection(''),
      section('表情符號', h('div', { class: 'emoji-grid' }, EMOJIS.map(ch => draggableTile(h('button', { class: 'emoji' }, ch), { t: 'emoji', ch }, () => addEmoji(ch))))),
    );
  };
  search.addEventListener('input', debounce(() => { iconQuery = search.value; iconLimit = 120; refresh(); }, 200));
  box.append(search, results);
  refresh();
}
function iconSection(q) {
  const names = Object.keys(window.LUCIDE_ICONS || {});
  const tags = window.LUCIDE_TAGS || {};
  const shapeHits = q ? SHAPE_KINDS.filter(k => k.includes(q) || SHAPE_NAMES[k].includes(q)) : [];
  const list = q ? names.filter(n => n.includes(q) || (tags[n] || []).some(t => t.includes(q))) : names;
  const grid = h('div', { class: 'tile-grid icons' });
  list.slice(0, iconLimit).forEach(n => grid.append(draggableTile(h('button', { class: 'tile', 'data-tip': n, html: `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="#3b3b48" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${window.LUCIDE_ICONS[n]}</svg>` }), { t: 'icon', name: n }, () => addIcon(n))));
  const out = section(q ? `圖示（${list.length}）` : `圖示（開源 Lucide，${names.length} 個）`, grid);
  if (shapeHits.length) out.prepend(h('div', { class: 'tile-grid' }, shapeHits.map(k => draggableTile(h('button', { class: 'tile', 'data-tip': SHAPE_NAMES[k], html: shapeThumbSvg(k) }), { t: 'shape', kind: k }, () => addShape(k)))));
  if (list.length > iconLimit) out.append(h('button', { class: 'link-btn', onclick: ev => { iconLimit += 240; const sec = ev.target.closest('.psec'); sec.replaceWith(iconSection(q)); } }, `顯示更多（還有 ${list.length - iconLimit} 個）`));
  if (q && !list.length && !shapeHits.length) out.append(h('div', { class: 'empty' }, '找不到，試試英文關鍵字'));
  return out;
}
const LINE_PRESETS = [
  { n: '直線', o: {}, svg: '<svg viewBox="0 0 48 48"><path d="M6 24h36" stroke="#3b3b48" stroke-width="3" stroke-linecap="round"/></svg>' },
  { n: '虛線', o: { dash: 'dashed' }, svg: '<svg viewBox="0 0 48 48"><path d="M6 24h36" stroke="#3b3b48" stroke-width="3" stroke-dasharray="6 4"/></svg>' },
  { n: '點線', o: { dash: 'dotted' }, svg: '<svg viewBox="0 0 48 48"><path d="M6 24h36" stroke="#3b3b48" stroke-width="3.5" stroke-dasharray=".1 7" stroke-linecap="round"/></svg>' },
  { n: '箭頭', o: { end: 'arrow' }, svg: '<svg viewBox="0 0 48 48"><path d="M6 24h34M32 17l8 7-8 7" stroke="#3b3b48" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
  { n: '雙向箭頭', o: { start: 'triangle', end: 'triangle' }, svg: '<svg viewBox="0 0 48 48"><path d="M12 24h24" stroke="#3b3b48" stroke-width="3"/><path d="M42 24l-8-6v12zM6 24l8-6v12z" fill="#3b3b48"/></svg>' },
  { n: '圓點端點', o: { start: 'circle', end: 'circle' }, svg: '<svg viewBox="0 0 48 48"><path d="M8 24h32" stroke="#3b3b48" stroke-width="3"/><circle cx="8" cy="24" r="4" fill="#3b3b48"/><circle cx="40" cy="24" r="4" fill="#3b3b48"/></svg>' },
  { n: '曲線', o: { lineType: 'curved', bend: .25, end: 'arrow' }, svg: '<svg viewBox="0 0 48 48"><path d="M6 32Q24 4 42 32" stroke="#3b3b48" stroke-width="3" fill="none" stroke-linecap="round"/></svg>' },
  { n: '折線', o: { lineType: 'elbow', end: 'arrow' }, svg: '<svg viewBox="0 0 48 48"><path d="M6 14h18v20h18" stroke="#3b3b48" stroke-width="3" fill="none" stroke-linejoin="round"/></svg>' },
];

/* ---------- 文字 ---------- */
const COMBOS = [
  { n: '大標＋副標', items: [{ t: '大特價', fs: .12, fw: 900 }, { t: '全館 5 折起', fs: .05, fw: 500, dy: 1.15 }] },
  { n: '標籤', items: [{ t: '限時優惠', fs: .045, fw: 700, color: '#ffffff', bgBox: { color: '#ef4444', radius: 40, pad: 50 } }] },
  { n: '霓虹', items: [{ t: 'OPEN', fs: .1, fw: 700, color: '#ff4fd8', fx: { type: 'neon', intensity: 60 } }] },
  { n: '描邊大字', items: [{ t: '新品上市', fs: .1, fw: 900, color: '#ffd84d', strokes: [{ color: '#1f2937', width: 6 }, { color: '#ffffff', width: 6 }] }] },
  { n: '彎曲文字', items: [{ t: '★ 好評熱賣中 ★', fs: .05, fw: 700, curve: 45 }] },
  { n: '直書', items: [{ t: '春季限定', fs: .07, fw: 700, vertical: true }] },
];
function addCombo(i, at) {
  const c = COMBOS[i], m = Math.min(pageW(), pageH());
  const els = []; let y = 0;
  for (const it of c.items) {
    const e = makeText(it.t, Math.round(m * it.fs), { fontWeight: it.fw, align: 'center', color: it.color || '#1f2937', bgBox: it.bgBox || null, fx: it.fx || null, strokes: it.strokes || [], curve: it.curve || 0, vertical: !!it.vertical });
    if (e.vertical) { e.h = e.fontSize * (it.t.length + .5); }
    fitText(e);
    e.y = y; y += e.h * (it.dy || 1.05);
    els.push(e);
  }
  const b = unionBox(els), cx = at ? at.x : pageW() / 2, cy = at ? at.y : pageH() / 2;
  els.forEach(e => { e.x += cx - (b.x + b.w / 2) - (e.w - b.w) / 2 * 0 ; e.x = cx - e.w / 2; e.y += cy - (b.y + b.h / 2); });
  if (els.length > 1) { const g = uid(); els.forEach(e => e.group = g); }
  addEls(els);
}
function panelText(box) {
  box.append(
    h('button', { class: 'btn wide primary', onclick: () => addText('body'), html: icon('text', 18) + '<span>新增文字方塊（T）</span>' }),
    section('預設文字樣式',
      draggableTile(h('button', { class: 'text-preset h1' }, '新增標題'), { t: 'text', kind: 'heading' }, () => addText('heading')),
      draggableTile(h('button', { class: 'text-preset h2' }, '新增副標題'), { t: 'text', kind: 'sub' }, () => addText('sub')),
      draggableTile(h('button', { class: 'text-preset h3' }, '新增一段內文'), { t: 'text', kind: 'body' }, () => addText('body'))));
  const mine = h('div', { class: 'col' });
  box.append(section('我的文字樣式', mine, h('div', { class: 'muted sm' }, '選取文字後，在「特效」面板按「儲存為我的文字樣式」。')));
  IDB.db && IDB.all('library').then(items => {
    const ts = items.filter(x => x.kind === 'textstyle').sort((a, b) => b.at - a.at);
    if (!ts.length) mine.append(h('div', { class: 'empty sm' }, '尚無'));
    ts.forEach(t => {
      const b = draggableTile(h('button', { class: 'text-preset', style: { fontFamily: `"${t.spec.fontFamily}", ${FALLBACK_FONTS}`, fontWeight: t.spec.fontWeight, color: paintCssSimple(t.spec.color) } }, t.name), { t: 'textstyle', id: t.id }, () => addTextStyle(t.id));
      b.addEventListener('contextmenu', ev => { ev.preventDefault(); showMenu(ev.clientX, ev.clientY, [{ label: '刪除這個樣式', icon: 'trash', fn: async () => { await IDB.del('library', t.id); renderPanel(); } }]); });
      mine.append(b);
    });
  });
  box.append(section('文字組合', h('div', { class: 'combo-grid' }, COMBOS.map((c, i) => draggableTile(h('button', { class: 'combo' }, c.n), { t: 'combo', i }, () => addCombo(i))))));
  box.append(section('字型',
    h('button', { class: 'btn wide', onclick: () => $('#file-font').click(), html: icon('upload', 18) + '<span>上傳字型（TTF / OTF / WOFF）</span>' }),
    window.queryLocalFonts ? h('button', { class: 'btn wide', onclick: loadAllLocalFonts, html: icon('type', 18) + '<span>載入電腦裡的全部字型</span>' }) : null,
    h('div', { class: 'muted sm' }, `目前可用 ${FONTS.length} 個字型`)));
}
async function saveTextStyle() {
  const e = selEls().find(x => x.type === 'text'); if (!e) { toast('先選取一個文字'); return; }
  promptModal('樣式名稱', specText(e).slice(0, 12) || '我的樣式', async name => {
    const spec = clone(e); delete spec.id; delete spec.x; delete spec.y; delete spec.rot; delete spec.group; delete spec.locked;
    await IDB.put('library', { id: uid(), kind: 'textstyle', name: name || '我的樣式', spec, at: Date.now() });
    toast('已儲存到「文字 › 我的文字樣式」');
    if (S.panel === 'text') renderPanel();
  });
}
async function addTextStyle(id, at) {
  const t = await IDB.get('library', id); if (!t) return;
  const e = makeEl('text', clone(t.spec)); e.id = uid();
  e.fontSize = Math.min(e.fontSize, Math.round(Math.min(pageW(), pageH()) * .2));
  fitText(e); placeNew(e, at); addEls([e]);
}

/* ---------- 上傳 ---------- */
let uploadFolder = '', uploadQuery = '';
let boundDir = null;
async function saveUpload(url, w, hh, name, svgText) {
  if (!IDB.db) return;
  try {
    const all = await IDB.all('uploads');
    if (all.some(u => u.url === url)) return;
    const thumb = svgText ? url : await makeUploadThumb(url);
    await IDB.put('uploads', { id: uid(), url, thumb, w, h: hh, name: name || '', folder: uploadFolder || '', svg: svgText || null, added: Date.now() });
    if (S.panel === 'uploads') renderPanel();
  } catch (err) { console.warn(err); }
}
async function makeUploadThumb(url) {
  const img = await loadImg(url);
  const s = Math.min(1, 240 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}
async function useUpload(id, at) {
  const u = await IDB.get('uploads', id); if (!u) return;
  if (u.svg) { addSvgEl(u.svg, at, u.name); return; }
  const els = selEls();
  if (!at && els.length === 1 && els[0].type === 'image' && !els[0].asset) { replaceImage(els[0], u.url, u.w, u.h); return; }
  addImageEl(u.url, u.w, u.h, at);
}
function panelUploads(box) {
  const up = h('button', { class: 'btn wide primary', onclick: () => $('#file-img').click(), html: icon('upload', 18) + '<span>上傳圖片</span>' });
  const hint = h('div', { class: 'muted sm' }, '支援 JPG、PNG、WebP、SVG、GIF、HEIC；也可以直接拖曳到畫布或 Ctrl+V 貼上。');
  const search = h('input', { class: 'input search', placeholder: '搜尋檔名…', value: uploadQuery });
  search.addEventListener('keydown', ev => ev.stopPropagation());
  search.addEventListener('input', debounce(() => { uploadQuery = search.value; renderPanel(); }, 250));
  const folders = h('div', { class: 'folder-row' });
  const grid = h('div', { class: 'upload-grid' });
  box.append(up, hint, search, folders, grid);
  if (window.showDirectoryPicker) box.append(section('本機資料夾', boundDirSection()));
  if (!IDB.db) return;
  IDB.all('uploads').then(list => {
    const fs = [...new Set(list.map(u => u.folder || '').filter(Boolean))].sort();
    const chip = (name, label) => h('button', { class: 'chip' + (uploadFolder === name ? ' on' : ''), onclick: () => { uploadFolder = name; renderPanel(); } }, label);
    folders.append(chip('', '全部'), ...fs.map(f => chip(f, f)), h('button', { class: 'chip add', onclick: () => promptModal('新資料夾名稱', '', n => { if (n) { uploadFolder = n.trim(); renderPanel(); } }) }, '＋ 資料夾'));
    if (uploadFolder && !fs.includes(uploadFolder)) folders.append(h('span', { class: 'muted sm' }, `（新上傳會放進「${uploadFolder}」）`));
    const q = uploadQuery.trim().toLowerCase();
    const items = list.filter(u => (!uploadFolder || u.folder === uploadFolder) && (!q || (u.name || '').toLowerCase().includes(q))).sort((a, b) => b.added - a.added);
    if (!items.length) grid.append(h('div', { class: 'empty' }, list.length ? '沒有符合的圖片' : '還沒有上傳任何圖片'));
    for (const u of items) {
      const t = draggableTile(h('button', { class: 'upload-item', 'data-tip': u.name || '' }, h('img', { src: u.thumb || u.url, loading: 'lazy' })), { t: 'upload', id: u.id }, () => useUpload(u.id));
      t.addEventListener('contextmenu', ev => {
        ev.preventDefault();
        showMenu(ev.clientX, ev.clientY, [
          { label: '設為背景', icon: 'image', fn: () => { cur().bg = { type: 'image', asset: addAsset(u.url) }; commit(); requestRender(); } },
          { label: '移到資料夾…', icon: 'folder', fn: () => promptModal('資料夾名稱（留空＝不分類）', u.folder || '', async n => { u.folder = (n || '').trim(); await IDB.put('uploads', u); renderPanel(); }) },
          '-',
          { label: '刪除', icon: 'trash', fn: async () => { await IDB.del('uploads', u.id); renderPanel(); } },
        ]);
      });
      grid.append(t);
    }
  });
}
function boundDirSection() {
  const box = h('div', { class: 'col' });
  const grid = h('div', { class: 'upload-grid' });
  const load = async () => {
    grid.innerHTML = '';
    if (!boundDir) { const r = await IDB.get('kv', 'boundDir').catch(() => null); if (r) boundDir = r.v; }
    if (!boundDir) return;
    try {
      let perm = await boundDir.queryPermission({ mode: 'read' });
      if (perm !== 'granted') { grid.append(h('button', { class: 'btn', onclick: async () => { if (await boundDir.requestPermission({ mode: 'read' }) === 'granted') load(); } }, `允許讀取「${boundDir.name}」`)); return; }
      let n = 0;
      for await (const [name, fh] of boundDir.entries()) {
        if (fh.kind !== 'file' || !/\.(png|jpe?g|webp|gif|svg|hei[cf])$/i.test(name)) continue;
        if (n++ > 200) break;
        const f = await fh.getFile();
        const url = URL.createObjectURL(f);
        const b = h('button', { class: 'upload-item', 'data-tip': name, onclick: () => addImageFile(f) }, h('img', { src: url, loading: 'lazy' }));
        grid.append(b);
      }
      if (!n) grid.append(h('div', { class: 'empty sm' }, '資料夾內沒有圖片'));
    } catch (err) { grid.append(h('div', { class: 'empty sm' }, '無法讀取資料夾')); }
  };
  box.append(h('div', { class: 'row' },
    h('button', { class: 'btn', html: icon('folderOpen', 18) + '<span>' + (boundDir ? '更換資料夾' : '綁定本機資料夾') + '</span>', onclick: async () => { try { boundDir = await showDirectoryPicker({ mode: 'read' }); await IDB.put('kv', { k: 'boundDir', v: boundDir }); load(); renderPanel(); } catch (e) { } } }),
    boundDir ? h('button', { class: 'link-btn', onclick: load }, '重新整理') : null), grid);
  load();
  return box;
}

/* ---------- 繪圖 ---------- */
function panelDraw(box) {
  const o = S.drawOpts;
  const colors = ['#1f2937', '#ffffff', '#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'];
  box.append(
    segmented([['pen', '畫筆', 'pen'], ['highlighter', '螢光筆', 'highlighter'], ['eraser', '橡皮擦', 'eraser']], o.mode, v => { o.mode = v; if (S.tool) setTool('draw'); renderPanel(); }),
    o.mode !== 'eraser' ? section('顏色', h('div', { class: 'swatches' }, colors.map(c => swatchEl(c, o.color, cc => { o.color = cc; renderPanel(); })), colorButton(o.color, '自訂顏色', v => { o.color = paintCssSimple(v); }))) : null,
    sliderRow('粗細', o.width, 1, 80, 1, v => { o.width = v; }),
    h('button', { class: 'btn wide ' + (S.tool === 'draw' ? '' : 'primary'), onclick: () => { setTool(S.tool === 'draw' ? null : 'draw'); renderPanel(); } }, S.tool === 'draw' ? '結束繪圖（Esc）' : '開始在頁面上繪圖'),
    h('div', { class: 'muted sm' }, '每一筆會成為可移動、縮放的元素；橡皮擦可擦掉筆畫的一部分。'));
}

/* ---------- 背景 ---------- */
function panelBackground(box) {
  const bg = normPaint(cur().bg);
  const set = (v, final = true) => { cur().bg = v; if (final) commit(); else markDirty(); requestRender(); };
  box.append(section('背景顏色', h('div', { class: 'row' }, colorButton(bg, '自訂背景顏色或漸層', (v, final) => set(v, final), { gradient: true }), h('span', { class: 'muted sm' }, '點色塊自訂，可用漸層')),
    h('div', { class: 'swatches' }, PALETTE.map(c => swatchEl(c, bg, set)))));
  box.append(section('漸層', h('div', { class: 'swatches big' }, GRADIENTS.map(g => swatchEl(g, null, set)))));
  const imgs = h('div', { class: 'upload-grid' });
  box.append(section('背景圖片', h('div', { class: 'muted sm' }, '點選上傳過的圖片設為背景；或選取畫布上的圖片 › 右鍵 › 設為背景。'), imgs));
  if (isPaintObj(bg) && bg.type === 'image') box.append(h('div', { class: 'row' }, h('button', { class: 'btn', onclick: detachBackground }, '分離成圖片'), h('button', { class: 'btn', onclick: () => set('#ffffff') }, '移除背景圖片')),
    sliderRow('背景圖片透明度', Math.round((bg.alpha ?? 1) * 100), 0, 100, 1, v => { cur().bg = { ...normPaint(cur().bg), alpha: v / 100 }; requestRender(); }, () => commit(), '%'));
  box.append(h('button', { class: 'btn wide', onclick: () => { const b = clone(cur().bg); S.doc.pages.forEach(p => p.bg = clone(b)); commit(); requestRender(); toast('已套用到所有頁面'); } }, '套用到所有頁面'));
  IDB.db && IDB.all('uploads').then(list => list.filter(u => !u.svg).sort((a, b) => b.added - a.added).slice(0, 30).forEach(u => imgs.append(h('button', { class: 'upload-item', onclick: () => set({ type: 'image', asset: addAsset(u.url) }) }, h('img', { src: u.thumb || u.url, loading: 'lazy' })))));
}

/* ---------- 圖層 ---------- */
function elName(e) {
  if (e.name) return e.name;
  if (e.type === 'text') return (e.text || '').split('\n')[0].slice(0, 24) || '文字';
  if (e.type === 'shape') return SHAPE_NAMES[e.kind] || '形狀';
  if (e.type === 'image') return e.asset ? (e.mask ? '相框圖片' : '圖片') : '相框';
  return { line: '線條', table: '表格', grid: '格線拼貼', draw: '手繪', svg: 'SVG 圖形', qr: 'QR code', barcode: '條碼' }[e.type] || e.type;
}
function elThumb(e) {
  const c = h('canvas', { width: 64, height: 40, class: 'layer-thumb' });
  const g = c.getContext('2d');
  try {
    if (e.type === 'text') {
      g.fillStyle = paintCssSimple(e.runs[0] && e.runs[0].color || e.color); g.font = `${e.fontWeight || 400} 26px "${e.fontFamily}", ${FALLBACK_FONTS}`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(graphemes(e.text.trim())[0] || 'T', 32, 21);
    } else {
      const s = Math.min(56 / Math.max(1, e.w), 32 / Math.max(1, e.h));
      const cp = { ...clone(e), x: 0, y: 0, rot: 0, opacity: 1, hidden: false, shadow: null, effect: null };
      g.translate(32 - e.w * s / 2, 20 - e.h * s / 2); g.scale(s, s);
      if (e.type === 'line') { setLineEnds(cp, 0, e.h / 2, e.w, e.h / 2); }
      drawEl(g, cp, s);
    }
  } catch (err) { }
  return c;
}
let layerDragId = null, layerAnchor = null;
function panelLayers(box) {
  const pg = cur();
  if (!pg.els.length) { box.append(h('div', { class: 'empty' }, '這一頁還沒有元素')); return; }
  const list = h('div', { class: 'layers' });
  const els = pg.els.slice().reverse();
  let lastGroup = null;
  for (const e of els) {
    const on = S.sel.includes(e.id);
    const name = h('span', { class: 'layer-name' }, elName(e));
    name.addEventListener('dblclick', ev => {
      ev.stopPropagation();
      const inp = h('input', { class: 'input sm', value: elName(e) });
      inp.addEventListener('keydown', k => { k.stopPropagation(); if (k.key === 'Enter') inp.blur(); if (k.key === 'Escape') { inp.value = elName(e); inp.blur(); } });
      inp.addEventListener('blur', () => { e.name = inp.value.trim() || null; commit(); renderPanel(); });
      name.replaceWith(inp); inp.focus(); inp.select();
    });
    const row = h('div', { class: 'layer' + (on ? ' on' : '') + (e.hidden ? ' hidden' : '') + (e.group ? ' grouped' : '') + (e.group && e.group !== lastGroup ? ' gstart' : ''), draggable: true, 'data-id': e.id },
      elThumb(e), name,
      h('button', { class: 'cb-btn icon sm', 'data-tip': e.hidden ? '顯示' : '隱藏', html: icon(e.hidden ? 'eyeoff' : 'eye', 16), onclick: ev => { ev.stopPropagation(); e.hidden = !e.hidden; if (e.hidden) S.sel = S.sel.filter(x => x !== e.id); commit(); } }),
      h('button', { class: 'cb-btn icon sm' + (e.locked ? ' on' : ''), 'data-tip': e.locked ? '解除鎖定' : '鎖定', html: icon(e.locked === 'pos' ? 'pin' : e.locked ? 'lock' : 'unlock', 16), onclick: ev => { ev.stopPropagation(); e.locked = e.locked ? false : true; commit(); } }));
    lastGroup = e.group || null;
    row.addEventListener('click', ev => {
      const ids = els.map(x => x.id);
      if (ev.shiftKey && layerAnchor) { const a = ids.indexOf(layerAnchor), b = ids.indexOf(e.id); setSel(ids.slice(Math.min(a, b), Math.max(a, b) + 1)); }
      else if (ev.ctrlKey || ev.metaKey) setSel(S.sel.includes(e.id) ? S.sel.filter(x => x !== e.id) : [...S.sel, e.id]);
      else { setSel([e.id]); layerAnchor = e.id; }
    });
    row.addEventListener('dragstart', ev => { layerDragId = e.id; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', ''); });
    row.addEventListener('dragover', ev => { ev.preventDefault(); const r = row.getBoundingClientRect(); row.classList.toggle('drop-above', ev.clientY < r.top + r.height / 2); row.classList.toggle('drop-below', ev.clientY >= r.top + r.height / 2); });
    row.addEventListener('dragleave', () => row.classList.remove('drop-above', 'drop-below'));
    row.addEventListener('drop', ev => {
      ev.preventDefault();
      const above = row.classList.contains('drop-above');
      row.classList.remove('drop-above', 'drop-below');
      if (!layerDragId || layerDragId === e.id) return;
      const moving = S.sel.includes(layerDragId) ? pg.els.filter(x => S.sel.includes(x.id)) : [getEl(layerDragId)];
      const rest = pg.els.filter(x => !moving.includes(x));
      let idx = rest.indexOf(e);
      if (above) idx += 1;           // 列表是反向的：上方＝陣列後面
      rest.splice(idx, 0, ...moving);
      pg.els = rest; layerDragId = null; commit(); requestRender();
    });
    list.append(row);
  }
  box.append(h('div', { class: 'muted sm' }, '拖曳排序 · 雙擊改名 · Shift／Ctrl 多選'), list);
}

/* ---------- 我的元素庫 / 範本 ---------- */
async function addSelToLibrary() {
  const els = selEls(); if (!els.length) return;
  const payload = clipPayload();
  const b = unionBox(els);
  let thumb = '';
  try {
    const s = Math.min(160 / b.w, 160 / b.h, 2);
    const c = document.createElement('canvas'); c.width = Math.max(1, b.w * s); c.height = Math.max(1, b.h * s);
    const g = c.getContext('2d'); g.scale(s, s); g.translate(-b.x, -b.y);
    els.forEach(e => drawEl(g, e, s));
    thumb = c.toDataURL('image/png');
  } catch (e) { }
  await IDB.put('library', { id: uid(), kind: 'element', name: els.length === 1 ? elName(els[0]) : `${els.length} 個元素`, payload, thumb, at: Date.now() });
  toast('已加入「我的元素庫」');
  if (S.panel === 'library') renderPanel();
}
async function useLibraryItem(id, at) {
  const it = await IDB.get('library', id); if (!it) return;
  const before = cur().els.length;
  pastePayload(it.payload);
  const added = cur().els.slice(before);
  if (added.length) {
    const b = unionBox(added), cx = at ? at.x : pageW() / 2, cy = at ? at.y : pageH() / 2;
    added.forEach(e => { e.x += cx - (b.x + b.w / 2); e.y += cy - (b.y + b.h / 2); });
    commit(); requestRender();
  }
}
function panelLibrary(box) {
  box.append(h('button', { class: 'btn wide primary', onclick: addSelToLibrary, disabled: !S.sel.length, html: icon('plus', 18) + '<span>把選取的元素加入元素庫</span>' }));
  const grid = h('div', { class: 'upload-grid' });
  box.append(grid);
  IDB.all('library').then(items => {
    const els = items.filter(x => x.kind === 'element').sort((a, b) => b.at - a.at);
    if (!els.length) grid.append(h('div', { class: 'empty' }, '常用的 Logo、標籤、裝飾可以存在這裡重複使用'));
    els.forEach(it => {
      const t = draggableTile(h('button', { class: 'upload-item', 'data-tip': it.name }, it.thumb ? h('img', { src: it.thumb }) : it.name), { t: 'lib', id: it.id }, () => useLibraryItem(it.id));
      t.addEventListener('contextmenu', ev => { ev.preventDefault(); showMenu(ev.clientX, ev.clientY, [{ label: '刪除', icon: 'trash', fn: async () => { await IDB.del('library', it.id); renderPanel(); } }]); });
      grid.append(t);
    });
  });
}
async function saveAsTemplate() {
  promptModal('範本名稱', S.doc.name, async name => {
    const doc = clone(S.doc); pruneAssets(doc);
    await IDB.put('library', { id: uid(), kind: 'template', name: name || S.doc.name, doc, thumb: makeThumb(240), at: Date.now() });
    toast('已存成範本');
    if (S.panel === 'templates') renderPanel();
  });
}
function panelTemplates(box) {
  box.append(h('button', { class: 'btn wide primary', onclick: saveAsTemplate, html: icon('template', 18) + '<span>把目前設計存成範本</span>' }));
  const grid = h('div', { class: 'tpl-grid' });
  box.append(grid);
  IDB.all('library').then(items => {
    const ts = items.filter(x => x.kind === 'template').sort((a, b) => b.at - a.at);
    if (!ts.length) grid.append(h('div', { class: 'empty' }, '還沒有範本。做好一份常用的版型後，按上方按鈕存起來。'));
    ts.forEach(t => {
      const card = h('div', { class: 'tpl' }, h('img', { src: t.thumb }), h('div', { class: 'tpl-name' }, t.name),
        h('div', { class: 'tpl-actions' },
          h('button', { class: 'btn sm', onclick: () => newFromTemplate(t) }, '開新設計'),
          h('button', { class: 'btn sm', onclick: () => insertTemplatePages(t) }, '插入頁面')));
      card.addEventListener('contextmenu', ev => { ev.preventDefault(); showMenu(ev.clientX, ev.clientY, [{ label: '刪除範本', icon: 'trash', fn: async () => { await IDB.del('library', t.id); renderPanel(); } }]); });
      grid.append(card);
    });
  });
}
async function newFromTemplate(t) {
  const doc = clone(t.doc); doc.name = t.name;
  doc.pages.forEach(p => { p.id = uid(); p.els.forEach(e => e.id = uid()); });
  loadDoc(doc, uid()); await saveDesign(); toast('已用範本建立新設計');
}
function insertTemplatePages(t) {
  const doc = clone(t.doc);
  for (const k in doc.assets) S.doc.assets[k] = doc.assets[k], ensureImage(k);
  const pages = doc.pages.map(p => { migrateDoc({ pages: [p], assets: {} }); p.id = uid(); p.els.forEach(e => e.id = uid()); return p; });
  S.doc.pages.splice(S.page + 1, 0, ...pages);
  commit(); setPage(S.page + 1); scrollToPage(S.page); toast(`已插入 ${pages.length} 頁`);
}

/* ---------- 文字特效 ---------- */
const FX_TYPES = [[null, '無'], ['shadow', '陰影'], ['lift', '浮起'], ['hollow', '空心'], ['splice', '拼接'], ['outline', '外框'], ['echo', '回聲'], ['glitch', '故障'], ['neon', '霓虹']];
const FX_DEFAULTS = {
  shadow: { offset: 50, dir: 45, blur: 20, alpha: .4, color: '#000000' }, lift: { intensity: 50 }, hollow: { thickness: 50 },
  splice: { thickness: 50, offset: 50, dir: 45, color: '#ff7ab6' }, outline: { thickness: 50, color: '#000000' },
  echo: { offset: 50, dir: 45, color: null }, glitch: { offset: 30, dir: 0, colors: 'cm' }, neon: { intensity: 50 },
};
function fxPreview(type, base) {
  const c = h('canvas', { width: 160, height: 96 });
  const g = c.getContext('2d');
  const s = makeTextSpec({ runs: [{ t: 'Ag' }], fontFamily: base.fontFamily, fontWeight: 800, fontSize: 52, color: '#2f2f3b', align: 'center', fx: type ? { type, ...FX_DEFAULTS[type] } : null });
  if (type === 'neon') s.color = '#ff4fd8';
  g.fillStyle = type === 'neon' ? '#1b1b2a' : '#f3f3f7'; g.fillRect(0, 0, 160, 96);
  drawTextSpec(g, s, { x: 0, y: 48 - 52 * s.lineHeight / 2, w: 160, h: 70 }, 1);
  return c;
}
function panelFx(box) {
  const e = selEls().find(x => x.type === 'text');
  if (!e) { box.append(h('div', { class: 'empty' }, '先選取一個文字')); return; }
  const fx = e.fx || null;
  const set = (fn, final = true) => setProps(x => { if (x.type === 'text') fn(x); }, final);
  box.append(section('樣式', h('div', { class: 'fx-grid' }, FX_TYPES.map(([t, n]) => h('button', { class: 'fx-tile' + ((fx ? fx.type : null) === t ? ' on' : ''), onclick: () => { set(x => x.fx = t ? { type: t, ...clone(FX_DEFAULTS[t]) } : null); renderPanel(); } }, fxPreview(t, e), h('span', {}, n))))));
  if (fx) {
    const p = h('div', { class: 'col' });
    const S_ = (label, key, min, max, step = 1, scale = 1, suffix = '') => sliderRow(label, (fx[key] ?? 0) * scale, min, max, step, v => set(x => x.fx[key] = v / scale, false), () => commit(), suffix);
    if ('offset' in FX_DEFAULTS[fx.type]) p.append(S_('位移', 'offset', 0, 100));
    if ('dir' in FX_DEFAULTS[fx.type]) p.append(S_('方向', 'dir', -180, 180, 1, 1, '°'));
    if ('blur' in FX_DEFAULTS[fx.type]) p.append(S_('模糊', 'blur', 0, 100));
    if ('alpha' in FX_DEFAULTS[fx.type]) p.append(S_('透明度', 'alpha', 0, 100, 1, 100, '%'));
    if ('intensity' in FX_DEFAULTS[fx.type]) p.append(S_('強度', 'intensity', 0, 100));
    if ('thickness' in FX_DEFAULTS[fx.type]) p.append(S_('粗細', 'thickness', 0, 100));
    if ('color' in FX_DEFAULTS[fx.type]) p.append(h('div', { class: 'row between' }, h('label', {}, '顏色'), colorButton(fx.color || paintFirstColor(e.color), '效果顏色', (v, final) => set(x => x.fx.color = paintCssSimple(v), final))));
    if (fx.type === 'glitch') p.append(segmented([['cm', '青／洋紅'], ['br', '藍／紅']], fx.colors, v => set(x => x.fx.colors = v)));
    box.append(p);
  }
  // 底色標籤
  const bb = e.bgBox;
  const bgSec = section('底色標籤', toggleRow('文字底色', !!bb, on => { set(x => x.bgBox = on ? { color: '#ffd84d', radius: 30, pad: 40, alpha: 1 } : null); renderPanel(); }));
  if (bb) bgSec.append(
    h('div', { class: 'row between' }, h('label', {}, '顏色'), colorButton(bb.color, '底色', (v, final) => set(x => x.bgBox.color = paintCssSimple(v), final))),
    sliderRow('圓角', bb.radius ?? 30, 0, 100, 1, v => set(x => x.bgBox.radius = v, false), () => commit()),
    sliderRow('間距', bb.pad ?? 40, 0, 100, 1, v => set(x => x.bgBox.pad = v, false), () => commit()),
    sliderRow('透明度', Math.round((bb.alpha ?? 1) * 100), 0, 100, 1, v => set(x => x.bgBox.alpha = v / 100, false), () => commit(), '%'));
  box.append(bgSec);
  // 形狀
  const curved = e.curve && Math.abs(e.curve) >= 1;
  const shSec = section('形狀', segmented([['none', '無'], ['curve', '彎曲']], curved ? 'curve' : 'none', v => { set(x => { x.curve = v === 'curve' ? 50 : 0; }); renderPanel(); }));
  if (curved) shSec.append(sliderRow('彎曲度（負值＝反向）', e.curve, -100, 100, 1, v => set(x => { x.curve = Math.abs(v) < 1 ? (v < 0 ? -1 : 1) : v; }, false), () => commit()));
  box.append(shSec);
  // 多層描邊
  const strokes = e.strokes || [];
  const stSec = section('多層描邊', h('div', { class: 'muted sm' }, '第一層在最內側，可疊多層做出貼紙感。'));
  strokes.forEach((st, i) => stSec.append(h('div', { class: 'stroke-row' },
    colorButton(st.color, '描邊顏色', (v, final) => set(x => x.strokes[i].color = paintCssSimple(v), final)),
    h('div', { class: 'grow' }, sliderRow(`第 ${i + 1} 層粗細`, st.width, 0, Math.max(40, Math.round(e.fontSize * .3)), .5, v => set(x => x.strokes[i].width = v, false), () => commit())),
    ibtn('trash', '移除', () => { set(x => x.strokes.splice(i, 1)); renderPanel(); }, { size: 16 }))));
  stSec.append(h('button', { class: 'btn', onclick: () => { set(x => { x.strokes = x.strokes || []; x.strokes.push({ color: x.strokes.length % 2 ? '#1f2937' : '#ffffff', width: Math.max(1, round(x.fontSize * .05, 1)) }); }); renderPanel(); } }, '＋ 新增一層描邊'));
  box.append(stSec);
  // 文字填色
  const fillSec = section('文字填色', h('div', { class: 'row' },
    colorButton(e.color, '純色或漸層', (v, final) => setTextProp('color', v, final), { gradient: true }),
    h('button', { class: 'btn sm', onclick: () => pickTextImageFill() }, '用圖片填滿文字')));
  box.append(fillSec);
  box.append(h('button', { class: 'btn wide', onclick: saveTextStyle, html: icon('save', 18) + '<span>儲存為我的文字樣式</span>' }));
}
function pickTextImageFill() {
  const inp = h('input', { type: 'file', accept: 'image/*' });
  inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const r = await readImageFile(f); if (!r) return; setTextProp('color', { type: 'image', asset: addAsset(r.url) }); };
  inp.click();
}

/* ---------- 圖片編輯 ---------- */
let imgEditTab = 'adjust', hslBand = 'red';
const filterThumbCache = new Map();
function panelImgEdit(box) {
  const e = selEls().find(x => x.type === 'image');
  if (!e) { box.append(h('div', { class: 'empty' }, '先選取一張圖片')); return; }
  box.append(segmented([['adjust', '調整'], ['filter', '濾鏡'], ['effect', '效果'], ['ai', 'AI 工具']], imgEditTab, v => { imgEditTab = v; renderPanel(); }));
  if (!e.asset) { box.append(h('div', { class: 'empty' }, '相框裡還沒有圖片：雙擊相框或拖曳圖片進去')); return; }
  const setAdj = (k, v, final) => setProps(x => { if (x.type === 'image') { x.adj = { ...(x.adj || {}), [k]: v }; } }, final);
  if (imgEditTab === 'adjust') {
    const a = e.adj || {};
    const grp = (title, keys) => section(title, ...keys.map(k => sliderRow(ADJ_LABELS[k], a[k] || 0, k === 'blur' || k === 'sharpness' ? 0 : -100, 100, 1, v => setAdj(k, v, false), () => commit())));
    box.append(grp('白平衡', ['temperature', 'tint']), grp('光線', ['brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks']), grp('色彩', ['vibrance', 'saturation']));
    // HSL
    const hsl = a.hsl || {}, band = hsl[hslBand] || {};
    const setHsl = (key, v, final) => setProps(x => { const H = { ...((x.adj && x.adj.hsl) || {}) }; H[hslBand] = { ...(H[hslBand] || {}), [key]: v }; x.adj = { ...(x.adj || {}), hsl: H }; }, final);
    box.append(section('個別顏色（HSL）', h('div', { class: 'hsl-dots' }, HSL_BANDS.map(b => h('button', { class: 'hsl-dot' + (b.k === hslBand ? ' on' : ''), 'data-tip': b.n, style: { background: b.c }, onclick: () => { hslBand = b.k; renderPanel(); } }))),
      sliderRow('色相', band.h || 0, -100, 100, 1, v => setHsl('h', v, false), () => commit()),
      sliderRow('飽和度', band.s || 0, -100, 100, 1, v => setHsl('s', v, false), () => commit()),
      sliderRow('明度', band.l || 0, -100, 100, 1, v => setHsl('l', v, false), () => commit())));
    box.append(grp('紋理', ['sharpness', 'clarity', 'vignette']));
    box.append(h('button', { class: 'btn wide', onclick: () => { setProps(x => x.adj = {}); renderPanel(); } }, '重設全部調整'));
  } else if (imgEditTab === 'filter') {
    const grid = h('div', { class: 'filter-grid' });
    const img = ensureImage(e.asset);
    const thumb = k => {
      const key = e.asset + '|' + k;
      if (filterThumbCache.has(key)) return filterThumbCache.get(key);
      let url = '';
      try { url = processImage(img, { asset: e.asset, adj: {}, filter: k ? { k, v: 100 } : null }, 120).toDataURL('image/jpeg', .8); } catch (err) { }
      filterThumbCache.set(key, url); return url;
    };
    [null, ...FILTERS.map(f => f.k)].forEach(k => grid.append(h('button', { class: 'filter-tile' + (((e.filter && e.filter.k) || null) === k ? ' on' : ''), onclick: () => { setProps(x => x.filter = k ? { k, v: (x.filter && x.filter.v) || 100 } : null); renderPanel(); } },
      h('img', { src: thumb(k) }), h('span', {}, k ? FILTERS.find(f => f.k === k).n : '原圖'))));
    box.append(grid);
    if (e.filter && e.filter.k) box.append(sliderRow('強度', e.filter.v ?? 100, 0, 100, 1, v => setProps(x => x.filter.v = v, false), () => commit()));
    const duo = e.duotone;
    const dsec = section('雙色調', h('div', { class: 'swatches big' },
      h('button', { class: 'swatch' + (duo ? '' : ' on'), 'data-tip': '無', onclick: () => { setProps(x => x.duotone = null); renderPanel(); } }, '✕'),
      DUOTONES.map(([a, b]) => { const s = h('button', { class: 'swatch', onclick: () => { setProps(x => x.duotone = { a, b, v: 100 }); renderPanel(); } }); s.style.background = `linear-gradient(90deg, ${a}, ${b})`; return s; })));
    if (duo) dsec.append(h('div', { class: 'row' }, h('label', {}, '暗部'), colorButton(duo.a, '暗部顏色', (v, final) => setProps(x => x.duotone.a = paintCssSimple(v), final)), h('label', {}, '亮部'), colorButton(duo.b, '亮部顏色', (v, final) => setProps(x => x.duotone.b = paintCssSimple(v), final))),
      sliderRow('強度', duo.v ?? 100, 0, 100, 1, v => setProps(x => x.duotone.v = v, false), () => commit()));
    box.append(dsec);
  } else if (imgEditTab === 'effect') {
    const ef = e.effect;
    const types = [[null, '無'], ['drop', '陰影'], ['glow', '外光暈'], ['outline', '描邊光暈'], ['curved', '弧形陰影'], ['pagecurl', '捲頁陰影']];
    box.append(section('陰影效果', h('div', { class: 'grid3' }, types.map(([t, n]) => h('button', { class: 'menu-btn' + (((ef && ef.type) || null) === t ? ' on' : ''), onclick: () => { setProps(x => x.effect = t ? { type: t, size: 50, color: t === 'drop' ? '#000000' : '#ffffff' } : null); renderPanel(); } }, n)))));
    if (ef) {
      const p = h('div', { class: 'col' });
      const setEf = (k, v, final) => setProps(x => x.effect[k] = v, final);
      if (ef.type === 'drop') p.append(sliderRow('距離', ef.dist ?? 30, 0, 100, 1, v => setEf('dist', v, false), () => commit()), sliderRow('方向', ef.angle ?? 45, -180, 180, 1, v => setEf('angle', v, false), () => commit(), '°'), sliderRow('模糊', ef.blur ?? 30, 0, 100, 1, v => setEf('blur', v, false), () => commit()), sliderRow('透明度', Math.round((ef.alpha ?? .45) * 100), 0, 100, 1, v => setEf('alpha', v / 100, false), () => commit(), '%'));
      else p.append(sliderRow('大小', ef.size ?? 50, 0, 100, 1, v => setEf('size', v, false), () => commit()));
      if (ef.type === 'drop' || ef.type === 'glow' || ef.type === 'outline') p.append(h('div', { class: 'row between' }, h('label', {}, '顏色'), colorButton(ef.color, '效果顏色', (v, final) => setEf('color', paintCssSimple(v), final))));
      box.append(p);
    }
    const a = e.adj || {};
    box.append(section('模糊',
      sliderRow('整張模糊', a.blur || 0, 0, 100, 1, v => setAdj('blur', v, false), () => commit()),
      h('div', { class: 'row' }, h('button', { class: 'btn', html: icon('pen', 16) + '<span>局部模糊筆刷</span>', onclick: () => startImageBrush(e, 'blur') }), e.blurMask ? h('button', { class: 'link-btn', onclick: () => setProps(x => { x.blurMask = null; }) }, '清除局部模糊') : null),
      e.blurMask ? sliderRow('局部模糊強度', e.blurAmt || 50, 1, 100, 1, v => setProps(x => x.blurAmt = v, false), () => commit()) : null));
  } else if (imgEditTab === 'ai') panelAITools(box, e);
}

/* ---------- AI 面板 ---------- */
function panelAI(box) {
  const e = selEls().find(x => x.type === 'image' && x.asset);
  if (!e) { box.append(h('div', { class: 'empty' }, '先在畫布上選取一張圖片，就能使用 AI 工具。'), aiInfo()); return; }
  panelAITools(box, e);
}
function aiInfo() {
  return h('div', { class: 'muted sm ai-info' }, '所有 AI 都在你的電腦上執行，圖片不會上傳。第一次使用某個功能時會下載模型（約 5–45 MB，大模型約 220 MB），之後離線也能用。');
}
function panelAITools(box, e) {
  const model = localStorage.getItem('qh-bg-model') || 'small';
  box.append(
    section('去背',
      h('button', { class: 'btn wide primary', html: icon('scissors', 18) + '<span>一鍵去背</span>', onclick: () => aiRemoveBg(e) }),
      segmented([['small', '小模型（快）'], ['large', '大模型（細緻）']], model, v => localStorage.setItem('qh-bg-model', v)),
      h('div', { class: 'row' },
        h('button', { class: 'btn', html: icon('eraser', 16) + '<span>筆刷：擦除</span>', onclick: () => startImageBrush(e, 'erase') }),
        h('button', { class: 'btn', html: icon('pen', 16) + '<span>筆刷：還原</span>', onclick: () => startImageBrush(e, 'restore'), disabled: !e.origAsset }))),
    section('魔法橡皮擦', h('div', { class: 'muted sm' }, '用筆刷塗掉不要的小東西，AI 會自動補上背景。'),
      h('button', { class: 'btn wide', html: icon('wand', 18) + '<span>開始塗抹</span>', onclick: () => startImageBrush(e, 'magic') })),
    section('魔法抓取', h('div', { class: 'muted sm' }, '點一下照片裡的物件，把它抽出成獨立圖片，原處自動補背景。'),
      h('button', { class: 'btn wide', html: icon('hand', 18) + '<span>點選物件</span>', onclick: () => aiMagicGrab(e) })),
    section('抓取文字', h('div', { class: 'muted sm' }, '辨識圖片中的繁體中文／英文，轉成可編輯文字，並補上背景、挑選最接近的字型。'),
      h('button', { class: 'btn wide', html: icon('type', 18) + '<span>抓取文字</span>', onclick: () => aiGrabText(e) })),
    e.origAsset ? h('button', { class: 'link-btn', onclick: () => { setProps(x => { x.asset = x.origAsset; delete x.origAsset; }); renderPanel(); } }, '還原成原始圖片') : null,
    aiInfo());
}

/* ---------- 位置 ---------- */
function panelPosition(box) {
  const els = selEls();
  if (!els.length) { box.append(h('div', { class: 'empty' }, '先選取元素')); return; }
  const b = (ic, n, fn) => h('button', { class: 'menu-btn', html: icon(ic, 18) + `<span>${n}</span>`, onclick: fn });
  box.append(section('排列', h('div', { class: 'grid2' }, b('up', '往前', () => arrange('up')), b('dn', '往後', () => arrange('down')), b('front', '移到最前', () => arrange('front')), b('back', '移到最後', () => arrange('back')))));
  box.append(section(els.length > 1 ? '對齊元素' : '對齊頁面', h('div', { class: 'grid3' },
    b('alT', '靠上', () => alignEls('top')), b('alL', '靠左', () => alignEls('left')), b('alM', '中間', () => alignEls('middle')),
    b('alC', '置中', () => alignEls('center')), b('alB', '靠下', () => alignEls('bottom')), b('alR', '靠右', () => alignEls('right'))),
    els.length > 1 ? h('div', { class: 'grid3' }, b('distV', '垂直分配', () => distribute('v')), b('distH', '水平分配', () => distribute('h')), b('tidy', '整齊排列', tidyUp)) : null,
    els.length > 1 ? h('button', { class: 'link-btn', onclick: () => { ['center', 'middle'].forEach(k => alignEls(k, true)); } }, '整組置中於頁面') : null));
  if (els.length === 1) {
    const e = els[0];
    const p = cur(), unit = p.unit || 'px', dpi = p.dpi || 96;
    const U = v => round(pxToUnit(v, unit, dpi), unit === 'px' ? 0 : 2), P = v => unitToPx(v, unit, dpi);
    let lockRatio = e.type === 'image' || e.type === 'text';
    const lockBtn = ibtn(lockRatio ? 'lock' : 'unlock', '鎖定長寬比', () => { lockRatio = !lockRatio; lockBtn.innerHTML = icon(lockRatio ? 'lock' : 'unlock', 18); lockBtn.classList.toggle('on', lockRatio); }, { active: lockRatio, size: 18 });
    const setSize = (w, hh) => setProps(x => {
      const cx = x.x + x.w / 2, cy = x.y + x.h / 2;
      if (x.type === 'text') { const k = w / x.w; if (lockRatio) { x.fontSize *= k; x.strokes = (x.strokes || []).map(s => ({ ...s, width: s.width * k })); } x.w = w; fitText(x); }
      else if (x.type === 'line') { x.w = w; }
      else { x.w = Math.max(1, w); x.h = Math.max(1, hh); }
      x.x = cx - x.w / 2; x.y = cy - x.h / 2;
    });
    const wI = numInput(U(e.w), v => { const w = P(v); setSize(w, lockRatio ? e.h * w / e.w : e.h); renderPanel(); }, { dec: 2 });
    const hI = numInput(U(e.h), v => { const hh = P(v); setSize(lockRatio ? e.w * hh / e.h : e.w, hh); renderPanel(); }, { dec: 2 });
    const xI = numInput(U(e.x), v => { setProps(x => x.x = P(v)); }, { dec: 2 });
    const yI = numInput(U(e.y), v => { setProps(x => x.y = P(v)); }, { dec: 2 });
    const rI = numInput(e.rot || 0, v => setProps(x => x.rot = ((v % 360) + 360) % 360), { dec: 1 });
    box.append(section('進階（' + unit + '）', h('div', { class: 'adv-grid' },
      h('label', {}, '寬'), wI, h('label', {}, '高'), hI, lockBtn,
      h('label', {}, 'X'), xI, h('label', {}, 'Y'), yI, h('span'),
      h('label', {}, '旋轉'), rI, h('span', { class: 'muted' }, '°'))));
  }
  box.append(h('button', { class: 'btn wide', onclick: () => openPanel('layers'), html: icon('layers', 18) + '<span>開啟圖層清單</span>' }));
}
