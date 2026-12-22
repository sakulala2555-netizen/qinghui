'use strict';
/* ---------- 文件模型、狀態、歷史紀錄、自動儲存 ---------- */

const PRESETS = [
  { name: 'Instagram 貼文', w: 1080, h: 1080 },
  { name: 'IG 直式貼文 4:5', w: 1080, h: 1350 },
  { name: '限時動態 / Reels', w: 1080, h: 1920 },
  { name: '簡報 16:9', w: 1920, h: 1080 },
  { name: 'YouTube 縮圖', w: 1280, h: 720 },
  { name: 'Facebook 貼文', w: 1200, h: 630 },
  { name: 'A4 直式（列印 300dpi）', w: 2480, h: 3508 },
  { name: 'A4 橫式（列印 300dpi）', w: 3508, h: 2480 },
  { name: 'A4（螢幕）', w: 794, h: 1123 },
  { name: '名片 90×54mm', w: 1063, h: 638 },
  { name: '海報 A3', w: 3508, h: 4961 },
  { name: '電子郵件橫幅', w: 600, h: 200 },
];

const S = {
  doc: null, designId: null,
  page: 0, sel: [],
  zoom: 1, panX: 0, panY: 0,
  hover: null, editingText: null, cropping: null,
  guides: [], marquee: null, tip: null,
  panel: 'elements',
  dirty: false,
};

const images = new Map();      // assetId -> HTMLImageElement

const SHAPE_KINDS = ['rect', 'roundrect', 'ellipse', 'triangle', 'diamond', 'pentagon', 'hexagon', 'star', 'heart', 'arrow'];

const DEFAULTS = {
  shape: { kind: 'rect', fill: '#a78bfa', stroke: '#1f2937', strokeWidth: 0, dash: 'solid', radius: 0 },
  line: { stroke: '#1f2937', strokeWidth: 6, dash: 'solid', arrowStart: false, arrowEnd: false },
  text: {
    text: '', fontFamily: 'Microsoft JhengHei', fontSize: 48, fontWeight: 400, italic: false, underline: false,
    align: 'left', color: '#1f2937', lineHeight: 1.4, letterSpacing: 0, strokeColor: '#ffffff', strokeW: 0,
  },
  image: {
    asset: null, crop: { x: 0, y: 0, w: 1, h: 1 }, flipX: false, flipY: false, radius: 0,
    adj: { brightness: 100, contrast: 100, saturate: 100, blur: 0, grayscale: 0, sepia: 0, hue: 0 },
  },
};
const DEFAULT_SHADOW = { color: 'rgba(0,0,0,0.35)', blur: 24, x: 0, y: 10 };

function makeEl(type, props) {
  return Object.assign({ id: uid(), type, x: 0, y: 0, w: 200, h: 200, rot: 0, opacity: 1 }, clone(DEFAULTS[type]), props || {});
}
const newPage = () => ({ id: uid(), bg: '#ffffff', els: [] });
const newDoc = (w, h, name = '未命名設計') => ({ v: 1, name, w, h, pages: [newPage()], assets: {} });

const cur = () => S.doc.pages[S.page];
const gapW = () => Math.round(S.doc.h * 0.05 + 56);
const pageY = i => i * (S.doc.h + gapW());
const getEl = id => cur().els.find(e => e.id === id);
function selEls() { const s = new Set(S.sel); return cur().els.filter(e => s.has(e.id)); }

function expandGroups(ids) {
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
  onSelChanged();
}
function setPage(i) {
  i = clamp(i, 0, S.doc.pages.length - 1);
  if (i === S.page) return;
  S.page = i; S.sel = []; if (S.cropping) { S.cropping = null; hideHint(); }
  onSelChanged();
}

function addEls(arr, select = true) {
  cur().els.push(...arr);
  arr.forEach(e => e.type === 'text' && fitText(e));
  if (select) setSel(arr.map(e => e.id));
  commit();
  requestRender();
}
function centerOnPage(e) { e.x = (S.doc.w - e.w) / 2; e.y = (S.doc.h - e.h) / 2; return e; }

function deleteSel() {
  if (!S.sel.length) return;
  const s = new Set(S.sel);
  const pg = cur();
  const keep = pg.els.filter(e => !s.has(e.id) || e.locked);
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
  let img = images.get(id);
  if (img) return img;
  const src = S.doc.assets[id];
  if (!src) return null;
  img = new Image();
  img.onload = () => requestRender();
  img.src = src;
  images.set(id, img);
  return img;
}
function pruneAssets(doc) {
  const used = new Set();
  for (const p of doc.pages) for (const e of p.els) if (e.type === 'image') used.add(e.asset);
  for (const k in doc.assets) if (!used.has(k)) delete doc.assets[k];
}

/* ---------- 歷史紀錄 ---------- */
const Hist = { stack: [], i: -1 };
const snap = () => JSON.stringify({ w: S.doc.w, h: S.doc.h, pages: S.doc.pages });
function resetHistory() { Hist.stack = [snap()]; Hist.i = 0; updateUndoUI(); }
function commit() {
  const s = snap();
  if (s === Hist.stack[Hist.i]) { refreshUI(); return; }
  Hist.stack.length = Hist.i + 1;
  Hist.stack.push(s);
  if (Hist.stack.length > 200) Hist.stack.shift();
  Hist.i = Hist.stack.length - 1;
  markDirty();
  refreshUI();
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

/* ---------- 自動儲存（IndexedDB） ---------- */
const saveSoon = debounce(() => saveDesign(), 900);
function markDirty() { S.dirty = true; setSaveState('儲存中…'); saveSoon(); }
async function saveDesign() {
  if (!S.designId || !S.doc) return;
  try {
    const thumb = makeThumb(320);
    await IDB.put('designData', { id: S.designId, doc: S.doc });
    await IDB.put('designs', { id: S.designId, name: S.doc.name, w: S.doc.w, h: S.doc.h, pages: S.doc.pages.length, updated: Date.now(), thumb });
    await IDB.put('kv', { k: 'last', v: S.designId });
    S.dirty = false; setSaveState('已儲存');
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
function loadDoc(doc, id) {
  if (S.dirty) saveSoon.flush();
  pruneAssets(doc);
  doc.assets = doc.assets || {};
  if (S.editingText) finishTextEdit();
  S.doc = doc; S.designId = id; S.page = 0; S.sel = []; S.cropping = null; S.editingText = null; hideHint();
  layoutCache.clear();
  for (const k in doc.assets) ensureImage(k);
  for (const p of doc.pages) for (const e of p.els) if (e.type === 'text') fitText(e);
  resetHistory();
  $('#doc-name').value = doc.name;
  fitView();
  refreshUI();
  IDB.put('kv', { k: 'last', v: id });
}
async function createDesign(w, hh, name) {
  const doc = newDoc(w, hh, name || '未命名設計');
  const id = uid();
  loadDoc(doc, id);
  await saveDesign();
}
