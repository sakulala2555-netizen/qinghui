'use strict';
/* ---------- 本機 AI：去背、魔法橡皮擦、魔法抓取、抓取文字 ---------- */
/* 模型第一次使用時下載並存在瀏覽器快取（Cache Storage），之後可離線使用。 */

const HF = 'https://huggingface.co/';
const AI_MODELS = {
  bgSmall: { url: HF + 'xrds/isnet-general-onnx-int8/resolve/main/onnx/model_quantized.onnx', mb: 44, name: '去背（小模型）', ep: 'wasm' },
  bgLarge: { url: HF + 'onnx-community/BiRefNet_lite-ONNX/resolve/main/onnx/model.onnx', mb: 224, name: '去背（大模型）', ep: 'webgpu' },
  inpaint: { url: HF + 'andraniksargsyan/migan/resolve/main/migan_pipeline_v2.onnx', mb: 28, name: '背景補全', ep: 'wasm' },
  samEnc: { url: HF + 'Xenova/slimsam-77-uniform/resolve/main/onnx/vision_encoder_quantized.onnx', mb: 9, name: '物件辨識（編碼）', ep: 'wasm' },
  samDec: { url: HF + 'Xenova/slimsam-77-uniform/resolve/main/onnx/prompt_encoder_mask_decoder_quantized.onnx', mb: 5, name: '物件辨識（解碼）', ep: 'wasm' },
  ocrDet: { url: HF + 'webnn/PP-OCRv5-ONNX/resolve/main/ch_PP-OCRv5_det.onnx', mb: 5, name: '文字偵測', ep: 'wasm' },
  ocrRec: { url: HF + 'webnn/PP-OCRv5-ONNX/resolve/main/ch_PP-OCRv5_rec.onnx', mb: 17, name: '文字辨識', ep: 'wasm' },
  ocrDict: { url: HF + 'webnn/PP-OCRv5-ONNX/resolve/main/ch_PP-OCRv5_dict.txt', mb: .1, name: '文字辨識字典', raw: true },
};
const MODEL_CACHE = 'qh-models-v1';
const MEAN_IN = [0.485, 0.456, 0.406], STD_IN = [0.229, 0.224, 0.225];

/* ---------- ONNX Runtime ---------- */
let ortReady = null;
function loadOrt() {
  if (ortReady) return ortReady;
  ortReady = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'vendor/ort/ort.min.js';
    s.onload = () => {
      const base = new URL('vendor/ort/', location.href).href;
      ort.env.wasm.wasmPaths = base;
      ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
      ort.env.logLevel = 'error';
      res(ort);
    };
    s.onerror = () => { ortReady = null; rej(new Error('無法載入 AI 執行環境')); };
    document.head.append(s);
  });
  return ortReady;
}
async function modelCached(key) {
  try { const c = await caches.open(MODEL_CACHE); return !!(await c.match(AI_MODELS[key].url)); } catch (e) { return false; }
}
async function fetchModel(key, onProg) {
  const m = AI_MODELS[key];
  let cache = null;
  try { cache = await caches.open(MODEL_CACHE); const hit = await cache.match(m.url); if (hit) return hit.arrayBuffer(); } catch (e) { }
  if (!navigator.onLine) throw new Error(`第一次使用「${m.name}」需要連上網路下載模型`);
  const resp = await fetch(m.url, { mode: 'cors' });
  if (!resp.ok) throw new Error(`下載模型失敗（${resp.status}）`);
  const total = +resp.headers.get('content-length') || m.mb * 1048576;
  const reader = resp.body.getReader(), chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length;
    onProg && onProg(Math.min(1, got / total), got);
  }
  const buf = concatBytes(chunks);
  if (cache) { try { await cache.put(m.url, new Response(buf, { headers: { 'content-type': 'application/octet-stream' } })); } catch (e) { console.warn('cache put', e); } }
  return buf.buffer;
}
const sessions = {};
async function getSession(key, ui) {
  if (sessions[key]) return sessions[key];
  await loadOrt();
  const m = AI_MODELS[key];
  ui && ui.set(`準備${m.name}…`, null);
  const cached = await modelCached(key);
  const buf = await fetchModel(key, (p, got) => ui && ui.set(`下載${m.name}模型 ${Math.round(got / 1048576)} / ${m.mb} MB${cached ? '' : '（只需下載一次）'}`, p));
  ui && ui.set(`載入${m.name}…`, null);
  const opts = { graphOptimizationLevel: 'all' };
  let s = null;
  if (m.ep === 'webgpu' && navigator.gpu) {
    try { s = await ort.InferenceSession.create(buf, { ...opts, executionProviders: ['webgpu', 'wasm'] }); }
    catch (e) { console.warn('webgpu 無法使用，改用 CPU', e); }
  }
  if (!s) s = await ort.InferenceSession.create(buf, { ...opts, executionProviders: ['wasm'] });
  sessions[key] = s;
  return s;
}
let ocrDict = null;
async function getDict(ui) {
  if (ocrDict) return ocrDict;
  const buf = await fetchModel('ocrDict');
  ocrDict = td.decode(new Uint8Array(buf)).split(/\r?\n/);
  if (ocrDict[ocrDict.length - 1] === '') ocrDict.pop();
  return ocrDict;
}

/* ---------- 進度視窗 ---------- */
function aiBusy(title) {
  const txt = h('div', { class: 'ai-busy-txt' }, '準備中…');
  const bar = h('div', { class: 'ai-busy-bar' }, h('i'));
  const box = h('div', { class: 'ai-busy' }, h('div', { class: 'ai-busy-card' }, h('div', { class: 'ai-busy-title' }, h('span', { class: 'spinner' }), title), txt, bar));
  document.body.append(box);
  return {
    set(t, p) { txt.textContent = t; bar.classList.toggle('indet', p == null); if (p != null) bar.firstChild.style.width = Math.round(p * 100) + '%'; },
    done() { box.remove(); },
  };
}
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
async function aiRun(title, fn) {
  const ui = aiBusy(title);
  try { await nextFrame(); return await fn(ui); }
  catch (err) { console.error(err); toast('AI 處理失敗：' + (err.message || err), 4500); return null; }
  finally { ui.done(); }
}

/* ---------- 影像工具 ---------- */
function newCanvas(w, hh) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); return c; }
const ctx2d = c => c.getContext('2d', { willReadFrequently: true });
async function assetCanvas(asset, maxDim = 4096) {
  const img = ensureImage(asset);
  if (!img.complete || !img.naturalWidth) await new Promise((r, j) => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', () => j(new Error('圖片載入失敗')), { once: true }); });
  const s = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const c = newCanvas(img.naturalWidth * s, img.naturalHeight * s);
  ctx2d(c).drawImage(img, 0, 0, c.width, c.height);
  return c;
}
function hasAlpha(c) {
  const d = ctx2d(c).getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4 * 3) if (d[i] < 250) return true;
  return false;
}
function canvasAsset(c, forcePng) {
  const png = forcePng || hasAlpha(c);
  return addAsset(c.toDataURL(png ? 'image/png' : 'image/jpeg', .93));
}
/** 畫布 → NCHW float32；fit: 'stretch' | 'pad'（左上對齊補零） */
function toTensor(src, W, H, { mean = [0, 0, 0], std = [1, 1, 1], scale = 1 / 255, bgr = false, fit = 'stretch' } = {}) {
  const c = newCanvas(W, H), g = ctx2d(c);
  let dw = W, dh = H;
  if (fit === 'pad') { const s = Math.min(W / src.width, H / src.height); dw = Math.round(src.width * s); dh = Math.round(src.height * s); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }
  g.drawImage(src, 0, 0, dw, dh);
  const d = g.getImageData(0, 0, W, H).data, n = W * H, out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) {
      const ch = bgr ? 2 - k : k;
      const inside = fit !== 'pad' || ((i % W) < dw && Math.floor(i / W) < dh);
      out[k * n + i] = inside ? (d[i * 4 + ch] * scale - mean[k]) / std[k] : 0;
    }
  }
  return { data: out, dw, dh };
}
/** 灰階 Float 遮罩 (mw×mh, 0..1) → 指定尺寸的 alpha 畫布 */
function maskToCanvas(mask, mw, mh, W, H, cropW = mw, cropH = mh) {
  const m = newCanvas(mw, mh), g = ctx2d(m), id = g.createImageData(mw, mh);
  for (let i = 0; i < mw * mh; i++) { const v = Math.round(clamp(mask[i], 0, 1) * 255); id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = 255; id.data[i * 4 + 3] = v; }
  g.putImageData(id, 0, 0);
  const out = newCanvas(W, H), go = ctx2d(out);
  go.imageSmoothingQuality = 'high';
  go.drawImage(m, 0, 0, cropW, cropH, 0, 0, W, H);
  return out;
}
function applyAlphaMask(src, maskC) {
  const out = newCanvas(src.width, src.height), g = ctx2d(out);
  g.drawImage(src, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(maskC, 0, 0, out.width, out.height);
  return out;
}
/** 遮罩畫布（alpha>0 = 要補的區域）→ 補背景 */
async function inpaint(src, holeC, ui, dilate = 6) {
  const s = await getSession('inpaint', ui);
  ui && ui.set('AI 正在補上背景…', null);
  await nextFrame();
  const W = src.width, H = src.height;
  const sd = ctx2d(src).getImageData(0, 0, W, H).data;
  const hc = newCanvas(W, H), hg = ctx2d(hc);
  if (dilate > 0) { hg.filter = `blur(${dilate / 2}px)`; }
  hg.drawImage(holeC, 0, 0, W, H);
  const hd = hg.getImageData(0, 0, W, H).data;
  const img = new Uint8Array(3 * W * H), mask = new Uint8Array(W * H);
  let any = false;
  for (let i = 0; i < W * H; i++) {
    img[i] = sd[i * 4]; img[W * H + i] = sd[i * 4 + 1]; img[2 * W * H + i] = sd[i * 4 + 2];
    const hole = hd[i * 4 + 3] > 8;
    mask[i] = hole ? 0 : 255; if (hole) any = true;
  }
  if (!any) return src;
  const r = await s.run({ image: new ort.Tensor('uint8', img, [1, 3, H, W]), mask: new ort.Tensor('uint8', mask, [1, 1, H, W]) });
  const o = r.result.data, out = newCanvas(W, H), g = ctx2d(out), id = g.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { id.data[i * 4] = o[i]; id.data[i * 4 + 1] = o[W * H + i]; id.data[i * 4 + 2] = o[2 * W * H + i]; id.data[i * 4 + 3] = sd[i * 4 + 3]; }
  g.putImageData(id, 0, 0);
  return out;
}
/** 圖片像素座標 → 頁面座標 */
function assetMapper(e, iw, ih) {
  const cr = e.crop || { x: 0, y: 0, w: 1, h: 1 };
  const sx = e.w / (cr.w * iw), sy = e.h / (cr.h * ih);
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2, a = (e.rot || 0) * D2R;
  return {
    sx, sy,
    pt(px, py) {
      let lx = (px / iw - cr.x) / cr.w * e.w - e.w / 2, ly = (py / ih - cr.y) / cr.h * e.h - e.h / 2;
      if (e.flipX) lx = -lx; if (e.flipY) ly = -ly;
      return { x: cx + lx * Math.cos(a) - ly * Math.sin(a), y: cy + lx * Math.sin(a) + ly * Math.cos(a) };
    },
  };
}
function setElAsset(e, assetId) {
  e.asset = assetId;
  invalidateImageFx(assetId);
  ensureImage(assetId);
  commit(); requestRender(); refreshUI();
  if (S.panel === 'ai' || S.panel === 'imgedit') renderPanel();
}
function imageTarget(e) {
  e = e && getEl(e.id);
  if (!e || e.type !== 'image' || !e.asset) { toast('請先選取一張圖片'); return null; }
  if (isLocked(e)) { toast('這張圖片已鎖定'); return null; }
  return e;
}

/* ---------- 去背 ---------- */
async function bgMask(src, ui) {
  const large = (localStorage.getItem('qh-bg-model') || 'small') === 'large';
  if (large) {
    const s = await getSession('bgLarge', ui);
    ui.set('AI 正在去背（大模型，需要一些時間）…', null); await nextFrame();
    const t = toTensor(src, 1024, 1024, { mean: MEAN_IN, std: STD_IN });
    const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', t.data, [1, 3, 1024, 1024]) });
    const o = r[s.outputNames[0]].data, m = new Float32Array(1024 * 1024);
    for (let i = 0; i < m.length; i++) m[i] = 1 / (1 + Math.exp(-o[i]));
    return maskToCanvas(m, 1024, 1024, src.width, src.height);
  }
  const s = await getSession('bgSmall', ui);
  ui.set('AI 正在去背…', null); await nextFrame();
  const t = toTensor(src, 1024, 1024, { mean: [.5, .5, .5], std: [1, 1, 1] });
  const r = await s.run({ input: new ort.Tensor('float32', t.data, [1, 3, 1024, 1024]) });
  const o = r.output.data;
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < o.length; i++) { if (o[i] < mn) mn = o[i]; if (o[i] > mx) mx = o[i]; }
  const m = new Float32Array(1024 * 1024), rg = mx - mn || 1;
  for (let i = 0; i < m.length; i++) m[i] = (o[i] - mn) / rg;
  return maskToCanvas(m, 1024, 1024, src.width, src.height);
}
async function aiRemoveBg(e) {
  e = imageTarget(e); if (!e) return;
  if ((localStorage.getItem('qh-bg-model') || 'small') === 'large' && !(await modelCached('bgLarge'))) {
    const ok = await new Promise(r => {
      openModal('下載大模型', h('div', { class: 'col' }, h('p', {}, '大模型去背更細緻（頭髮、毛邊），第一次使用需要下載約 224 MB，處理一張圖也會比較久。要繼續嗎？'),
        h('div', { class: 'row end' }, h('button', { class: 'btn', onclick: () => { closeModal(); r(false); } }, '取消'), h('button', { class: 'btn primary', onclick: () => { closeModal(); r(true); } }, '下載並去背'))), { width: 420 });
    });
    if (!ok) return;
  }
  await aiRun('去背', async ui => {
    const src = await assetCanvas(e.origAsset || e.asset);
    const mask = await bgMask(src, ui);
    const out = applyAlphaMask(src, mask);
    if (!e.origAsset) e.origAsset = e.asset;
    setElAsset(e, canvasAsset(out, true));
    toast('去背完成，可用筆刷擦除或還原細節');
  });
}

/* ---------- 全螢幕編輯層（筆刷／點選） ---------- */
function aiEditor({ title, src, hint, toolbar, onPointer, paint }) {
  const root = h('div', { class: 'ai-ed' });
  const cvs = h('canvas', { class: 'ai-ed-cv' });
  const bar = h('div', { class: 'ai-ed-bar' }, h('div', { class: 'ai-ed-title' }, title), h('div', { class: 'ai-ed-tools' }, ...toolbar));
  const stage = h('div', { class: 'ai-ed-stage' }, cvs);
  const hintEl = h('div', { class: 'ai-ed-hint' }, hint || '');
  root.append(bar, stage, hintEl);
  document.body.append(root);
  const g = cvs.getContext('2d');
  const view = { k: 1, ox: 0, oy: 0 };
  const layout = () => {
    const r = stage.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    cvs.width = r.width * dpr; cvs.height = r.height * dpr; cvs.style.width = r.width + 'px'; cvs.style.height = r.height + 'px';
    view.k = Math.min((r.width - 40) / src.width, (r.height - 40) / src.height);
    view.ox = (r.width - src.width * view.k) / 2; view.oy = (r.height - src.height * view.k) / 2;
    redraw();
  };
  const toImg = ev => { const r = cvs.getBoundingClientRect(); return { x: (ev.clientX - r.left - view.ox) / view.k, y: (ev.clientY - r.top - view.oy) / view.k }; };
  const redraw = () => {
    const dpr = devicePixelRatio || 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, cvs.width, cvs.height);
    g.save(); g.translate(view.ox, view.oy); g.scale(view.k, view.k);
    // 棋盤格
    const cs = 12 / view.k;
    g.fillStyle = '#fff'; g.fillRect(0, 0, src.width, src.height); g.fillStyle = '#e4e4ea';
    for (let y = 0; y < src.height; y += cs) for (let x = (Math.floor(y / cs) % 2) * cs; x < src.width; x += cs * 2) g.fillRect(x, y, Math.min(cs, src.width - x), Math.min(cs, src.height - y));
    paint(g, view);
    g.restore();
  };
  const ro = new ResizeObserver(layout); ro.observe(stage);
  let down = false;
  cvs.addEventListener('pointerdown', ev => { down = true; cvs.setPointerCapture(ev.pointerId); onPointer('down', toImg(ev), ev); });
  cvs.addEventListener('pointermove', ev => onPointer(down ? 'drag' : 'hover', toImg(ev), ev));
  cvs.addEventListener('pointerup', ev => { if (!down) return; down = false; onPointer('up', toImg(ev), ev); });
  cvs.addEventListener('pointerleave', ev => onPointer('leave', toImg(ev), ev));
  cvs.addEventListener('contextmenu', ev => ev.preventDefault());
  const onKey = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); ed.close(); } };
  window.addEventListener('keydown', onKey, true);
  const ed = {
    root, cvs, view, redraw, setHint: t => hintEl.textContent = t,
    close() { ro.disconnect(); window.removeEventListener('keydown', onKey, true); root.remove(); },
  };
  return ed;
}

/* ---------- 筆刷：擦除／還原／魔法橡皮擦／局部模糊 ---------- */
async function startImageBrush(e, mode) {
  e = imageTarget(e); if (!e) return;
  const TITLES = { erase: '擦除筆刷', restore: '還原筆刷', magic: '魔法橡皮擦', blur: '局部模糊筆刷' };
  const HINTS = { erase: '在圖片上塗抹要擦掉的地方', restore: '塗抹要找回原圖的地方', magic: '塗滿要移除的物件，放開滑鼠後 AI 會自動補上背景', blur: '塗抹要模糊的地方' };
  let work = await assetCanvas(e.asset);
  const W = work.width, H = work.height;
  let orig = null;
  if (mode === 'restore') {
    if (!e.origAsset) { toast('沒有原始圖片可以還原'); return; }
    orig = newCanvas(W, H); ctx2d(orig).drawImage(await assetCanvas(e.origAsset), 0, 0, W, H);
  }
  const mask = newCanvas(W, H), mg = ctx2d(mask);
  if (mode === 'blur' && e.blurMask) mg.drawImage(await assetCanvas(e.blurMask), 0, 0, W, H);
  const blurAmt = () => (e.blurAmt || 50) / 100 * Math.max(W, H) * .02;
  let blurred = null;
  if (mode === 'blur') { blurred = newCanvas(W, H); const bg = ctx2d(blurred); bg.filter = `blur(${blurAmt()}px)`; bg.drawImage(work, 0, 0); }
  const history = [];
  const pushHist = () => { history.push(mode === 'blur' || mode === 'magic' ? cloneCanvas(mode === 'blur' ? mask : work) : cloneCanvas(work)); if (history.length > 15) history.shift(); };
  let size = +(localStorage.getItem('qh-brush-' + mode) || 40);
  let cursor = null, last = null, busy = false, changed = false;
  const sizeRow = sliderInlineAi('筆刷大小', size, 4, 200, v => { size = v; localStorage.setItem('qh-brush-' + mode, v); ed.redraw(); });
  const undoBtn = h('button', { class: 'btn', html: icon('undo', 16) + '<span>復原</span>', onclick: () => { const p = history.pop(); if (!p) return; if (mode === 'blur') { mg.clearRect(0, 0, W, H); mg.drawImage(p, 0, 0); } else { work = p; } ed.redraw(); } });
  const finish = async () => {
    if (!changed) { ed.close(); return; }
    if (mode === 'blur') {
      const any = hasAlpha(mask) || ctx2d(mask).getImageData(0, 0, 1, 1).data[3] > 0;
      e.blurMask = addAsset(mask.toDataURL('image/png'));
      if (!e.blurAmt) e.blurAmt = 50;
      invalidateImageFx(e.asset);
      commit(); requestRender(); renderPanel();
    } else setElAsset(e, canvasAsset(work, mode === 'erase' || mode === 'restore' || hasAlpha(work)));
    ed.close();
  };
  const ed = aiEditor({
    title: TITLES[mode], src: work, hint: HINTS[mode],
    toolbar: [sizeRow, undoBtn, h('button', { class: 'btn', onclick: () => ed.close() }, '取消'), h('button', { class: 'btn primary', onclick: finish }, '完成')],
    paint(g, view) {
      if (mode === 'blur') {
        g.drawImage(work, 0, 0);
        const tmp = newCanvas(W, H), tg = ctx2d(tmp); tg.drawImage(blurred, 0, 0); tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask, 0, 0);
        g.drawImage(tmp, 0, 0);
        g.globalAlpha = .25; g.drawImage(tintCanvas(mask, '#3d6bf5'), 0, 0); g.globalAlpha = 1;
      } else {
        if (mode === 'restore') { g.globalAlpha = .28; g.drawImage(orig, 0, 0); g.globalAlpha = 1; }
        g.drawImage(work, 0, 0);
        if (mode === 'magic') { g.globalAlpha = .55; g.drawImage(tintCanvas(mask, '#3d6bf5'), 0, 0); g.globalAlpha = 1; }
      }
      if (cursor) { g.beginPath(); g.arc(cursor.x, cursor.y, size / 2 / view.k, 0, Math.PI * 2); g.lineWidth = 1.5 / view.k; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = .8 / view.k; g.strokeStyle = '#000'; g.stroke(); }
    },
    async onPointer(type, p) {
      cursor = type === 'leave' ? null : p;
      if (busy) return;
      const r = size / 2 / ed.view.k;
      const stroke = (g, comp, style) => {
        g.save(); g.globalCompositeOperation = comp; g.lineCap = g.lineJoin = 'round'; g.lineWidth = r * 2; g.strokeStyle = g.fillStyle = style;
        g.beginPath(); if (last) { g.moveTo(last.x, last.y); g.lineTo(p.x, p.y); g.stroke(); } else { g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill(); }
        g.restore();
      };
      if (type === 'down') { pushHist(); last = null; }
      if (type === 'down' || type === 'drag') {
        changed = true;
        if (mode === 'erase') stroke(ctx2d(work), 'destination-out', '#000');
        else if (mode === 'restore') {
          const tmp = newCanvas(W, H), tg = ctx2d(tmp);
          stroke(tg, 'source-over', '#000'); tg.globalCompositeOperation = 'source-in'; tg.drawImage(orig, 0, 0);
          const wg = ctx2d(work); wg.drawImage(tmp, 0, 0);
        } else stroke(mg, 'source-over', '#fff');
        last = p;
      }
      if (type === 'up' && mode === 'magic') {
        busy = true; ed.setHint('AI 正在補上背景…');
        const res = await aiRun('魔法橡皮擦', ui => inpaint(work, mask, ui));
        if (res) work = res; else history.pop();
        mg.clearRect(0, 0, W, H);
        busy = false; ed.setHint(HINTS[mode]);
      }
      if (type === 'up') last = null;
      ed.redraw();
    },
  });
}
function cloneCanvas(c) { const o = newCanvas(c.width, c.height); ctx2d(o).drawImage(c, 0, 0); return o; }
function tintCanvas(maskC, color) {
  const o = newCanvas(maskC.width, maskC.height), g = ctx2d(o);
  g.drawImage(maskC, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, o.width, o.height);
  return o;
}
function sliderInlineAi(label, value, min, max, onInput) {
  const r = h('input', { type: 'range', class: 'slider', min, max, value, style: { '--p': ((value - min) / (max - min) * 100) + '%' } });
  r.addEventListener('input', () => { r.style.setProperty('--p', ((r.value - min) / (max - min) * 100) + '%'); onInput(+r.value); });
  return h('label', { class: 'ai-ed-slider' }, h('span', {}, label), r);
}

/* ---------- 魔法抓取（SlimSAM） ---------- */
async function samEmbed(src, ui) {
  const enc = await getSession('samEnc', ui);
  await getSession('samDec', ui);
  ui.set('AI 正在分析圖片…', null); await nextFrame();
  const t = toTensor(src, 1024, 1024, { mean: MEAN_IN, std: STD_IN, fit: 'pad' });
  const r = await enc.run({ pixel_values: new ort.Tensor('float32', t.data, [1, 3, 1024, 1024]) });
  return { emb: r.image_embeddings, pos: r.image_positional_embeddings, k: t.dw / src.width, dw: t.dw, dh: t.dh };
}
async function samDecode(E, pts, W, H) {
  const dec = sessions.samDec;
  const n = pts.length;
  const coords = new Float32Array(n * 2), labels = new BigInt64Array(n);
  pts.forEach((p, i) => { coords[i * 2] = p.x * E.k; coords[i * 2 + 1] = p.y * E.k; labels[i] = BigInt(p.label); });
  const r = await dec.run({
    input_points: new ort.Tensor('float32', coords, [1, 1, n, 2]),
    input_labels: new ort.Tensor('int64', labels, [1, 1, n]),
    image_embeddings: E.emb, image_positional_embeddings: E.pos,
  });
  const iou = r.iou_scores.data;
  let best = 0; for (let i = 1; i < 3; i++) if (iou[i] > iou[best]) best = i;
  const pm = r.pred_masks.data, M = 256 * 256, m = new Float32Array(M);
  for (let i = 0; i < M; i++) m[i] = 1 / (1 + Math.exp(-pm[best * M + i] * 4));
  // 256 → 1024（含補白），裁掉補白後放大回原尺寸
  return maskToCanvas(m, 256, 256, W, H, E.dw / 4, E.dh / 4);
}
function maskBBox(c) {
  const d = ctx2d(c).getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
function hardenMask(c) {
  const g = ctx2d(c), id = g.getImageData(0, 0, c.width, c.height), d = id.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 140 ? 255 : d[i] < 100 ? 0 : (d[i] - 100) / 40 * 255;
  g.putImageData(id, 0, 0);
  return c;
}
async function aiMagicGrab(e) {
  e = imageTarget(e); if (!e) return;
  const src = await assetCanvas(e.asset, 2048);
  const E = await aiRun('魔法抓取', ui => samEmbed(src, ui));
  if (!E) return;
  const pts = [];
  let mask = null, busy = false, fill = true;
  const update = async () => {
    if (!pts.length) { mask = null; ed.redraw(); return; }
    busy = true;
    try { mask = hardenMask(await samDecode(E, pts, src.width, src.height)); } catch (err) { console.error(err); toast('辨識失敗：' + err.message); }
    busy = false; ed.redraw();
  };
  const grab = async () => {
    if (!mask) { toast('先點選要抓取的物件'); return; }
    const bb = maskBBox(mask); if (!bb) { toast('沒有抓到物件'); return; }
    ed.close();
    await aiRun('魔法抓取', async ui => {
      const full = await assetCanvas(e.asset);
      const kx = full.width / src.width;
      const fullMask = newCanvas(full.width, full.height); ctx2d(fullMask).drawImage(mask, 0, 0, full.width, full.height);
      const cut = applyAlphaMask(full, fullMask);
      const B = { x: Math.floor(bb.x * kx), y: Math.floor(bb.y * kx), w: Math.ceil(bb.w * kx), h: Math.ceil(bb.h * kx) };
      const piece = newCanvas(B.w, B.h); ctx2d(piece).drawImage(cut, B.x, B.y, B.w, B.h, 0, 0, B.w, B.h);
      const map = assetMapper(e, full.width, full.height);
      const c0 = map.pt(B.x + B.w / 2, B.y + B.h / 2);
      // 原處補背景
      if (fill) {
        const filled = await inpaint(full, fullMask, ui, 10);
        e.asset = canvasAsset(filled); invalidateImageFx(e.asset); ensureImage(e.asset);
      }
      const ne = makeEl('image', { asset: canvasAsset(piece, true), w: B.w * map.sx, h: B.h * map.sy, rot: e.rot || 0, flipX: e.flipX, flipY: e.flipY });
      ne.x = c0.x - ne.w / 2; ne.y = c0.y - ne.h / 2;
      const pg = cur(), idx = pg.els.indexOf(e);
      pg.els.splice(idx + 1, 0, ne);
      setSel([ne.id]);
      commit(); requestRender(); refreshUI();
      toast('已抽出物件，可以直接拖曳移動');
    });
  };
  const fillT = h('label', { class: 'ai-ed-check' }, h('input', { type: 'checkbox', checked: true, onchange: ev => fill = ev.target.checked }), h('span', {}, '原處補背景'));
  const ed = aiEditor({
    title: '魔法抓取', src, hint: '點一下物件來選取；按住 Alt 點擊可排除區域。',
    toolbar: [fillT, h('button', { class: 'btn', onclick: () => { pts.length = 0; update(); } }, '清除'), h('button', { class: 'btn', onclick: () => ed.close() }, '取消'), h('button', { class: 'btn primary', onclick: grab }, '抽出物件')],
    paint(g, view) {
      g.drawImage(src, 0, 0);
      if (mask) {
        g.globalAlpha = .45; g.drawImage(tintCanvas(mask, '#3d6bf5'), 0, 0); g.globalAlpha = 1;
      }
      for (const p of pts) { g.beginPath(); g.arc(p.x, p.y, 6 / view.k, 0, Math.PI * 2); g.fillStyle = p.label ? '#22c55e' : '#ef4444'; g.fill(); g.lineWidth = 2 / view.k; g.strokeStyle = '#fff'; g.stroke(); }
    },
    onPointer(type, p, ev) {
      if (type !== 'down' || busy) return;
      if (p.x < 0 || p.y < 0 || p.x > src.width || p.y > src.height) return;
      pts.push({ x: p.x, y: p.y, label: ev.altKey || ev.button === 2 ? 0 : 1 });
      update();
    },
  });
}

/* ---------- 抓取文字（PP-OCRv5） ---------- */
async function ocrDetect(src, ui) {
  const s = await getSession('ocrDet', ui);
  ui.set('AI 正在找出文字…', null); await nextFrame();
  const lim = 1600, k = Math.min(1, lim / Math.max(src.width, src.height));
  const W = Math.max(32, Math.round(src.width * k / 32) * 32), H = Math.max(32, Math.round(src.height * k / 32) * 32);
  const t = toTensor(src, W, H, { mean: MEAN_IN, std: STD_IN, bgr: true });
  const r = await s.run({ x: new ort.Tensor('float32', t.data, [1, 3, H, W]) });
  const prob = r[s.outputNames[0]].data;
  const seen = new Uint8Array(W * H), boxes = [];
  const stack = new Int32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (seen[i] || prob[i] < .3) continue;
    let sp = 0, x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0, sum = 0;
    stack[sp++] = i; seen[i] = 1;
    while (sp) {
      const j = stack[--sp], x = j % W, y = (j / W) | 0;
      n++; sum += prob[j];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      const nb = [j - 1, j + 1, j - W, j + W];
      if (x === 0) nb[0] = -1; if (x === W - 1) nb[1] = -1;
      for (const q of nb) if (q >= 0 && q < W * H && !seen[q] && prob[q] >= .3) { seen[q] = 1; stack[sp++] = q; }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (Math.min(bw, bh) < 3 || sum / n < .6) continue;
    const d = bw * bh * 1.5 / (2 * (bw + bh));
    const sx = src.width / W, sy = src.height / H;
    const bx0 = clamp((x0 - d) * sx, 0, src.width), by0 = clamp((y0 - d) * sy, 0, src.height), bx1 = clamp((x1 + 1 + d) * sx, 0, src.width), by1 = clamp((y1 + 1 + d) * sy, 0, src.height);
    boxes.push({ x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 });
  }
  boxes.sort((a, b) => Math.abs(a.y - b.y) > Math.min(a.h, b.h) / 2 ? a.y - b.y : a.x - b.x);
  return boxes;
}
async function ocrRecognize(src, box, dict) {
  const s = sessions.ocrRec;
  let crop = newCanvas(box.w, box.h);
  ctx2d(crop).drawImage(src, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
  const vertical = box.h > box.w * 1.5;
  if (vertical) { const r = newCanvas(box.h, box.w), rg = ctx2d(r); rg.translate(0, box.w); rg.rotate(-Math.PI / 2); rg.drawImage(crop, 0, 0); crop = r; }
  const Hh = 48, Ww = clamp(Math.round(48 * crop.width / crop.height), 16, 3200);
  const t = toTensor(crop, Ww, Hh, { mean: [.5, .5, .5], std: [.5, .5, .5], bgr: true });
  const r = await s.run({ x: new ort.Tensor('float32', t.data, [1, 3, Hh, Ww]) });
  const out = r[s.outputNames[0]], [, T, C] = out.dims, d = out.data;
  let text = '', prev = 0, confSum = 0, confN = 0;
  for (let ti = 0; ti < T; ti++) {
    let bi = 0, bv = -Infinity;
    for (let c = 0; c < C; c++) { const v = d[ti * C + c]; if (v > bv) { bv = v; bi = c; } }
    if (bi !== 0 && bi !== prev) { text += bi - 1 < dict.length ? dict[bi - 1] : ' '; confSum += bv; confN++; }
    prev = bi;
  }
  return { text: text.trim(), conf: confN ? confSum / confN : 0, vertical };
}
/** 估計文字顏色與背景色 */
function textColors(src, b) {
  const x = Math.max(0, Math.floor(b.x)), y = Math.max(0, Math.floor(b.y)), w = Math.max(1, Math.floor(b.w)), hh = Math.max(1, Math.floor(b.h));
  const d = ctx2d(src).getImageData(x, y, w, hh).data;
  const border = [];
  for (let i = 0; i < w; i++) { border.push(i, (hh - 1) * w + i); }
  for (let j = 0; j < hh; j++) { border.push(j * w, j * w + w - 1); }
  const med = arr => { arr.sort((p, q) => p - q); return arr[arr.length >> 1]; };
  const bg = [0, 1, 2].map(k => med(border.map(i => d[i * 4 + k])));
  let best = [], maxD = 0;
  const ds = [];
  for (let i = 0; i < w * hh; i++) { const dd = Math.abs(d[i * 4] - bg[0]) + Math.abs(d[i * 4 + 1] - bg[1]) + Math.abs(d[i * 4 + 2] - bg[2]); ds.push(dd); if (dd > maxD) maxD = dd; }
  for (let i = 0; i < w * hh; i++) if (ds[i] > maxD * .6) best.push(i);
  const fg = best.length ? [0, 1, 2].map(k => med(best.map(i => d[i * 4 + k]))) : [0, 0, 0];
  return { fg: rgbToHex({ r: fg[0], g: fg[1], b: fg[2] }), bg, inkRatio: best.length / (w * hh) };
}
const FONT_GUESS = ['Microsoft JhengHei', 'Noto Sans TC', 'Noto Serif TC', 'PMingLiU', 'MingLiU', 'DFKai-SB', 'Source Han Sans TC', 'Source Han Serif TC', 'jf open 粉圓', 'GenSenRounded TW', 'LXGW WenKai TC', 'Taipei Sans TC Beta', 'Arial', 'Georgia', 'Impact', 'Times New Roman', 'Segoe UI'];
/** 渲染候選字型與截圖比對，找最接近的字型 */
function guessFont(src, b, text, colors) {
  const H = 40, cw = Math.max(8, Math.round(b.w / b.h * H));
  const ref = newCanvas(cw, H), rg = ctx2d(ref); rg.drawImage(src, b.x, b.y, b.w, b.h, 0, 0, cw, H);
  const rd = rg.getImageData(0, 0, cw, H).data, refInk = new Uint8Array(cw * H);
  const bg = colors.bg;
  let mx = 0; const dd = new Float32Array(cw * H);
  for (let i = 0; i < cw * H; i++) { dd[i] = Math.abs(rd[i * 4] - bg[0]) + Math.abs(rd[i * 4 + 1] - bg[1]) + Math.abs(rd[i * 4 + 2] - bg[2]); if (dd[i] > mx) mx = dd[i]; }
  for (let i = 0; i < cw * H; i++) refInk[i] = dd[i] > mx * .45 ? 1 : 0;
  const have = new Set(FONTS.filter(f => fontAvailable(f.family)).map(f => f.family));
  const cands = [...new Set([...FONT_GUESS.filter(f => have.has(f) || document.fonts.check(`16px "${f}"`)), ...docFonts()])].slice(0, 18);
  if (!cands.length) cands.push('Microsoft JhengHei');
  const tc = newCanvas(cw, H), tg = ctx2d(tc);
  let best = { family: cands[0], weight: 400, score: -1 };
  for (const fam of cands) for (const wt of [400, 700]) {
    tg.clearRect(0, 0, cw, H); tg.fillStyle = '#fff'; tg.fillRect(0, 0, cw, H);
    tg.font = `${wt} ${H * .8}px "${fam}"`; tg.textBaseline = 'middle'; tg.fillStyle = '#000';
    const tw = tg.measureText(text).width || 1;
    tg.save(); tg.scale(cw / tw, 1); tg.fillText(text, 0, H / 2); tg.restore();
    const d = tg.getImageData(0, 0, cw, H).data;
    let inter = 0, uni = 0;
    for (let i = 0; i < cw * H; i++) { const a = d[i * 4] < 128 ? 1 : 0, r = refInk[i]; if (a & r) inter++; if (a | r) uni++; }
    const score = uni ? inter / uni : 0;
    if (score > best.score) best = { family: fam, weight: wt, score };
  }
  return best;
}
async function aiGrabText(e) {
  e = imageTarget(e); if (!e) return;
  const src = await assetCanvas(e.asset);
  const found = await aiRun('抓取文字', async ui => {
    const boxes = await ocrDetect(src, ui);
    await getSession('ocrRec', ui);
    const dict = await getDict(ui);
    const out = [];
    for (let i = 0; i < boxes.length; i++) {
      ui.set(`辨識文字 ${i + 1} / ${boxes.length}`, (i + 1) / boxes.length);
      const r = await ocrRecognize(src, boxes[i], dict);
      if (r.text && r.conf > .45) out.push({ ...boxes[i], ...r, on: true });
      if (i % 4 === 3) await nextFrame();
    }
    return out;
  });
  if (!found) return;
  if (!found.length) { toast('沒有在圖片中找到文字'); return; }
  const list = h('div', { class: 'ai-ocr-list' });
  const renderList = () => {
    list.innerHTML = '';
    found.forEach((f, i) => list.append(h('label', { class: 'ai-ocr-item' + (f.on ? ' on' : '') },
      h('input', { type: 'checkbox', checked: f.on, onchange: ev => { f.on = ev.target.checked; renderList(); ed.redraw(); } }),
      h('input', { class: 'input sm', value: f.text, onkeydown: ev => ev.stopPropagation(), oninput: ev => f.text = ev.target.value }))));
  };
  const apply = async () => {
    const sel = found.filter(f => f.on && f.text.trim());
    if (!sel.length) { toast('請至少勾選一段文字'); return; }
    ed.close();
    await aiRun('抓取文字', async ui => {
      const hole = newCanvas(src.width, src.height), hg = ctx2d(hole);
      hg.fillStyle = '#fff';
      for (const f of sel) { const p = Math.max(2, f.h * .08); hg.fillRect(f.x - p, f.y - p, f.w + p * 2, f.h + p * 2); }
      const filled = await inpaint(src, hole, ui, 4);
      ui.set('挑選最接近的字型…', null); await nextFrame();
      const map = assetMapper(e, src.width, src.height);
      const newEls = [];
      for (const f of sel) {
        const colors = textColors(src, f);
        const font = guessFont(src, f, f.text, colors);
        const fsPx = (f.vertical ? f.w : f.h) * map.sy * .78;
        const te0 = makeText(f.text, Math.max(6, round(fsPx, 1)), { fontFamily: font.family, fontWeight: font.weight, color: colors.fg, vertical: f.vertical || false });
        te0.rot = e.rot || 0;
        const c0 = map.pt(f.x + f.w / 2, f.y + f.h / 2);
        // 依原寬度微調字距
        const natural = naturalTextWidth(te0) - 4;
        const target = (f.vertical ? f.h : f.w) * map.sx * .96;
        if (!f.vertical && f.text.length > 1 && natural > 0) te0.letterSpacing = clamp(Math.round((target - natural) / (f.text.length - 1) / te0.fontSize * 1000), -200, 800);
        if (!f.vertical) te0.w = Math.max(target, naturalTextWidth(te0)); else { te0.h = target; }
        fitText(te0);
        te0.x = c0.x - te0.w / 2; te0.y = c0.y - te0.h / 2;
        newEls.push(te0);
      }
      e.asset = canvasAsset(filled); invalidateImageFx(e.asset); ensureImage(e.asset);
      const pg = cur(), idx = pg.els.indexOf(e);
      pg.els.splice(idx + 1, 0, ...newEls);
      setSel(newEls.map(x => x.id));
      commit(); requestRender(); refreshUI();
      toast(`已抓取 ${newEls.length} 段文字`);
    });
  };
  const ed = aiEditor({
    title: '抓取文字', src, hint: '勾選要轉成文字的區塊，可直接修改辨識結果。點畫面上的框也可以切換。',
    toolbar: [h('button', { class: 'btn', onclick: () => ed.close() }, '取消'), h('button', { class: 'btn primary', onclick: apply }, '抓取文字')],
    paint(g, view) {
      g.drawImage(src, 0, 0);
      for (const f of found) {
        g.lineWidth = 2 / view.k; g.strokeStyle = f.on ? '#3d6bf5' : 'rgba(120,120,140,.7)';
        g.fillStyle = f.on ? 'rgba(61,107,245,.15)' : 'transparent';
        g.fillRect(f.x, f.y, f.w, f.h); g.strokeRect(f.x, f.y, f.w, f.h);
      }
    },
    onPointer(type, p) {
      if (type !== 'down') return;
      const f = found.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
      if (f) { f.on = !f.on; renderList(); ed.redraw(); }
    },
  });
  renderList();
  ed.root.append(list);
}
