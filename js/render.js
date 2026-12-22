'use strict';
/* ---------- 繪製：元素、頁面、尺規、參考線、選取框 ---------- */

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
let VW = 0, VH = 0, DPR = 1, needsRender = false;
const ACCENT = '#3d6bf5';
const GUIDE = '#ff3d9a';
const USER_GUIDE = '#12b5a6';
const RULER = 20;

function requestRender() {
  if (needsRender) return;
  needsRender = true;
  requestAnimationFrame(() => { needsRender = false; draw(); });
}
function resizeCanvas() {
  const r = $('#viewport').getBoundingClientRect();
  DPR = window.devicePixelRatio || 1;
  if (VW && VH && S.doc) { S.panX += (r.width - VW) / 2; S.panY += (r.height - VH) / 2; }
  VW = r.width; VH = r.height;
  cv.width = Math.max(1, Math.round(VW * DPR));
  cv.height = Math.max(1, Math.round(VH * DPR));
  cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
  requestRender();
}

/* ---------- 安全區（可在介面修改，存在 localStorage） ---------- */
const DEFAULT_SAFE_ZONES = {
  shopee: { n: '蝦皮主圖', rects: [{ x: 0, y: .86, w: 1, h: .14, label: '活動框／價格標籤' }, { x: 0, y: 0, w: .2, h: .14, label: '商城標章' }] },
  momo: { n: 'momo 主圖', rects: [{ x: 0, y: 0, w: .22, h: .16, label: '標籤區' }, { x: 0, y: .88, w: 1, h: .12, label: '活動框' }] },
  coupang: { n: '酷澎主圖', rects: [{ x: 0, y: 0, w: .22, h: .14, label: '標章' }, { x: .7, y: .86, w: .3, h: .14, label: '火箭配送標示' }] },
  igstory: { n: 'IG 限時動態', rects: [{ x: 0, y: 0, w: 1, h: .13, label: '帳號列' }, { x: 0, y: .82, w: 1, h: .18, label: '回覆列' }] },
  reels: { n: 'Reels / 短影音', rects: [{ x: 0, y: .7, w: 1, h: .3, label: '說明文字' }, { x: .84, y: .4, w: .16, h: .3, label: '按鈕' }] },
  youtube: { n: 'YouTube 縮圖', rects: [{ x: .78, y: .84, w: .2, h: .12, label: '影片長度' }] },
};
function safeZones() {
  try { return Object.assign({}, DEFAULT_SAFE_ZONES, JSON.parse(localStorage.getItem('qh-safezones') || '{}')); } catch (e) { return DEFAULT_SAFE_ZONES; }
}

/* ---------- 單一元素 ---------- */
function applyFlip(c, e) { if (e.flipX || e.flipY) c.scale(e.flipX ? -1 : 1, e.flipY ? -1 : 1); }
function drawEl(c, e, scale, opts = {}) {
  if (e.hidden || opts.skipId === e.id) return;
  c.save();
  c.globalAlpha *= e.opacity == null ? 1 : e.opacity;
  if (e.type === 'line') {
    if (e.shadow) shadowOnly(c, () => drawLine(c, e), e.shadow.color, e.shadow.blur, e.shadow.x, e.shadow.y);
    drawLine(c, e);
    c.restore(); return;
  }
  c.translate(e.x + e.w / 2, e.y + e.h / 2);
  if (e.rot) c.rotate(e.rot * D2R);
  if (e.type === 'image') drawImageEl(c, e, scale, opts);
  else if (e.type === 'text') drawTextEl(c, e, scale);
  else {
    const body = () => drawBody(c, e, scale, opts);
    if (e.shadow) shadowOnly(c, body, e.shadow.color, e.shadow.blur, e.shadow.x, e.shadow.y);
    body();
  }
  c.restore();
}
function drawBody(c, e, scale, opts) {
  switch (e.type) {
    case 'shape': {
      c.save(); applyFlip(c, e);
      elShapePath(c, e, 0);
      if (e.fill) { c.fillStyle = makePaint(c, e.fill, -e.w / 2, -e.h / 2, e.w, e.h); c.fill(e.kind === 'ring' || e.kind === 'arc' ? 'evenodd' : 'nonzero'); }
      const sw = e.strokeWidth || 0;
      if (sw > 0 && e.stroke) {
        const inner = ['rect', 'roundrect', 'ellipse'].includes(e.kind);
        elShapePath(c, e, inner ? sw / 2 : 0);
        c.strokeStyle = paintCssSimple(e.stroke); c.lineWidth = sw; c.lineJoin = 'round';
        c.setLineDash(dashFor(e.dash, sw)); c.lineCap = e.dash === 'dotted' ? 'round' : 'butt';
        c.stroke(); c.setLineDash([]);
      }
      c.restore();
      if (e.label && specText(e.label) && opts.skipLabel !== e.id) drawTextSpec(c, e.label, shapeTextBox(e), scale);
      break;
    }
    case 'table': drawTable(c, e, scale); break;
    case 'grid': c.save(); applyFlip(c, e); drawGrid(c, e); c.restore(); break;
    case 'draw': c.save(); applyFlip(c, e); drawDraw(c, e); c.restore(); break;
    case 'svg': c.save(); applyFlip(c, e); drawSvgEl(c, e); c.restore(); break;
    case 'qr': drawQr(c, e); break;
    case 'barcode': drawBarcode(c, e); break;
  }
}

/* ---------- 圖片 ---------- */
const maskPathCache = new Map();
function imageClip(c, e) {
  const m = e.mask;
  if (m && typeof m === 'object' && m.d) {
    let p = maskPathCache.get(m.d);
    if (!p) { p = new Path2D(m.d); maskPathCache.set(m.d, p); }
    const vb = m.vb || [0, 0, 100, 100];
    const P = new Path2D();
    P.addPath(p, new DOMMatrix().translate(-e.w / 2, -e.h / 2).scale(e.w / vb[2], e.h / vb[3]).translate(-vb[0], -vb[1]));
    return P;
  }
  const P = new Path2D();
  if (m && typeof m === 'string') shapePath(P, m, e.w, e.h, { r: m === 'roundrect' ? Math.min(e.w, e.h) * .18 : 0, points: 5, inner: .45, sides: 6 });
  else P.roundRect(-e.w / 2, -e.h / 2, e.w, e.h, clamp(e.radius || 0, 0, Math.min(e.w, e.h) / 2));
  return P;
}
function drawImageContent(c, e, src, img) {
  const cr = e.crop || { x: 0, y: 0, w: 1, h: 1 };
  const k = (src.width || src.naturalWidth) / img.naturalWidth;
  const iw = img.naturalWidth * k, ih = img.naturalHeight * k;
  c.save();
  applyFlip(c, e);
  if (e.cropRot) {
    const a = e.cropRot * D2R, ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a));
    const f = Math.max((e.w * ca + e.h * sa) / e.w, (e.w * sa + e.h * ca) / e.h);
    c.rotate(a); c.scale(f, f);
  }
  c.drawImage(src, cr.x * iw, cr.y * ih, cr.w * iw, cr.h * ih, -e.w / 2, -e.h / 2, e.w, e.h);
  c.restore();
}
function drawImageEl(c, e, scale, opts) {
  const img = e.asset ? ensureImage(e.asset) : null;
  const ready = img && img.complete && img.naturalWidth;
  const src = ready ? imageSource(e, opts.quality) : null;
  const clip = imageClip(c, e);
  const silhouette = () => { c.save(); c.clip(clip); if (src) drawImageContent(c, e, src, img); else { c.fillStyle = '#000'; c.fill(clip); } c.restore(); };
  const ef = e.effect, m = Math.min(e.w, e.h);
  if (ef && src) {
    const sz = (ef.size == null ? 50 : ef.size) / 100;
    if (ef.type === 'drop') {
      const a = (ef.angle == null ? 45 : ef.angle) * D2R, d = (ef.dist == null ? 30 : ef.dist) / 100 * m * .15;
      shadowOnly(c, silhouette, withAlpha(ef.color || '#000000', ef.alpha == null ? .45 : ef.alpha), (ef.blur == null ? 30 : ef.blur) / 100 * m * .12, Math.cos(a) * d, Math.sin(a) * d);
    } else if (ef.type === 'glow') {
      const col = withAlpha(ef.color || '#ffffff', ef.alpha == null ? .9 : ef.alpha);
      shadowOnly(c, silhouette, col, sz * m * .15 + 2, 0, 0);
      shadowOnly(c, silhouette, col, sz * m * .05 + 1, 0, 0);
    } else if (ef.type === 'outline') {
      const t = sz * m * .05 + 1, col = ef.color || '#ffffff';
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; shadowOnly(c, silhouette, col, 0, Math.cos(a) * t, Math.sin(a) * t); }
    } else if (ef.type === 'curved') {
      shadowOnly(c, () => { c.beginPath(); c.ellipse(0, e.h / 2 - e.h * .02, e.w * .46, e.h * .035 * (sz * 2 + .2), 0, 0, Math.PI * 2); c.fillStyle = '#000'; c.fill(); }, 'rgba(0,0,0,.55)', m * .04, 0, e.h * .01);
    } else if (ef.type === 'pagecurl') {
      for (const sx of [-1, 1]) shadowOnly(c, () => { c.save(); c.translate(sx * e.w * .3, e.h / 2 - e.h * .03); c.rotate(sx * -0.06); c.beginPath(); c.ellipse(0, 0, e.w * .2, e.h * .03 * (sz * 2 + .2), 0, 0, Math.PI * 2); c.fillStyle = '#000'; c.fill(); c.restore(); }, 'rgba(0,0,0,.5)', m * .035, 0, e.h * .015);
    }
  }
  c.save();
  c.clip(clip);
  if (src) drawImageContent(c, e, src, img);
  else { c.fillStyle = '#e3e5eb'; c.fill(clip); placeholderIcon(c, { x: -e.w / 2, y: -e.h / 2, w: e.w, h: e.h }); }
  if (e.border && e.border.width > 0) {
    c.strokeStyle = paintCssSimple(e.border.color || '#000'); c.lineWidth = e.border.width * 2;
    c.setLineDash(dashFor(e.border.dash, e.border.width)); c.stroke(clip); c.setLineDash([]);
  }
  c.restore();
}

function paintBg(c, bg, w, hh) {
  bg = normPaint(bg);
  if (isPaintObj(bg) && bg.type === 'image') {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, hh);
    const img = ensureImage(bg.asset);
    if (img && img.naturalWidth) { c.save(); c.globalAlpha *= bg.alpha == null ? 1 : bg.alpha; coverDraw(c, img, { x: 0, y: 0, w, h: hh }, bg.ox, bg.oy, bg.z); c.restore(); }
    return;
  }
  c.fillStyle = makePaint(c, bg || '#ffffff', 0, 0, w, hh);
  c.fillRect(0, 0, w, hh);
}
function renderPage(c, pi, scale, opts = {}) {
  const page = S.doc.pages[pi];
  if (!opts.transparent) paintBg(c, page.bg, page.w, page.h);
  for (const e of page.els) drawEl(c, e, scale, opts);
}

/* ---------- 主畫面 ---------- */
const w2s = (x, y, pi = S.page) => { const o = pageOrigin(pi); return { x: S.panX + (o.x + x) * S.zoom, y: S.panY + (o.y + y) * S.zoom }; };
const UI_FONT = '"Segoe UI", "Microsoft JhengHei", sans-serif';

function draw() {
  if (!S.doc || S.view === 'grid') return;
  const c = ctx, z = S.zoom;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = '#ebecf0'; c.fillRect(0, 0, VW, VH);
  const multi = S.doc.pages.length > 1;
  S.doc.pages.forEach((pg, i) => {
    const o = pageOrigin(i), sx = S.panX + o.x * z, sy = S.panY + o.y * z, W = pg.w, H = pg.h;
    if (sy > VH + 40 || sy + H * z < -40 || sx > VW + 40 || sx + W * z < -40) return;
    // 標題
    c.font = '600 13px ' + UI_FONT; c.textBaseline = 'bottom'; c.textAlign = 'left';
    c.fillStyle = i === S.page ? '#2f2f3b' : '#8a8c99';
    let label = `第 ${i + 1} 頁${pg.title ? ' – ' + pg.title : ''}`;
    if (pg.hidden) label += '  （已隱藏）';
    if (pg.locked) label += '  🔒';
    c.fillText(label, sx, sy - 10);
    c.save();
    c.shadowColor = 'rgba(30,30,60,.14)'; c.shadowBlur = 14; c.shadowOffsetY = 2;
    c.fillStyle = '#fff'; c.fillRect(sx, sy, W * z, H * z);
    c.restore();
    c.save();
    c.beginPath(); c.rect(sx, sy, W * z, H * z); c.clip();
    c.translate(sx, sy); c.scale(z, z);
    if (pg.hidden) c.globalAlpha = .45;
    renderPage(c, i, z * DPR, { skipId: S.editingText && !S.editingSub ? S.editingText : null, skipLabel: S.editingSub === 'label' ? S.editingText : null });
    c.restore();
    if (i === S.page && multi) {
      c.strokeStyle = 'rgba(61,107,245,.35)'; c.lineWidth = 2;
      c.strokeRect(sx - 1, sy - 1, W * z + 2, H * z + 2);
    }
    if (i === S.page) drawPageAids(i);
  });
  drawOverlay();
  if (S.rulers) drawRulers();
  if (S.editingText) positionEditor();
  positionFloatbar();
}

/** 邊界、出血、安全區、使用者參考線 */
function drawPageAids(pi) {
  const c = ctx, pg = S.doc.pages[pi], z = S.zoom, o = w2s(0, 0, pi), W = pg.w * z, H = pg.h * z;
  c.save();
  if (S.showMargins) {
    const m = Math.round(Math.min(pg.w, pg.h) * .05) * z;
    c.strokeStyle = 'rgba(61,107,245,.8)'; c.setLineDash([6, 4]); c.lineWidth = 1;
    c.strokeRect(o.x + m + .5, o.y + m + .5, W - m * 2, H - m * 2);
  }
  if (S.showBleed) {
    const b = 3 / 25.4 * (pg.dpi && pg.unit !== 'px' ? pg.dpi : 300) * z * (pg.unit !== 'px' ? 1 : 96 / 300);
    c.strokeStyle = 'rgba(230,40,90,.85)'; c.setLineDash([3, 3]); c.lineWidth = 1;
    c.strokeRect(o.x + b + .5, o.y + b + .5, W - b * 2, H - b * 2);
    c.setLineDash([]);
    c.font = '11px ' + UI_FONT; c.fillStyle = 'rgba(230,40,90,.9)'; c.textBaseline = 'top'; c.textAlign = 'left';
    c.fillText('出血線（裁切）', o.x + b + 4, o.y + b + 3);
  }
  if (S.safeZone) {
    const zdef = safeZones()[S.safeZone];
    if (zdef) for (const R of zdef.rects) {
      const x = o.x + R.x * W, y = o.y + R.y * H, w = R.w * W, hh = R.h * H;
      c.fillStyle = 'rgba(255,60,90,.16)'; c.fillRect(x, y, w, hh);
      c.strokeStyle = 'rgba(255,60,90,.8)'; c.setLineDash([4, 3]); c.strokeRect(x + .5, y + .5, w, hh); c.setLineDash([]);
      c.font = '600 11px ' + UI_FONT; c.fillStyle = 'rgba(200,20,60,.95)'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(R.label || '', x + w / 2, y + hh / 2);
    }
  }
  const g = pg.guides || { x: [], y: [] };
  c.strokeStyle = USER_GUIDE; c.lineWidth = 1; c.setLineDash([]);
  for (const gx of g.x) { const X = Math.round(o.x + gx * z) + .5; c.beginPath(); c.moveTo(X, Math.max(0, o.y - 2000)); c.lineTo(X, o.y + H + 2000); c.stroke(); }
  for (const gy of g.y) { const Y = Math.round(o.y + gy * z) + .5; c.beginPath(); c.moveTo(Math.max(0, o.x - 2000), Y); c.lineTo(o.x + W + 2000, Y); c.stroke(); }
  c.restore();
}

function drawRulers() {
  const c = ctx, pg = cur(), z = S.zoom, o = w2s(0, 0);
  const unit = pg.unit || 'px', dpi = pg.dpi || 96;
  const perUnit = unit === 'px' ? 1 : unitToPx(1, unit, dpi);
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
  let step = steps.find(s => s * perUnit * z >= 50) || 5000;
  c.save();
  c.fillStyle = '#f7f7fa'; c.fillRect(0, 0, VW, RULER); c.fillRect(0, 0, RULER, VH);
  c.strokeStyle = '#c9cad3'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(0, RULER + .5); c.lineTo(VW, RULER + .5); c.moveTo(RULER + .5, 0); c.lineTo(RULER + .5, VH); c.stroke();
  // 選取範圍
  const els = selEls();
  if (els.length) {
    const b = unionBox(els), a = w2s(b.x, b.y), d = w2s(b.x + b.w, b.y + b.h);
    c.fillStyle = 'rgba(61,107,245,.22)';
    c.fillRect(a.x, 0, d.x - a.x, RULER); c.fillRect(0, a.y, RULER, d.y - a.y);
  }
  c.fillStyle = '#6b6d7a'; c.font = '10px ' + UI_FONT; c.strokeStyle = '#9fa1ad';
  const fmt = v => (Math.round(v * 100) / 100).toString();
  // 上方
  const vx0 = (RULER - o.x) / z / perUnit, vx1 = (VW - o.x) / z / perUnit;
  c.textBaseline = 'top'; c.textAlign = 'left';
  for (let v = Math.floor(vx0 / step) * step; v <= vx1; v += step) {
    const X = Math.round(o.x + v * perUnit * z) + .5;
    c.beginPath(); c.moveTo(X, RULER - 8); c.lineTo(X, RULER); c.stroke();
    c.fillText(fmt(v), X + 2, 2);
    for (let k = 1; k < 5; k++) { const x2 = Math.round(o.x + (v + step * k / 5) * perUnit * z) + .5; c.beginPath(); c.moveTo(x2, RULER - 4); c.lineTo(x2, RULER); c.stroke(); }
  }
  // 左側
  const vy0 = (RULER - o.y) / z / perUnit, vy1 = (VH - o.y) / z / perUnit;
  for (let v = Math.floor(vy0 / step) * step; v <= vy1; v += step) {
    const Y = Math.round(o.y + v * perUnit * z) + .5;
    c.beginPath(); c.moveTo(RULER - 8, Y); c.lineTo(RULER, Y); c.stroke();
    c.save(); c.translate(2, Y + 2); c.rotate(Math.PI / 2); c.textBaseline = 'bottom'; c.fillText(fmt(v), 0, 0); c.restore();
    for (let k = 1; k < 5; k++) { const y2 = Math.round(o.y + (v + step * k / 5) * perUnit * z) + .5; c.beginPath(); c.moveTo(RULER - 4, y2); c.lineTo(RULER, y2); c.stroke(); }
  }
  c.fillStyle = '#f7f7fa'; c.fillRect(0, 0, RULER, RULER);
  c.fillStyle = '#9fa1ad'; c.font = '9px ' + UI_FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(unit, RULER / 2, RULER / 2);
  c.restore();
}

function strokePoly(pts, color, lw, dash, close = true) {
  const c = ctx;
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); if (close) c.closePath();
  c.strokeStyle = color; c.lineWidth = lw; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]);
}

const DIRS = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] };
function handleSet(e) {
  if (e.type === 'text') return e.vertical ? ['nw', 'ne', 'se', 'sw', 'n', 's', 'rot'] : (e.curve && Math.abs(e.curve) >= 1 ? ['nw', 'ne', 'se', 'sw', 'rot'] : ['nw', 'ne', 'se', 'sw', 'w', 'e', 'rot']);
  if (e.type === 'table') return ['nw', 'ne', 'se', 'sw', 'w', 'e', 'rot'];
  if (e.type === 'qr') return ['nw', 'ne', 'se', 'sw', 'rot'];
  return ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w', 'rot'];
}
/** 目前選取的控制點（螢幕座標） */
function getHandles() {
  const els = selEls();
  if (!els.length || S.editingText || S.cropping || S.tableEdit || S.tool || els.some(isPosLocked)) return [];
  if (els.length === 1 && els[0].type === 'line') {
    const e = els[0], L = lineEnds(e), out = [];
    const a = w2s(L.x1, L.y1), b = w2s(L.x2, L.y2);
    out.push({ id: 'p1', x: a.x, y: a.y, kind: 'end' }, { id: 'p2', x: b.x, y: b.y, kind: 'end' });
    if (e.lineType === 'curved' || e.lineType === 'elbow') { const m = lineMid(e), s = w2s(m.x, m.y); out.push({ id: 'mid', x: s.x, y: s.y, kind: 'mid' }); }
    return out;
  }
  let cx, cy, w, hh, rot, ids;
  if (els.length === 1) {
    const e = els[0];
    cx = e.x + e.w / 2; cy = e.y + e.h / 2; w = e.w; hh = e.h; rot = (e.rot || 0) * D2R; ids = handleSet(e);
  } else {
    const b = unionBox(els);
    cx = b.x + b.w / 2; cy = b.y + b.h / 2; w = b.w; hh = b.h; rot = 0; ids = ['nw', 'ne', 'se', 'sw', 'rot'];
  }
  const sw = w * S.zoom, sh = hh * S.zoom, out = [];
  for (const id of ids) {
    let lx, ly;
    if (id === 'rot') { lx = 0; ly = hh / 2 + 30 / S.zoom; }
    else {
      const [dx, dy] = DIRS[id];
      if (dy === 0 && dx !== 0 && sh < 34 && els[0].type !== 'text') continue;
      if (dx === 0 && sw < 34) continue;
      lx = dx * w / 2; ly = dy * hh / 2;
    }
    const p = rotPt(lx, ly, rot);
    const s = w2s(cx + p.x, cy + p.y);
    out.push({ id, x: s.x, y: s.y, rot, kind: id === 'rot' ? 'rot' : (DIRS[id][0] && DIRS[id][1] ? 'corner' : 'side') });
  }
  return out;
}

function drawHandle(hd) {
  const c = ctx;
  c.save();
  c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 4; c.shadowOffsetY = 1;
  c.fillStyle = '#fff'; c.strokeStyle = '#d4d4dc'; c.lineWidth = 1;
  if (hd.kind === 'corner' || hd.kind === 'end') {
    c.beginPath(); c.arc(hd.x, hd.y, hd.kind === 'end' ? 7.5 : 6.5, 0, Math.PI * 2); c.fill(); noShadow(c); c.stroke();
  } else if (hd.kind === 'mid') {
    c.beginPath(); c.arc(hd.x, hd.y, 6, 0, Math.PI * 2); c.fillStyle = ACCENT; c.fill(); noShadow(c); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
  } else if (hd.kind === 'side') {
    c.translate(hd.x, hd.y); c.rotate(hd.rot);
    const vertical = DIRS[hd.id][0] !== 0;
    c.beginPath();
    if (vertical) c.roundRect(-3.5, -10, 7, 20, 3.5); else c.roundRect(-10, -3.5, 20, 7, 3.5);
    c.fill(); noShadow(c); c.stroke();
  } else {
    c.beginPath(); c.arc(hd.x, hd.y, 12, 0, Math.PI * 2); c.fill(); noShadow(c); c.stroke();
    c.strokeStyle = '#3b3b48'; c.lineWidth = 1.6; c.lineCap = 'round';
    c.beginPath(); c.arc(hd.x, hd.y, 5.2, -Math.PI * 0.15, Math.PI * 1.45); c.stroke();
    const a = -Math.PI * 0.15, ex = hd.x + Math.cos(a) * 5.2, ey = hd.y + Math.sin(a) * 5.2;
    c.beginPath(); c.moveTo(ex - 3.2, ey - 0.6); c.lineTo(ex + 0.4, ey + 0.2); c.lineTo(ex + 0.8, ey - 3.6); c.stroke();
  }
  c.restore();
}
function outlineEl(e, color, lw, dash) {
  if (e.type === 'line') { strokePoly(lineSample(e).map(p => w2s(p.x, p.y)), color, lw, dash, false); return; }
  strokePoly(elCorners(e).map(p => w2s(p.x, p.y)), color, lw, dash);
}

function drawOverlay() {
  const c = ctx;
  if (S.cropping) drawCropOverlay();
  const dragging = typeof drag !== 'undefined' && drag;
  if (S.hover && !S.sel.includes(S.hover) && !dragging) {
    const e = getEl(S.hover);
    if (e && !e.hidden) outlineEl(e, ACCENT, 1.5);
  }
  if (S.enteredGroup) {
    const mem = cur().els.filter(e => e.group === S.enteredGroup);
    if (mem.length) { const b = unionBox(mem); strokePoly([w2s(b.x, b.y), w2s(b.x + b.w, b.y), w2s(b.x + b.w, b.y + b.h), w2s(b.x, b.y + b.h)], ACCENT, 1, [3, 3]); }
  }
  const els = selEls();
  const moving = dragging && drag.mode === 'move' && drag.moved;
  els.forEach(e => outlineEl(e, ACCENT, els.length > 1 ? 1 : 2));
  if (els.length > 1 && !moving) {
    const b = unionBox(els);
    strokePoly([w2s(b.x, b.y), w2s(b.x + b.w, b.y), w2s(b.x + b.w, b.y + b.h), w2s(b.x, b.y + b.h)], ACCENT, 1.5, [5, 4]);
  }
  if (els.length && els.some(isPosLocked) && !S.tableEdit) {
    const b = unionBox(els), p = w2s(b.x + b.w, b.y);
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect(p.x - 12, p.y - 30, 24, 22, 6); c.fill();
    c.font = '13px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(els.some(e => e.locked === true) || cur().locked ? '🔒' : '📌', p.x, p.y - 19);
  }
  if (S.tableEdit) drawTableEditOverlay();
  if (S.gridEdit) {
    const e = getEl(S.gridEdit.id);
    if (e) { const R = gridCellRects(e)[S.gridEdit.i]; if (R) strokeLocalRect(e, R, ACCENT, 2); }
  }
  if (!moving) getHandles().forEach(drawHandle);

  // 對齊線
  if (S.guides.length) {
    c.strokeStyle = GUIDE; c.lineWidth = 1;
    for (const g of S.guides) {
      c.beginPath();
      if (g.x != null) { const a = w2s(g.x, g.y1 ?? 0), b = w2s(g.x, g.y2 ?? pageH()); c.moveTo(Math.round(a.x) + .5, a.y); c.lineTo(Math.round(b.x) + .5, b.y); }
      else { const a = w2s(g.x1 ?? 0, g.y), b = w2s(g.x2 ?? pageW(), g.y); c.moveTo(a.x, Math.round(a.y) + .5); c.lineTo(b.x, Math.round(b.y) + .5); }
      c.stroke();
    }
  }
  // 等距提示
  if (S.spacing && S.spacing.length) {
    c.strokeStyle = GUIDE; c.fillStyle = GUIDE; c.lineWidth = 1;
    c.font = '600 11px ' + UI_FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const sp of S.spacing) {
      const a = w2s(sp.x1, sp.y1), b = w2s(sp.x2, sp.y2);
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      const hor = Math.abs(b.x - a.x) > Math.abs(b.y - a.y);
      c.beginPath();
      if (hor) { c.moveTo(a.x, a.y - 4); c.lineTo(a.x, a.y + 4); c.moveTo(b.x, b.y - 4); c.lineTo(b.x, b.y + 4); }
      else { c.moveTo(a.x - 4, a.y); c.lineTo(a.x + 4, a.y); c.moveTo(b.x - 4, b.y); c.lineTo(b.x + 4, b.y); }
      c.stroke();
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, t = String(Math.round(sp.d));
      const tw = c.measureText(t).width + 8;
      c.fillStyle = GUIDE; c.beginPath(); c.roundRect(mx - tw / 2, my - 8, tw, 16, 4); c.fill();
      c.fillStyle = '#fff'; c.fillText(t, mx, my + .5); c.fillStyle = GUIDE;
    }
  }
  // 手繪中
  if (S.drawing) {
    const d = S.drawing, o = w2s(0, 0);
    c.save(); c.translate(o.x, o.y); c.scale(S.zoom, S.zoom);
    c.strokeStyle = d.color; c.lineWidth = d.width; c.lineCap = 'round'; c.lineJoin = 'round';
    if (d.mode === 'highlighter') c.globalAlpha = .45;
    if (d.mode === 'eraser') { c.strokeStyle = 'rgba(120,120,140,.5)'; }
    c.beginPath(); d.pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke();
    c.restore();
  }
  // 框選
  if (S.marquee) {
    const m = S.marquee;
    c.fillStyle = 'rgba(61,107,245,.08)'; c.strokeStyle = ACCENT; c.lineWidth = 1;
    c.fillRect(m.x, m.y, m.w, m.h); c.strokeRect(m.x + .5, m.y + .5, m.w, m.h);
  }
  // 拖出中的參考線
  if (S.guideDrag) {
    const g = S.guideDrag; c.strokeStyle = USER_GUIDE; c.setLineDash([4, 3]); c.beginPath();
    if (g.axis === 'x') { c.moveTo(g.s + .5, 0); c.lineTo(g.s + .5, VH); } else { c.moveTo(0, g.s + .5); c.lineTo(VW, g.s + .5); }
    c.stroke(); c.setLineDash([]);
  }
  // 提示
  if (S.tip) {
    c.font = '600 12px ' + UI_FONT;
    const tw = c.measureText(S.tip.text).width + 16;
    c.fillStyle = 'rgba(20,20,30,.88)';
    c.beginPath(); c.roundRect(S.tip.x - tw / 2, S.tip.y, tw, 24, 12); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(S.tip.text, S.tip.x, S.tip.y + 12.5);
  }
}
/** 元素內的矩形（相對中心）畫成螢幕框 */
function strokeLocalRect(e, R, color, lw, fill) {
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2, a = (e.rot || 0) * D2R;
  const pts = [[R.x, R.y], [R.x + R.w, R.y], [R.x + R.w, R.y + R.h], [R.x, R.y + R.h]].map(([x, y]) => { const p = rotPt(x, y, a); return w2s(cx + p.x, cy + p.y); });
  if (fill) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
  strokePoly(pts, color, lw);
}
function drawTableEditOverlay() {
  const te = S.tableEdit, e = getEl(te.id); if (!e) return;
  const g = tableGeom(e);
  const r1 = Math.min(te.r, te.r2 ?? te.r), r2 = Math.max(te.r, te.r2 ?? te.r), c1 = Math.min(te.c, te.c2 ?? te.c), c2 = Math.max(te.c, te.c2 ?? te.c);
  const R = { x: g.xs[c1] - e.w / 2, y: g.ys[r1] - e.h / 2, w: g.xs[c2 + 1] - g.xs[c1], h: g.ys[r2 + 1] - g.ys[r1] };
  const cell = e.cells[r1][c1];
  if (r1 === r2 && c1 === c2 && (cell.rs > 1 || cell.cs > 1)) { const cr = cellRect(e, g, r1, c1); R.w = cr.w; R.h = cr.h; }
  strokeLocalRect(e, { x: -e.w / 2, y: -e.h / 2, w: e.w, h: e.h }, ACCENT, 1);
  strokeLocalRect(e, R, ACCENT, 2, 'rgba(61,107,245,.08)');
}

function cropGeom(e) {
  const img = ensureImage(e.asset);
  if (!img || !img.naturalWidth) return null;
  const iw = img.naturalWidth, ih = img.naturalHeight, cr = e.crop;
  const k = e.w / (cr.w * iw);
  return { img, iw, ih, k, fw: iw * k, fh: ih * k, fx: -e.w / 2 - cr.x * iw * k, fy: -e.h / 2 - cr.y * ih * k };
}
function drawCropOverlay() {
  const e = getEl(S.cropping); if (!e) return;
  const g = cropGeom(e); if (!g) return;
  const c = ctx, o = w2s(0, 0);
  c.save();
  c.translate(o.x, o.y); c.scale(S.zoom, S.zoom);
  c.translate(e.x + e.w / 2, e.y + e.h / 2); c.rotate((e.rot || 0) * D2R);
  c.globalAlpha = 0.4;
  applyFlip(c, e);
  if (e.cropRot) {
    const a = e.cropRot * D2R, ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a));
    const f = Math.max((e.w * ca + e.h * sa) / e.w, (e.w * sa + e.h * ca) / e.h);
    c.rotate(a); c.scale(f, f);
  }
  c.drawImage(g.img, g.fx, g.fy, g.fw, g.fh);
  c.globalAlpha = 1;
  c.strokeStyle = '#fff'; c.lineWidth = 1 / S.zoom; c.setLineDash([4 / S.zoom, 4 / S.zoom]);
  c.strokeRect(g.fx, g.fy, g.fw, g.fh);
  c.setLineDash([]);
  c.restore();
  c.save(); c.translate(o.x, o.y); c.scale(S.zoom, S.zoom);
  drawEl(c, e, S.zoom * DPR);
  c.restore();
  const P = elCorners(e).map(p => w2s(p.x, p.y));
  const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1;
  for (const t of [1 / 3, 2 / 3]) {
    let a = lerp(P[0], P[1], t), b = lerp(P[3], P[2], t);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    a = lerp(P[0], P[3], t); b = lerp(P[1], P[2], t);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
  }
  strokePoly(P, ACCENT, 2);
  // 裁切框角落把手
  for (const p of P) { c.fillStyle = '#fff'; c.strokeStyle = ACCENT; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, 6, 0, Math.PI * 2); c.fill(); c.stroke(); }
}

/* ---------- 離屏輸出 ---------- */
function renderPageToCanvas(pi, scale = 1, opts = {}) {
  const pg = S.doc.pages[pi];
  const W = Math.max(1, Math.round(pg.w * scale)), H = Math.max(1, Math.round(pg.h * scale));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.scale(W / pg.w, H / pg.h);
  renderPage(g, pi, scale, opts);
  return c;
}
function makeThumb(maxW, pi = 0) {
  try {
    const pg = S.doc.pages[pi];
    const s = Math.min(maxW / pg.w, maxW / pg.h);
    return renderPageToCanvas(pi, s).toDataURL('image/jpeg', 0.75);
  } catch (err) { return ''; }
}
