'use strict';
/* ---------- 下載：PNG / JPG / PDF、專案檔 ---------- */

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitForImages() {
  const ps = [];
  for (const p of S.doc.pages) for (const e of p.els) if (e.type === 'image') {
    const img = ensureImage(e.asset);
    if (img && !img.complete) ps.push(new Promise(r => { img.addEventListener('load', r, { once: true }); img.addEventListener('error', r, { once: true }); }));
  }
  await Promise.all(ps);
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
}

let exportOpts = JSON.parse(localStorage.getItem('qh-export') || '{"fmt":"png","scale":1,"transparent":false,"quality":0.92,"all":false}');
function openExportPop(btn) {
  const o = exportOpts;
  const box = h('div', { class: 'pop-pad export-pop' });
  const build = () => {
    box.innerHTML = '';
    box.append(h('div', { class: 'pop-title big' }, '下載'));
    const seg = h('div', { class: 'seg' });
    for (const [k, lab] of [['png', 'PNG'], ['jpg', 'JPG'], ['pdf', 'PDF']]) seg.append(h('button', { class: o.fmt === k ? 'on' : '', onclick: () => { o.fmt = k; build(); } }, lab));
    const hint = { png: '高畫質圖片，適合社群、可透明背景', jpg: '檔案較小，適合照片', pdf: '多頁合併成一個檔案，適合列印或分享' }[o.fmt];
    box.append(h('div', { class: 'lbl' }, '檔案類型'), seg, h('div', { class: 'muted small' }, hint));
    const px = h('span', { class: 'muted small' });
    const updPx = () => px.textContent = `${Math.round(S.doc.w * o.scale)} × ${Math.round(S.doc.h * o.scale)} px`;
    box.append(sliderRow('尺寸倍率', o.scale, 0.25, 4, 0.25, v => { o.scale = v; updPx(); }, null, '×'), px);
    updPx();
    if (o.fmt === 'png') box.append(toggleRow('透明背景', o.transparent, v => o.transparent = v));
    if (o.fmt !== 'png') box.append(sliderRow('品質', Math.round(o.quality * 100), 30, 100, 1, v => o.quality = v / 100, null, '%'));
    if (S.doc.pages.length > 1) {
      const sel = h('select', { class: 'select', onchange: ev => o.all = ev.target.value === 'all' },
        h('option', { value: 'cur', selected: !o.all }, `目前頁面（第 ${S.page + 1} 頁）`),
        h('option', { value: 'all', selected: o.all }, `全部頁面（${S.doc.pages.length} 頁）`));
      box.append(h('div', { class: 'lbl' }, '頁面'), sel);
    }
    box.append(h('button', {
      class: 'btn primary full big', onclick: async ev => {
        const b = ev.currentTarget; b.disabled = true; b.textContent = '處理中…';
        localStorage.setItem('qh-export', JSON.stringify(o));
        try {
          if (S.editingText) finishTextEdit();
          await waitForImages();
          if (o.fmt === 'pdf') await exportPDF(o.scale, o.quality, o.all || S.doc.pages.length === 1 ? null : [S.page]);
          else await exportImages(o.fmt, o.scale, o);
          closePop(); toast('下載完成');
        } catch (err) { console.error(err); toast('下載失敗：' + err.message); b.disabled = false; b.textContent = '下載'; }
      },
    }, '下載'));
  };
  build();
  openPop(btn, box, { width: 300, alignRight: true });
}

async function exportImages(fmt, scale, o) {
  const pages = o.all ? S.doc.pages.map((_, i) => i) : [S.page];
  const name = safeName(S.doc.name);
  for (const i of pages) {
    const c = renderPageToCanvas(i, scale, { transparent: fmt === 'png' && o.transparent });
    const blob = await new Promise(r => c.toBlob(r, fmt === 'png' ? 'image/png' : 'image/jpeg', o.quality || 0.92));
    download(blob, `${name}${pages.length > 1 ? '-' + (i + 1) : ''}.${fmt}`);
    if (pages.length > 1) await sleep(350);
  }
}

/** 產生 PDF：每頁一張 JPEG（不需外部套件） */
async function exportPDF(scale, quality, only) {
  const pages = only || S.doc.pages.map((_, i) => i);
  const enc = new TextEncoder();
  const parts = []; let len = 0; const offsets = [];
  const push = d => { const b = typeof d === 'string' ? enc.encode(d) : d; parts.push(b); len += b.length; };
  const obj = (num, body) => { offsets[num] = len; push(`${num} 0 obj\n`); if (typeof body === 'string') push(body); else body(); push('\nendobj\n'); };
  const n = pages.length, pw = round(S.doc.w * 0.75, 2), ph = round(S.doc.h * 0.75, 2);
  push('%PDF-1.4\n');
  push(new Uint8Array([37, 226, 227, 207, 211, 10]));
  const kids = pages.map((_, k) => `${3 + k * 3} 0 R`).join(' ');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${n} >>`);
  for (let k = 0; k < n; k++) {
    const pn = 3 + k * 3, im = pn + 1, ct = pn + 2;
    const c = renderPageToCanvas(pages[k], scale);
    const jpg = dataURLtoBytes(c.toDataURL('image/jpeg', quality));
    obj(pn, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`);
    obj(im, () => {
      push(`<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
      push(jpg); push('\nendstream');
    });
    const cs = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    obj(ct, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
    await sleep(0);
  }
  const size = 3 + n * 3, xref = len;
  let x = `xref\n0 ${size}\n0000000000 65535 f \n`;
  for (let i = 1; i < size; i++) x += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  push(x);
  push(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  download(new Blob(parts, { type: 'application/pdf' }), `${safeName(S.doc.name)}.pdf`);
}

/* ---------- 專案檔 ---------- */
async function exportProject() {
  const d = clone(S.doc);
  pruneAssets(d);
  const used = new Set();
  for (const p of d.pages) for (const e of p.els) if (e.type === 'text') used.add(e.fontFamily);
  const fonts = [];
  if (IDB.db) for (const f of await IDB.all('fonts')) if (used.has(f.family)) fonts.push({ family: f.family, data: f.data });
  const out = { app: 'qinghui', v: 1, doc: d, fonts };
  download(new Blob([JSON.stringify(out)], { type: 'application/json' }), `${safeName(S.doc.name)}.qinghui.json`);
  toast('已匯出專案檔');
}
async function importProjectFile(f) {
  try {
    const o = JSON.parse(await readAsText(f));
    const doc = o.doc || o;
    if (!doc.pages || !doc.w) throw new Error('不是有效的專案檔');
    for (const ft of o.fonts || []) {
      try {
        const ff = new FontFace(ft.family, dataURLtoBytes(ft.data).buffer); await ff.load(); document.fonts.add(ff);
        if (IDB.db) await IDB.put('fonts', { id: ft.family, family: ft.family, data: ft.data });
        addFontFamilies([ft.family], 'upload');
      } catch (e) { console.warn(e); }
    }
    if (S.dirty) await saveDesign();
    loadDoc(doc, uid());
    await saveDesign();
    toast('已開啟：' + doc.name);
  } catch (err) { console.error(err); toast('無法開啟：' + err.message); }
}
