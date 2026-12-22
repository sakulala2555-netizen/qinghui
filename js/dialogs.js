'use strict';
/* ---------- 對話框：首頁、尺寸、改尺寸、版本、尋找取代、指令、快捷鍵、安全區、換色 ---------- */

/* ---------- 尺寸挑選 ---------- */
const savedSizes = () => JSON.parse(localStorage.getItem('qh-sizes') || '[]');
function sizePicker(onPick, opts = {}) {
  const wrap = h('div', { class: 'size-picker' });
  const multi = !!opts.multi, chosen = new Set();
  const cats = {};
  for (const p of PRESETS) (cats[p.cat] = cats[p.cat] || []).push(p);
  const mine = savedSizes();
  if (mine.length) cats['我的尺寸'] = mine;
  const label = p => p.unit && p.unit !== 'px' ? `${p.w} × ${p.h} ${p.unit}` : `${p.w} × ${p.h} px`;
  for (const c in cats) {
    const grid = h('div', { class: 'size-grid' });
    for (const p of cats[c]) {
      const key = p.name + label(p);
      const b = h('button', { class: 'size-card' }, h('span', { class: 'size-shape', style: { aspectRatio: `${p.w} / ${p.h}` } }), h('b', {}, p.name), h('span', {}, label(p)));
      b.addEventListener('click', ev => {
        if (multi) { if (chosen.has(key)) { chosen.delete(key); b.classList.remove('on'); } else { chosen.add(key); b.classList.add('on'); b._p = p; } }
        else onPick(presetPx(p), p.name, ev);
      });
      b._key = key; b._p = p;
      if (c === '我的尺寸') b.addEventListener('contextmenu', ev => { ev.preventDefault(); showMenu(ev.clientX, ev.clientY, [{ label: '刪除', icon: 'trash', fn: () => { localStorage.setItem('qh-sizes', JSON.stringify(savedSizes().filter(x => x.name !== p.name))); b.remove(); } }]); });
      grid.append(b);
    }
    wrap.append(h('h3', {}, c), grid);
  }
  const wI = h('input', { type: 'number', class: 'num', value: opts.w || 1080, min: 1 });
  const hI = h('input', { type: 'number', class: 'num', value: opts.h || 1080, min: 1 });
  const uS = h('select', { class: 'input sm' }, ['px', 'mm', 'cm', 'in'].map(u => h('option', { value: u }, u)));
  const dI = h('input', { type: 'number', class: 'num', value: 300, min: 72, step: 1, 'data-tip': 'DPI（印刷用）' });
  const custom = () => { const u = uS.value, d = +dI.value || 300; return { w: Math.round(unitToPx(+wI.value, u, d)), h: Math.round(unitToPx(+hI.value, u, d)), unit: u, dpi: u === 'px' ? 96 : d, raw: { w: +wI.value, h: +hI.value } }; };
  const saveBtn = h('button', { class: 'link-btn', onclick: () => promptModal('這個尺寸的名稱', '', n => { if (!n) return; const a = savedSizes(); a.push({ name: n, w: +wI.value, h: +hI.value, unit: uS.value === 'px' ? undefined : uS.value, dpi: uS.value === 'px' ? undefined : +dI.value, cat: '我的尺寸' }); localStorage.setItem('qh-sizes', JSON.stringify(a)); toast('已儲存自訂尺寸'); }) }, '儲存這個尺寸');
  wrap.append(h('h3', {}, '自訂尺寸'), h('div', { class: 'row' }, h('label', {}, '寬'), wI, h('label', {}, '高'), hI, uS, h('label', { class: 'dpi-l' }, 'DPI'), dI,
    multi ? h('button', { class: 'btn', onclick: () => { const c = custom(); const b = h('button', { class: 'size-card on' }, h('b', {}, '自訂'), h('span', {}, `${c.raw.w} × ${c.raw.h} ${c.unit}`)); b._p = { name: `自訂 ${c.raw.w}×${c.raw.h}`, w: c.raw.w, h: c.raw.h, unit: c.unit === 'px' ? undefined : c.unit, dpi: c.dpi }; const k = 'custom' + uid(); b._key = k; chosen.add(k); b.addEventListener('click', () => { chosen.delete(k); b.remove(); }); wrap.querySelector('.size-grid').append(b); } }, '加入')
      : h('button', { class: 'btn primary', onclick: ev => { const c = custom(); if (c.w > 0 && c.h > 0) onPick(c, '自訂尺寸', ev); } }, '建立'), saveBtn));
  wrap.getChosen = () => $$('.size-card.on', wrap).map(b => b._p);
  return wrap;
}
function openNewDesignModal() {
  openModal('建立設計', sizePicker((p, name) => { closeModal(); createDesign(p.w, p.h, name === '自訂尺寸' ? '未命名設計' : name, p.unit, p.dpi); }), { width: 820 });
}

/* ---------- 一鍵改尺寸 ---------- */
function openResizeModal() {
  const p = cur();
  const picker = sizePicker(null, { multi: true, w: p.w, h: p.h });
  const mode = h('select', { class: 'input' }, h('option', { value: 'copy' }, '複製並調整成新設計（保留原稿）'), h('option', { value: 'self' }, '直接調整目前設計（只能選一個尺寸）'));
  const go = async () => {
    const list = picker.getChosen();
    if (!list.length) { toast('請先勾選尺寸'); return; }
    closeModal();
    if (mode.value === 'self') { const t = presetPx(list[0]); resizeDoc(S.doc, t.w, t.h, t.unit, t.dpi); loadDoc(S.doc, S.designId, S.fileHandle); commit(); toast('已調整尺寸'); return; }
    const base = clone(S.doc);
    for (const sz of list) {
      const t = presetPx(sz), doc = clone(base);
      resizeDoc(doc, t.w, t.h, t.unit, t.dpi);
      doc.name = `${base.name}（${sz.name}）`;
      const id = uid();
      await IDB.put('designData', { id, doc });
      const keep = S.doc; S.doc = doc;
      const thumb = makeThumb(320);
      S.doc = keep;
      await IDB.put('designs', { id, name: doc.name, w: t.w, h: t.h, pages: doc.pages.length, updated: Date.now(), created: Date.now(), thumb });
    }
    toast(`已建立 ${list.length} 個新尺寸的設計，在「我的設計」中`);
  };
  openModal('調整尺寸（可一次選多個）', h('div', { class: 'col' }, picker, h('div', { class: 'muted sm' }, '規則：等比縮放內容並置中；滿版的背景會延伸填滿；貼齊邊緣的元素會保持貼邊。'),
    h('div', { class: 'row end' }, mode, h('button', { class: 'btn primary', onclick: go }, '調整尺寸'))), { width: 860 });
}
/** 整份文件改尺寸（簡單規則：等比、置中、滿版延伸、貼邊保持） */
function resizeDoc(doc, W, H, unit, dpi) {
  for (const p of doc.pages) {
    const s = Math.min(W / p.w, H / p.h);
    for (const e of p.els) {
      const b = elBox(e);
      const full = b.x <= p.w * .02 && b.y <= p.h * .02 && b.x + b.w >= p.w * .98 && b.y + b.h >= p.h * .98;
      if (full && !e.rot) {
        const k = Math.max(W / p.w, H / p.h);
        const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
        scaleElement(e, k, 0, 0);
        e.x = (cx / p.w) * W - e.w / 2; e.y = (cy / p.h) * H - e.h / 2;
        continue;
      }
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      const edgeL = b.x < p.w * .06, edgeR = b.x + b.w > p.w * .94, edgeT = b.y < p.h * .06, edgeB = b.y + b.h > p.h * .94;
      scaleElement(e, s, 0, 0);
      const nb = elBox(e);
      let ncx = cx / p.w * W, ncy = cy / p.h * H;
      if (edgeL && !edgeR) ncx = b.x * s + nb.w / 2; else if (edgeR && !edgeL) ncx = W - (p.w - b.x - b.w) * s - nb.w / 2;
      if (edgeT && !edgeB) ncy = b.y * s + nb.h / 2; else if (edgeB && !edgeT) ncy = H - (p.h - b.y - b.h) * s - nb.h / 2;
      e.x += ncx - (nb.x + nb.w / 2); e.y += ncy - (nb.y + nb.h / 2);
    }
    p.guides = { x: [], y: [] };
    p.w = W; p.h = H; p.unit = unit || 'px'; p.dpi = dpi || 96;
  }
  doc.w = W; doc.h = H; doc.unit = unit || 'px'; doc.dpi = dpi || 96;
}

/* ---------- 首頁：我的設計 ---------- */
let homeFilter = 'all', homeQuery = '';
async function openHome() {
  if (S.dirty) { saveSoon.flush(); await saveDesign(); }
  const list = IDB.db ? await IDB.all('designs') : [];
  const folders = [...new Set(list.map(d => d.folder).filter(Boolean))].sort();
  const side = h('div', { class: 'home-side' });
  const main = h('div', { class: 'home-main' });
  const search = h('input', { class: 'input search', placeholder: '搜尋設計名稱…', value: homeQuery });
  search.addEventListener('keydown', ev => ev.stopPropagation());
  search.addEventListener('input', debounce(() => { homeQuery = search.value; build(); }, 200));
  const sideBtn = (k, label, ic) => h('button', { class: 'home-nav' + (homeFilter === k ? ' on' : ''), html: icon(ic, 18) + `<span>${label}</span>`, onclick: () => { homeFilter = k; openHome(); } });
  side.append(
    h('button', { class: 'btn primary wide', html: icon('plus', 18) + '<span>建立設計</span>', onclick: openNewDesignModal }),
    h('button', { class: 'btn wide', html: icon('folderOpen', 18) + '<span>開啟專案檔</span>', onclick: () => { closeModal(); openProjectFile(); } }),
    sideBtn('all', '全部設計', 'grid'), sideBtn('star', '已加星號', 'star'),
    h('div', { class: 'home-sec' }, '資料夾'),
    ...folders.map(f => sideBtn('f:' + f, f, 'folder')),
    h('button', { class: 'link-btn', onclick: () => promptModal('新資料夾名稱', '', n => { if (n) { homeFilter = 'f:' + n.trim(); openHome(); } }) }, '＋ 新資料夾'));
  const build = () => {
    main.querySelector('.home-grid') && main.querySelector('.home-grid').remove();
    const grid = h('div', { class: 'home-grid' });
    const q = homeQuery.trim().toLowerCase();
    const items = list.filter(d => (homeFilter === 'all' || (homeFilter === 'star' ? d.star : d.folder === homeFilter.slice(2))) && (!q || (d.name || '').toLowerCase().includes(q)))
      .sort((a, b) => (b.updated || 0) - (a.updated || 0));
    if (!items.length) grid.append(h('div', { class: 'empty' }, homeFilter.startsWith('f:') ? '這個資料夾還是空的：在設計上按右鍵 › 移到資料夾' : '沒有符合的設計'));
    for (const d of items) {
      const card = h('div', { class: 'design-card' + (d.id === S.designId ? ' current' : '') },
        h('div', { class: 'dc-thumb' }, d.thumb ? h('img', { src: d.thumb }) : null,
          h('button', { class: 'dc-star' + (d.star ? ' on' : ''), html: icon('star', 16), onclick: async ev => { ev.stopPropagation(); d.star = !d.star; await IDB.put('designs', d); ev.currentTarget.classList.toggle('on', d.star); } })),
        h('div', { class: 'dc-name' }, d.name || '未命名設計'),
        h('div', { class: 'dc-meta' }, `${d.w}×${d.h} · ${d.pages || 1} 頁 · ${new Date(d.updated).toLocaleDateString()}`));
      card.addEventListener('click', async () => { closeModal(); if (d.id !== S.designId) await openDesign(d.id); });
      card.addEventListener('contextmenu', ev => {
        ev.preventDefault();
        showMenu(ev.clientX, ev.clientY, [
          { label: '開啟', fn: async () => { closeModal(); await openDesign(d.id); } },
          { label: '重新命名', icon: 'text', fn: () => promptModal('設計名稱', d.name, async n => { d.name = n || d.name; await IDB.put('designs', d); const rec = await IDB.get('designData', d.id); if (rec) { rec.doc.name = d.name; await IDB.put('designData', rec); } if (d.id === S.designId) { S.doc.name = d.name; $('#doc-name').value = d.name; } openHome(); }) },
          { label: '建立副本', icon: 'copy', fn: async () => { const rec = await IDB.get('designData', d.id); if (!rec) return; const id = uid(); const doc = clone(rec.doc); doc.name = d.name + ' 副本'; await IDB.put('designData', { id, doc }); await IDB.put('designs', { ...d, id, name: doc.name, updated: Date.now(), created: Date.now(), star: false }); openHome(); } },
          { label: d.star ? '移除星號' : '加上星號', icon: 'star', fn: async () => { d.star = !d.star; await IDB.put('designs', d); openHome(); } },
          { label: '移到資料夾…', icon: 'folder', fn: () => promptModal('資料夾名稱（留空＝不分類）', d.folder || '', async n => { d.folder = (n || '').trim() || null; await IDB.put('designs', d); openHome(); }) },
          '-',
          { label: '刪除', icon: 'trash', fn: async () => {
            if (!confirm(`確定刪除「${d.name}」？`)) return;
            await IDB.del('designs', d.id); await IDB.del('designData', d.id);
            if (d.id === S.designId) { const rest = (await IDB.all('designs')).sort((a, b) => b.updated - a.updated); if (rest[0]) await openDesign(rest[0].id); else await createDesign(1080, 1080, '未命名設計'); }
            openHome();
          } },
        ]);
      });
      grid.append(card);
    }
    main.append(grid);
  };
  main.append(h('div', { class: 'row' }, search));
  build();
  openModal('我的設計', h('div', { class: 'home' }, side, main), { width: 1040, cls: 'home-modal' });
}

/* ---------- 版本記錄 ---------- */
async function openVersions() {
  await maybeSnapshotVersion(false);
  const all = (await IDB.all('versions')).filter(v => v.design === S.designId).sort((a, b) => b.at - a.at);
  const list = h('div', { class: 'ver-list' });
  if (!all.length) list.append(h('div', { class: 'empty' }, '還沒有版本。編輯時每 10 分鐘會自動保存一個版本，也可以手動建立。'));
  for (const v of all) {
    list.append(h('div', { class: 'ver' }, h('img', { src: v.thumb }), h('div', { class: 'grow' }, h('b', {}, new Date(v.at).toLocaleString()), h('div', { class: 'muted sm' }, `${v.doc.pages.length} 頁`)),
      h('button', { class: 'btn sm', onclick: () => { if (!confirm('用這個版本取代目前內容？（目前內容會先存成一個版本）')) return; maybeSnapshotVersion(true).then(() => { const d = clone(v.doc); S.doc.pages = d.pages; S.doc.assets = d.assets; for (const k in d.assets) ensureImage(k); migrateDoc(S.doc); commit(); fitView(); closeModal(); toast('已還原版本'); }); } }, '還原'),
      h('button', { class: 'btn sm', onclick: async () => { const d = clone(v.doc); d.name = S.doc.name + '（' + new Date(v.at).toLocaleDateString() + ' 版本）'; closeModal(); loadDoc(d, uid()); await saveDesign(); toast('已開成副本'); } }, '開成副本'),
      h('button', { class: 'btn sm', 'data-tip': '把這個版本的目前頁面複製到剪貼簿，再貼到現在的設計', onclick: () => { const pg = v.doc.pages[Math.min(S.page, v.doc.pages.length - 1)]; const assets = {}; pg.els.forEach(e => { if (e.asset && v.doc.assets[e.asset]) assets[e.asset] = v.doc.assets[e.asset]; }); lastClip = CLIP_MARK + JSON.stringify({ els: pg.els, assets }); closeModal(); toast('已複製舊版本這一頁的元素，按 Ctrl+V 或右鍵貼上'); } }, '複製元素')));
  }
  openModal('版本記錄', h('div', { class: 'col' }, h('div', { class: 'row' }, h('button', { class: 'btn', onclick: async () => { await maybeSnapshotVersion(true); openVersions(); } }, '立即建立版本'), h('span', { class: 'muted sm' }, '每份設計保留最近 40 個版本')), list), { width: 640 });
}

/* ---------- 尋找與取代 ---------- */
function textSpecsInDoc() {
  const out = [];
  S.doc.pages.forEach((p, pi) => p.els.forEach(e => {
    if (e.type === 'text') out.push({ pi, e, spec: e });
    if (e.label) out.push({ pi, e, spec: e.label });
    if (e.type === 'table') e.cells.forEach(r => r.forEach(c => out.push({ pi, e, spec: c.spec })));
  }));
  return out;
}
function openFindReplace() {
  const fI = h('input', { class: 'input', placeholder: '尋找…' }), rI = h('input', { class: 'input', placeholder: '取代為…' });
  const cs = h('input', { type: 'checkbox' });
  const info = h('div', { class: 'muted sm' });
  let idx = -1;
  [fI, rI].forEach(i => i.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter') next(); }));
  const re = () => fI.value ? new RegExp(fI.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), cs.checked ? 'g' : 'gi') : null;
  const matches = () => { const r = re(); return r ? textSpecsInDoc().filter(m => r.test(specText(m.spec))) : []; };
  const count = () => { const r = re(); if (!r) { info.textContent = ''; return; } let n = 0; textSpecsInDoc().forEach(m => { n += (specText(m.spec).match(r) || []).length; }); info.textContent = n ? `找到 ${n} 處` : '找不到'; };
  fI.addEventListener('input', () => { idx = -1; count(); });
  const next = () => { const ms = matches(); if (!ms.length) return; idx = (idx + 1) % ms.length; const m = ms[idx]; setPage(m.pi); scrollToPage(m.pi); setSel([m.e.id]); };
  const replaceIn = (spec, r) => { spec.runs.forEach(run => run.t = run.t.replace(r, rI.value)); syncText(spec); };
  const replaceOne = () => { const ms = matches(); if (!ms.length) return; const m = ms[Math.max(0, idx)]; const r = re(); replaceIn(m.spec, new RegExp(r.source, r.flags.replace('g', ''))); fitAuto(m.e); commit(); requestRender(); count(); };
  const replaceAll = () => { const r = re(); if (!r) return; let n = 0; textSpecsInDoc().forEach(m => { const c = (specText(m.spec).match(r) || []).length; if (c) { replaceIn(m.spec, r); fitAuto(m.e); n += c; } }); commit(); requestRender(); count(); toast(`已取代 ${n} 處`); };
  openModal('尋找與取代', h('div', { class: 'col' }, fI, rI, h('label', { class: 'row' }, cs, h('span', {}, '區分大小寫')), info,
    h('div', { class: 'row end' }, h('button', { class: 'btn', onclick: next }, '下一個'), h('button', { class: 'btn', onclick: replaceOne }, '取代'), h('button', { class: 'btn primary', onclick: replaceAll }, '全部取代'))), { width: 440 });
  setTimeout(() => fI.focus(), 0);
}

/* ---------- 全域換色 ---------- */
function openReplaceColor() {
  const cols = docColors();
  const box = h('div', { class: 'col' });
  if (!cols.length) box.append(h('div', { class: 'empty' }, '文件中沒有可替換的顏色'));
  cols.forEach(c => {
    const row = h('div', { class: 'row' }, h('span', { class: 'swatch static', style: { background: c } }), h('code', {}, c), h('span', { class: 'grow' }),
      colorButton(c, '換成…', (v, final) => {
        if (!final) return;
        const to = paintCssSimple(v); let n = 0;
        forEachColor(S.doc, x => { if (typeof x === 'string' && /^#|^rgb/.test(x) && toHex(x) === c) { n++; const a = colorAlpha(x); return a < 1 ? withAlpha(to, a) : to; } });
        layoutCache.clear(); commit(); requestRender(); toast(`已替換 ${n} 處`); closePop(); openReplaceColor();
      }));
    box.append(row);
  });
  openModal('全域換色：把整份設計的某個顏色一次換掉', box, { width: 440 });
}

/* ---------- 安全區編輯 ---------- */
function openSafeZoneEditor() {
  const zs = clone(safeZones());
  const box = h('div', { class: 'col' });
  const build = () => {
    box.innerHTML = '';
    box.append(h('div', { class: 'muted sm' }, '以下數值為估計（以頁面比例 0–1 表示），可依各平台最新規範調整。'));
    for (const k in zs) {
      const z = zs[k];
      const sec = h('div', { class: 'sz-sec' }, h('div', { class: 'row' }, h('input', { class: 'input sm', value: z.n, onchange: ev => z.n = ev.target.value }), h('button', { class: 'link-btn', onclick: () => { z.rects.push({ x: 0, y: 0, w: .2, h: .1, label: '區域' }); build(); } }, '＋ 區域'), h('button', { class: 'link-btn', onclick: () => { delete zs[k]; build(); } }, '刪除')));
      z.rects.forEach((r, i) => sec.append(h('div', { class: 'row sz-row' }, h('input', { class: 'input sm', value: r.label, onchange: ev => r.label = ev.target.value }),
        ...['x', 'y', 'w', 'h'].map(key => h('label', { class: 'mini' }, key, h('input', { type: 'number', class: 'num', step: .01, min: 0, max: 1, value: r[key], onchange: ev => r[key] = +ev.target.value }))),
        ibtn('trash', '刪除', () => { z.rects.splice(i, 1); build(); }, { size: 14 }))));
      box.append(sec);
    }
    box.append(h('div', { class: 'row end' },
      h('button', { class: 'btn', onclick: () => { zs['z' + uid()] = { n: '新的安全區', rects: [{ x: 0, y: 0, w: 1, h: .1, label: '區域' }] }; build(); } }, '＋ 新增平台'),
      h('button', { class: 'btn', onclick: () => { localStorage.removeItem('qh-safezones'); closeModal(); toast('已恢復預設'); requestRender(); } }, '恢復預設'),
      h('button', { class: 'btn primary', onclick: () => { localStorage.setItem('qh-safezones', JSON.stringify(zs)); closeModal(); requestRender(); renderCtxbar(true); } }, '儲存')));
  };
  build();
  openModal('平台安全區', box, { width: 720 });
}

/* ---------- 指令面板 ( / ) ---------- */
function commandList() {
  return [
    ['新增文字', () => addText('body'), 'T'], ['新增標題', () => addText('heading')], ['新增矩形', () => addShape('rect'), 'R'], ['新增圓形', () => addShape('ellipse'), 'C'],
    ['新增線條', () => addLine(), 'L'], ['新增箭頭', () => addLine({ end: 'arrow' })], ['新增表格', () => addTableEl(3, 3)], ['新增 QR code', () => promptModal('QR code 內容', 'https://', v => v && addQr(v))],
    ['新增條碼', () => promptModal('條碼內容', '471000000000', v => v && addBarcode(v, /^\d{12,13}$/.test(v) ? 'ean13' : 'code128'))], ['新增相框', () => addFrame('ellipse')], ['新增格線拼貼', () => addGridEl('2h')],
    ['繪圖工具', () => setTool('draw'), 'D'], ['上傳圖片', () => $('#file-img').click()],
    ['新增頁面', () => addPage(), 'Ctrl+Enter'], ['複製此頁', () => duplicatePage()], ['刪除此頁', () => deletePage()], ['隱藏／顯示此頁', () => togglePageHidden()], ['頁面標題', () => renamePage()],
    ['頁面總覽', toggleGridView], ['全螢幕播放', () => startPresent(), 'Ctrl+Alt+P'],
    ['下載', () => openExportPop($('#btn-export'))], ['儲存', saveNow, 'Ctrl+S'], ['另存專案檔', saveProjectAs, 'Ctrl+Shift+S'], ['開啟專案檔', openProjectFile, 'Ctrl+O'],
    ['我的設計', openHome], ['建立設計', openNewDesignModal], ['調整尺寸', openResizeModal], ['版本記錄', openVersions], ['存成範本', saveAsTemplate],
    ['尋找與取代', openFindReplace, 'Ctrl+F'], ['全域換色', openReplaceColor], ['顯示／隱藏尺規', () => { S.rulers = !S.rulers; requestRender(); }, 'Shift+R'],
    ['參考線：12 欄', () => addGuidePreset('12')], ['參考線：3 欄', () => addGuidePreset('3')], ['參考線：3×3', () => addGuidePreset('3x3')],
    ['顯示邊界', () => { S.showMargins = !S.showMargins; requestRender(); }], ['顯示出血線', () => { S.showBleed = !S.showBleed; requestRender(); }],
    ['編輯安全區', openSafeZoneEditor], ['複製樣式', copyStyle, 'Ctrl+Alt+C'], ['貼上樣式', pasteStyle, 'Ctrl+Alt+V'],
    ['建立群組', groupSel, 'Ctrl+G'], ['取消群組', ungroupSel, 'Ctrl+Shift+G'], ['整齊排列', tidyUp], ['鎖定／解鎖', () => toggleLock(true), 'Alt+Shift+L'],
    ['符合畫面', () => fitView('fit'), 'Ctrl+Alt+0'], ['實際大小', () => fitView('actual'), 'Ctrl+0'], ['鍵盤快速鍵', openShortcuts, '?'],
    ['元素面板', () => openPanel('elements')], ['文字面板', () => openPanel('text')], ['上傳面板', () => openPanel('uploads')], ['背景面板', () => openPanel('background')],
    ['圖層面板', () => openPanel('layers')], ['我的元素庫', () => openPanel('library')], ['我的範本', () => openPanel('templates')], ['AI 工具', () => openPanel('ai')],
  ];
}
function openCommandPalette() {
  const inp = h('input', { class: 'input', placeholder: '輸入指令，例如「表格」「下載」「頁面」…' });
  const list = h('div', { class: 'cmd-list' });
  let items = [], sel = 0;
  const build = () => {
    const q = inp.value.trim().toLowerCase();
    items = commandList().filter(c => !q || c[0].toLowerCase().includes(q));
    sel = clamp(sel, 0, Math.max(0, items.length - 1));
    list.innerHTML = '';
    items.forEach((c, i) => list.append(h('button', { class: 'cmd' + (i === sel ? ' on' : ''), onclick: () => run(i) }, h('span', {}, c[0]), h('span', { class: 'mi-key' }, c[2] || ''))));
  };
  const run = i => { const c = items[i]; if (!c) return; closeModal(); setTimeout(c[1], 0); };
  inp.addEventListener('input', () => { sel = 0; build(); });
  inp.addEventListener('keydown', ev => {
    ev.stopPropagation();
    if (ev.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); build(); ev.preventDefault(); }
    else if (ev.key === 'ArrowUp') { sel = Math.max(0, sel - 1); build(); ev.preventDefault(); }
    else if (ev.key === 'Enter') run(sel);
    else if (ev.key === 'Escape') closeModal();
  });
  build();
  openModal('指令', h('div', { class: 'col' }, inp, list), { width: 520, cls: 'cmd-modal' });
  setTimeout(() => inp.focus(), 0);
}

/* ---------- 快捷鍵 ---------- */
function openShortcuts() {
  const groups = [
    ['新增', [['T', '文字'], ['R', '矩形'], ['C', '圓形'], ['L', '線條'], ['D', '繪圖工具'], ['Ctrl+Enter', '新增頁面'], ['/', '指令面板']]],
    ['選取與編輯', [['Ctrl+A', '全選'], ['Esc', '取消選取／離開群組'], ['Tab / Shift+Tab', '選下一個／上一個元素'], ['Alt+點擊', '選取下層元素'], ['Shift+點擊', '加選'], ['方向鍵 / Shift+方向鍵', '微移 1 / 10 px'],
      ['Ctrl+D', '建立副本'], ['Alt+拖曳', '複製並移動'], ['Ctrl+C / X / V', '複製／剪下／貼上'], ['Ctrl+Alt+C / V', '複製／貼上樣式'], ['Delete', '刪除'], ['Ctrl+Z / Ctrl+Y', '復原／重做'], ['Ctrl+F', '尋找與取代']]],
    ['變形', [['Shift+拖曳角落', '不鎖比例縮放（形狀）'], ['Shift+旋轉', '每 15° 旋轉'], ['Ctrl+拖曳', '暫時關閉吸附'], ['Shift+拖曳', '水平／垂直移動'], ['Shift+拖曳線條端點', '15° 角度']]],
    ['圖層與群組', [['Ctrl+] / Ctrl+[', '上移／下移一層'], ['Ctrl+Alt+] / [', '移到最上／最下'], ['Alt+Shift+] / [', '移到最上／最下'], ['Ctrl+G', '群組'], ['Ctrl+Shift+G', '取消群組'], ['Alt+Shift+L', '鎖定'], ['雙擊群組', '進入群組選取個別元素']]],
    ['文字', [['Enter / 雙擊', '編輯文字'], ['Ctrl+B / I / U', '粗體／斜體／底線'], ['Ctrl+Shift+X', '刪除線'], ['Ctrl+Shift+K', '大小寫切換'], ['Ctrl+Shift+L / C / R / J', '靠左／置中／靠右／左右對齊'],
      ['Ctrl+Shift+8 / 7', '項目符號／編號清單'], ['Ctrl+Shift+. / ,', '放大／縮小字級'], ['Alt+↑ / ↓', '行距'], ['Ctrl+Shift+F', '字型選單'], ['Ctrl+Enter / Esc', '結束編輯']]],
    ['檢視', [['Ctrl+滾輪 / Ctrl+= / Ctrl+-', '縮放'], ['Ctrl+0', '實際大小'], ['Ctrl+Alt+0', '符合畫面'], ['空白鍵+拖曳 / 滾輪中鍵', '平移'], ['Shift+R', '尺規'], ['PageUp / PageDown', '上一頁／下一頁'], ['Ctrl+Alt+P', '全螢幕播放'], ['?', '快捷鍵說明']]],
    ['檔案', [['Ctrl+S', '儲存（有專案檔時寫回檔案）'], ['Ctrl+Shift+S', '另存專案檔'], ['Ctrl+O', '開啟專案檔']]],
  ];
  openModal('鍵盤快速鍵', h('div', { class: 'shortcuts' }, groups.map(([t, rows]) => h('div', { class: 'sc-group' }, h('h3', {}, t), rows.map(([k, d]) => h('div', { class: 'sc-row' }, h('span', {}, d), h('kbd', {}, k)))))), { width: 860 });
}

/* ---------- 檔案選單 ---------- */
function fileMenu(btn) {
  const r = btn.getBoundingClientRect();
  showMenu(r.left, r.bottom + 6, [
    { label: '建立設計…', icon: 'plus', fn: openNewDesignModal },
    { label: '我的設計', icon: 'grid', fn: openHome },
    '-',
    { label: '開啟專案檔…', key: 'Ctrl+O', icon: 'folderOpen', fn: openProjectFile },
    { label: S.fileHandle ? `儲存到 ${S.fileHandle.name}` : '儲存', key: 'Ctrl+S', icon: 'save', fn: saveNow },
    { label: '另存專案檔…', key: 'Ctrl+Shift+S', icon: 'file', fn: saveProjectAs },
    '-',
    { label: '版本記錄', icon: 'history', fn: openVersions },
    { label: '存成範本', icon: 'template', fn: saveAsTemplate },
    { label: '調整尺寸…', icon: 'resize', fn: openResizeModal },
    '-',
    { label: '尋找與取代', key: 'Ctrl+F', icon: 'search', fn: openFindReplace },
    { label: '全域換色', icon: 'palette', fn: openReplaceColor },
    { label: '檢視', icon: 'ruler', sub: [{ label: '尺規', key: 'Shift+R', checked: S.rulers, fn: () => { S.rulers = !S.rulers; requestRender(); } }, ...guideMenuItems(), '-', { label: '平台安全區設定…', fn: openSafeZoneEditor }] },
    '-',
    { label: '鍵盤快速鍵', key: '?', icon: 'keyboard', fn: openShortcuts },
    { label: '關於與授權', icon: 'file', fn: openAbout },
  ]);
}
function openAbout() {
  openModal('關於輕繪', h('div', { class: 'col about' },
    h('p', {}, '輕繪：個人用、可離線的輕量設計編輯器。所有資料都存在這台電腦（瀏覽器資料庫與你自己的專案檔），不會上傳。'),
    h('p', {}, '使用的開源元件：Lucide 圖示（ISC）、qrcode-generator（MIT）、heic2any（MIT）、ONNX Runtime Web（MIT）。AI 模型：ISNet（MIT）、BiRefNet（MIT）、MI-GAN（MIT）、SlimSAM（Apache-2.0）、PP-OCRv5（Apache-2.0）。完整授權見 THIRD_PARTY_NOTICES.md。'),
    h('p', { class: 'muted sm' }, '提醒：瀏覽器資料庫可能因清除瀏覽資料而遺失，重要作品請另存專案檔。')), { width: 520 });
}

/* ---------- 生命週期 ---------- */
function onSelChanged() {
  renderCtxbar();
  if (S.panel === 'layers' || S.panel === 'position' || S.panel === 'fx' || S.panel === 'imgedit') renderPanel();
  requestRender();
}
function refreshUI() {
  if (!S.doc) return;
  renderCtxbar();
  if (S.panel === 'layers' || S.panel === 'background' || S.panel === 'position') renderPanel();
  renderBottombar();
  updateUndoUI();
  updateDocSize();
  if (S.view === 'grid') renderGridView();
}
function buildStaticUI() {
  $('#btn-home').innerHTML = `<span class="logo-mark"></span><span>輕繪</span>`;
  $('#btn-undo').innerHTML = icon('undo');
  $('#btn-redo').innerHTML = icon('redo');
  $('#btn-export').innerHTML = icon('download', 18) + '<span>下載</span>';
  $('#btn-file').innerHTML = '<span>檔案</span>' + icon('down', 14);
  $('#btn-resize').innerHTML = icon('resize', 16) + '<span>調整尺寸</span>';
  const railIcons = { templates: 'template', elements: 'shapes', text: 'text', uploads: 'upload', draw: 'pen', background: 'bg', layers: 'layers', library: 'library', ai: 'wand' };
  $$('#rail button').forEach(b => { b.insertAdjacentHTML('afterbegin', icon(railIcons[b.dataset.panel], 22)); b.addEventListener('click', () => openPanel(b.dataset.panel)); });
  $('#panel-close').innerHTML = icon('left', 16);
  $('#panel-close').addEventListener('click', () => { S.panel = null; renderPanel(); setTimeout(resizeCanvas, 0); });
  $('#btn-home').addEventListener('click', openHome);
  $('#btn-file').addEventListener('click', ev => fileMenu(ev.currentTarget));
  $('#btn-resize').addEventListener('click', openResizeModal);
  $('#btn-undo').addEventListener('click', undo);
  $('#btn-redo').addEventListener('click', redo);
  $('#btn-export').addEventListener('click', ev => openExportPop(ev.currentTarget));
  const dn = $('#doc-name');
  dn.addEventListener('input', () => { S.doc.name = dn.value; markDirty(); });
  dn.addEventListener('keydown', ev => { if (ev.key === 'Enter') dn.blur(); ev.stopPropagation(); });
  $('#file-img').addEventListener('change', async ev => { if (ev.target.onchange) return; for (const f of Array.from(ev.target.files)) await addImageFile(f); ev.target.value = ''; });
  $('#file-font').addEventListener('change', async ev => { await uploadFontFiles(Array.from(ev.target.files)); ev.target.value = ''; });
  $('#file-proj').addEventListener('change', async ev => { const f = ev.target.files[0]; if (f) await importProjectFile(f); ev.target.value = ''; });

  const tip = $('#tooltip'); let tipTimer = null;
  document.addEventListener('mouseover', ev => {
    const t = ev.target.closest('[data-tip]');
    clearTimeout(tipTimer); tip.classList.remove('show');
    if (!t) return;
    tipTimer = setTimeout(() => {
      tip.textContent = t.dataset.tip; tip.classList.add('show');
      const r = t.getBoundingClientRect();
      const tw = tip.offsetWidth;
      let top = r.bottom + 6; if (top + 30 > innerHeight) top = r.top - 30;
      tip.style.left = clamp(r.left + r.width / 2 - tw / 2, 6, innerWidth - tw - 6) + 'px'; tip.style.top = top + 'px';
    }, 450);
  });
  document.addEventListener('mousedown', () => { clearTimeout(tipTimer); tip.classList.remove('show'); });
}
