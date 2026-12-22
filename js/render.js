'use strict';
/* ---------- 繪製：元素、頁面、選取框 ---------- */

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
let VW = 0, VH = 0, DPR = 1, needsRender = false;
const ACCENT = '#8b5cf6';
const GUIDE = '#ff3d9a';

function requestRender() {
  if (needsRender) return;
  needsRender = true;
  requestAnimationFrame(() => { needsRender = false; draw(); });
}
function resizeCanvas() {
  const r = $('#viewport').getBoundingClientRect();
  DPR = window.devicePixelRatio || 1;
  if (VW && VH && S.doc) { S.panX += (r.width - VW) / 2; S.panY += (r.height - VH) / 2; }   // 保持畫面中心不動
  VW = r.width; VH = r.height;
  cv.width = Math.max(1, Math.round(VW * DPR));
  cv.height = Math.max(1, Math.round(VH * DPR));
  cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
  requestRender();
}

/* ---------- 文字排版 ---------- */
const mctx = document.createElement('canvas').getContext('2d');
const layoutCache = new Map();
const FALLBACK_FONTS = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", "Noto Sans CJK TC", sans-serif';
const cssFont = (e, size = e.fontSize) => `${e.italic ? 'italic ' : ''}${e.fontWeight || 400} ${size}px "${e.fontFamily}", ${FALLBACK_FONTS}`;
const lsPx = e => (e.letterSpacing || 0) / 1000 * e.fontSize;
const CJK_RE = /[ᄀ-ᇿ⺀-⿿　-〿぀-ヿ㄀-ㇿ㈀-鿿ꥠ-꥿가-퟿豈-﫿︰-﹏＀-￯]|[\ud840-\ud87f][\udc00-\udfff]|\p{Extended_Pictographic}/u;
const NO_START = '，。、！？；：」』）》〉】,.!?;:)]}…～%';
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const graphemes = s => segmenter ? Array.from(segmenter.segment(s), x => x.segment) : Array.from(s);

function tokenize(s) {
  const out = []; let w = '';
  for (const ch of graphemes(s)) {
    if (ch === ' ' || ch === '\t') { w += ch; continue; }
    if (w && /\s$/.test(w)) { out.push(w); w = ''; }
    if (CJK_RE.test(ch)) { if (w) out.push(w); w = ''; out.push(ch); }
    else w += ch;
  }
  if (w) out.push(w);
  return out;
}

function layoutText(e) {
  const key = [e.text, e.fontFamily, e.fontSize, e.fontWeight, e.italic, round(e.w, 2), e.letterSpacing, e.lineHeight].join('|');
  const c = layoutCache.get(e.id);
  if (c && c.key === key) return c;
  mctx.font = cssFont(e);
  mctx.letterSpacing = lsPx(e) + 'px';
  const maxW = e.w + 0.5;
  const fits = s => mctx.measureText(s.trimEnd()).width <= maxW;
  const lines = [];
  for (const para of String(e.text).split('\n')) {
    const toks = tokenize(para);
    if (!toks.length) { lines.push(''); continue; }
    let line = '';
    for (const tk of toks) {
      let fresh = false;
      if (!line) { line = tk; fresh = true; }
      else if (fits(line + tk) || NO_START.includes(tk)) line += tk;
      else { lines.push(line.trimEnd()); line = tk.trimStart(); fresh = true; }
      if (fresh && !fits(line)) {         // 單一字太長：強制斷字
        const gs = graphemes(line); let part = '';
        for (const g of gs) {
          if (part && !fits(part + g)) { lines.push(part); part = g; } else part += g;
        }
        line = part;
      }
    }
    lines.push(line.trimEnd());
  }
  const lh = e.fontSize * e.lineHeight;
  const widths = lines.map(l => mctx.measureText(l).width);
  const res = { key, lines, widths, lh, height: Math.max(1, lines.length) * lh };
  layoutCache.set(e.id, res);
  return res;
}
function fitText(e) { if (e.type === 'text') e.h = layoutText(e).height; }

/* ---------- 形狀路徑 ---------- */
const POLYS = {
  triangle: [[0, -.5], [.5, .5], [-.5, .5]],
  diamond: [[0, -.5], [.5, 0], [0, .5], [-.5, 0]],
  hexagon: [[-.25, -.5], [.25, -.5], [.5, 0], [.25, .5], [-.25, .5], [-.5, 0]],
  pentagon: [[0, -.5], [.5, -.12], [.31, .5], [-.31, .5], [-.5, -.12]],
  arrow: [[-.5, -.18], [.08, -.18], [.08, -.5], [.5, 0], [.08, .5], [.08, .18], [-.5, .18]],
  star: (() => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .2 : .5; p.push([Math.cos(a) * r, Math.sin(a) * r + .05]); } return p; })(),
};
function shapePath(c, kind, w, h, r = 0, inset = 0) {
  const W = Math.max(0.1, w - 2 * inset), H = Math.max(0.1, h - 2 * inset);
  c.beginPath();
  if (kind === 'rect' || kind === 'roundrect') {
    c.roundRect(-W / 2, -H / 2, W, H, clamp(r, 0, Math.min(W, H) / 2));
  } else if (kind === 'ellipse') {
    c.ellipse(0, 0, W / 2, H / 2, 0, 0, Math.PI * 2);
  } else if (kind === 'heart') {
    const P = (x, y) => [x * W, y * H];
    c.moveTo(...P(0, .5));
    c.bezierCurveTo(...P(-.7, .06), ...P(-.62, -.72), ...P(0, -.3));
    c.bezierCurveTo(...P(.62, -.72), ...P(.7, .06), ...P(0, .5));
  } else {
    const pts = POLYS[kind] || POLYS.triangle;
    pts.forEach(([x, y], i) => i ? c.lineTo(x * W, y * H) : c.moveTo(x * W, y * H));
  }
  c.closePath();
}
function dashFor(style, sw) {
  if (style === 'dashed') return [sw * 3, sw * 2];
  if (style === 'dotted') return [0.01, sw * 2];
  return [];
}
function imgFilter(e, scale) {
  const a = e.adj || {}; const f = [];
  if (a.brightness != null && a.brightness !== 100) f.push(`brightness(${a.brightness}%)`);
  if (a.contrast != null && a.contrast !== 100) f.push(`contrast(${a.contrast}%)`);
  if (a.saturate != null && a.saturate !== 100) f.push(`saturate(${a.saturate}%)`);
  if (a.grayscale) f.push(`grayscale(${a.grayscale}%)`);
  if (a.sepia) f.push(`sepia(${a.sepia}%)`);
  if (a.hue) f.push(`hue-rotate(${a.hue}deg)`);
  if (a.blur) f.push(`blur(${a.blur * scale}px)`);
  return f.length ? f.join(' ') : 'none';
}
function applyShadow(c, e, scale) {
  if (!e.shadow) return;
  c.shadowColor = e.shadow.color; c.shadowBlur = e.shadow.blur * scale;
  c.shadowOffsetX = e.shadow.x * scale; c.shadowOffsetY = e.shadow.y * scale;
}
const noShadow = c => { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetX = 0; c.shadowOffsetY = 0; };

/* ---------- 單一元素 ---------- */
function drawEl(c, e, scale, opts = {}) {
  if (e.hidden || opts.skipId === e.id) return;
  const w = e.w, hh = e.h;
  c.save();
  c.translate(e.x + w / 2, e.y + hh / 2);
  if (e.rot) c.rotate(e.rot * D2R);
  c.globalAlpha *= e.opacity == null ? 1 : e.opacity;
  applyShadow(c, e, scale);

  if (e.type === 'shape') {
    const sw = e.strokeWidth || 0;
    const r = e.kind === 'roundrect' && !e.radius ? Math.min(w, hh) * 0.18 : (e.radius || 0);
    shapePath(c, e.kind, w, hh, r, 0);
    if (e.fill) { c.fillStyle = e.fill; c.fill(); noShadow(c); }
    if (sw > 0 && e.stroke) {
      shapePath(c, e.kind, w, hh, Math.max(0, r - sw / 2), (e.kind === 'rect' || e.kind === 'roundrect' || e.kind === 'ellipse') ? sw / 2 : 0);
      c.strokeStyle = e.stroke; c.lineWidth = sw; c.lineJoin = 'round';
      c.setLineDash(dashFor(e.dash, sw)); c.lineCap = e.dash === 'dotted' ? 'round' : 'butt';
      c.stroke();
    }
  } else if (e.type === 'line') {
    const sw = e.strokeWidth || 1, head = sw * 3.2;
    const x1 = -w / 2 + (e.arrowStart ? head * 0.8 : 0), x2 = w / 2 - (e.arrowEnd ? head * 0.8 : 0);
    c.strokeStyle = e.stroke; c.fillStyle = e.stroke; c.lineWidth = sw;
    c.lineCap = e.dash === 'solid' || !e.dash ? 'round' : (e.dash === 'dotted' ? 'round' : 'butt');
    c.setLineDash(dashFor(e.dash, sw));
    c.beginPath(); c.moveTo(x1, 0); c.lineTo(x2, 0); c.stroke();
    c.setLineDash([]);
    const arrow = dir => {
      const tip = dir * w / 2;
      c.beginPath(); c.moveTo(tip, 0); c.lineTo(tip - dir * head, -head * 0.62); c.lineTo(tip - dir * head, head * 0.62); c.closePath(); c.fill();
    };
    if (e.arrowEnd) arrow(1);
    if (e.arrowStart) arrow(-1);
  } else if (e.type === 'image') {
    const img = ensureImage(e.asset);
    const ready = img && img.complete && img.naturalWidth;
    if (e.radius > 0) {
      shapePath(c, 'rect', w, hh, e.radius);
      if (e.shadow) { c.fillStyle = '#fff'; c.fill(); noShadow(c); }
      c.clip();
    }
    if (ready) {
      const iw = img.naturalWidth, ih = img.naturalHeight, cr = e.crop || { x: 0, y: 0, w: 1, h: 1 };
      const f = imgFilter(e, scale);
      if (f !== 'none') c.filter = f;
      if (e.flipX || e.flipY) c.scale(e.flipX ? -1 : 1, e.flipY ? -1 : 1);
      c.drawImage(img, cr.x * iw, cr.y * ih, cr.w * iw, cr.h * ih, -w / 2, -hh / 2, w, hh);
      c.filter = 'none';
    } else {
      c.fillStyle = '#d9dbe3'; c.fillRect(-w / 2, -hh / 2, w, hh);
    }
  } else if (e.type === 'text') {
    const L = layoutText(e);
    c.font = cssFont(e);
    c.letterSpacing = lsPx(e) + 'px';
    c.textBaseline = 'middle'; c.textAlign = 'left';
    const top = -hh / 2;
    L.lines.forEach((ln, i) => {
      const y = top + i * L.lh + L.lh / 2, lw = L.widths[i];
      const x = e.align === 'center' ? -lw / 2 : e.align === 'right' ? w / 2 - lw : -w / 2;
      if (e.strokeW > 0) {
        c.lineJoin = 'round'; c.miterLimit = 2;
        c.strokeStyle = e.strokeColor; c.lineWidth = e.strokeW * 2;
        c.strokeText(ln, x, y);
        noShadow(c);
      }
      c.fillStyle = e.color;
      c.fillText(ln, x, y);
      if (e.underline && lw > 0) c.fillRect(x, y + e.fontSize * 0.5, lw, Math.max(1, e.fontSize * 0.06));
    });
  }
  c.restore();
}

function paintBg(c, bg, w, hh) {
  if (bg && typeof bg === 'object' && bg.g) {
    const a = (bg.a == null ? 135 : bg.a) * D2R;
    const dx = Math.sin(a), dy = -Math.cos(a);
    const len = (Math.abs(w * dx) + Math.abs(hh * dy)) / 2;
    const g = c.createLinearGradient(w / 2 - dx * len, hh / 2 - dy * len, w / 2 + dx * len, hh / 2 + dy * len);
    bg.g.forEach((col, i) => g.addColorStop(i / (bg.g.length - 1), col));
    c.fillStyle = g;
  } else c.fillStyle = bg || '#ffffff';
  c.fillRect(0, 0, w, hh);
}
function renderPage(c, page, scale, opts = {}) {
  if (!opts.transparent) paintBg(c, page.bg, S.doc.w, S.doc.h);
  for (const e of page.els) drawEl(c, e, scale, opts);
}

/* ---------- 主畫面 ---------- */
const w2s = (x, y, pi = S.page) => ({ x: S.panX + x * S.zoom, y: S.panY + (y + pageY(pi)) * S.zoom });

function draw() {
  if (!S.doc) return;
  const c = ctx, z = S.zoom, W = S.doc.w, H = S.doc.h;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = '#ebecf0'; c.fillRect(0, 0, VW, VH);
  S.doc.pages.forEach((pg, i) => {
    const sx = S.panX, sy = S.panY + pageY(i) * z;
    if (sy > VH + 40 || sy + H * z < -40) return;
    c.font = '600 13px "Segoe UI", "Microsoft JhengHei", sans-serif';
    c.textBaseline = 'bottom'; c.textAlign = 'left';
    c.fillStyle = i === S.page ? '#2f2f3b' : '#8a8c99';
    c.fillText(`第 ${i + 1} 頁${S.doc.pages.length > 1 && i === S.page ? '  ·  目前頁面' : ''}`, sx, sy - 10);
    c.save();
    c.shadowColor = 'rgba(30,30,60,.14)'; c.shadowBlur = 14; c.shadowOffsetY = 2;
    c.fillStyle = '#fff'; c.fillRect(sx, sy, W * z, H * z);
    c.restore();
    c.save();
    c.beginPath(); c.rect(sx, sy, W * z, H * z); c.clip();
    c.translate(sx, sy); c.scale(z, z);
    renderPage(c, pg, z * DPR, { skipId: S.editingText });
    c.restore();
    if (i === S.page && S.doc.pages.length > 1) {
      c.strokeStyle = 'rgba(139,92,246,.35)'; c.lineWidth = 2;
      c.strokeRect(sx - 1, sy - 1, W * z + 2, H * z + 2);
    }
  });
  drawOverlay();
  if (S.editingText) positionEditor();
}

function strokePoly(pts, color, lw, dash) {
  const c = ctx;
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.closePath();
  c.strokeStyle = color; c.lineWidth = lw; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]);
}

const DIRS = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] };
function handleSet(e) {
  if (e.type === 'text') return ['nw', 'ne', 'se', 'sw', 'w', 'e', 'rot'];
  if (e.type === 'line') return ['w', 'e', 'rot'];
  return ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w', 'rot'];
}
/** 目前選取的控制點（螢幕座標） */
function getHandles() {
  const els = selEls();
  if (!els.length || S.editingText || S.cropping || els.some(e => e.locked)) return [];
  let cx, cy, w, hh, rot, ids, isLine = false;
  if (els.length === 1) {
    const e = els[0];
    cx = e.x + e.w / 2; cy = e.y + e.h / 2; w = e.w; hh = e.h; rot = (e.rot || 0) * D2R; ids = handleSet(e); isLine = e.type === 'line';
  } else {
    const b = unionBox(els);
    cx = b.x + b.w / 2; cy = b.y + b.h / 2; w = b.w; hh = b.h; rot = 0; ids = ['nw', 'ne', 'se', 'sw', 'rot'];
  }
  const sw = w * S.zoom, sh = hh * S.zoom, out = [];
  for (const id of ids) {
    let lx, ly;
    if (id === 'rot') { lx = 0; ly = hh / 2 + Math.max(30, 20 + (isLine ? 10 : 0)) / S.zoom; }
    else {
      const [dx, dy] = DIRS[id];
      if (!isLine) {
        if (dy === 0 && dx !== 0 && sh < 34 && els[0].type !== 'text') continue;
        if (dx === 0 && sw < 34) continue;
      }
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
  if (hd.kind === 'corner') {
    c.beginPath(); c.arc(hd.x, hd.y, 6.5, 0, Math.PI * 2); c.fill(); noShadow(c); c.stroke();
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

function drawOverlay() {
  const c = ctx;
  if (S.cropping) drawCropOverlay();
  // 滑過的外框
  if (S.hover && !S.sel.includes(S.hover) && !(typeof drag !== 'undefined' && drag)) {
    const e = getEl(S.hover);
    if (e && !e.hidden) strokePoly(elCorners(e).map(p => w2s(p.x, p.y)), ACCENT, 1.5);
  }
  const els = selEls();
  const moving = typeof drag !== 'undefined' && drag && drag.mode === 'move' && drag.moved;
  els.forEach(e => strokePoly(elCorners(e).map(p => w2s(p.x, p.y)), ACCENT, els.length > 1 ? 1 : 2));
  if (els.length > 1 && !moving) {
    const b = unionBox(els);
    strokePoly([w2s(b.x, b.y), w2s(b.x + b.w, b.y), w2s(b.x + b.w, b.y + b.h), w2s(b.x, b.y + b.h)], ACCENT, 1.5, [5, 4]);
  }
  if (els.length && els.some(e => e.locked)) {
    const b = unionBox(els), p = w2s(b.x + b.w, b.y);
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect(p.x - 12, p.y - 30, 24, 22, 6); c.fill();
    c.font = '13px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🔒', p.x, p.y - 19);
  }
  if (!moving) getHandles().forEach(drawHandle);

  // 對齊線
  if (S.guides.length) {
    c.strokeStyle = GUIDE; c.lineWidth = 1;
    for (const g of S.guides) {
      c.beginPath();
      if (g.x != null) { const a = w2s(g.x, g.y1 ?? 0), b = w2s(g.x, g.y2 ?? S.doc.h); c.moveTo(Math.round(a.x) + .5, a.y); c.lineTo(Math.round(b.x) + .5, b.y); }
      else { const a = w2s(g.x1 ?? 0, g.y), b = w2s(g.x2 ?? S.doc.w, g.y); c.moveTo(a.x, Math.round(a.y) + .5); c.lineTo(b.x, Math.round(b.y) + .5); }
      c.stroke();
    }
  }
  // 框選
  if (S.marquee) {
    const m = S.marquee;
    c.fillStyle = 'rgba(139,92,246,.08)'; c.strokeStyle = ACCENT; c.lineWidth = 1;
    c.fillRect(m.x, m.y, m.w, m.h); c.strokeRect(m.x + .5, m.y + .5, m.w, m.h);
  }
  // 提示
  if (S.tip) {
    c.font = '600 12px "Segoe UI", "Microsoft JhengHei", sans-serif';
    const tw = c.measureText(S.tip.text).width + 16;
    c.fillStyle = 'rgba(20,20,30,.88)';
    c.beginPath(); c.roundRect(S.tip.x - tw / 2, S.tip.y, tw, 24, 12); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(S.tip.text, S.tip.x, S.tip.y + 12.5);
  }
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
  if (e.flipX || e.flipY) c.scale(e.flipX ? -1 : 1, e.flipY ? -1 : 1);
  const fx = g.fx, fy = g.fy;   // 翻轉座標系中與 drawEl 相同
  c.drawImage(g.img, fx, fy, g.fw, g.fh);
  c.globalAlpha = 1;
  c.strokeStyle = '#fff'; c.lineWidth = 1 / S.zoom; c.setLineDash([4 / S.zoom, 4 / S.zoom]);
  c.strokeRect(fx, fy, g.fw, g.fh);
  c.setLineDash([]);
  c.restore();
  // 再畫一次元素本體在最上層
  c.save(); c.translate(o.x, o.y); c.scale(S.zoom, S.zoom);
  drawEl(c, e, S.zoom * DPR);
  c.restore();
  // 三分線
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
}

/* ---------- 離屏輸出 ---------- */
function renderPageToCanvas(pi, scale = 1, opts = {}) {
  const W = Math.max(1, Math.round(S.doc.w * scale)), H = Math.max(1, Math.round(S.doc.h * scale));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.scale(W / S.doc.w, H / S.doc.h);
  renderPage(g, S.doc.pages[pi], scale, opts);
  return c;
}
function makeThumb(maxW) {
  try {
    const s = Math.min(maxW / S.doc.w, maxW / S.doc.h);
    return renderPageToCanvas(0, s).toDataURL('image/jpeg', 0.75);
  } catch (err) { return ''; }
}
