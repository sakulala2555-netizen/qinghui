'use strict';
/* ---------- 形狀路徑、線條幾何、SVG 路徑記錄器 ---------- */

const SHAPE_NAMES = {
  rect: '矩形', roundrect: '圓角矩形', ellipse: '圓形', triangle: '三角形', rtriangle: '直角三角形', diamond: '菱形',
  pentagon: '五邊形', hexagon: '六邊形', octagon: '八邊形', polygon: '多邊形', star: '星形', star4: '四角星', burst: '爆炸框',
  heart: '愛心', arrow: '箭頭', arrowL: '左箭頭', chevron: 'V 形箭頭', plus: '加號', cross: '叉號', bubble: '對話框',
  bubbleRound: '圓形對話框', cloud: '雲朵', parallelogram: '平行四邊形', trapezoid: '梯形', ring: '圓環', arc: '弧形',
  moon: '月亮', tag: '標籤', banner: '緞帶', badge: '徽章',
};

function regularPts(n, rot = -Math.PI / 2) {
  const p = [];
  for (let i = 0; i < n; i++) { const a = rot + i * 2 * Math.PI / n; p.push([Math.cos(a) * .5, Math.sin(a) * .5]); }
  return p;
}
function starPts(n, inner) {
  const p = [];
  for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? .5 * inner : .5; p.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return p;
}
const FIXED_POLYS = {
  triangle: [[0, -.5], [.5, .5], [-.5, .5]],
  rtriangle: [[-.5, -.5], [.5, .5], [-.5, .5]],
  diamond: [[0, -.5], [.5, 0], [0, .5], [-.5, 0]],
  arrow: [[-.5, -.18], [.1, -.18], [.1, -.5], [.5, 0], [.1, .5], [.1, .18], [-.5, .18]],
  arrowL: [[.5, -.18], [-.1, -.18], [-.1, -.5], [-.5, 0], [-.1, .5], [-.1, .18], [.5, .18]],
  chevron: [[-.5, -.5], [.15, -.5], [.5, 0], [.15, .5], [-.5, .5], [-.15, 0]],
  plus: [[-.17, -.5], [.17, -.5], [.17, -.17], [.5, -.17], [.5, .17], [.17, .17], [.17, .5], [-.17, .5], [-.17, .17], [-.5, .17], [-.5, -.17], [-.17, -.17]],
  parallelogram: [[-.25, -.5], [.5, -.5], [.25, .5], [-.5, .5]],
  trapezoid: [[-.3, -.5], [.3, -.5], [.5, .5], [-.5, .5]],
  tag: [[-.5, -.5], [.25, -.5], [.5, 0], [.25, .5], [-.5, .5]],
  banner: [[-.5, -.5], [.5, -.5], [.38, 0], [.5, .5], [-.5, .5], [-.38, 0]],
  cross: (() => { const t = .16, p = []; const base = [[-t, -.5], [t, -.5], [t, -t], [.5, -t], [.5, t], [t, t], [t, .5], [-t, .5], [-t, t], [-.5, t], [-.5, -t], [-t, -t]]; const a = Math.PI / 4; for (const [x, y] of base) { const r = rotPt(x, y, a); p.push([r.x / 1.2, r.y / 1.2]); } return p; })(),
};

/** 依元素屬性取得形狀路徑（以中心為原點） */
function shapePath(c, kind, w, h, o = {}) {
  const inset = o.inset || 0;
  const W = Math.max(0.1, w - 2 * inset), H = Math.max(0.1, h - 2 * inset);
  const P = (x, y) => [x * W, y * H];
  const poly = pts => pts.forEach(([x, y], i) => i ? c.lineTo(x * W, y * H) : c.moveTo(x * W, y * H));
  if (c.beginPath) c.beginPath();
  switch (kind) {
    case 'rect': case 'roundrect': {
      const r = o.r != null ? o.r : (kind === 'roundrect' ? Math.min(w, h) * 0.18 : 0);
      c.roundRect(-W / 2, -H / 2, W, H, clamp(r - inset, 0, Math.min(W, H) / 2));
      break;
    }
    case 'ellipse': c.ellipse(0, 0, W / 2, H / 2, 0, 0, Math.PI * 2); break;
    case 'heart':
      c.moveTo(...P(0, .5));
      c.bezierCurveTo(...P(-.72, .02), ...P(-.62, -.74), ...P(0, -.3));
      c.bezierCurveTo(...P(.62, -.74), ...P(.72, .02), ...P(0, .5));
      break;
    case 'polygon': poly(regularPts(clamp(o.sides || 6, 3, 30))); break;
    case 'pentagon': poly(regularPts(5)); break;
    case 'hexagon': poly(regularPts(6, 0)); break;
    case 'octagon': poly(regularPts(8, Math.PI / 8)); break;
    case 'star': poly(starPts(clamp(o.points || 5, 3, 30), clamp(o.inner || .45, .05, .95))); break;
    case 'star4': poly(starPts(4, .38)); break;
    case 'burst': poly(starPts(14, .78)); break;
    case 'bubble':
      c.roundRect(-W / 2, -H / 2, W, H * .78, Math.min(W, H) * .1);
      c.moveTo(...P(-.28, .27)); c.lineTo(...P(-.34, .5)); c.lineTo(...P(-.06, .27));
      break;
    case 'bubbleRound':
      c.ellipse(0, -H * .06, W / 2, H * .43, 0, 0, Math.PI * 2);
      c.moveTo(...P(-.2, .28)); c.lineTo(...P(-.36, .5)); c.lineTo(...P(-.02, .34));
      break;
    case 'cloud':
      c.moveTo(...P(-.32, .34));
      c.bezierCurveTo(...P(-.56, .34), ...P(-.56, -.02), ...P(-.36, -.04));
      c.bezierCurveTo(...P(-.4, -.34), ...P(-.04, -.44), ...P(.04, -.22));
      c.bezierCurveTo(...P(.14, -.44), ...P(.46, -.36), ...P(.36, -.06));
      c.bezierCurveTo(...P(.56, -.04), ...P(.56, .34), ...P(.32, .34));
      break;
    case 'ring':
      c.ellipse(0, 0, W / 2, H / 2, 0, 0, Math.PI * 2);
      c.moveTo(W * .3, 0); c.ellipse(0, 0, W * .3, H * .3, 0, 0, Math.PI * 2, true);
      break;
    case 'arc':
      c.ellipse(0, H / 2, W / 2, H, 0, Math.PI, 0);
      c.lineTo(W * .3, H / 2); c.ellipse(0, H / 2, W * .3, H * .6, 0, 0, Math.PI, true);
      break;
    case 'moon':
      c.ellipse(0, 0, W / 2, H / 2, 0, -Math.PI / 2, Math.PI / 2, true);
      c.bezierCurveTo(W * .1, H * .38, W * .1, -H * .38, 0, -H / 2);
      break;
    case 'badge': {
      const n = 24;
      for (let i = 0; i <= n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? .46 : .5; const x = Math.cos(a) * r * W, y = Math.sin(a) * r * H; i ? c.lineTo(x, y) : c.moveTo(x, y); }
      break;
    }
    default: poly(FIXED_POLYS[kind] || FIXED_POLYS.triangle);
  }
  c.closePath();
}
function elShapePath(c, e, inset = 0) {
  shapePath(c, e.kind, e.w, e.h, { r: e.kind === 'rect' || e.kind === 'roundrect' ? (e.kind === 'roundrect' && !e.radius ? null : e.radius) : 0, sides: e.sides, points: e.points, inner: e.inner, inset });
}
/** 形狀內文字可用範圍（相對中心） */
function shapeTextBox(e) {
  const pad = e.label && e.label.pad != null ? e.label.pad : Math.min(e.w, e.h) * 0.08;
  let x = -e.w / 2, y = -e.h / 2, w = e.w, h = e.h;
  if (e.kind === 'ellipse' || e.kind === 'ring' || e.kind === 'bubbleRound') { x *= .72; y *= .72; w *= .72; h *= .72; }
  else if (/triangle|star|burst|heart|polygon|pentagon|hexagon|octagon|diamond/.test(e.kind)) { x *= .6; w *= .6; y = -e.h * .15; h = e.h * .5; }
  else if (e.kind === 'bubble') h *= .78;
  return { x: x + pad, y: y + pad, w: Math.max(4, w - pad * 2), h: Math.max(4, h - pad * 2) };
}
function dashFor(style, sw) {
  if (style === 'dashed') return [sw * 3, sw * 2];
  if (style === 'dotted') return [0.01, sw * 2];
  if (style === 'long') return [sw * 6, sw * 2.5];
  return [];
}

/* ---------- 線條 ---------- */
/** 線條端點（頁面座標），由盒子推得 */
function lineEnds(e) {
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2, a = (e.rot || 0) * D2R;
  const dx = Math.cos(a) * e.w / 2, dy = Math.sin(a) * e.w / 2;
  return { x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy };
}
/** 由端點設定線條盒子 */
function setLineEnds(e, x1, y1, x2, y2) {
  const len = Math.max(1, Math.hypot(x2 - x1, y2 - y1));
  e.w = len; e.h = Math.max(2, e.strokeWidth || 2);
  e.rot = round(((Math.atan2(y2 - y1, x2 - x1) / D2R) % 360 + 360) % 360, 2);
  e.x = (x1 + x2) / 2 - e.w / 2; e.y = (y1 + y2) / 2 - e.h / 2;
}
/** 線條路徑上的點（頁面座標）；曲線回傳控制點 */
function linePathPts(e) {
  const { x1, y1, x2, y2 } = lineEnds(e);
  if (e.lineType === 'elbow') {
    const t = 0.5 + (e.bend || 0);
    const mx = x1 + (x2 - x1) * t;
    return { type: 'elbow', pts: [{ x: x1, y: y1 }, { x: mx, y: y1 }, { x: mx, y: y2 }, { x: x2, y: y2 }] };
  }
  if (e.lineType === 'curved') {
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
    const b = (e.bend == null ? 0.25 : e.bend) * len;
    const cpx = (x1 + x2) / 2 + nx * b * 2, cpy = (y1 + y2) / 2 + ny * b * 2;   // 二次曲線控制點（使曲線中點偏移 b）
    return { type: 'curve', pts: [{ x: x1, y: y1 }, { x: cpx, y: cpy }, { x: x2, y: y2 }] };
  }
  return { type: 'straight', pts: [{ x: x1, y: y1 }, { x: x2, y: y2 }] };
}
/** 線條中點（放標籤、調整彎曲） */
function lineMid(e) {
  const g = linePathPts(e), p = g.pts;
  if (g.type === 'curve') return { x: .25 * p[0].x + .5 * p[1].x + .25 * p[2].x, y: .25 * p[0].y + .5 * p[1].y + .25 * p[2].y };
  if (g.type === 'elbow') return { x: p[1].x, y: (p[1].y + p[2].y) / 2 };
  return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 };
}
/** 取樣成折線（點擊判定、外框） */
function lineSample(e) {
  const g = linePathPts(e), p = g.pts;
  if (g.type !== 'curve') return p;
  const out = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, u = 1 - t;
    out.push({ x: u * u * p[0].x + 2 * u * t * p[1].x + t * t * p[2].x, y: u * u * p[0].y + 2 * u * t * p[1].y + t * t * p[2].y });
  }
  return out;
}
function distToSeg(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - a.x) * dx + (py - a.y) * dy) / l2 : 0; t = clamp(t, 0, 1);
  return Math.hypot(px - a.x - t * dx, py - a.y - t * dy);
}
function hitLine(e, px, py, pad) {
  const s = lineSample(e);
  for (let i = 1; i < s.length; i++) if (distToSeg(px, py, s[i - 1], s[i]) <= pad) return true;
  return false;
}
/** 繪製線條（c 為頁面座標系） */
function drawLine(c, e) {
  const sw = e.strokeWidth || 1, head = Math.max(sw * 3, 8);
  const g = linePathPts(e), p = g.pts.map(q => ({ ...q }));
  const n = p.length;
  // 端點方向
  const dirS = { x: p[1].x - p[0].x, y: p[1].y - p[0].y }, dirE = { x: p[n - 1].x - p[n - 2].x, y: p[n - 1].y - p[n - 2].y };
  const norm = v => { const l = Math.hypot(v.x, v.y) || 1; return { x: v.x / l, y: v.y / l }; };
  const ds = norm(dirS), de = norm(dirE);
  const shorten = cap => cap === 'triangle' || cap === 'arrow' ? head * (cap === 'triangle' ? .85 : .25) : cap === 'circle' || cap === 'square' ? head * .4 : 0;
  const s0 = shorten(e.start), s1 = shorten(e.end);
  p[0].x += ds.x * s0; p[0].y += ds.y * s0;
  p[n - 1].x -= de.x * s1; p[n - 1].y -= de.y * s1;
  c.strokeStyle = paintCssSimple(e.stroke); c.fillStyle = paintCssSimple(e.stroke); c.lineWidth = sw;
  c.lineCap = e.dash === 'dotted' ? 'round' : (e.dash && e.dash !== 'solid' ? 'butt' : 'round');
  c.lineJoin = 'round';
  c.setLineDash(dashFor(e.dash, sw));
  c.beginPath(); c.moveTo(p[0].x, p[0].y);
  if (g.type === 'curve') c.quadraticCurveTo(p[1].x, p[1].y, p[2].x, p[2].y);
  else for (let i = 1; i < n; i++) c.lineTo(p[i].x, p[i].y);
  c.stroke(); c.setLineDash([]);
  const ends = lineEnds(e);
  drawCap(c, e.start, g.pts[0], { x: -ds.x, y: -ds.y }, head, sw);
  drawCap(c, e.end, g.pts[n - 1], de, head, sw);
  if (e.label && specText(e.label).trim()) {
    const m = lineMid(e);
    c.save(); c.translate(m.x, m.y);
    const L = layoutSpec(e.label, 10000);
    const lw = Math.max(...L.lines.map(l => l.w), 1), lh = L.height;
    const pad = e.label.fontSize * 0.35;
    c.fillStyle = e.label.bgColor || '#ffffff';
    c.beginPath(); c.roundRect(-lw / 2 - pad, -lh / 2 - pad * .5, lw + pad * 2, lh + pad, pad * .6); c.fill();
    drawTextSpec(c, e.label, { x: -lw / 2, y: -lh / 2, w: lw, h: lh }, 1, { layout: L });
    c.restore();
  }
  void ends;
}
function drawCap(c, cap, tip, d, head, sw) {
  if (!cap || cap === 'none') return;
  const nx = -d.y, ny = d.x;
  c.save(); c.setLineDash([]);
  if (cap === 'arrow') {
    c.beginPath();
    c.moveTo(tip.x - d.x * head + nx * head * .6, tip.y - d.y * head + ny * head * .6);
    c.lineTo(tip.x, tip.y);
    c.lineTo(tip.x - d.x * head - nx * head * .6, tip.y - d.y * head - ny * head * .6);
    c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
  } else if (cap === 'triangle') {
    c.beginPath();
    c.moveTo(tip.x, tip.y);
    c.lineTo(tip.x - d.x * head + nx * head * .6, tip.y - d.y * head + ny * head * .6);
    c.lineTo(tip.x - d.x * head - nx * head * .6, tip.y - d.y * head - ny * head * .6);
    c.closePath(); c.fill();
  } else if (cap === 'circle') {
    c.beginPath(); c.arc(tip.x - d.x * head * .4, tip.y - d.y * head * .4, head * .45, 0, Math.PI * 2); c.fill();
  } else if (cap === 'square') {
    const cx = tip.x - d.x * head * .4, cy = tip.y - d.y * head * .4, s = head * .42;
    c.beginPath();
    c.moveTo(cx + (d.x + nx) * s, cy + (d.y + ny) * s); c.lineTo(cx + (d.x - nx) * s, cy + (d.y - ny) * s);
    c.lineTo(cx + (-d.x - nx) * s, cy + (-d.y - ny) * s); c.lineTo(cx + (-d.x + nx) * s, cy + (-d.y + ny) * s);
    c.closePath(); c.fill();
  } else if (cap === 'bar') {
    c.beginPath(); c.moveTo(tip.x + nx * head * .6, tip.y + ny * head * .6); c.lineTo(tip.x - nx * head * .6, tip.y - ny * head * .6);
    c.lineCap = 'butt'; c.stroke();
  }
  c.restore(); void sw;
}
const paintCssSimple = p => typeof p === 'string' ? p : (p ? paintFirstColor(p) : '#000');

/* ---------- SVG 路徑記錄器（向量輸出用） ---------- */
class PathRec {
  constructor() { this.d = []; this.m = [[1, 0, 0, 1, 0, 0]]; this.cx = 0; this.cy = 0; }
  get T() { return this.m[this.m.length - 1]; }
  tp(x, y) { const t = this.T; return [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]]; }
  f(v) { return Math.round(v * 100) / 100; }
  pt(x, y) { const [a, b] = this.tp(x, y); return this.f(a) + ' ' + this.f(b); }
  beginPath() { this.d = []; }
  closePath() { this.d.push('Z'); }
  moveTo(x, y) { this.d.push('M' + this.pt(x, y)); this.cx = x; this.cy = y; this.sx = x; this.sy = y; }
  lineTo(x, y) { this.d.push((this.d.length ? 'L' : 'M') + this.pt(x, y)); this.cx = x; this.cy = y; }
  bezierCurveTo(a, b, c, d, x, y) { this.d.push('C' + this.pt(a, b) + ' ' + this.pt(c, d) + ' ' + this.pt(x, y)); this.cx = x; this.cy = y; }
  quadraticCurveTo(a, b, x, y) { this.d.push('Q' + this.pt(a, b) + ' ' + this.pt(x, y)); this.cx = x; this.cy = y; }
  ellipse(x, y, rx, ry, rot, a0, a1, ccw) {
    let span = a1 - a0;
    if (ccw) { if (span > 0) span -= Math.PI * 2; if (span === 0) span = -Math.PI * 2; } else { if (span < 0) span += Math.PI * 2; }
    if (Math.abs(a1 - a0) >= Math.PI * 2) span = ccw ? -Math.PI * 2 : Math.PI * 2;
    const n = Math.max(8, Math.ceil(Math.abs(span) / (Math.PI / 24)));
    for (let i = 0; i <= n; i++) {
      const a = a0 + span * i / n;
      const px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry;
      if (i === 0) { if (this.d.length && this.d[this.d.length - 1] !== 'Z') this.lineTo(px, py); else this.moveTo(px, py); }
      else this.lineTo(px, py);
    }
  }
  arc(x, y, r, a0, a1, ccw) { this.ellipse(x, y, r, r, 0, a0, a1, ccw); }
  rect(x, y, w, h) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); }
  roundRect(x, y, w, h, r) {
    r = Math.min(Array.isArray(r) ? r[0] : (r || 0), w / 2, h / 2);
    if (!r) { this.rect(x, y, w, h); return; }
    this.moveTo(x + r, y); this.lineTo(x + w - r, y); this.ellipse(x + w - r, y + r, r, r, 0, -Math.PI / 2, 0);
    this.lineTo(x + w, y + h - r); this.ellipse(x + w - r, y + h - r, r, r, 0, 0, Math.PI / 2);
    this.lineTo(x + r, y + h); this.ellipse(x + r, y + h - r, r, r, 0, Math.PI / 2, Math.PI);
    this.lineTo(x, y + r); this.ellipse(x + r, y + r, r, r, 0, Math.PI, Math.PI * 1.5); this.closePath();
  }
  save() { this.m.push(this.T.slice()); }
  restore() { if (this.m.length > 1) this.m.pop(); }
  transform(a, b, c, d, e, f) { const t = this.T; this.m[this.m.length - 1] = [t[0] * a + t[2] * b, t[1] * a + t[3] * b, t[0] * c + t[2] * d, t[1] * c + t[3] * d, t[0] * e + t[2] * f + t[4], t[1] * e + t[3] * f + t[5]]; }
  translate(x, y) { this.transform(1, 0, 0, 1, x, y); }
  rotate(a) { const c = Math.cos(a), s = Math.sin(a); this.transform(c, s, -s, c, 0, 0); }
  scale(x, y) { this.transform(x, 0, 0, y, 0, 0); }
  toString() { return this.d.join(''); }
}
