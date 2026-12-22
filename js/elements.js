'use strict';
/* ---------- 特殊元素：表格、格線拼貼、手繪、SVG、QR code、條碼 ---------- */

/** 依內容自動調整尺寸 */
function fitAuto(e) {
  if (!e) return;
  if (e.type === 'text') fitText(e);
  else if (e.type === 'table') fitTable(e);
  else if (e.type === 'line') { const cx = e.x + e.w / 2, cy = e.y + e.h / 2; e.h = Math.max(2, e.strokeWidth || 2); e.y = cy - e.h / 2; e.x = cx - e.w / 2; }
}

/* ---------- 表格 ---------- */
function makeTable(rows, cols, w, fs) {
  const colW = w / cols;
  const cells = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) row.push(makeCell(fs, r === 0));
    cells.push(row);
  }
  return makeEl('table', { colsW: Array(cols).fill(colW), rowsH: Array(rows).fill(Math.round(fs * 2.2)), cells, w, h: rows * fs * 2.2, pad: Math.round(fs * .5), headerBg: null });
}
function makeCell(fs, bold) { return { spec: makeTextSpec({ fontSize: fs, valign: 'middle', fontWeight: bold ? 700 : 400, runs: [{ t: '' }] }), bg: null }; }
/** 表格幾何：各欄 x、各列 y（相對左上） */
function tableGeom(e) {
  const xs = [0]; for (const w of e.colsW) xs.push(xs[xs.length - 1] + w);
  const rows = tableRowHeights(e);
  const ys = [0]; for (const hh of rows) ys.push(ys[ys.length - 1] + hh);
  return { xs, ys, rows };
}
function cellRect(e, g, r, c) {
  const cell = e.cells[r][c], rs = cell.rs || 1, cs = cell.cs || 1;
  return { x: g.xs[c], y: g.ys[r], w: g.xs[Math.min(c + cs, e.colsW.length)] - g.xs[c], h: g.ys[Math.min(r + rs, e.rowsH.length)] - g.ys[r] };
}
function tableRowHeights(e) {
  const pad = e.pad || 0, R = e.rowsH.length, C = e.colsW.length;
  const rows = e.rowsH.slice();
  const cw = (c, cs) => e.colsW.slice(c, c + cs).reduce((a, b) => a + b, 0);
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const cell = e.cells[r][c]; if (!cell || cell.hidden || (cell.rs || 1) > 1) continue;
    const L = layoutSpec(cell.spec, Math.max(4, cw(c, cell.cs || 1) - pad * 2));
    rows[r] = Math.max(rows[r], L.height + pad * 2);
  }
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const cell = e.cells[r][c]; if (!cell || cell.hidden || (cell.rs || 1) < 2) continue;
    const L = layoutSpec(cell.spec, Math.max(4, cw(c, cell.cs || 1) - pad * 2));
    const span = rows.slice(r, r + cell.rs).reduce((a, b) => a + b, 0);
    const need = L.height + pad * 2;
    if (need > span) rows[Math.min(R - 1, r + cell.rs - 1)] += need - span;
  }
  return rows;
}
function fitTable(e) {
  const g = tableGeom(e);
  e.w = g.xs[g.xs.length - 1]; e.h = g.ys[g.ys.length - 1];
}
function drawTable(c, e, scale) {
  const g = tableGeom(e), pad = e.pad || 0;
  c.save(); c.translate(-e.w / 2, -e.h / 2);
  for (let r = 0; r < e.cells.length; r++) for (let k = 0; k < e.cells[r].length; k++) {
    const cell = e.cells[r][k]; if (cell.hidden) continue;
    const R = cellRect(e, g, r, k);
    const bg = cell.bg || (r === 0 && e.headerBg) || e.cellBg;
    if (bg) { c.fillStyle = makePaint(c, bg, R.x, R.y, R.w, R.h); c.fillRect(R.x, R.y, R.w, R.h); }
    if (specText(cell.spec) && !(S.editingText === e.id && S.editingSub && S.editingSub.cell && S.editingSub.cell[0] === r && S.editingSub.cell[1] === k)) drawTextSpec(c, cell.spec, { x: R.x + pad, y: R.y + pad, w: Math.max(4, R.w - pad * 2), h: Math.max(4, R.h - pad * 2) }, scale);
  }
  if (e.borderWidth > 0) {
    c.strokeStyle = e.borderColor || '#cfd2dc'; c.lineWidth = e.borderWidth;
    for (let r = 0; r < e.cells.length; r++) for (let k = 0; k < e.cells[r].length; k++) {
      const cell = e.cells[r][k]; if (cell.hidden) continue;
      const R = cellRect(e, g, r, k); c.strokeRect(R.x, R.y, R.w, R.h);
    }
  }
  c.restore();
}
/** 點擊位置 → 儲存格（lx, ly 相對元素左上、未旋轉） */
function tableCellAt(e, lx, ly) {
  const g = tableGeom(e);
  for (let r = 0; r < e.cells.length; r++) for (let k = 0; k < e.cells[r].length; k++) {
    const cell = e.cells[r][k]; if (cell.hidden) continue;
    const R = cellRect(e, g, r, k);
    if (lx >= R.x && lx <= R.x + R.w && ly >= R.y && ly <= R.y + R.h) return { r, c: k };
  }
  return null;
}
function tableInsertRow(e, at, copyFrom) {
  const C = e.colsW.length, src = e.cells[clamp(copyFrom, 0, e.cells.length - 1)];
  const row = []; for (let k = 0; k < C; k++) { const cl = makeCell(src[k].spec.fontSize, false); cl.spec.fontFamily = src[k].spec.fontFamily; cl.spec.color = src[k].spec.color; cl.bg = src[k].bg && at > 0 ? src[k].bg : null; row.push(cl); }
  e.cells.splice(at, 0, row); e.rowsH.splice(at, 0, e.rowsH[clamp(copyFrom, 0, e.rowsH.length - 1)]);
  normalizeMerges(e);
}
function tableInsertCol(e, at, copyFrom) {
  const w = e.colsW[clamp(copyFrom, 0, e.colsW.length - 1)];
  e.cells.forEach((row, r) => { const s = row[clamp(copyFrom, 0, row.length - 1)]; const cl = makeCell(s.spec.fontSize, s.spec.fontWeight >= 700); cl.spec.fontFamily = s.spec.fontFamily; cl.spec.color = s.spec.color; cl.bg = s.bg; row.splice(at, 0, cl); void r; });
  e.colsW.splice(at, 0, w);
  normalizeMerges(e);
}
function tableDeleteRow(e, r) { if (e.cells.length < 2) return; unmergeAll(e); e.cells.splice(r, 1); e.rowsH.splice(r, 1); }
function tableDeleteCol(e, c) { if (e.colsW.length < 2) return; unmergeAll(e); e.cells.forEach(row => row.splice(c, 1)); e.colsW.splice(c, 1); }
function tableMoveRow(e, r, d) { const t = r + d; if (t < 0 || t >= e.cells.length) return; unmergeAll(e); [e.cells[r], e.cells[t]] = [e.cells[t], e.cells[r]]; [e.rowsH[r], e.rowsH[t]] = [e.rowsH[t], e.rowsH[r]]; }
function tableMoveCol(e, c, d) { const t = c + d; if (t < 0 || t >= e.colsW.length) return; unmergeAll(e); e.cells.forEach(row => { [row[c], row[t]] = [row[t], row[c]]; }); [e.colsW[c], e.colsW[t]] = [e.colsW[t], e.colsW[c]]; }
function unmergeAll(e) { e.cells.forEach(row => row.forEach(cl => { delete cl.rs; delete cl.cs; delete cl.hidden; })); }
function normalizeMerges(e) {
  // 插入列/欄後，重新計算合併的隱藏狀態
  const R = e.cells.length, C = e.colsW.length;
  e.cells.forEach(row => row.forEach(cl => delete cl.hidden));
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const cl = e.cells[r][c]; if (cl.hidden) continue;
    const rs = Math.min(cl.rs || 1, R - r), cs = Math.min(cl.cs || 1, C - c);
    for (let i = r; i < r + rs; i++) for (let j = c; j < c + cs; j++) if (i !== r || j !== c) e.cells[i][j].hidden = true;
  }
}
function tableMerge(e, r1, c1, r2, c2) {
  const ra = Math.min(r1, r2), rb = Math.max(r1, r2), ca = Math.min(c1, c2), cb = Math.max(c1, c2);
  const main = e.cells[ra][ca];
  const texts = [];
  for (let r = ra; r <= rb; r++) for (let c = ca; c <= cb; c++) { const t = specText(e.cells[r][c].spec); if (t && (r !== ra || c !== ca)) texts.push(t); }
  if (texts.length) setSpecText(main.spec, [specText(main.spec), ...texts].filter(Boolean).join('\n'));
  main.rs = rb - ra + 1; main.cs = cb - ca + 1;
  normalizeMerges(e);
}
function tableUnmerge(e, r, c) { const cl = e.cells[r][c]; delete cl.rs; delete cl.cs; normalizeMerges(e); }
/** 試算表貼上（TSV） */
function parseTSV(txt) {
  const rows = txt.replace(/\r/g, '').replace(/\n$/, '').split('\n').map(l => l.split('\t'));
  return rows.length > 1 || (rows[0] && rows[0].length > 1) ? rows : null;
}
function tableFill(e, r0, c0, data) {
  while (e.cells.length < r0 + data.length) tableInsertRow(e, e.cells.length, e.cells.length - 1);
  const maxC = Math.max(...data.map(r => r.length));
  while (e.colsW.length < c0 + maxC) tableInsertCol(e, e.colsW.length, e.colsW.length - 1);
  data.forEach((row, i) => row.forEach((v, j) => setSpecText(e.cells[r0 + i][c0 + j].spec, v)));
}

/* ---------- 格線拼貼 ---------- */
const GRID_LAYOUTS = {
  '2h': [[0, 0, .5, 1], [.5, 0, .5, 1]],
  '2v': [[0, 0, 1, .5], [0, .5, 1, .5]],
  '3h': [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]],
  '3v': [[0, 0, 1, 1 / 3], [0, 1 / 3, 1, 1 / 3], [0, 2 / 3, 1, 1 / 3]],
  '3a': [[0, 0, .5, 1], [.5, 0, .5, .5], [.5, .5, .5, .5]],
  '3b': [[0, 0, 1, .5], [0, .5, .5, .5], [.5, .5, .5, .5]],
  '4': [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]],
  '4a': [[0, 0, 1, .6], [0, .6, 1 / 3, .4], [1 / 3, .6, 1 / 3, .4], [2 / 3, .6, 1 / 3, .4]],
  '6': [[0, 0, 1 / 3, .5], [1 / 3, 0, 1 / 3, .5], [2 / 3, 0, 1 / 3, .5], [0, .5, 1 / 3, .5], [1 / 3, .5, 1 / 3, .5], [2 / 3, .5, 1 / 3, .5]],
  '9': Array.from({ length: 9 }, (_, i) => [(i % 3) / 3, Math.floor(i / 3) / 3, 1 / 3, 1 / 3]),
};
function makeGrid(layout, w, h) {
  return makeEl('grid', { layout, w, h, gap: Math.round(Math.min(w, h) * .015), cells: GRID_LAYOUTS[layout].map(() => ({ asset: null, ox: .5, oy: .5, z: 1 })) });
}
function gridCellRects(e) {
  const L = GRID_LAYOUTS[e.layout] || GRID_LAYOUTS['2h'], g = e.gap || 0;
  return L.map(([x, y, w, h]) => {
    const x1 = x * e.w + (x > 0 ? g / 2 : 0), y1 = y * e.h + (y > 0 ? g / 2 : 0);
    const x2 = (x + w) * e.w - (x + w < .999 ? g / 2 : 0), y2 = (y + h) * e.h - (y + h < .999 ? g / 2 : 0);
    return { x: x1 - e.w / 2, y: y1 - e.h / 2, w: Math.max(1, x2 - x1), h: Math.max(1, y2 - y1) };
  });
}
function coverDraw(c, img, R, ox = .5, oy = .5, z = 1) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.max(R.w / iw, R.h / ih) * z;
  const dw = iw * s, dh = ih * s;
  c.drawImage(img, R.x + (R.w - dw) * ox, R.y + (R.h - dh) * oy, dw, dh);
}
function drawGrid(c, e) {
  const rects = gridCellRects(e);
  rects.forEach((R, i) => {
    const cell = e.cells[i] || {};
    c.save();
    c.beginPath(); c.roundRect(R.x, R.y, R.w, R.h, Math.min(e.radius || 0, R.w / 2, R.h / 2)); c.clip();
    const img = cell.asset && ensureImage(cell.asset);
    if (img && img.naturalWidth) coverDraw(c, img, R, cell.ox, cell.oy, cell.z);
    else { c.fillStyle = cell.fill || '#e3e5eb'; c.fillRect(R.x, R.y, R.w, R.h); placeholderIcon(c, R); }
    c.restore();
  });
}
function placeholderIcon(c, R) {
  const s = Math.min(R.w, R.h) * .22;
  c.save(); c.translate(R.x + R.w / 2, R.y + R.h / 2);
  c.strokeStyle = '#a3a7b5'; c.lineWidth = Math.max(1, s * .08); c.lineJoin = 'round';
  c.beginPath(); c.roundRect(-s, -s * .75, s * 2, s * 1.5, s * .15); c.stroke();
  c.beginPath(); c.moveTo(-s * .8, s * .55); c.lineTo(-s * .2, -s * .1); c.lineTo(s * .25, s * .3); c.lineTo(s * .5, s * .05); c.lineTo(s * .8, s * .55); c.stroke();
  c.beginPath(); c.arc(s * .4, -s * .35, s * .15, 0, Math.PI * 2); c.stroke();
  c.restore();
}
function gridCellAt(e, lx, ly) {   // lx/ly 相對中心、未旋轉
  const rects = gridCellRects(e);
  for (let i = 0; i < rects.length; i++) { const R = rects[i]; if (lx >= R.x && lx <= R.x + R.w && ly >= R.y && ly <= R.y + R.h) return i; }
  return -1;
}

/* ---------- 手繪 ---------- */
function drawDraw(c, e) {
  const p = e.pts; if (!p || p.length < 2) return;
  const sx = e.w / (e.w0 || e.w), sy = e.h / (e.h0 || e.h);
  c.save();
  c.translate(-e.w / 2, -e.h / 2);
  c.strokeStyle = paintCssSimple(e.color); c.lineWidth = e.width * Math.sqrt(sx * sy);
  c.lineCap = e.mode === 'highlighter' ? 'butt' : 'round'; c.lineJoin = 'round';
  if (e.mode === 'highlighter') { c.globalAlpha *= .45; c.globalCompositeOperation = 'multiply'; }
  for (const stroke of strokesOf(p)) {
    c.beginPath();
    c.moveTo(stroke[0] * sx, stroke[1] * sy);
    if (stroke.length === 2) c.lineTo(stroke[0] * sx + .01, stroke[1] * sy);
    for (let i = 2; i < stroke.length - 2; i += 2) {
      const mx = (stroke[i] + stroke[i + 2]) / 2 * sx, my = (stroke[i + 1] + stroke[i + 3]) / 2 * sy;
      c.quadraticCurveTo(stroke[i] * sx, stroke[i + 1] * sy, mx, my);
    }
    if (stroke.length >= 4) c.lineTo(stroke[stroke.length - 2] * sx, stroke[stroke.length - 1] * sy);
    c.stroke();
  }
  c.restore();
}
/** pts 以 null 分隔多段筆畫 */
function strokesOf(p) {
  const out = []; let cur = [];
  for (let i = 0; i < p.length; i++) {
    if (p[i] === null) { if (cur.length) out.push(cur); cur = []; continue; }
    cur.push(p[i]);
  }
  if (cur.length) out.push(cur);
  return out.map(s => s.flat ? s.flat() : s);
}

/* ---------- SVG（可換色） ---------- */
const svgImgCache = new Map();
function svgColors(src) {
  const set = new Set();
  const re = /(?:fill|stroke|stop-color)\s*[:=]\s*["']?\s*(#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)|currentColor|[a-zA-Z]+)/g;
  let m;
  while ((m = re.exec(src))) { const v = m[1]; if (/^(none|transparent|url|inherit)$/i.test(v)) continue; set.add(v); }
  if (!set.size) set.add('#000000');
  return [...set];
}
function svgApplied(e) {
  let s = e.src;
  for (const k in e.colors || {}) {
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    s = s.replace(new RegExp(`((?:fill|stroke|stop-color)\\s*[:=]\\s*["']?\\s*)${esc}(?![0-9a-zA-Z])`, 'g'), '$1' + e.colors[k]);
  }
  if (e.strokeW != null) s = s.replace(/stroke-width="[^"]*"/g, `stroke-width="${e.strokeW}"`);
  if (!/<svg[^>]*\swidth=/.test(s)) s = s.replace('<svg', `<svg width="${Math.round(e.w)}" height="${Math.round(e.h)}"`);
  if (!/fill=|fill:/.test(s) && !/stroke=/.test(s)) s = s.replace('<svg', `<svg fill="${(e.colors || {})['#000000'] || '#000000'}"`);
  return s;
}
function svgImage(e) {
  const txt = svgApplied(e), k = txt.length + ':' + hashStr(txt);
  let img = svgImgCache.get(k);
  if (!img) {
    img = new Image();
    img.onload = () => requestRender();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(txt);
    svgImgCache.set(k, img);
    if (svgImgCache.size > 300) svgImgCache.delete(svgImgCache.keys().next().value);
  }
  return img;
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function drawSvgEl(c, e) {
  const img = svgImage(e);
  if (img.complete && img.naturalWidth) c.drawImage(img, -e.w / 2, -e.h / 2, e.w, e.h);
}
async function preloadSvgs(pages) {
  const ps = [];
  for (const p of pages) for (const e of p.els) if (e.type === 'svg') { const img = svgImage(e); if (!img.complete) ps.push(new Promise(r => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); })); }
  await Promise.all(ps);
}
/** 圖示（lucide 線條圖示）→ svg 元素 */
function iconSvg(name) {
  const body = (window.LUCIDE_ICONS || {})[name];
  if (!body) return null;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

/* ---------- QR code ---------- */
const qrCache = new Map();
function qrMatrix(data, ecc = 'M') {
  const k = ecc + '|' + data;
  if (qrCache.has(k)) return qrCache.get(k);
  let m = null;
  try {
    const q = qrcode(0, ecc); q.addData(unescape(encodeURIComponent(data || ' ')), 'Byte'); q.make();
    const n = q.getModuleCount(); m = [];
    for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(q.isDark(r, c)); m.push(row); }
  } catch (err) { console.warn(err); m = [[false]]; }
  qrCache.set(k, m);
  return m;
}
/** QR 方塊（相對元素左上，單位 = 元素尺寸） */
function qrRects(e) {
  const m = qrMatrix(e.data, e.ecc), n = m.length, mg = e.margin == null ? 2 : e.margin;
  const cell = Math.min(e.w, e.h) / (n + mg * 2), ox = (e.w - cell * n) / 2, oy = (e.h - cell * n) / 2;
  const out = [];
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!m[r][c]) { c++; continue; }
      let c2 = c; while (c2 < n && m[r][c2]) c2++;
      out.push({ x: ox + c * cell, y: oy + r * cell, w: (c2 - c) * cell, h: cell });
      c = c2;
    }
  }
  return out;
}
function drawQr(c, e) {
  c.save(); c.translate(-e.w / 2, -e.h / 2);
  if (e.bg && e.bg !== 'transparent') { c.fillStyle = e.bg; c.fillRect(0, 0, e.w, e.h); }
  c.fillStyle = e.fg || '#000';
  c.beginPath();
  for (const R of qrRects(e)) c.rect(R.x, R.y, R.w + .15, R.h + .15);
  c.fill();
  c.restore();
}

/* ---------- 條碼（EAN-13 / Code 128） ---------- */
const C128 = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');
function code128Bits(data) {
  const vals = [104];
  for (const ch of data) { const v = ch.charCodeAt(0) - 32; vals.push(v >= 0 && v < 95 ? v : 0); }
  let sum = 104; for (let i = 1; i < vals.length; i++) sum += vals[i] * i;
  vals.push(sum % 103); vals.push(106);
  let bits = '';
  for (const v of vals) { const p = C128[v]; for (let i = 0; i < p.length; i++) bits += (i % 2 ? '0' : '1').repeat(+p[i]); }
  return bits;
}
const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const EAN_PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
function eanCheck(d12) { let s = 0; for (let i = 0; i < 12; i++) s += +d12[i] * (i % 2 ? 3 : 1); return (10 - s % 10) % 10; }
function ean13(data) {
  let d = (data || '').replace(/\D/g, '');
  if (d.length < 12) return null;
  d = d.slice(0, 12); d += eanCheck(d);
  const R = EAN_L.map(p => p.replace(/./g, c => c === '0' ? '1' : '0'));
  const G = R.map(p => p.split('').reverse().join(''));
  let bits = '101';
  const par = EAN_PAR[+d[0]];
  for (let i = 1; i <= 6; i++) bits += par[i - 1] === 'L' ? EAN_L[+d[i]] : G[+d[i]];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += R[+d[i]];
  bits += '101';
  return { bits, text: d };
}
function barcodeInfo(e) {
  if (e.format === 'ean13') { const r = ean13(e.data); if (r) return r; }
  return { bits: code128Bits(e.data || ' '), text: e.data };
}
function barcodeRects(e) {
  const { bits, text } = barcodeInfo(e);
  const quiet = 10, n = bits.length + quiet * 2, mw = e.w / n;
  const textH = e.showText ? Math.min(e.h * .22, mw * 14) : 0;
  const bh = e.h - textH - (e.showText ? textH * .15 : 0);
  const out = [];
  let i = 0;
  while (i < bits.length) {
    if (bits[i] !== '1') { i++; continue; }
    let j = i; while (j < bits.length && bits[j] === '1') j++;
    out.push({ x: (quiet + i) * mw, y: 0, w: (j - i) * mw, h: bh }); i = j;
  }
  return { rects: out, text, textH, bh, mw };
}
function drawBarcode(c, e) {
  const B = barcodeRects(e);
  c.save(); c.translate(-e.w / 2, -e.h / 2);
  if (e.bg && e.bg !== 'transparent') { c.fillStyle = e.bg; c.fillRect(0, 0, e.w, e.h); }
  c.fillStyle = e.fg || '#000';
  c.beginPath(); for (const R of B.rects) c.rect(R.x, R.y, R.w + .1, R.h); c.fill();
  if (e.showText && B.textH > 2) {
    c.font = `${B.textH}px "Consolas", "Courier New", monospace`; c.textAlign = 'center'; c.textBaseline = 'bottom';
    c.letterSpacing = (B.textH * .15) + 'px';
    c.fillText(B.text, e.w / 2, e.h); c.letterSpacing = '0px';
  }
  c.restore();
}
