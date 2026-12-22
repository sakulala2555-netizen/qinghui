'use strict';
/* ---------- 顏色與填色（純色 / 線性 / 放射漸層 / 圖片） ---------- */

const _cc = document.createElement('canvas').getContext('2d');
function parseColor(c) {
  if (!c || c === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  let m = /^#([0-9a-f]{3,8})$/i.exec(c);
  if (m) {
    let h = m[1];
    if (h.length <= 4) h = h.split('').map(x => x + x).join('');
    const n = parseInt(h.slice(0, 6), 16);
    return { r: n >> 16 & 255, g: n >> 8 & 255, b: n & 255, a: h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1 };
  }
  m = /rgba?\(([^)]+)\)/.exec(c);
  if (!m) { _cc.fillStyle = '#000'; _cc.fillStyle = c; const v = _cc.fillStyle; if (v[0] === '#') return parseColor(v); m = /rgba?\(([^)]+)\)/.exec(v); if (!m) return { r: 0, g: 0, b: 0, a: 1 }; }
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
}
const hex2 = v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
const rgbToHex = ({ r, g, b }) => '#' + hex2(r) + hex2(g) + hex2(b);
function rgbaStr({ r, g, b, a }) { return a >= 1 ? rgbToHex({ r, g, b }) : `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${round(a, 3)})`; }
function toHex(c) { return rgbToHex(parseColor(c)); }
function colorAlpha(c) { return parseColor(c).a; }
function withAlpha(c, a) { const p = parseColor(c); return rgbaStr({ ...p, a }); }
function rgbToHsv({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: ((h * 60) + 360) % 360, s: mx ? d / mx : 0, v: mx };
}
function hsvToRgb({ h, s, v }) {
  const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}
function rgbToHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; }
  return { h: ((h * 60) + 360) % 360, s, l };
}
function hslToRgb({ h, s, l }) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}
const isPaintObj = p => p && typeof p === 'object';
function paintKey(p) { return isPaintObj(p) ? JSON.stringify(p) : String(p || ''); }
/** 舊版漸層 {g,a} 轉新版 */
function normPaint(p) {
  if (isPaintObj(p) && p.g && !p.type) return { type: 'linear', angle: p.a ?? 135, stops: p.g.map((c, i) => ({ c, p: i / (p.g.length - 1) })) };
  return p;
}
function paintFirstColor(p) { p = normPaint(p); return isPaintObj(p) ? (p.stops ? p.stops[0].c : '#888888') : p; }
/** 依元素盒子建立 canvas 填色 */
function makePaint(c, p, x, y, w, h) {
  p = normPaint(p);
  if (!isPaintObj(p)) return p || 'transparent';
  if (p.type === 'linear' || p.type === 'radial') {
    let g;
    if (p.type === 'radial') {
      const cx = x + w * (p.cx ?? 0.5), cy = y + h * (p.cy ?? 0.5);
      g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * (p.r ?? 0.6));
    } else {
      const a = (p.angle ?? 90) * D2R, dx = Math.sin(a), dy = -Math.cos(a);
      const len = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
      g = c.createLinearGradient(x + w / 2 - dx * len, y + h / 2 - dy * len, x + w / 2 + dx * len, y + h / 2 + dy * len);
    }
    for (const s of p.stops) g.addColorStop(clamp(s.p, 0, 1), s.c);
    return g;
  }
  if (p.type === 'image') {
    const img = ensureImage(p.asset);
    if (!img || !img.naturalWidth) return '#999';
    const pat = c.createPattern(img, 'no-repeat');
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight) * (p.scale || 1);
    pat.setTransform(new DOMMatrix([s, 0, 0, s, x + (w - img.naturalWidth * s) / 2, y + (h - img.naturalHeight * s) / 2]));
    return pat;
  }
  return '#000';
}
function paintCss(p) {
  p = normPaint(p);
  if (!isPaintObj(p)) return p || 'transparent';
  const st = (p.stops || []).map(s => `${s.c} ${round(s.p * 100, 1)}%`).join(',');
  if (p.type === 'linear') return `linear-gradient(${p.angle ?? 90}deg, ${st})`;
  if (p.type === 'radial') return `radial-gradient(circle at ${(p.cx ?? .5) * 100}% ${(p.cy ?? .5) * 100}%, ${st})`;
  return '#999';
}
/** 文件中所有填色欄位走訪（全部換色、文件色票用） */
function forEachColor(doc, fn) {
  const visitPaint = (obj, key) => {
    const p = obj[key];
    if (typeof p === 'string') { const r = fn(p); if (r !== undefined) obj[key] = r; }
    else if (isPaintObj(p) && p.stops) p.stops.forEach(s => { const r = fn(s.c); if (r !== undefined) s.c = r; });
  };
  const visitText = t => {
    if (!t) return;
    visitPaint(t, 'color');
    (t.runs || []).forEach(r => { if (r.color) visitPaint(r, 'color'); });
    (t.strokes || []).forEach(s => visitPaint(s, 'color'));
  };
  for (const pg of doc.pages) {
    visitPaint(pg, 'bg');
    for (const e of pg.els) {
      for (const k of ['fill', 'stroke']) if (e[k] != null) visitPaint(e, k);
      if (e.type === 'text') visitText(e);
      if (e.label) visitText(e.label);
      if (e.border) visitPaint(e.border, 'color');
      if (e.type === 'table') e.cells.flat().forEach(cl => { if (cl.bg) visitPaint(cl, 'bg'); visitText(cl.spec); });
      if (e.type === 'draw') visitPaint(e, 'color');
      if (e.bgBox) visitPaint(e.bgBox, 'color');
      if (e.type === 'qr' || e.type === 'barcode') { visitPaint(e, 'fg'); visitPaint(e, 'bg'); }
      if (e.type === 'svg' && e.colors) for (const k in e.colors) { const r = fn(e.colors[k]); if (r !== undefined) e.colors[k] = r; }
    }
  }
}
/** RGB→CMYK（印刷 PDF 用，含簡單底色去除） */
function rgbToCmyk(r, g, b) {
  const R = r / 255, G = g / 255, B = b / 255;
  const k = 1 - Math.max(R, G, B);
  if (k >= 1) return [0, 0, 0, 1];
  let c = (1 - R - k) / (1 - k), m = (1 - G - k) / (1 - k), y = (1 - B - k) / (1 - k);
  // 讓近黑色用純 K，避免四色疊太厚
  const gcr = Math.min(c, m, y) * 0.3;
  return [c - gcr, m - gcr, y - gcr, Math.min(1, k + gcr * (1 - k))];
}
/** 從圖片萃取主要顏色（量化後取最多的） */
function extractColors(img, n = 6) {
  const s = 64, c = document.createElement('canvas'); c.width = s; c.height = s;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, s, s);
  const d = g.getImageData(0, 0, s, s).data, buckets = new Map();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4);
    const b = buckets.get(k) || { n: 0, r: 0, g: 0, b: 0 };
    b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; buckets.set(k, b);
  }
  const list = [...buckets.values()].sort((a, b) => b.n - a.n).map(b => ({ r: b.r / b.n, g: b.g / b.n, b: b.b / b.n }));
  const out = [];
  for (const c of list) {
    if (out.every(o => Math.hypot(o.r - c.r, o.g - c.g, o.b - c.b) > 48)) out.push(c);
    if (out.length >= n) break;
  }
  return out.map(rgbToHex);
}
