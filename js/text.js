'use strict';
/* ---------- 文字引擎：多樣式文字、清單、直書、彎曲、特效、多層描邊 ---------- */

const mctx = document.createElement('canvas').getContext('2d');
const FALLBACK_FONTS = '"Microsoft JhengHei", "PingFang TC", "Noto Sans TC", "Noto Sans CJK TC", sans-serif';
const CJK_RE = /[ᄀ-ᇿ⺀-⿿　-〿぀-ヿ㄀-ㇿ㈀-鿿ꥠ-꥿가-퟿豈-﫿︰-﹏＀-￯]|[\ud840-\ud87f][\udc00-\udfff]|\p{Extended_Pictographic}/u;
const NO_START = '，。、！？；：」』）》〉】,.!?;:)]}…～%';
const V_ROTATE = '「」『』（）《》〈〉【】〔〕［］｛｝()[]{}<>—–-~～…ー';
const V_SHIFT = '，。、．,.';
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const graphemes = s => segmenter ? Array.from(segmenter.segment(s), x => x.segment) : Array.from(s);
const layoutCache = { clear() { layoutStore = new WeakMap(); } };
let layoutStore = new WeakMap();

/** 字型字串 */
function cssFont(s, st, size) {
  st = st || s;
  const it = st.italic != null ? st.italic : s.italic, wt = st.fontWeight != null ? st.fontWeight : s.fontWeight;
  return `${it ? 'italic ' : ''}${wt || 400} ${size || s.fontSize}px "${s.fontFamily}", ${FALLBACK_FONTS}`;
}
const lsPx = s => (s.letterSpacing || 0) / 1000 * s.fontSize;

const measureMap = new Map();
function measure(font, ls, t) {
  const k = font + '|' + ls + '|' + t;
  let w = measureMap.get(k);
  if (w == null) {
    if (measureMap.size > 20000) measureMap.clear();
    mctx.font = font; mctx.letterSpacing = ls + 'px';
    w = mctx.measureText(t).width;
    measureMap.set(k, w);
  }
  return w;
}
/** 清除量測快取（字型載入後） */
function clearMeasure() { measureMap.clear(); layoutCache.clear(); }

function runStyle(s, ri) { const r = s.runs[ri] || {}; return r; }
function charList(s) {
  const out = [];
  s.runs.forEach((r, ri) => { for (const g of graphemes(applyCase(r.t, s.textCase))) out.push({ g, ri }); });
  return out;
}
function applyCase(t, mode) {
  if (mode === 'upper') return t.toUpperCase();
  if (mode === 'lower') return t.toLowerCase();
  if (mode === 'title') return t.replace(/\b\p{L}/gu, c => c.toUpperCase());
  return t;
}
/** 將段落字元切成可換行的詞 */
function tokenizeChars(chars) {
  const out = []; let w = [];
  const flush = () => { if (w.length) out.push(w); w = []; };
  for (const ch of chars) {
    if (ch.g === ' ' || ch.g === '\t') { w.push(ch); continue; }
    if (w.length && /\s/.test(w[w.length - 1].g)) flush();
    if (CJK_RE.test(ch.g)) { flush(); out.push([ch]); } else w.push(ch);
  }
  flush();
  return out;
}
/** 詞 → 依樣式分段並量測 */
function tokenSegs(s, tok, ls) {
  const segs = [];
  for (const ch of tok) {
    const last = segs[segs.length - 1];
    if (last && last.ri === ch.ri) last.t += ch.g; else segs.push({ t: ch.g, ri: ch.ri });
  }
  let w = 0;
  for (const sg of segs) { sg.w = measure(cssFont(s, runStyle(s, sg.ri)), ls, sg.t); w += sg.w; }
  const trail = /\s+$/.exec(segs[segs.length - 1].t);
  const tw = trail ? measure(cssFont(s, runStyle(s, segs[segs.length - 1].ri)), ls, trail[0]) : 0;
  return { segs, w, tw, text: tok.map(c => c.g).join('') };
}

function layoutKey(s, w, h) {
  return JSON.stringify([s.runs, s.fontFamily, s.fontSize, s.fontWeight, s.italic, s.align, s.lineHeight, s.letterSpacing, s.list, s.vertical, s.curve, s.textCase, Math.round(w * 10), s.vertical ? Math.round(h) : 0]);
}
/** 排版（w = 可用寬度；直書時 h = 可用高度） */
function layoutSpec(s, w, h) {
  const key = layoutKey(s, w, h);
  const c = layoutStore.get(s);
  if (c && c.key === key) return c.L;
  let L;
  if (s.curve && Math.abs(s.curve) >= 1) L = layoutCurve(s);
  else if (s.vertical) L = layoutVertical(s, h || 400);
  else L = layoutHorizontal(s, w);
  layoutStore.set(s, { key, L });
  return L;
}

function layoutHorizontal(s, W) {
  const ls = lsPx(s), fs = s.fontSize, lh = fs * s.lineHeight;
  const chars = charList(s);
  const paras = [[]];
  for (const ch of chars) { if (ch.g === '\n') paras.push([]); else paras[paras.length - 1].push(ch); }
  const lines = [];
  let num = 0;
  paras.forEach((pc, pi) => {
    let indent = 0, marker = null;
    if (s.list) {
      num++;
      marker = s.list === 'number' ? num + '.' : '•';
      indent = Math.max(fs * 1.3, measure(cssFont(s), ls, marker) + fs * 0.45);
    }
    const maxW = Math.max(fs * 0.6, W - indent) + 0.5;
    const toks = tokenizeChars(pc).map(t => tokenSegs(s, t, ls));
    let cur = [], cw = 0;
    const pushLine = last => {
      lines.push({ toks: cur, indent, marker: lines.length && lines[lines.length - 1].para === pi ? null : marker, para: pi, last });
      cur = []; cw = 0;
    };
    for (let tk of toks) {
      if (cur.length && cw + tk.w - tk.tw > maxW && !NO_START.includes(tk.text)) pushLine(false);
      if (!cur.length && tk.w - tk.tw > maxW) {      // 單詞過長：拆字
        for (const sg of tk.segs) for (const g of graphemes(sg.t)) {
          const gw = measure(cssFont(s, runStyle(s, sg.ri)), ls, g);
          if (cur.length && cw + gw > maxW) pushLine(false);
          cur.push({ segs: [{ t: g, ri: sg.ri, w: gw }], w: gw, tw: /\s/.test(g) ? gw : 0, text: g }); cw += gw;
        }
        continue;
      }
      cur.push(tk); cw += tk.w;
    }
    pushLine(true);
  });
  // 定位
  let maxLineW = 0;
  const out = lines.map((ln, i) => {
    const avail = Math.max(fs * 0.6, W - ln.indent);
    const content = ln.toks.reduce((a, t) => a + t.w, 0) - (ln.toks.length ? ln.toks[ln.toks.length - 1].tw : 0);
    let x = ln.indent, gap = 0;
    if (s.align === 'center') x += (avail - content) / 2;
    else if (s.align === 'right') x += avail - content;
    else if (s.align === 'justify' && !ln.last && ln.toks.length > 1) gap = (avail - content) / (ln.toks.length - 1);
    const y = i * lh + lh / 2, glyphs = [];
    const x0 = x;
    ln.toks.forEach((tk, ti) => {
      for (const sg of tk.segs) { glyphs.push({ t: sg.t, ri: sg.ri, x, y, w: sg.w }); x += sg.w; }
      if (ti < ln.toks.length - 1) x += gap;
    });
    const lw = content + gap * Math.max(0, ln.toks.length - 1);
    maxLineW = Math.max(maxLineW, lw + ln.indent);
    return { glyphs, x: x0, w: lw, y, h: lh, marker: ln.marker, indent: ln.indent };
  });
  return { mode: 'h', lines: out, lh, width: W, contentW: maxLineW, height: Math.max(1, out.length) * lh };
}

function layoutVertical(s, H) {
  const ls = lsPx(s), fs = s.fontSize, colW = fs * s.lineHeight, step = fs + ls;
  const per = Math.max(1, Math.floor((H + ls) / step));
  const chars = charList(s);
  const cols = [[]];
  for (const ch of chars) {
    if (ch.g === '\n') { cols.push([]); continue; }
    if (cols[cols.length - 1].length >= per) cols.push([]);
    cols[cols.length - 1].push(ch);
  }
  const width = cols.length * colW, glyphs = [];
  cols.forEach((col, ci) => {
    const cx = width - ci * colW - colW / 2;
    const colH = col.length * step - ls;
    let y0 = s.align === 'center' ? (H - colH) / 2 : s.align === 'right' ? H - colH : 0;
    col.forEach((ch, k) => {
      const latin = !CJK_RE.test(ch.g) && !/\s/.test(ch.g);
      let x = cx, y = y0 + k * step + fs / 2;
      if (V_SHIFT.includes(ch.g)) { x += fs * 0.3; y -= fs * 0.3; }
      glyphs.push({ t: ch.g, ri: ch.ri, x, y, w: fs, rot: latin || V_ROTATE.includes(ch.g) ? Math.PI / 2 : 0, center: true });
    });
  });
  return { mode: 'v', lines: [{ glyphs, x: 0, w: width, y: 0, h: H }], width, height: H, lh: colW };
}

function layoutCurve(s) {
  const ls = lsPx(s), fs = s.fontSize;
  const chars = charList(s).map(ch => ch.g === '\n' ? { g: ' ', ri: ch.ri } : ch);
  const gs = chars.map(ch => ({ t: ch.g, ri: ch.ri, w: measure(cssFont(s, runStyle(s, ch.ri)), ls, ch.g) }));
  const total = gs.reduce((a, g) => a + g.w, 0) || fs;
  const k = clamp(Math.abs(s.curve) / 100, 0.01, 1), up = s.curve > 0;
  const r = Math.max(fs * 0.6, total / (2 * Math.PI * k));
  const span = total / r;
  let acc = 0;
  const pts = [];
  for (const g of gs) {
    const th = -span / 2 + (acc + g.w / 2) / r; acc += g.w;
    let x, y, rot;
    if (up) { x = r * Math.sin(th); y = -r * Math.cos(th); rot = th; }
    else { x = r * Math.sin(th); y = r * Math.cos(th); rot = -th; }
    pts.push({ ...g, x, y, rot, center: true });
  }
  // 外框
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const p of pts) for (const [dx, dy] of [[-p.w / 2, -fs * .6], [p.w / 2, -fs * .6], [p.w / 2, fs * .6], [-p.w / 2, fs * .6]]) {
    const q = rotPt(dx, dy, p.rot);
    x1 = Math.min(x1, p.x + q.x); x2 = Math.max(x2, p.x + q.x); y1 = Math.min(y1, p.y + q.y); y2 = Math.max(y2, p.y + q.y);
  }
  for (const p of pts) { p.x -= x1; p.y -= y1; }
  return { mode: 'c', lines: [{ glyphs: pts, x: 0, w: x2 - x1, y: 0, h: y2 - y1 }], width: x2 - x1, height: y2 - y1, lh: fs, r, up };
}

/* ---------- 元素尺寸自動調整 ---------- */
function fitText(e) {
  if (e.type !== 'text') return;
  const ocx = e.x + e.w / 2, ocy = e.y + e.h / 2;
  if (e.curve && Math.abs(e.curve) >= 1) {
    const L = layoutSpec(e, e.w, e.h);
    e.w = L.width; e.h = L.height; e.x = ocx - e.w / 2; e.y = ocy - e.h / 2;
  } else if (e.vertical) {
    const L = layoutSpec(e, e.w, e.h);
    const right = e.x + e.w;
    e.w = Math.max(e.fontSize, L.width); e.x = right - e.w;
  } else {
    e.h = Math.max(e.fontSize * 0.5, layoutSpec(e, e.w).height);
  }
}

/* ---------- 繪製 ---------- */
const noShadow = c => { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetX = 0; c.shadowOffsetY = 0; };
/** 只畫陰影不畫本體（offset 以目前座標系的單位計） */
function shadowOnly(c, drawFn, color, blur, ox, oy) {
  const m = c.getTransform();
  const K = 30000;
  const sc = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
  c.save();
  c.shadowColor = color; c.shadowBlur = blur * sc;
  c.shadowOffsetX = m.a * ox + m.c * oy + K; c.shadowOffsetY = m.b * ox + m.d * oy;
  c.setTransform(m.a, m.b, m.c, m.d, m.e - K, m.f);
  drawFn();
  c.restore();
}
function fxOffset(fx, fs, def = 45) {
  const off = (fx.offset == null ? 50 : fx.offset) / 100 * fs * 0.25;
  const a = (fx.dir == null ? def : fx.dir) * D2R;
  return { x: Math.cos(a) * off, y: Math.sin(a) * off };
}
function mixWhite(col, t) { const c = parseColor(col) || { r: 0, g: 0, b: 0 }; return rgbToHex({ r: c.r + (255 - c.r) * t, g: c.g + (255 - c.g) * t, b: c.b + (255 - c.b) * t }); }

/** 對每個字形呼叫 fn（已設定字型與位置） */
function eachGlyph(c, s, L, fn) {
  c.textBaseline = 'middle';
  const ls = lsPx(s);
  c.letterSpacing = ls + 'px';
  let lastFont = '';
  for (const ln of L.lines) {
    if (ln.marker && L.mode === 'h') {
      const f = cssFont(s); if (f !== lastFont) { c.font = f; lastFont = f; }
      c.textAlign = 'left';
      fn(ln.marker, ln.indent - measure(f, ls, ln.marker) - s.fontSize * 0.35, ln.y, {}, null);
    }
    for (const g of ln.glyphs) {
      const st = runStyle(s, g.ri);
      const f = cssFont(s, st); if (f !== lastFont) { c.font = f; lastFont = f; }
      if (g.center || g.rot) {
        c.save(); c.translate(g.x, g.y); if (g.rot) c.rotate(g.rot);
        c.textAlign = 'center';
        fn(g.t, 0, 0, st, g);
        c.restore();
      } else { c.textAlign = 'left'; fn(g.t, g.x, g.y, st, g); }
    }
  }
  c.letterSpacing = '0px';
}
function glyphFill(c, s, st, basePaint) { return st.color != null ? paintCssSimple(st.color) : basePaint; }

/**
 * 在 box（目前座標系，左上角）內畫文字規格 s
 * opts.layout 可直接帶入排版結果；opts.noBg 不畫底色
 */
function drawTextSpec(c, s, box, scale, opts = {}) {
  const L = opts.layout || layoutSpec(s, box.w, box.h);
  let oy = 0;
  if (L.mode === 'h') {
    if (s.valign === 'middle') oy = (box.h - L.height) / 2;
    else if (s.valign === 'bottom') oy = box.h - L.height;
  }
  c.save();
  c.translate(box.x, box.y + oy);
  const fs = s.fontSize, fx = s.fx || null;
  const basePaint = isPaintObj(s.color) ? makePaint(c, normPaint(s.color), 0, 0, Math.max(1, L.mode === 'h' ? L.width : L.width), Math.max(1, L.height)) : (s.color || '#000');
  const baseColor = isPaintObj(s.color) ? paintFirstColor(s.color) : (s.color || '#000');

  // 底色標籤
  if (s.bgBox && !opts.noBg) {
    const b = s.bgBox, pad = (b.pad == null ? 40 : b.pad) / 100 * fs, rad = (b.radius == null ? 30 : b.radius) / 100 * fs;
    c.save();
    c.globalAlpha *= b.alpha == null ? 1 : b.alpha;
    c.fillStyle = b.color || '#ffd84d';
    c.beginPath();
    if (L.mode === 'h') {
      for (const ln of L.lines) { if (!ln.w && !ln.marker) continue; const x0 = ln.marker ? 0 : ln.x; c.roundRect(x0 - pad, ln.y - ln.h / 2 - pad * .25, ln.x + ln.w - x0 + pad * 2, ln.h + pad * .5, rad); }
    } else c.roundRect(-pad, -pad, L.width + pad * 2, L.height + pad * 2, rad);
    c.fill();
    c.restore();
  }

  const drawAll = (mode, style, lw) => eachGlyph(c, s, L, (t, x, y, st) => {
    if (mode === 'fill') { c.fillStyle = style || glyphFill(c, s, st, basePaint); c.fillText(t, x, y); }
    else { c.strokeStyle = style; c.lineWidth = lw; c.lineJoin = 'round'; c.miterLimit = 2; c.strokeText(t, x, y); }
  });
  const strokes = (s.strokes || []).filter(k => k.width > 0);
  const strokeTotal = strokes.reduce((a, k) => a + k.width, 0);
  const silhouette = () => { if (strokeTotal) drawAll('stroke', '#000', strokeTotal * 2); drawAll('fill', '#000'); };

  // 特效（底層）
  let fillMode = 'normal';
  if (fx) {
    const t = fx.type;
    if (t === 'shadow') {
      const o = fxOffset(fx, fs);
      shadowOnly(c, silhouette, withAlpha(fx.color || '#000000', fx.alpha == null ? .4 : fx.alpha), (fx.blur == null ? 20 : fx.blur) / 100 * fs * .5, o.x, o.y);
    } else if (t === 'lift') {
      const k = (fx.intensity == null ? 50 : fx.intensity) / 100;
      shadowOnly(c, silhouette, `rgba(0,0,0,${.15 + .5 * k})`, fs * (.15 + .3 * k), 0, fs * .06);
    } else if (t === 'echo') {
      const o = fxOffset(fx, fs), col = fx.color || baseColor;
      c.save(); c.globalAlpha *= .3; c.translate(o.x * 2, o.y * 2); drawAll('fill', col); c.restore();
      c.save(); c.globalAlpha *= .6; c.translate(o.x, o.y); drawAll('fill', col); c.restore();
    } else if (t === 'glitch') {
      const o = fxOffset(fx, fs, 0), [ca, cb] = fx.colors === 'br' ? ['#0066ff', '#ff2a2a'] : ['#00ffff', '#ff00ff'];
      c.save(); c.translate(-o.x, -o.y); drawAll('fill', ca); c.restore();
      c.save(); c.translate(o.x, o.y); drawAll('fill', cb); c.restore();
    } else if (t === 'splice') {
      const o = fxOffset(fx, fs);
      c.save(); c.translate(o.x, o.y); drawAll('fill', fx.color || '#ff7ab6'); c.restore();
      fillMode = 'hollow';
    } else if (t === 'hollow') fillMode = 'hollow';
    else if (t === 'neon') {
      const k = (fx.intensity == null ? 50 : fx.intensity) / 100;
      for (const b of [fs * .5 * k + 2, fs * .25 * k + 1, fs * .08]) shadowOnly(c, () => drawAll('fill', '#000'), baseColor, b, 0, 0);
      fillMode = 'neon';
    } else if (t === 'outline') {
      drawAll('stroke', fx.color || '#000000', ((fx.thickness == null ? 50 : fx.thickness) / 100 * fs * .12 + 1) * 2);
    }
  }
  // 多層描邊（外層先畫）
  if (strokes.length) {
    let cum = strokeTotal;
    for (let i = strokes.length - 1; i >= 0; i--) { drawAll('stroke', paintCssSimple(strokes[i].color), cum * 2); cum -= strokes[i].width; }
  }
  // 本體
  if (fillMode === 'hollow') {
    const tk = (fx.thickness == null ? 50 : fx.thickness) / 100 * fs * .06 + .8;
    eachGlyph(c, s, L, (t, x, y, st) => { c.strokeStyle = glyphFill(c, s, st, basePaint); c.lineWidth = tk; c.lineJoin = 'round'; c.strokeText(t, x, y); });
  } else if (fillMode === 'neon') {
    eachGlyph(c, s, L, (t, x, y, st) => { c.fillStyle = mixWhite(st.color ? paintCssSimple(st.color) : baseColor, .55); c.fillText(t, x, y); });
  } else drawAll('fill');
  // 底線 / 刪除線
  if (L.mode === 'h') {
    for (const ln of L.lines) for (const g of ln.glyphs) {
      const st = runStyle(s, g.ri);
      const ul = st.underline != null ? st.underline : s.underline, sk = st.strike != null ? st.strike : s.strike;
      if (!ul && !sk) continue;
      const tw = g.t.replace(/\s+$/, '').length < g.t.length ? g.w - measure(cssFont(s, st), lsPx(s), /\s+$/.exec(g.t)[0]) : g.w;
      c.fillStyle = glyphFill(c, s, st, basePaint);
      const th = Math.max(1, fs * .06);
      if (ul) c.fillRect(g.x, g.y + fs * .5, tw, th);
      if (sk) c.fillRect(g.x, g.y + fs * .03, tw, th);
    }
  }
  c.restore();
  void scale;
}

/** 文字元素繪製（中心為原點） */
function drawTextEl(c, e, scale) {
  const L = layoutSpec(e, e.w, e.h);
  if (L.mode === 'c') drawTextSpec(c, e, { x: -L.width / 2, y: -L.height / 2, w: L.width, h: L.height }, scale, { layout: L });
  else if (L.mode === 'v') drawTextSpec(c, e, { x: e.w / 2 - L.width, y: -e.h / 2, w: L.width, h: e.h }, scale, { layout: L });
  else drawTextSpec(c, e, { x: -e.w / 2, y: -e.h / 2, w: e.w, h: e.h }, scale, { layout: L });
}
/** 新增文字時的初始寬度 */
function naturalTextWidth(s) {
  const ls = lsPx(s);
  return Math.max(...specText(s).split('\n').map(l => measure(cssFont(s), ls, l)), s.fontSize) + 4 + (s.list ? s.fontSize * 1.4 : 0);
}
