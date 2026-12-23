'use strict';
/* ---------- 文件模型、狀態、歷史紀錄、自動儲存 ---------- */

const PRESETS = [
  { name: '蝦皮主圖', w: 1000, h: 1000, cat: '電商' },
  { name: 'momo 主圖', w: 1000, h: 1000, cat: '電商' },
  { name: '酷澎主圖', w: 1000, h: 1000, cat: '電商' },
  { name: '商品詳情長圖', w: 1000, h: 3000, cat: '電商' },
  { name: 'Instagram 貼文', w: 1080, h: 1080, cat: '社群' },
  { name: 'IG 直式 4:5', w: 1080, h: 1350, cat: '社群' },
  { name: '限時動態 / Reels', w: 1080, h: 1920, cat: '社群' },
  { name: 'Facebook 貼文', w: 1200, h: 630, cat: '社群' },
  { name: 'YouTube 縮圖', w: 1280, h: 720, cat: '社群' },
  { name: '簡報 16:9', w: 1920, h: 1080, cat: '簡報' },
  { name: 'A4 直式', w: 210, h: 297, unit: 'mm', dpi: 300, cat: '印刷' },
  { name: 'A4 橫式', w: 297, h: 210, unit: 'mm', dpi: 300, cat: '印刷' },
  { name: 'A5 直式', w: 148, h: 210, unit: 'mm', dpi: 300, cat: '印刷' },
  { name: '名片 90×54mm', w: 90, h: 54, unit: 'mm', dpi: 300, cat: '印刷' },
  { name: '海報 A3', w: 297, h: 420, unit: 'mm', dpi: 300, cat: '印刷' },
  { name: '貼紙 5×5cm', w: 5, h: 5, unit: 'cm', dpi: 300, cat: '印刷' },
];
const UNIT_IN = { px: null, mm: 25.4, cm: 2.54, in: 1 };
const unitToPx = (v, unit, dpi) => unit === 'px' || !unit ? v : v / UNIT_IN[unit] * (dpi || 300);
const pxToUnit = (v, unit, dpi) => unit === 'px' || !unit ? v : v * UNIT_IN[unit] / (dpi || 300);
function presetPx(p) { return { w: Math.round(unitToPx(p.w, p.unit, p.dpi)), h: Math.round(unitToPx(p.h, p.unit, p.dpi)), unit: p.unit || 'px', dpi: p.dpi || 96 }; }

const S = {
  doc: null, designId: null, fileHandle: null,
  page: 0, sel: [],
  zoom: 1, panX: 0, panY: 0,
  hover: null, editingText: null, cropping: null, enteredGroup: null,
  guides: [], spacing: [], marquee: null, tip: null,
  panel: 'elements',
  tool: null,              // null | 'draw'
  drawOpts: { mode: 'pen', color: '#1f2937', width: 8 },
  view: 'scroll',          // 'scroll' | 'grid'
  rulers: false, showMargins: false, showBleed: false, safeZone: null, guidesLocked: false,
  dirty: false,
};

const images = new Map();      // assetId → HTMLImageElement

const SHAPE_KINDS = ['rect', 'roundrect', 'ellipse', 'triangle', 'rtriangle', 'diamond', 'pentagon', 'hexagon', 'octagon', 'polygon', 'star', 'star4', 'burst', 'heart', 'arrow', 'arrowL', 'chevron', 'plus', 'cross', 'bubble', 'bubbleRound', 'cloud', 'parallelogram', 'trapezoid', 'ring', 'arc', 'moon', 'tag', 'banner', 'badge'];

const TEXT_DEFAULTS = {
  runs: [{ t: '' }], fontFamily: 'Microsoft JhengHei', fontSize: 48, fontWeight: 400, italic: false, underline: false, strike: false,
  align: 'left', valign: 'top', color: '#1f2937', lineHeight: 1.4, letterSpacing: 0, list: null, vertical: false, curve: 0,
  fx: null, strokes: [],
};
const DEFAULTS = {
  text: { ...TEXT_DEFAULTS },
  shape: { kind: 'rect', fill: '#9aa4b8', stroke: '#1f2937', strokeWidth: 0, dash: 'solid', radius: 0, sides: 6, points: 5, inner: 0.45, label: null },
  line: { stroke: '#1f2937', strokeWidth: 6, dash: 'solid', start: 'none', end: 'none', lineType: 'straight', bend: 0, label: null },
  image: {
    asset: null, crop: { x: 0, y: 0, w: 1, h: 1 }, radius: 0, border: null, mask: null, cropRot: 0,
    adj: {}, filter: null, duotone: null, blurMask: null, effect: null,
  },
  grid: { layout: '2h', gap: 8, radius: 0, cells: [] },
  draw: { pts: [], color: '#1f2937', width: 8, mode: 'pen' },
  svg: { src: '', colors: {} },
  table: { rowsH: [], colsW: [], cells: [], borderColor: '#cfd2dc', borderWidth: 1, pad: 12 },
  qr: { data: 'https://example.com', fg: '#000000', bg: '#ffffff', margin: 2, ecc: 'M' },
  barcode: { data: '4710000000000', format: 'ean13', fg: '#000000', bg: '#ffffff', showText: true },
};
const DEFAULT_SHADOW = { color: 'rgba(0,0,0,0.35)', blur: 24, x: 0, y: 10 };

function makeEl(type, props) {
  const base = { id: uid(), type, x: 0, y: 0, w: 200, h: 200, rot: 0, opacity: 1 };
  const e = Object.assign(base, clone(DEFAULTS[type] || {}), props || {});
  if (type === 'text') syncText(e);
  return e;
}
/** 文字規格（text 元素、形狀標籤、表格儲存格、線條標籤共用） */
function makeTextSpec(props) { const s = Object.assign(clone(TEXT_DEFAULTS), props || {}); syncText(s); return s; }
function specText(s) { return (s.runs || []).map(r => r.t).join(''); }
function syncText(s) {
  if (!s.runs) s.runs = [{ t: s.text || '' }];
  const out = [];
  for (const r of s.runs) {
    if (!r.t && out.length) continue;
    const prev = out[out.length - 1];
    if (prev && runStyleKey(prev) === runStyleKey(r)) prev.t += r.t; else out.push({ ...r });
  }
  s.runs = out.length ? out : [{ t: '' }];
  s.text = specText(s);
  return s;
}
const RUN_KEYS = ['color', 'fontWeight', 'italic', 'underline', 'strike'];
const runStyleKey = r => RUN_KEYS.map(k => paintKey(r[k])).join('|');
function setSpecText(s, text) { s.runs = [{ ...(s.runs && s.runs[0] ? styleOf(s.runs[0]) : {}), t: text }]; syncText(s); }
function styleOf(r) { const o = {}; for (const k of RUN_KEYS) if (r[k] !== undefined) o[k] = r[k]; return o; }

const newPage = (w, h) => ({ id: uid(), w, h, bg: '#ffffff', els: [], title: '', hidden: false, locked: false, guides: { x: [], y: [] } });
function newDoc(w, h, name = '未命名設計', unit = 'px', dpi = 96) {
  const p = newPage(w, h); p.unit = unit; p.dpi = dpi;
  return { v: 2, name, w, h, unit, dpi, pages: [p], assets: {} };
}
/** 舊版（v1）存檔升級 */
function migrateDoc(doc) {
  doc.assets = doc.assets || {};
  doc.unit = doc.unit || 'px'; doc.dpi = doc.dpi || 96;
  for (const p of doc.pages) {
    p.w = p.w || doc.w; p.h = p.h || doc.h;
    p.unit = p.unit || doc.unit; p.dpi = p.dpi || doc.dpi;
    p.bg = normPaint(p.bg) || '#ffffff';
    p.title = p.title || ''; p.guides = p.guides || { x: [], y: [] };
    for (const e of p.els) migrateEl(e);
  }
  doc.v = 2;
  return doc;
}
function migrateEl(e) {
  if (e.type === 'text') {
    if (!e.runs) e.runs = [{ t: e.text || '' }];
    for (const k in TEXT_DEFAULTS) if (e[k] === undefined) e[k] = clone(TEXT_DEFAULTS[k]);
    if (e.strokeW > 0 && !e.strokes.length) e.strokes = [{ color: e.strokeColor || '#ffffff', width: e.strokeW }];
    delete e.strokeW; delete e.strokeColor;
    if (e.shadow && !e.fx) { e.fx = { type: 'shadow', ...e.shadow }; delete e.shadow; }
    syncText(e);
  }
  if (e.type === 'line') {
    if (e.arrowEnd && e.end === undefined) e.end = 'arrow';
    if (e.arrowStart && e.start === undefined) e.start = 'arrow';
    delete e.arrowEnd; delete e.arrowStart;
    for (const k in DEFAULTS.line) if (e[k] === undefined) e[k] = clone(DEFAULTS.line[k]);
  }
  if (e.type === 'shape') { for (const k in DEFAULTS.shape) if (e[k] === undefined) e[k] = clone(DEFAULTS.shape[k]); e.fill = normPaint(e.fill); }
  if (e.type === 'image') { for (const k in DEFAULTS.image) if (e[k] === undefined) e[k] = clone(DEFAULTS.image[k]); }
}

/* ---------- 頁面幾何 ---------- */
const cur = () => S.doc.pages[S.page];
const pageW = (i = S.page) => S.doc.pages[i].w;
const pageH = (i = S.page) => S.doc.pages[i].h;
let _layoutCacheKey = '', _layout = null;
function pagesLayout() {
  const key = S.doc.pages.map(p => p.w + 'x' + p.h).join(',');
  if (key === _layoutCacheKey && _layout) return _layout;
  const maxW = Math.max(...S.doc.pages.map(p => p.w));
  const maxH = Math.max(...S.doc.pages.map(p => p.h));
  const gap = Math.round(maxH * 0.06 + 72);
  let y = 0;
  const o = S.doc.pages.map(p => { const r = { x: (maxW - p.w) / 2, y }; y += p.h + gap; return r; });
  _layout = { o, maxW, total: y - gap, gap }; _layoutCacheKey = key;
  return _layout;
}
const pageOrigin = (i = S.page) => pagesLayout().o[i];
const getEl = id => cur().els.find(e => e.id === id);
function selEls() { const s = new Set(S.sel); return cur().els.filter(e => s.has(e.id)); }
const isLocked = e => e.locked === true || cur().locked;
const isPosLocked = e => !!e.locked || cur().locked;

function expandGroups(ids) {
  if (S.enteredGroup) return ids;
  const groups = new Set();
  for (const id of ids) { const e = getEl(id); if (e && e.group) groups.add(e.group); }
  if (!groups.size) return ids;
  const out = new Set(ids);
  for (const e of cur().els) if (e.group && groups.has(e.group)) out.add(e.id);
  return [...out];
}

function setSel(ids) {
  S.sel = [...new Set(ids)];
  if (S.cropping && !S.sel.includes(S.cropping)) { S.cropping = null; hideHint(); }
  if (S.enteredGroup && !selEls().every(e => e.group === S.enteredGroup)) S.enteredGroup = null;
  onSelChanged();
}
function setPage(i) {
  i = clamp(i, 0, S.doc.pages.length - 1);
  if (i === S.page) return;
  if (S.editingText) finishTextEdit();
  S.page = i; S.sel = []; S.enteredGroup = null;
  if (S.cropping) { S.cropping = null; hideHint(); }
  onSelChanged(); renderBottombar();
}

function addEls(arr, select = true) {
  if (cur().locked) { toast('此頁已鎖定'); return; }
  cur().els.push(...arr);
  arr.forEach(fitAuto);
  if (select) setSel(arr.map(e => e.id));
  commit(); requestRender();
}
function centerOnPage(e) { e.x = (pageW() - e.w) / 2; e.y = (pageH() - e.h) / 2; return e; }

function deleteSel() {
  if (!S.sel.length) return;
  const s = new Set(S.sel), pg = cur();
  const keep = pg.els.filter(e => !s.has(e.id) || isLocked(e));
  if (keep.length === pg.els.length) { toast('已鎖定的元素無法刪除'); return; }
  pg.els = keep;
  setSel(S.sel.filter(id => keep.some(e => e.id === id)));
  commit(); requestRender();
}

function addAsset(dataURL) {
  for (const k in S.doc.assets) if (S.doc.assets[k] === dataURL) return k;
  const id = uid();
  S.doc.assets[id] = dataURL;
  ensureImage(id);
  return id;
}
function ensureImage(id) {
  if (!id) return null;
  let img = images.get(id);
  if (img) return img;
  const src = S.doc && S.doc.assets[id];
  if (!src) return null;
  img = new Image();
  img.onload = () => { invalidateImageFx(id); requestRender(); };
  img.src = src;
  images.set(id, img);
  return img;
}
function usedAssets(doc) {
  const used = new Set();
  const add = a => a && used.add(a);
  for (const p of doc.pages) {
    if (isPaintObj(p.bg) && p.bg.type === 'image') add(p.bg.asset);
    for (const e of p.els) {
      if (e.type === 'image') { add(e.asset); add(e.blurMask); add(e.origAsset); }
      if (e.type === 'grid') e.cells.forEach(c => add(c.asset));
      if (e.type === 'text' && isPaintObj(e.color) && e.color.type === 'image') add(e.color.asset);
    }
  }
  return used;
}
function pruneAssets(doc) { const used = usedAssets(doc); for (const k in doc.assets) if (!used.has(k)) delete doc.assets[k]; }

/* ---------- 歷史紀錄 ---------- */
const Hist = { stack: [], i: -1 };
const snap = () => JSON.stringify({ w: S.doc.w, h: S.doc.h, pages: S.doc.pages });
function resetHistory() { Hist.stack = [snap()]; Hist.i = 0; updateUndoUI(); }
function commit() {
  const s = snap();
  if (s === Hist.stack[Hist.i]) { refreshUI(); return; }
  Hist.stack.length = Hist.i + 1;
  Hist.stack.push(s);
  if (Hist.stack.length > 300) Hist.stack.shift();
  Hist.i = Hist.stack.length - 1;
  markDirty(); refreshUI();
}
function restoreSnap(s) {
  const o = JSON.parse(s);
  S.doc.w = o.w; S.doc.h = o.h; S.doc.pages = o.pages;
  S.page = clamp(S.page, 0, S.doc.pages.length - 1);
  const ids = new Set(cur().els.map(e => e.id));
  S.sel = S.sel.filter(id => ids.has(id));
  if (S.cropping) { S.cropping = null; hideHint(); }
  layoutCache.clear();
  markDirty(); refreshUI(); requestRender();
}
function undo() { if (S.editingText) return; if (Hist.i > 0) { Hist.i--; restoreSnap(Hist.stack[Hist.i]); } }
function redo() { if (S.editingText) return; if (Hist.i < Hist.stack.length - 1) { Hist.i++; restoreSnap(Hist.stack[Hist.i]); } }

/* ---------- 自動儲存（IndexedDB + 專案檔） ---------- */
const saveSoon = debounce(() => saveDesign(), 900);
function markDirty() { S.dirty = true; setSaveState('儲存中…'); saveSoon(); }
async function saveDesign() {
  if (!S.designId || !S.doc || !IDB.db) return;
  try {
    const thumb = makeThumb(320);
    await IDB.put('designData', { id: S.designId, doc: S.doc });
    const meta = (await IDB.get('designs', S.designId)) || {};
    await IDB.put('designs', { ...meta, id: S.designId, name: S.doc.name, w: S.doc.pages[0].w, h: S.doc.pages[0].h, pages: S.doc.pages.length, updated: Date.now(), thumb, created: meta.created || Date.now() });
    await IDB.put('kv', { k: 'last', v: S.designId });
    maybeSnapshotVersion();
    S.dirty = false; setSaveState(S.fileHandle ? '已儲存 · ' + S.fileHandle.name : '已儲存');
    if (S.fileHandle) writeFileSoon();
  } catch (err) {
    console.error(err); setSaveState('儲存失敗'); toast('儲存失敗：' + err.message);
  }
}
async function openDesign(id) {
  const rec = await IDB.get('designData', id);
  if (!rec) { toast('找不到這個設計'); return false; }
  loadDoc(rec.doc, id);
  return true;
}
function loadDoc(doc, id, fileHandle = null) {
  if (S.dirty) saveSoon.flush();
  if (S.editingText) finishTextEdit();
  migrateDoc(doc);
  pruneAssets(doc);
  S.doc = doc; S.designId = id; S.fileHandle = fileHandle; S.page = 0; S.sel = []; S.cropping = null; S.editingText = null; S.enteredGroup = null;
  hideHint(); _layout = null;
  layoutCache.clear();
  for (const k in doc.assets) ensureImage(k);
  for (const p of doc.pages) for (const e of p.els) fitAuto(e);
  resetHistory();
  $('#doc-name').value = doc.name;
  fitView(); refreshUI();
  if (IDB.db) IDB.put('kv', { k: 'last', v: id });
  lastVersionAt = Date.now();
}
async function createDesign(w, hh, name, unit = 'px', dpi = 96) {
  const doc = newDoc(w, hh, name || '未命名設計', unit, dpi);
  loadDoc(doc, uid());
  await saveDesign();
}

/* ---------- 版本記錄 ---------- */
let lastVersionAt = Date.now();
async function maybeSnapshotVersion(force) {
  if (!IDB.db || !S.designId) return;
  if (!force && Date.now() - lastVersionAt < 10 * 60 * 1000) return;
  lastVersionAt = Date.now();
  const id = S.designId + ':' + Date.now();
  await IDB.put('versions', { id, design: S.designId, at: Date.now(), name: S.doc.name, thumb: makeThumb(200), doc: clone(S.doc) });
  const all = (await IDB.all('versions')).filter(v => v.design === S.designId).sort((a, b) => b.at - a.at);
  for (const v of all.slice(40)) await IDB.del('versions', v.id);
}
