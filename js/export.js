'use strict';
/* ---------- 下載：PNG / JPG / WebP / PDF / SVG / GIF / PPTX ---------- */

const sleep = ms => new Promise(r => setTimeout(r, ms));
const FORMATS = [
  ['png', 'PNG', '高畫質圖片，可透明背景'],
  ['jpg', 'JPG', '檔案較小，適合照片與商品主圖'],
  ['webp', 'WebP', '比 JPG 更小，網頁常用'],
  ['pdf', 'PDF', '多頁合併；標準版可選取文字，印刷版含出血與裁切線'],
  ['svg', 'SVG', '向量格式，可無限放大'],
  ['gif', 'GIF', '單頁靜態圖，或多頁輪播動圖'],
  ['pptx', 'PPTX', '簡報檔，文字可編輯'],
];
const QUALITY = { low: .6, mid: .8, high: .92, lossless: 1 };
const EXPORT_DEFAULTS = {
  fmt: 'png', scale: 1, quality: 'high', limitKB: 2000, transparent: false, png8: false,
  pages: 'all', custom: '', pdfMode: 'std', pdfText: true, pdfPass: '', pdfFlatten: false, pdfCompress: false,
  bleed: true, marks: true, cmyk: false, gifDelay: 2, gifLoop: true,
};
// 平台數值為估計值，可自行修改後另存預設
const BUILTIN_PRESETS = [
  { name: '蝦皮主圖 JPG 2MB', fmt: 'jpg', scale: 1, quality: 'limit', limitKB: 2000, pages: 'cur' },
  { name: 'momo 主圖 JPG 1MB', fmt: 'jpg', scale: 1, quality: 'limit', limitKB: 1000, pages: 'cur' },
  { name: '酷澎主圖 JPG 3MB', fmt: 'jpg', scale: 1, quality: 'limit', limitKB: 3000, pages: 'cur' },
  { name: '社群高畫質 PNG', fmt: 'png', scale: 2, quality: 'high', pages: 'cur' },
  { name: '印刷 PDF（出血＋裁切線）', fmt: 'pdf', pdfMode: 'print', bleed: true, marks: true, pages: 'all' },
];
function exportSettings() {
  try { return Object.assign({}, EXPORT_DEFAULTS, JSON.parse(localStorage.getItem('qh-export') || '{}')); } catch (e) { return { ...EXPORT_DEFAULTS }; }
}
function userPresets() { try { return JSON.parse(localStorage.getItem('qh-export-presets') || '[]'); } catch (e) { return []; } }
function saveUserPresets(a) { localStorage.setItem('qh-export-presets', JSON.stringify(a)); }

async function waitForImages() {
  const ps = [];
  const want = a => { const img = a && ensureImage(a); if (img && !img.complete) ps.push(new Promise(r => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); })); };
  for (const p of S.doc.pages) {
    if (isPaintObj(p.bg) && p.bg.type === 'image') want(p.bg.asset);
    for (const e of p.els) {
      if (e.asset) want(e.asset);
      if (e.cells) for (const c of e.cells) if (c && c.asset) want(c.asset);
      if (isPaintObj(e.color) && e.color.asset) want(e.color.asset);
    }
  }
  if (typeof preloadSvgs === 'function') ps.push(preloadSvgs(S.doc.pages));
  await Promise.all(ps);
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
}

/* ---------- 選頁 ---------- */
function parsePageList(str, n) {
  const out = new Set();
  for (const part of String(str).split(/[,，、\s]+/)) {
    if (!part) continue;
    const m = part.match(/^(\d+)\s*[-~–]\s*(\d+)$/);
    if (m) { let a = +m[1], b = +m[2]; if (a > b) [a, b] = [b, a]; for (let i = a; i <= b; i++) if (i >= 1 && i <= n) out.add(i - 1); }
    else if (/^\d+$/.test(part) && +part >= 1 && +part <= n) out.add(+part - 1);
  }
  return [...out].sort((a, b) => a - b);
}
function exportPages(o) {
  const n = S.doc.pages.length;
  if (o.pages === 'cur') return [S.page];
  const list = o.pages === 'custom' ? parsePageList(o.custom, n) : S.doc.pages.map((_, i) => i);
  return list.filter(i => !S.doc.pages[i].hidden);
}
function pageFileName(i, ext, multi) {
  const base = safeName(S.doc.name);
  if (!multi) return `${base}.${ext}`;
  const t = S.doc.pages[i].title;
  return `${String(i + 1).padStart(2, '0')}${t ? '_' + safeName(t) : ''}.${ext}`;
}

/* ---------- 點陣輸出 ---------- */
const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };
function renderForExport(pi, scale, opts = {}) {
  return renderPageToCanvas(pi, scale, { quality: 'export', ...opts });
}
function maxScaleFor(pi, scale) {
  const pg = S.doc.pages[pi], lim = 16000, area = 120e6;
  let s = Math.min(scale, lim / pg.w, lim / pg.h);
  if (pg.w * pg.h * s * s > area) s = Math.sqrt(area / (pg.w * pg.h));
  return s;
}
/** 依目標檔案大小找品質（必要時縮小尺寸） */
async function encodeLimited(makeCanvas, mime, limitBytes) {
  let sc = 1;
  for (let tries = 0; tries < 8; tries++) {
    const c = makeCanvas(sc);
    let lo = .3, hi = .95, best = null;
    const top = await canvasToBlob(c, mime, hi);
    if (top.size <= limitBytes) return top;
    for (let k = 0; k < 7; k++) {
      const q = (lo + hi) / 2, b = await canvasToBlob(c, mime, q);
      if (b.size <= limitBytes) { best = b; lo = q; } else hi = q;
    }
    if (best) return best;
    sc *= .85;
  }
  return canvasToBlob(makeCanvas(sc), mime, .3);
}
async function rasterBlob(pi, o) {
  const fmt = o.fmt, mime = MIME[fmt];
  const scale = maxScaleFor(pi, o.scale);
  const transparent = (fmt === 'png' || fmt === 'webp') && o.transparent;
  const make = (k = 1) => renderForExport(pi, scale * k, { transparent });
  if (fmt === 'png') {
    const c = make();
    if (o.png8) return encodePNG8(c.getContext('2d').getImageData(0, 0, c.width, c.height));
    if (o.quality === 'limit') {
      let blob = await canvasToBlob(c, mime);
      if (blob.size > o.limitKB * 1024) blob = await encodePNG8(c.getContext('2d').getImageData(0, 0, c.width, c.height));
      let k = 1;
      while (blob.size > o.limitKB * 1024 && k > .2) { k *= .85; const c2 = make(k); blob = await encodePNG8(c2.getContext('2d').getImageData(0, 0, c2.width, c2.height)); }
      return blob;
    }
    return canvasToBlob(c, mime);
  }
  if (o.quality === 'limit') return encodeLimited(make, mime, o.limitKB * 1024);
  return canvasToBlob(make(), mime, QUALITY[o.quality] || .92);
}

/* ---------- GIF ---------- */
async function exportGIF(pages, o) {
  const p0 = S.doc.pages[pages[0]];
  const scale = Math.min(o.scale, 1600 / Math.max(p0.w, p0.h));
  const W = Math.round(p0.w * scale), H = Math.round(p0.h * scale);
  const frames = [];
  for (const pi of pages) {
    const src = renderForExport(pi, scale * Math.min(1, p0.w / S.doc.pages[pi].w, p0.h / S.doc.pages[pi].h));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    g.drawImage(src, (W - src.width) / 2, (H - src.height) / 2);
    frames.push({ imageData: g.getImageData(0, 0, W, H), delay: o.gifDelay * 1000 });
    await sleep(0);
  }
  return encodeGIF(frames, W, H, o.gifLoop);
}

/* ---------- 元素點陣化（SVG / PPTX 用） ---------- */
function elPad(e) {
  let p = 4;
  if (e.shadow) p += (e.shadow.blur || 0) * 1.5 + Math.hypot(e.shadow.x || 0, e.shadow.y || 0);
  if (e.effect) p += Math.max(e.w, e.h) * .3;
  if (e.type === 'text') p += e.fontSize * .6 + (e.strokes || []).reduce((a, s) => a + (s.width || 0), 0) + (e.fx ? e.fontSize : 0);
  if (e.strokeWidth) p += e.strokeWidth;
  return Math.min(600, p);
}
/** 未旋轉狀態下畫出元素（含留白），回傳畫布與頁面座標框；旋轉另以 rot 表示 */
function rasterizeEl(e, scale = 2) {
  let x, y, w, hh, rot = 0, draw;
  if (e.type === 'line') {
    const b = boxOf(elCorners(e)), p = elPad(e) + (e.strokeWidth || 2) * 4;
    x = b.x - p; y = b.y - p; w = b.w + p * 2; hh = b.h + p * 2;
    draw = g => { g.translate(-x, -y); drawEl(g, e, scale, { quality: 'export' }); };
  } else {
    const p = elPad(e);
    x = e.x - p; y = e.y - p; w = e.w + p * 2; hh = e.h + p * 2; rot = e.rot || 0;
    const e0 = { ...e, rot: 0 };
    draw = g => { g.translate(-x, -y); drawEl(g, e0, scale, { quality: 'export' }); };
  }
  const k = Math.min(scale, 6000 / Math.max(w, hh));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hh * k));
  const g = c.getContext('2d'); g.scale(k, k); draw(g);
  return { canvas: c, x, y, w, h: hh, rot };
}
function canvasIsOpaque(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4 * 7) if (d[i] < 255) return false;
  return true;
}

/* ---------- SVG ---------- */
function svgPaint(p, x, y, w, hh, defs) {
  p = normPaint(p);
  if (!p) return 'none';
  if (!isPaintObj(p)) { const a = colorAlpha(p); return a < 1 ? `${toHex(p)}" fill-opacity="${round(a, 3)}` : toHex(p); }
  if (p.type !== 'linear' && p.type !== 'radial') return null;
  const id = 'g' + uid();
  const stops = p.stops.map(s => `<stop offset="${clamp(s.p, 0, 1)}" stop-color="${toHex(s.c)}"${colorAlpha(s.c) < 1 ? ` stop-opacity="${round(colorAlpha(s.c), 3)}"` : ''}/>`).join('');
  if (p.type === 'radial') {
    defs.push(`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${round(x + w * (p.cx ?? .5), 2)}" cy="${round(y + hh * (p.cy ?? .5), 2)}" r="${round(Math.max(w, hh) * (p.r ?? .6), 2)}">${stops}</radialGradient>`);
  } else {
    const a = (p.angle ?? 90) * D2R, dx = Math.sin(a), dy = -Math.cos(a), len = (Math.abs(w * dx) + Math.abs(hh * dy)) / 2;
    const cx = x + w / 2, cy = y + hh / 2;
    defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${round(cx - dx * len, 2)}" y1="${round(cy - dy * len, 2)}" x2="${round(cx + dx * len, 2)}" y2="${round(cy + dy * len, 2)}">${stops}</linearGradient>`);
  }
  return `url(#${id})`;
}
function svgTransform(e) {
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  let t = `translate(${round(cx, 2)} ${round(cy, 2)})`;
  if (e.rot) t += ` rotate(${round(e.rot, 2)})`;
  if (e.flipX || e.flipY) t += ` scale(${e.flipX ? -1 : 1} ${e.flipY ? -1 : 1})`;
  return t;
}
function svgCanVectorText(s) {
  return !s.fx && !s.bgBox && !(s.strokes && s.strokes.length) && !isPaintObj(s.color) && !(s.runs || []).some(r => isPaintObj(r.color));
}
function svgTextSpec(s, box) {
  const L = layoutSpec(s, box.w, box.h);
  let oy = 0;
  if (L.mode === 'h') { if (s.valign === 'middle') oy = (box.h - L.height) / 2; else if (s.valign === 'bottom') oy = box.h - L.height; }
  const ls = lsPx(s);
  const attrs = st => {
    const col = st.color != null ? st.color : s.color;
    const a = colorAlpha(col);
    return `font-family="${xmlEsc(s.fontFamily)}, sans-serif" font-size="${s.fontSize}" font-weight="${st.fontWeight || s.fontWeight || 400}"${(st.italic ?? s.italic) ? ' font-style="italic"' : ''}${(st.underline ?? s.underline) || (st.strike ?? s.strike) ? ` text-decoration="${[(st.underline ?? s.underline) ? 'underline' : '', (st.strike ?? s.strike) ? 'line-through' : ''].join(' ').trim()}"` : ''} fill="${toHex(col || '#000')}"${a < 1 ? ` fill-opacity="${round(a, 3)}"` : ''}${ls ? ` letter-spacing="${round(ls, 2)}"` : ''}`;
  };
  let out = `<g transform="translate(${round(box.x, 2)} ${round(box.y + oy, 2)})" dominant-baseline="central">`;
  for (const ln of L.lines) {
    if (ln.marker && L.mode === 'h') out += `<text x="${round(ln.indent - measure(cssFont(s), ls, ln.marker) - s.fontSize * .35, 2)}" y="${round(ln.y, 2)}" ${attrs({})}>${xmlEsc(ln.marker)}</text>`;
    for (const g of ln.glyphs) {
      if (!g.t.trim()) continue;
      const st = runStyle(s, g.ri);
      if (g.center || g.rot) out += `<text transform="translate(${round(g.x, 2)} ${round(g.y, 2)})${g.rot ? ` rotate(${round(g.rot / D2R, 2)})` : ''}" text-anchor="middle" ${attrs(st)}>${xmlEsc(g.t)}</text>`;
      else out += `<text x="${round(g.x, 2)}" y="${round(g.y, 2)}" ${attrs(st)} xml:space="preserve">${xmlEsc(g.t)}</text>`;
    }
  }
  return out + '</g>';
}
function svgImageTag(r) {
  const url = r.canvas.toDataURL(canvasIsOpaque(r.canvas) ? 'image/jpeg' : 'image/png', .92);
  const t = r.rot ? ` transform="rotate(${round(r.rot, 2)} ${round(r.x + r.w / 2, 2)} ${round(r.y + r.h / 2, 2)})"` : '';
  return `<image x="${round(r.x, 2)}" y="${round(r.y, 2)}" width="${round(r.w, 2)}" height="${round(r.h, 2)}" href="${url}" preserveAspectRatio="none"${t}/>`;
}
function svgElement(e, defs) {
  if (e.hidden) return '';
  const op = e.opacity != null && e.opacity < 1 ? ` opacity="${round(e.opacity, 3)}"` : '';
  const wrap = body => `<g transform="${svgTransform(e)}"${op}>${body}</g>`;
  const vectorOk = !e.shadow;
  if (vectorOk && e.type === 'shape' && (!e.label || svgCanVectorText(e.label))) {
    const rec = new PathRec(); elShapePath(rec, e, 0);
    const fill = e.fill ? svgPaint(e.fill, -e.w / 2, -e.h / 2, e.w, e.h, defs) : 'none';
    if (fill !== null) {
      let body = `<path d="${rec.toString()}" fill="${fill}"${e.kind === 'ring' || e.kind === 'arc' ? ' fill-rule="evenodd"' : ''}/>`;
      const sw = e.strokeWidth || 0;
      if (sw > 0 && e.stroke) {
        const inner = ['rect', 'roundrect', 'ellipse'].includes(e.kind);
        const r2 = new PathRec(); elShapePath(r2, e, inner ? sw / 2 : 0);
        const dash = dashFor(e.dash, sw);
        body += `<path d="${r2.toString()}" fill="none" stroke="${toHex(paintCssSimple(e.stroke))}" stroke-width="${sw}" stroke-linejoin="round"${dash.length ? ` stroke-dasharray="${dash.join(' ')}"` : ''}${e.dash === 'dotted' ? ' stroke-linecap="round"' : ''}/>`;
      }
      if (e.label && specText(e.label)) {
        const b = shapeTextBox(e);
        body += svgTextSpec(e.label, b);
      }
      return wrap(body);
    }
  }
  if (vectorOk && e.type === 'text' && svgCanVectorText(e)) {
    const L = layoutSpec(e, e.w, e.h);
    const box = L.mode === 'c' ? { x: -L.width / 2, y: -L.height / 2, w: L.width, h: L.height } : L.mode === 'v' ? { x: e.w / 2 - L.width, y: -e.h / 2, w: L.width, h: e.h } : { x: -e.w / 2, y: -e.h / 2, w: e.w, h: e.h };
    return wrap(svgTextSpec(e, box));
  }
  if (vectorOk && e.type === 'qr') {
    const rs = qrRects(e);
    const bg = e.bg && e.bg !== 'transparent' ? `<rect x="${-e.w / 2}" y="${-e.h / 2}" width="${e.w}" height="${e.h}" fill="${toHex(e.bg)}"/>` : '';
    return wrap(bg + `<path d="${rs.map(r => `M${round(r.x - e.w / 2, 3)} ${round(r.y - e.h / 2, 3)}h${round(r.w, 3)}v${round(r.h, 3)}h${round(-r.w, 3)}z`).join('')}" fill="${toHex(e.fg || '#000')}"/>`);
  }
  if (vectorOk && e.type === 'barcode') {
    const b = barcodeRects(e);
    let body = e.bg && e.bg !== 'transparent' ? `<rect x="${-e.w / 2}" y="${-e.h / 2}" width="${e.w}" height="${e.h}" fill="${toHex(e.bg)}"/>` : '';
    body += `<path d="${b.rects.map(r => `M${round(r.x - e.w / 2, 3)} ${round(r.y - e.h / 2, 3)}h${round(r.w, 3)}v${round(r.h, 3)}h${round(-r.w, 3)}z`).join('')}" fill="${toHex(e.fg || '#000')}"/>`;
    if (e.showText && b.text) body += `<text x="0" y="${round(e.h / 2 - b.textH * .5, 2)}" text-anchor="middle" dominant-baseline="central" font-family="monospace" font-size="${round(b.textH, 2)}" fill="${toHex(e.fg || '#000')}">${xmlEsc(b.text)}</text>`;
    return wrap(body);
  }
  if (vectorOk && e.type === 'svg') {
    const src = svgApplied(e);
    if (src) return wrap(`<image x="${-e.w / 2}" y="${-e.h / 2}" width="${e.w}" height="${e.h}" preserveAspectRatio="none" href="data:image/svg+xml;base64,${bytesToBase64(te.encode(src))}"/>`);
  }
  return op ? `<g${op}>${svgImageTag(rasterizeEl({ ...e, opacity: 1 }))}</g>` : svgImageTag(rasterizeEl(e));
}
function pageSVG(pi, transparent = false) {
  const pg = S.doc.pages[pi], defs = [];
  let body = '';
  const bg = normPaint(pg.bg);
  const bgFill = isPaintObj(bg) && bg.type === 'image' ? null : svgPaint(bg || '#ffffff', 0, 0, pg.w, pg.h, defs);
  if (transparent) { }
  else if (bgFill) body += `<rect width="${pg.w}" height="${pg.h}" fill="${bgFill}"/>`;
  else {
    const c = document.createElement('canvas'); c.width = Math.round(pg.w * 2); c.height = Math.round(pg.h * 2);
    const g = c.getContext('2d'); g.scale(2, 2); paintBg(g, pg.bg, pg.w, pg.h);
    body += `<image width="${pg.w}" height="${pg.h}" href="${c.toDataURL('image/jpeg', .9)}"/>`;
  }
  for (const e of pg.els) body += svgElement(e, defs);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${pg.w}" height="${pg.h}" viewBox="0 0 ${pg.w} ${pg.h}">${defs.length ? `<defs>${defs.join('')}</defs>` : ''}<g clip-path="inset(0)">${body}</g></svg>`;
}

/* ---------- PDF ---------- */
function pageDpi() { return S.doc.dpi || 96; }
/** 頁面上的文字（隱形文字層） */
function pdfTextOps(pg) {
  const ops = [];
  const emit = (s, box, mat) => {
    const L = layoutSpec(s, box.w, box.h);
    let oy = 0;
    if (L.mode === 'h') { if (s.valign === 'middle') oy = (box.h - L.height) / 2; else if (s.valign === 'bottom') oy = box.h - L.height; }
    const fs = s.fontSize;
    ops.push(`q ${mat} cm BT /F1 ${round(fs, 2)} Tf 3 Tr`);
    const put = (t, x, y, wTarget, rot) => {
      t = t.replace(/[\uD800-\uDFFF]/g, '');
      if (!t) return;
      const tz = wTarget ? clamp(wTarget / (t.length * fs) * 100, 1, 1000) : 100;
      const yb = y + fs * .35;
      if (rot) { const c = Math.cos(rot), sn = Math.sin(rot); ops.push(`${round(tz, 2)} Tz ${round(c, 4)} ${round(sn, 4)} ${round(sn, 4)} ${round(-c, 4)} ${round(box.x + x, 2)} ${round(box.y + oy + y, 2)} Tm ${pdfHexText(t)} Tj`); }
      else ops.push(`${round(tz, 2)} Tz 1 0 0 -1 ${round(box.x + x, 2)} ${round(box.y + oy + yb, 2)} Tm ${pdfHexText(t)} Tj`);
    };
    for (const ln of L.lines) {
      if (L.mode === 'h' && ln.glyphs.length) {
        const t = ln.glyphs.map(g => g.t).join('');
        const x0 = ln.glyphs[0].x, last = ln.glyphs[ln.glyphs.length - 1];
        put(t, x0, ln.y, last.x + last.w - x0);
      } else for (const g of ln.glyphs) put(g.t, g.center ? g.x - fs / 2 : g.x, g.y, g.w, 0);
    }
    ops.push('ET Q');
  };
  for (const e of pg.els) {
    if (e.hidden) continue;
    const mat = () => { const a = (e.rot || 0) * D2R, c = Math.cos(a), s = Math.sin(a); return `${round(c, 5)} ${round(s, 5)} ${round(-s, 5)} ${round(c, 5)} ${round(e.x + e.w / 2, 2)} ${round(e.y + e.h / 2, 2)}`; };
    if (e.type === 'text') {
      const L = layoutSpec(e, e.w, e.h);
      const box = L.mode === 'c' ? { x: -L.width / 2, y: -L.height / 2, w: L.width, h: L.height } : L.mode === 'v' ? { x: e.w / 2 - L.width, y: -e.h / 2, w: L.width, h: e.h } : { x: -e.w / 2, y: -e.h / 2, w: e.w, h: e.h };
      emit(e, box, mat());
    } else if (e.type === 'shape' && e.label && specText(e.label)) emit(e.label, shapeTextBox(e), mat());
    else if (e.type === 'table' && e.cells) {
      const geo = tableGeom(e);
      e.cells.forEach((row, r) => row.forEach((cl, c) => {
        if (!cl || cl.hidden || !cl.spec || !specText(cl.spec)) return;
        const rc = cellRect(e, geo, r, c); if (!rc) return;
        const pad = e.pad || 0;
        emit(cl.spec, { x: rc.x - e.w / 2 + pad, y: rc.y - e.h / 2 + pad, w: rc.w - pad * 2, h: rc.h - pad * 2 }, mat());
      }));
    }
  }
  return ops.join('\n');
}
function cmykBytes(c) {
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const out = new Uint8Array(c.width * c.height * 4);
  for (let i = 0, j = 0; i < d.length; i += 4, j += 4) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const k = 1 - Math.max(r, g, b);
    if (k >= 1) { out[j + 3] = 255; continue; }
    const ik = 1 / (1 - k);
    out[j] = Math.round((1 - r - k) * ik * 255); out[j + 1] = Math.round((1 - g - k) * ik * 255); out[j + 2] = Math.round((1 - b - k) * ik * 255); out[j + 3] = Math.round(k * 255);
  }
  return out;
}
async function exportPDF(pages, o, progress) {
  const pdf = new PdfWriter(o.pdfPass || '');
  const print = o.pdfMode === 'print';
  const catalog = pdf.alloc(), pagesId = pdf.alloc(), infoId = pdf.alloc();
  const font = !print && o.pdfText && !o.pdfFlatten ? pdfTextFont(pdf) : 0;
  const kids = [];
  const dpi = pageDpi(), ptPerPx = 72 / dpi, mm = dpi / 25.4;
  for (let k = 0; k < pages.length; k++) {
    progress && progress(k / pages.length);
    const pi = pages[k], pg = S.doc.pages[pi];
    const bleed = print && o.bleed ? 3 * mm : 0, slug = print && o.marks ? 10 * mm : 0;
    const off = bleed + slug;
    const W = pg.w + off * 2, H = pg.h + off * 2;
    // 點陣頁面
    let scale;
    if (print) scale = Math.min(300 / dpi, 9000 / Math.max(pg.w + bleed * 2, pg.h + bleed * 2));
    else scale = o.pdfCompress ? Math.min(o.scale, 1.5) : o.scale;
    scale = maxScaleFor(pi, scale);
    const cw = Math.round((pg.w + bleed * 2) * scale), ch = Math.round((pg.h + bleed * 2) * scale);
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    g.scale(scale, scale);
    if (bleed) { paintBg(g, pg.bg, pg.w + bleed * 2, pg.h + bleed * 2); g.translate(bleed, bleed); renderPage(g, pi, scale, { transparent: true, quality: 'export' }); }
    else renderPage(g, pi, scale, { quality: 'export' });
    let imgId;
    if (print && o.cmyk) {
      const data = await zlibDeflate(cmykBytes(c));
      imgId = pdf.add(`<< /Type /XObject /Subtype /Image /Width ${cw} /Height ${ch} /ColorSpace /DeviceCMYK /BitsPerComponent 8 /Filter /FlateDecode >>`, data);
    } else {
      const q = print ? .95 : o.pdfCompress ? .7 : o.quality === 'limit' ? .85 : (QUALITY[o.quality] || .92);
      const jpg = await blobToBytes(await canvasToBlob(c, 'image/jpeg', q));
      imgId = pdf.add(`<< /Type /XObject /Subtype /Image /Width ${cw} /Height ${ch} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode >>`, jpg);
    }
    const k72 = round(ptPerPx, 6), Hpt = round(H * ptPerPx, 3);
    let cs = `q ${k72} 0 0 ${-k72} 0 ${Hpt} cm\n`;              // 之後以 px、左上為原點
    cs += `q ${round(pg.w + bleed * 2, 3)} 0 0 ${-round(pg.h + bleed * 2, 3)} ${round(slug, 3)} ${round(slug + pg.h + bleed * 2, 3)} cm /Im0 Do Q\n`;
    if (font) cs += `q 1 0 0 1 ${round(off, 3)} ${round(off, 3)} cm\n${pdfTextOps(pg)}\nQ\n`;
    if (print && o.marks) {
      const L = 6 * mm, gap = bleed + 1 * mm, lw = round(0.25 / ptPerPx, 3);
      cs += `${print && o.cmyk ? '1 1 1 1 K' : '0 0 0 RG'} ${lw} w\n`;
      const x0 = off, y0 = off, x1 = off + pg.w, y1 = off + pg.h;
      for (const [x, sx] of [[x0, -1], [x1, 1]]) for (const [y, sy] of [[y0, -1], [y1, 1]]) {
        cs += `${round(x + sx * gap, 2)} ${round(y, 2)} m ${round(x + sx * (gap + L), 2)} ${round(y, 2)} l S\n`;
        cs += `${round(x, 2)} ${round(y + sy * gap, 2)} m ${round(x, 2)} ${round(y + sy * (gap + L), 2)} l S\n`;
      }
    }
    cs += 'Q';
    const csId = pdf.add('<< /Filter /FlateDecode >>', await zlibDeflate(te.encode(cs)));
    const box = (a) => `[${round(a * ptPerPx, 3)} ${round(a * ptPerPx, 3)} ${round((W - a) * ptPerPx, 3)} ${round((H - a) * ptPerPx, 3)}]`;
    const extra = print ? ` /TrimBox ${box(off)} /BleedBox ${box(slug)}` : '';
    kids.push(pdf.add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${round(W * ptPerPx, 3)} ${Hpt}]${extra} /Resources << /XObject << /Im0 ${imgId} 0 R >>${font ? ` /Font << /F1 ${font} 0 R >>` : ''} >> /Contents ${csId} 0 R >>`));
    await sleep(0);
  }
  pdf.set(pagesId, `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`);
  pdf.set(catalog, `<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  pdf.set(infoId, `<< /Title ${pdf.str(infoId, S.doc.name || '')} /Producer ${pdf.str(infoId, '輕繪')} >>`);
  return pdf.build(catalog, infoId);
}

/* ---------- PPTX ---------- */
async function exportPPTX(pages) {
  const p0 = S.doc.pages[pages[0]];
  const W = p0.w, H = p0.h;
  const slides = [];
  const picOf = async (c, jpg) => blobToBytes(await canvasToBlob(c, jpg ? 'image/jpeg' : 'image/png', .9));
  for (const pi of pages) {
    const pg = S.doc.pages[pi];
    const s = Math.min(W / pg.w, H / pg.h), ox = (W - pg.w * s) / 2, oy = (H - pg.h * s) / 2;
    const items = [];
    const bg = normPaint(pg.bg);
    let bgHex = null;
    if (!isPaintObj(bg) && colorAlpha(bg || '#fff') >= 1 && s === 1) bgHex = toHex(bg || '#ffffff').slice(1).toUpperCase();
    else {
      const c = document.createElement('canvas'); c.width = Math.round(W * 2); c.height = Math.round(H * 2);
      const g = c.getContext('2d'); g.scale(2, 2); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.translate(ox, oy); g.scale(s, s); paintBg(g, pg.bg, pg.w, pg.h);
      items.push({ kind: 'pic', bytes: await picOf(c, true), ext: 'jpeg', x: 0, y: 0, w: W, h: H, name: '背景' });
    }
    for (const e of pg.els) {
      if (e.hidden) continue;
      if (e.type === 'text' && svgCanVectorText(e) && !(e.curve && Math.abs(e.curve) >= 1) && !e.shadow && s === 1 && !e.flipX && !e.flipY) {
        items.push({ kind: 'text', xml: pptxTextBody(e), x: e.x, y: e.y, w: e.w, h: e.h, rot: e.rot || 0, name: specText(e).slice(0, 30) });
        continue;
      }
      const r = rasterizeEl(e, 2);
      const opaque = canvasIsOpaque(r.canvas);
      items.push({ kind: 'pic', bytes: await picOf(r.canvas, opaque), ext: opaque ? 'jpeg' : 'png', x: ox + r.x * s, y: oy + r.y * s, w: r.w * s, h: r.h * s, rot: r.rot, name: typeof elName === 'function' ? elName(e) : e.type });
      await sleep(0);
    }
    slides.push({ bg: bgHex, items });
  }
  return buildPPTX(slides, W, H);
}

/* ---------- 主流程 ---------- */
async function runExport(o, progress) {
  if (S.editingText) finishTextEdit();
  await waitForImages();
  const pages = exportPages(o);
  if (!pages.length) throw new Error('沒有可下載的頁面（隱藏的頁面不會輸出）');
  const multi = pages.length > 1;
  if (o.fmt === 'pdf') return download(await exportPDF(pages, o, progress), `${safeName(S.doc.name)}.pdf`);
  if (o.fmt === 'gif') return download(await exportGIF(pages, o), `${safeName(S.doc.name)}.gif`);
  if (o.fmt === 'pptx') return download(await exportPPTX(pages), `${safeName(S.doc.name)}.pptx`);
  const files = [];
  for (let k = 0; k < pages.length; k++) {
    progress && progress(k / pages.length);
    const pi = pages[k];
    let blob, ext = o.fmt;
    if (o.fmt === 'svg') blob = new Blob([pageSVG(pi, o.transparent)], { type: 'image/svg+xml' });
    else blob = await rasterBlob(pi, o);
    files.push({ name: pageFileName(pi, ext, multi), data: new Uint8Array(await blob.arrayBuffer()), blob, store: o.fmt !== 'svg' });
    await sleep(0);
  }
  if (!multi) return download(files[0].blob, files[0].name);
  download(await makeZip(files), `${safeName(S.doc.name)}.zip`);
}

/* ---------- 大小預估 ---------- */
let estimateToken = 0;
async function estimateSize(o) {
  const tok = ++estimateToken;
  await sleep(250);
  if (tok !== estimateToken || !S.doc) return null;
  const pages = exportPages(o);
  if (!pages.length) return { text: '沒有頁面' };
  const pi = pages.includes(S.page) ? S.page : pages[0], pg = S.doc.pages[pi];
  const W = Math.round(pg.w * o.scale), H = Math.round(pg.h * o.scale);
  const dims = o.fmt === 'svg' || o.fmt === 'pptx' ? `${pg.w} × ${pg.h} px` : o.fmt === 'pdf' && o.pdfMode === 'print' ? `${round(pxToUnit(pg.w, 'mm', pageDpi()), 1)} × ${round(pxToUnit(pg.h, 'mm', pageDpi()), 1)} mm，300 dpi` : `${W} × ${H} px`;
  if (o.quality === 'limit' && ['jpg', 'webp', 'png'].includes(o.fmt)) return { dims, text: `每張 ≤ ${o.limitKB >= 1000 ? round(o.limitKB / 1000, 1) + ' MB' : o.limitKB + ' KB'}` };
  // 以小圖試編碼後推估
  const s = Math.min(1, 360 / Math.max(pg.w, pg.h));
  let c;
  try { c = renderPageToCanvas(pi, s); } catch (e) { return { dims, text: '' }; }
  const mime = o.fmt === 'png' || o.fmt === 'svg' ? 'image/png' : o.fmt === 'webp' ? 'image/webp' : 'image/jpeg';
  const q = o.fmt === 'pdf' ? (o.pdfMode === 'print' ? .95 : o.pdfCompress ? .7 : QUALITY[o.quality] || .85) : QUALITY[o.quality] || .92;
  const b = await canvasToBlob(c, mime, q);
  if (tok !== estimateToken) return null;
  let ratio = (W * H) / (c.width * c.height);
  if (o.fmt === 'pdf' && o.pdfMode === 'print') ratio = (pg.w * pg.h * (300 / pageDpi()) ** 2) / (c.width * c.height) * (o.cmyk ? 2.2 : 1);
  let per = b.size * Math.pow(ratio, .85);
  if (o.fmt === 'png' && o.png8) per *= .35;
  if (o.fmt === 'svg') per = 4000 + pg.els.filter(e => e.type === 'image').length * per / 2;
  if (o.fmt === 'pptx') per = 20000 + pg.els.filter(e => e.type !== 'text').length * 30000;
  if (o.fmt === 'gif') per = W * H * .45;
  const total = per * pages.length;
  const fmtB = n => n > 1e6 ? round(n / 1048576, 1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  return { dims, text: `約 ${fmtB(total)}${pages.length > 1 && !['pdf', 'gif', 'pptx'].includes(o.fmt) ? `（${pages.length} 個檔案，ZIP）` : ''}` };
}

/* ---------- 下載面板 ---------- */
function openExportPop(btn) {
  const o = exportSettings();
  const box = h('div', { class: 'pop-pad export-pop' });
  const save = () => localStorage.setItem('qh-export', JSON.stringify(o));
  const est = h('div', { class: 'export-est' });
  const refreshEst = () => { est.textContent = '估算中…'; estimateSize(o).then(r => { if (r) est.innerHTML = `<b>${r.dims || ''}</b><span>${r.text || ''}</span>`; }); };
  const build = () => {
    box.innerHTML = '';
    box.append(h('div', { class: 'pop-title big' }, '下載'));
    // 預設
    const presets = [...BUILTIN_PRESETS.map(p => ({ ...p, builtin: true })), ...userPresets()];
    const pr = h('select', { class: 'input sm' }, h('option', { value: '' }, '套用下載預設…'), presets.map((p, i) => h('option', { value: i }, p.name + (p.builtin ? '' : '（自訂）'))));
    pr.addEventListener('change', () => { const p = presets[+pr.value]; if (!p) return; const { name, builtin, ...rest } = p; Object.assign(o, EXPORT_DEFAULTS, rest); save(); build(); toast('已套用：' + name); });
    box.append(h('div', { class: 'row gap' }, pr,
      h('button', { class: 'cb-btn icon', 'data-tip': '另存目前設定為預設', html: icon('plus', 16), onclick: () => promptModal('預設名稱', `${o.fmt.toUpperCase()} ${o.quality === 'limit' ? o.limitKB + 'KB' : ''}`.trim(), name => { if (!name) return; const { pdfPass, ...rest } = o; saveUserPresets([...userPresets(), { ...rest, name }]); toast('已儲存預設'); openExportPop(btn); }) }),
      userPresets().length ? h('button', { class: 'cb-btn icon', 'data-tip': '管理自訂預設', html: icon('trash', 16), onclick: ev => { const r = ev.currentTarget.getBoundingClientRect(); showMenu(r.left, r.bottom + 4, userPresets().map((p, i) => ({ label: '刪除「' + p.name + '」', icon: 'trash', fn: () => { const a = userPresets(); a.splice(i, 1); saveUserPresets(a); openExportPop(btn); } }))); } }) : null));
    // 檔案類型
    box.append(h('div', { class: 'lbl' }, '檔案類型'));
    const grid = h('div', { class: 'fmt-grid' });
    for (const [k, lab] of FORMATS) grid.append(h('button', { class: 'fmt-btn' + (o.fmt === k ? ' on' : ''), onclick: () => { o.fmt = k; save(); build(); } }, lab));
    box.append(grid, h('div', { class: 'muted small' }, FORMATS.find(f => f[0] === o.fmt)[2]));
    const f = o.fmt;
    // 尺寸
    if (['png', 'jpg', 'webp', 'gif'].includes(f) || (f === 'pdf' && o.pdfMode === 'std')) box.append(sliderRow('尺寸倍率', o.scale, .25, 4, .25, v => { o.scale = v; save(); refreshEst(); }, null, '×'));
    // 品質
    if (['jpg', 'webp', 'png'].includes(f) || (f === 'pdf' && o.pdfMode === 'std')) {
      const opts = f === 'png' ? [['high', '原始'], ['limit', '限制大小']] : f === 'pdf' ? [['low', '低'], ['mid', '中'], ['high', '高']] : f === 'webp' ? [['low', '低'], ['mid', '中'], ['high', '高'], ['lossless', '無損'], ['limit', '限制']] : [['low', '低'], ['mid', '中'], ['high', '高'], ['limit', '限制大小']];
      if (!opts.some(x => x[0] === o.quality)) o.quality = 'high';
      box.append(h('div', { class: 'lbl' }, '品質'), segmented(opts, o.quality, v => { o.quality = v; save(); build(); }));
      if (o.quality === 'limit') box.append(h('div', { class: 'row gap' }, h('span', { class: 'small' }, '每張最大'), numInput(o.limitKB, v => { o.limitKB = Math.max(20, v); save(); refreshEst(); }, { step: 100, min: 20, dec: 0 }), h('span', { class: 'small' }, 'KB')));
    }
    if (f === 'png') {
      box.append(toggleRow('透明背景', o.transparent, v => { o.transparent = v; save(); }));
      box.append(toggleRow('壓縮檔案（256 色）', o.png8, v => { o.png8 = v; save(); refreshEst(); }));
    }
    if (f === 'webp') box.append(toggleRow('透明背景', o.transparent, v => { o.transparent = v; save(); }));
    if (f === 'pdf') {
      box.append(h('div', { class: 'lbl' }, 'PDF 類型'), segmented([['std', '標準'], ['print', '印刷用']], o.pdfMode, v => { o.pdfMode = v; save(); build(); }));
      if (o.pdfMode === 'std') {
        box.append(toggleRow('可選取文字', o.pdfText && !o.pdfFlatten, v => { o.pdfText = v; if (v) o.pdfFlatten = false; save(); build(); }));
        box.append(toggleRow('平面化（全部轉成圖片）', o.pdfFlatten, v => { o.pdfFlatten = v; save(); build(); }));
        box.append(toggleRow('壓縮檔案', o.pdfCompress, v => { o.pdfCompress = v; save(); refreshEst(); }));
      } else {
        box.append(h('div', { class: 'muted small' }, `300 dpi${S.doc.dpi ? '' : '（此設計以螢幕尺寸建立，印刷尺寸以 96 dpi 換算）'}`));
        box.append(toggleRow('出血 3 mm', o.bleed, v => { o.bleed = v; save(); }));
        box.append(toggleRow('裁切線', o.marks, v => { o.marks = v; save(); }));
        box.append(toggleRow('CMYK 色彩', o.cmyk, v => { o.cmyk = v; save(); refreshEst(); }));
        if (o.cmyk) box.append(h('div', { class: 'muted small' }, '以一般換算轉成 CMYK，螢幕上的鮮豔色彩印出來可能較暗，正式印刷前請向印刷廠確認。'));
      }
      const pw = h('input', { class: 'input sm', type: 'password', placeholder: '不設定', value: o.pdfPass || '', autocomplete: 'new-password' });
      pw.addEventListener('input', () => { o.pdfPass = pw.value; });
      pw.addEventListener('keydown', ev => ev.stopPropagation());
      box.append(h('div', { class: 'select-row' }, h('label', {}, '開啟密碼'), pw));
    }
    if (f === 'gif') {
      box.append(h('div', { class: 'muted small' }, '選一頁為靜態圖，多頁會變成輪播動圖。'));
      box.append(sliderRow('每頁停留', o.gifDelay, .2, 10, .1, v => { o.gifDelay = v; save(); }, null, '秒'));
      box.append(toggleRow('重複播放', o.gifLoop, v => { o.gifLoop = v; save(); }));
    }
    if (f === 'svg') box.append(toggleRow('透明背景', o.transparent, v => { o.transparent = v; save(); }));
    if (f === 'svg') box.append(h('div', { class: 'muted small' }, '形狀、一般文字、QR code、條碼與圖示會保留向量；照片與特效會轉成圖片。'));
    if (f === 'pptx') box.append(h('div', { class: 'muted small' }, '一般文字可在簡報軟體中編輯；有特效或彎曲的文字與其他元素會轉成圖片。'));
    // 頁面
    if (S.doc.pages.length > 1) {
      const hiddenN = S.doc.pages.filter(p => p.hidden).length;
      box.append(h('div', { class: 'lbl' }, '頁面'), segmented([['all', `全部（${S.doc.pages.length - hiddenN}）`], ['cur', `此頁（${S.page + 1}）`], ['custom', '自訂']], o.pages, v => { o.pages = v; save(); build(); }));
      if (o.pages === 'custom') {
        const ci = h('input', { class: 'input sm', placeholder: '例如 1-3, 5', value: o.custom || '' });
        ci.addEventListener('input', () => { o.custom = ci.value; save(); refreshEst(); });
        ci.addEventListener('keydown', ev => ev.stopPropagation());
        box.append(ci);
      }
      if (hiddenN && o.pages !== 'cur') box.append(h('div', { class: 'muted small' }, `${hiddenN} 個隱藏頁面不會輸出`));
    }
    box.append(est);
    const prog = h('div', { class: 'export-prog' }, h('i'));
    box.append(h('button', {
      class: 'btn primary full big', onclick: async ev => {
        const b = ev.currentTarget; b.disabled = true; b.textContent = '處理中…';
        box.append(prog);
        save();
        try {
          await runExport(o, p => prog.firstChild.style.width = Math.round(p * 100) + '%');
          closePop(); toast('下載完成');
        } catch (err) { console.error(err); toast('下載失敗：' + err.message); b.disabled = false; b.textContent = '下載'; prog.remove(); }
      },
    }, '下載'));
    refreshEst();
  };
  build();
  openPop(btn, box, { width: 330, alignRight: true, force: true });
}
