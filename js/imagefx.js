'use strict';
/* ---------- 圖片調整：白平衡、光線、色彩、HSL、紋理、濾鏡、雙色調、模糊筆刷 ---------- */

const ADJ_KEYS = ['temperature', 'tint', 'brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'vibrance', 'saturation', 'sharpness', 'clarity', 'vignette', 'blur'];
const ADJ_LABELS = {
  temperature: '色溫', tint: '色調', brightness: '亮度', contrast: '對比', highlights: '亮部', shadows: '陰影', whites: '白色', blacks: '黑色',
  vibrance: '自然飽和度', saturation: '飽和度', sharpness: '銳利度', clarity: '清晰度', vignette: '暈影', blur: '模糊',
};
const HSL_BANDS = [
  { k: 'red', n: '紅', h: 0, c: '#ef4444' }, { k: 'orange', n: '橙', h: 30, c: '#f97316' }, { k: 'yellow', n: '黃', h: 58, c: '#eab308' },
  { k: 'green', n: '綠', h: 120, c: '#22c55e' }, { k: 'aqua', n: '青', h: 180, c: '#06b6d4' }, { k: 'blue', n: '藍', h: 225, c: '#3b82f6' },
  { k: 'purple', n: '紫', h: 275, c: '#a855f7' }, { k: 'magenta', n: '洋紅', h: 320, c: '#ec4899' },
];
/** 濾鏡＝一組調整值（強度 0–100 混合） */
const FILTERS = [
  { k: 'natural', n: '自然', a: { contrast: 8, vibrance: 15, clarity: 10 } },
  { k: 'warm', n: '暖陽', a: { temperature: 35, saturation: 10, highlights: -5 } },
  { k: 'cool', n: '冷調', a: { temperature: -35, tint: -5, contrast: 6 } },
  { k: 'vivid', n: '鮮豔', a: { saturation: 40, contrast: 18, vibrance: 20 } },
  { k: 'soft', n: '柔和', a: { contrast: -25, highlights: -10, shadows: 25, saturation: -10, brightness: 6 } },
  { k: 'vintage', n: '復古', a: { temperature: 25, saturation: -35, contrast: -18, blacks: 30, vignette: 35, tint: 6 } },
  { k: 'fade', n: '褪色', a: { blacks: 45, contrast: -22, saturation: -20 } },
  { k: 'drama', n: '戲劇', a: { contrast: 40, clarity: 35, saturation: -15, vignette: 30, shadows: -15 } },
  { k: 'bw', n: '黑白', a: { saturation: -100, contrast: 12 } },
  { k: 'noir', n: '濃黑白', a: { saturation: -100, contrast: 45, blacks: -20, vignette: 25 } },
  { k: 'accent', n: '單色強調', a: {}, accent: true },
];
const DUOTONES = [['#1e1b4b', '#f472b6'], ['#0f172a', '#38bdf8'], ['#3f1d0b', '#fcd34d'], ['#052e16', '#a3e635'], ['#111827', '#f9fafb'], ['#4c1d95', '#fb923c']];

const fxCache = new Map();       // key → canvas
let fxPending = null;
function invalidateImageFx(asset) { for (const k of [...fxCache.keys()]) if (k.startsWith(asset + '|')) fxCache.delete(k); }
function hasImageFx(e) {
  const a = e.adj || {};
  return ADJ_KEYS.some(k => a[k]) || (a.hsl && Object.values(a.hsl).some(b => b && (b.h || b.s || b.l))) || (e.filter && e.filter.k && (e.filter.v == null || e.filter.v > 0)) || e.duotone || e.blurMask;
}
function fxKey(e, size) { return e.asset + '|' + size + '|' + JSON.stringify([e.adj, e.filter, e.duotone, e.blurMask, e.blurAmt]); }

/**
 * 取得要畫的圖片來源（已套用調整）
 * quality: 'auto'（畫面，先預覽後補高解析）| 'export'（同步完整解析度）
 */
function imageSource(e, quality = 'auto') {
  const img = ensureImage(e.asset);
  if (!img || !img.naturalWidth) return null;
  if (!hasImageFx(e)) return img;
  const big = Math.min(4096, Math.max(img.naturalWidth, img.naturalHeight));
  if (quality === 'export') {
    const k = fxKey(e, big);
    if (!fxCache.has(k)) fxCache.set(k, processImage(img, e, big));
    return fxCache.get(k);
  }
  const full = Math.min(big, 2048), kf = fxKey(e, full);
  if (fxCache.has(kf)) return fxCache.get(kf);
  const kp = fxKey(e, 640);
  if (!fxCache.has(kp)) { fxCache.set(kp, processImage(img, e, Math.min(640, big))); trimFxCache(); }
  clearTimeout(fxPending);
  const snapE = clone({ asset: e.asset, adj: e.adj, filter: e.filter, duotone: e.duotone, blurMask: e.blurMask, blurAmt: e.blurAmt });
  fxPending = setTimeout(() => { fxCache.set(kf, processImage(img, snapE, full)); trimFxCache(); requestRender(); }, 180);
  return fxCache.get(kp);
}
function trimFxCache() { while (fxCache.size > 24) fxCache.delete(fxCache.keys().next().value); }

const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function processImage(img, e, maxDim) {
  const s = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const W = Math.max(1, Math.round(img.naturalWidth * s)), H = Math.max(1, Math.round(img.naturalHeight * s));
  const cv0 = document.createElement('canvas'); cv0.width = W; cv0.height = H;
  const g = cv0.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, W, H);
  const a = e.adj || {};
  const id = g.getImageData(0, 0, W, H), d = id.data;
  const f = e.filter && e.filter.k ? FILTERS.find(x => x.k === e.filter.k) : null;
  const fInt = f ? (e.filter.v == null ? 100 : e.filter.v) / 100 : 0;
  const needPix = ADJ_KEYS.some(k => k !== 'blur' && k !== 'sharpness' && k !== 'clarity' && a[k]) || (a.hsl && Object.keys(a.hsl).length) || f || e.duotone;
  if (needPix) {
    let accentHue = null;
    if (f && f.accent) accentHue = e.filter.hue != null ? e.filter.hue : dominantHue(d);
    const hslAdj = a.hsl ? HSL_BANDS.map(b => a.hsl[b.k] || null) : null;
    const anyHsl = hslAdj && hslAdj.some(b => b && (b.h || b.s || b.l));
    const duo = e.duotone ? [parseColor(e.duotone.a), parseColor(e.duotone.b), e.duotone.v == null ? 1 : e.duotone.v / 100] : null;
    const cx = W / 2, cy = H / 2, rmax = Math.hypot(cx, cy);
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      let r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255;
      [r, gg, b] = applyAdj(r, gg, b, a);
      if (anyHsl) [r, gg, b] = applyHsl(r, gg, b, hslAdj);
      if (f) {
        let fr, fg, fb;
        if (f.accent) {
          const hs = rgbToHsl({ r: r * 255, g: gg * 255, b: b * 255 });
          const dh = Math.min(Math.abs(hs.h - accentHue), 360 - Math.abs(hs.h - accentHue));
          const keep = 1 - smooth(18, 40, dh);
          const l = .299 * r + .587 * gg + .114 * b;
          fr = l + (r - l) * keep; fg = l + (gg - l) * keep; fb = l + (b - l) * keep;
        } else[fr, fg, fb] = applyAdj(r, gg, b, f.a);
        if (f.a.vignette) { const k = vign(p % W, (p / W) | 0, cx, cy, rmax, f.a.vignette); fr *= k; fg *= k; fb *= k; }
        r += (fr - r) * fInt; gg += (fg - gg) * fInt; b += (fb - b) * fInt;
      }
      if (duo) {
        const l = clamp(.299 * r + .587 * gg + .114 * b, 0, 1);
        const dr = (duo[0].r + (duo[1].r - duo[0].r) * l) / 255, dg = (duo[0].g + (duo[1].g - duo[0].g) * l) / 255, db = (duo[0].b + (duo[1].b - duo[0].b) * l) / 255;
        r += (dr - r) * duo[2]; gg += (dg - gg) * duo[2]; b += (db - b) * duo[2];
      }
      if (a.vignette) { const k = vign(p % W, (p / W) | 0, cx, cy, rmax, a.vignette); r *= k; gg *= k; b *= k; if (a.vignette < 0) { r = 1 - (1 - r) * k; gg = 1 - (1 - gg) * k; b = 1 - (1 - b) * k; } }
      d[i] = r * 255; d[i + 1] = gg * 255; d[i + 2] = b * 255;
    }
  }
  if (a.sharpness || a.clarity) {
    if (a.clarity) unsharp(d, W, H, Math.max(2, Math.round(Math.max(W, H) / 80)), a.clarity / 100 * .7);
    if (a.sharpness) unsharp(d, W, H, 1, a.sharpness / 100 * (a.sharpness > 0 ? 1.4 : .9));
  }
  g.putImageData(id, 0, 0);
  let out = cv0;
  if (a.blur > 0) {
    const c2 = document.createElement('canvas'); c2.width = W; c2.height = H;
    const g2 = c2.getContext('2d');
    g2.filter = `blur(${a.blur / 100 * Math.max(W, H) * .025}px)`;
    g2.drawImage(cv0, 0, 0); out = c2;
  }
  if (e.blurMask) {
    const mimg = ensureImage(e.blurMask);
    if (mimg && mimg.naturalWidth) {
      const bl = document.createElement('canvas'); bl.width = W; bl.height = H;
      const gb = bl.getContext('2d');
      gb.filter = `blur(${(e.blurAmt || 50) / 100 * Math.max(W, H) * .02}px)`;
      gb.drawImage(out, 0, 0); gb.filter = 'none';
      gb.globalCompositeOperation = 'destination-in'; gb.drawImage(mimg, 0, 0, W, H);
      const fin = document.createElement('canvas'); fin.width = W; fin.height = H;
      const gf = fin.getContext('2d'); gf.drawImage(out, 0, 0); gf.drawImage(bl, 0, 0);
      out = fin;
    }
  }
  return out;
}
function vign(x, y, cx, cy, rmax, v) {
  const t = Math.hypot(x - cx, y - cy) / rmax;
  return 1 - Math.abs(v) / 100 * .85 * smooth(.35, 1.05, t);
}
function applyAdj(r, g, b, a) {
  if (a.temperature) { const t = a.temperature / 100 * .12; r += t; b -= t; }
  if (a.tint) { const t = a.tint / 100 * .1; g -= t; r += t * .5; b += t * .5; }
  if (a.brightness) {
    const k = a.brightness / 100;
    if (k > 0) { r += (1 - r) * k * .5; g += (1 - g) * k * .5; b += (1 - b) * k * .5; }
    else { r *= 1 + k * .6; g *= 1 + k * .6; b *= 1 + k * .6; }
  }
  if (a.contrast) { const k = 1 + a.contrast / 100 * (a.contrast > 0 ? 1 : .8); r = (r - .5) * k + .5; g = (g - .5) * k + .5; b = (b - .5) * k + .5; }
  if (a.highlights || a.shadows || a.whites || a.blacks) {
    const l = clamp(.299 * r + .587 * g + .114 * b, 0, 1);
    let dv = 0;
    if (a.highlights) dv += a.highlights / 100 * .3 * smooth(.45, 1, l);
    if (a.shadows) dv += a.shadows / 100 * .3 * (1 - smooth(0, .55, l));
    if (a.whites) dv += a.whites / 100 * .18 * smooth(.7, 1, l);
    if (a.blacks) dv += a.blacks / 100 * .18 * (1 - smooth(0, .3, l));
    r += dv; g += dv; b += dv;
  }
  if (a.saturation || a.vibrance) {
    const l = .299 * r + .587 * g + .114 * b;
    let k = 1 + (a.saturation || 0) / 100;
    if (a.vibrance) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx - mn; k += a.vibrance / 100 * (1 - sat) * 1.2; }
    k = Math.max(0, k);
    r = l + (r - l) * k; g = l + (g - l) * k; b = l + (b - l) * k;
  }
  return [clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1)];
}
function applyHsl(r, g, b, bands) {
  const hs = rgbToHsl({ r: r * 255, g: g * 255, b: b * 255 });
  if (hs.s < .02) return [r, g, b];
  let dh = 0, ds = 0, dl = 0;
  HSL_BANDS.forEach((bd, i) => {
    const v = bands[i]; if (!v) return;
    const dist = Math.min(Math.abs(hs.h - bd.h), 360 - Math.abs(hs.h - bd.h));
    const w = 1 - smooth(0, 45, dist);
    if (w <= 0) return;
    dh += (v.h || 0) / 100 * 30 * w; ds += (v.s || 0) / 100 * w; dl += (v.l || 0) / 100 * w;
  });
  const sw = hs.s;
  const o = hslToRgb({ h: (hs.h + dh + 360) % 360, s: clamp(hs.s * (1 + ds), 0, 1), l: clamp(hs.l + dl * .25 * sw, 0, 1) });
  return [o.r / 255, o.g / 255, o.b / 255];
}
function dominantHue(d) {
  const hist = new Float32Array(36);
  for (let i = 0; i < d.length; i += 16) {
    const hs = rgbToHsl({ r: d[i], g: d[i + 1], b: d[i + 2] });
    if (hs.s > .3 && hs.l > .15 && hs.l < .85) hist[Math.floor(hs.h / 10) % 36] += hs.s;
  }
  let best = 0; for (let i = 1; i < 36; i++) if (hist[i] > hist[best]) best = i;
  return best * 10 + 5;
}
/** 銳利化（反銳化遮罩），r = 模糊半徑 */
function unsharp(d, W, H, r, amt) {
  const n = W * H, lum = new Float32Array(n);
  for (let i = 0, p = 0; p < n; i += 4, p++) lum[p] = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2];
  const bl = boxBlur(lum, W, H, r);
  for (let i = 0, p = 0; p < n; i += 4, p++) {
    const dv = (lum[p] - bl[p]) * amt;
    d[i] = clamp(d[i] + dv, 0, 255); d[i + 1] = clamp(d[i + 1] + dv, 0, 255); d[i + 2] = clamp(d[i + 2] + dv, 0, 255);
  }
}
function boxBlur(src, W, H, r) {
  const tmp = new Float32Array(W * H), out = new Float32Array(W * H), k = 1 / (2 * r + 1);
  for (let y = 0; y < H; y++) {
    let acc = 0; const row = y * W;
    for (let x = -r; x <= r; x++) acc += src[row + clamp(x, 0, W - 1)];
    for (let x = 0; x < W; x++) { tmp[row + x] = acc * k; acc += src[row + Math.min(W - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[clamp(y, 0, H - 1) * W + x];
    for (let y = 0; y < H; y++) { out[y * W + x] = acc * k; acc += tmp[Math.min(H - 1, y + r + 1) * W + x] - tmp[Math.max(0, y - r) * W + x]; }
  }
  return out;
}
