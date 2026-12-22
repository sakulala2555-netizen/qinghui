'use strict';
/* ---------- 情境工具列（依選取內容變化）與浮動小工具列 ---------- */

let ctxSig = '';
function ctxSignature() {
  const els = selEls();
  return hashStr(JSON.stringify([S.sel, S.page, S.editingText, S.editingSub, S.cropping, S.cropRatio, S.tableEdit, S.gridEdit, S.tool, S.drawOpts, S.enteredGroup, styleClip ? 1 : 0, els, els.length ? 0 : [cur().bg, cur().w, cur().h, cur().hidden, cur().locked, S.safeZone]]));
}
function renderCtxbar(force) {
  if (!S.doc) return;
  if (popState && !force) { ctxPending = true; return; }
  const sig = ctxSignature();
  if (!force && sig === ctxSig) return;
  ctxSig = sig;
  const bar = $('#ctxbar');
  bar.innerHTML = '';
  const els = selEls();
  const items = [];
  if (S.tool === 'draw') items.push(...drawToolbar());
  else if (S.cropping) items.push(...cropToolbar(getEl(S.cropping)));
  else if (!els.length) items.push(...pageToolbar());
  else if (els.length === 1 || els.every(e => e.type === els[0].type)) items.push(...typeToolbar(els));
  else items.push(...multiToolbar(els));
  if (els.length && !S.cropping && !S.tool) {
    items.push(h('span', { class: 'cb-grow' }));
    items.push(tbtn('位置', '排列、對齊、精確位置', () => openPanel('position'), { icon: 'alC', active: S.panel === 'position' }));
    items.push(ibtn('opacity', '透明度', (ev, b) => openPop(b, opacityPop(), { width: 260, alignRight: true })));
    items.push(ibtn('roller', styleClip ? '貼上樣式 (Ctrl+Alt+V)' : '複製樣式 (Ctrl+Alt+C)', () => { if (styleClip && styleClip.src === S.sel.join()) { styleClip = null; renderCtxbar(true); } else if (styleClip) pasteStyle(); else { copyStyleMark(); renderCtxbar(true); } }, { active: !!styleClip }));
  }
  bar.append(...items.filter(Boolean));
}
function copyStyleMark() { copyStyle(); if (styleClip) styleClip.src = S.sel.join(); }

/* ---------- 頁面（未選取時） ---------- */
function pageToolbar() {
  const p = cur();
  const out = [
    colorButton(p.bg, '背景顏色', (v, final) => { cur().bg = v; if (final) commit(); else markDirty(); requestRender(); }, { gradient: true }),
    tbtn('背景', '背景顏色、漸層、圖片', () => openPanel('background'), { icon: 'bg' }),
    sep(),
    tbtn(`${p.w} × ${p.h}`, '這一頁的尺寸', (ev, b) => openPop(b, pageSizePop(), { width: 280 }), { icon: 'resize', caret: true }),
    ibtn('swap', '切換直式／橫式', () => { rotatePageOrientation(); }),
    sep(),
    ibtn(p.hidden ? 'eyeoff' : 'eye', p.hidden ? '顯示此頁（目前不會輸出）' : '隱藏此頁（不輸出）', togglePageHidden, { active: p.hidden }),
    ibtn(p.locked ? 'lock' : 'unlock', p.locked ? '解除鎖定此頁' : '鎖定此頁', togglePageLock, { active: p.locked }),
    sep(),
    ibtn('ruler', '尺規 (Shift+R)', () => { S.rulers = !S.rulers; renderCtxbar(true); requestRender(); }, { active: S.rulers }),
    tbtn('參考線', '參考線、邊界、出血', (ev, b) => { const r = b.getBoundingClientRect(); showMenu(r.left, r.bottom + 6, guideMenuItems()); }, { icon: 'grid', caret: true }),
    tbtn(S.safeZone ? safeZones()[S.safeZone].n : '安全區', '平台安全區預覽（估計值，可自行修改）', (ev, b) => {
      const r = b.getBoundingClientRect(), zs = safeZones();
      showMenu(r.left, r.bottom + 6, [{ label: '不顯示', checked: !S.safeZone, fn: () => { S.safeZone = null; renderCtxbar(true); requestRender(); } }, '-',
        ...Object.keys(zs).map(k => ({ label: zs[k].n, checked: S.safeZone === k, fn: () => { S.safeZone = k; renderCtxbar(true); requestRender(); } })), '-',
        { label: '編輯安全區…', icon: 'settings', fn: openSafeZoneEditor }]);
    }, { icon: 'fit', caret: true, active: !!S.safeZone }),
  ];
  return out;
}
function pageSizePop() {
  const p = cur();
  const unit = p.unit || 'px', dpi = p.dpi || 96;
  const wi = numInput(pxToUnit(p.w, unit, dpi), () => { }, { dec: 2 }), hi = numInput(pxToUnit(p.h, unit, dpi), () => { }, { dec: 2 });
  const apply = () => { resizePage(S.page, Math.round(unitToPx(+wi.value, unit, dpi)), Math.round(unitToPx(+hi.value, unit, dpi)), true); closePop(); };
  return h('div', { class: 'col' }, h('div', { class: 'pop-title' }, '此頁尺寸（' + unit + '）'),
    h('div', { class: 'row' }, h('label', { class: 'mini' }, '寬'), wi, h('label', { class: 'mini' }, '高'), hi),
    h('div', { class: 'muted sm' }, '同一份設計中，每頁可以是不同尺寸。內容會等比縮放。'),
    h('div', { class: 'row end' }, h('button', { class: 'btn', onclick: () => { closePop(); openResizeModal(); } }, '整份設計改尺寸…'), h('button', { class: 'btn primary', onclick: apply }, '套用')));
}

/* ---------- 依類型 ---------- */
function typeToolbar(els) {
  const e = els[0], t = e.type, out = [];
  const locked = els.some(isLocked);
  if (locked) {
    out.push(h('span', { class: 'cb-note', html: icon('lock', 16) + '<span>已鎖定</span>' }), tbtn('解除鎖定', null, () => toggleLock(e.locked === 'pos' ? 'pos' : true), { icon: 'unlock' }));
    return out;
  }
  if (t === 'text') out.push(...textControls(e, true));
  else if (t === 'shape') {
    out.push(colorButton(e.fill, '填色', (v, final) => { lastFill = v; setProps(x => x.fill = v, final); }, { gradient: true, allowNone: true }));
    out.push(ibtn('border', '外框樣式', (ev, b) => openPop(b, borderPop(), { width: 280 })));
    if (e.kind === 'polygon' || e.kind === 'star') out.push(ibtn('settings', e.kind === 'star' ? '星形角數與內徑' : '邊數', (ev, b) => openPop(b, polyPop(e), { width: 260 })));
    if (e.label) { out.push(sep()); out.push(...textControls(e.label, false)); }
    else out.push(tbtn('文字', '在形狀內加入文字（或雙擊形狀）', () => { e.label = makeTextSpec({ fontSize: Math.max(12, Math.round(Math.min(e.w, e.h) * .14)), align: 'center', valign: 'middle', color: '#ffffff', fontFamily: lastFont }); startTextEdit(e, true, 'label'); }, { icon: 'text' }));
    out.push(sep(), ibtn('sparkle', '陰影', (ev, b) => openPop(b, shadowPop(), { width: 280 })), flipBtn());
  } else if (t === 'image') {
    out.push(tbtn('編輯', '調整、濾鏡、效果、AI 工具', () => openPanel('imgedit'), { icon: 'adjust', active: S.panel === 'imgedit' }));
    if (e.asset) out.push(tbtn('裁切', '裁切 (雙擊圖片)', () => enterCrop(e), { icon: 'crop' }));
    out.push(flipBtn(), ibtn('radius', '圓角與外框', (ev, b) => openPop(b, imageBorderPop(e), { width: 280 })));
    out.push(tbtn('', '遮罩相框形狀', (ev, b) => openPop(b, maskPop(e), { width: 300 }), { icon: 'frame', caret: true }));
    out.push(sep(), tbtn('換圖', '更換圖片，保留位置與尺寸', () => pickImageFor(e), { icon: 'replace' }));
    if (e.asset) out.push(ibtn('image', '設為背景', setAsBackground));
  } else if (t === 'line') {
    out.push(colorButton(e.stroke, '線條顏色', (v, final) => setProps(x => x.stroke = v, final)));
    out.push(ibtn('border', '線條樣式與粗細', (ev, b) => openPop(b, linePop(), { width: 280 })));
    out.push(segmented([['straight', '直線', 'minus'], ['curved', '曲線', 'curve'], ['elbow', '折線', 'tidy']], e.lineType || 'straight', v => setProps(x => { x.lineType = v; if (v === 'curved' && !x.bend) x.bend = .25; if (v === 'elbow') x.bend = 0; })));
    out.push(tbtn('', '起點樣式', (ev, b) => openPop(b, capPop('start'), { width: 220 }), { icon: 'arrowStart', caret: true }));
    out.push(tbtn('', '終點樣式', (ev, b) => openPop(b, capPop('end'), { width: 220 }), { icon: 'arrowEnd', caret: true }));
    out.push(ibtn('swap', '對調起點與終點', () => setProps(x => { const s = x.start; x.start = x.end; x.end = s; })));
    out.push(tbtn(e.label ? '編輯標籤' : '加標籤', '在線條上加文字', () => { if (!e.label) e.label = makeTextSpec({ fontSize: Math.max(14, e.strokeWidth * 3), align: 'center', color: paintCssSimple(e.stroke) }); startTextEdit(e, true, 'label'); }, { icon: 'text' }));
    out.push(ibtn('sparkle', '陰影', (ev, b) => openPop(b, shadowPop(), { width: 280 })));
  } else if (t === 'table') out.push(...tableToolbar(e));
  else if (t === 'grid') {
    out.push(sliderInline('間距', e.gap || 0, 0, Math.round(Math.min(e.w, e.h) * .1), v => setProps(x => x.gap = v, false), () => commit()));
    out.push(sliderInline('圓角', e.radius || 0, 0, Math.round(Math.min(e.w, e.h) * .2), v => setProps(x => x.radius = v, false), () => commit()));
    out.push(tbtn('版面', '切換格線版面', (ev, b) => openPop(b, gridLayoutPop(e), { width: 280 }), { icon: 'grid', caret: true }));
    if (S.gridEdit) {
      const cell = e.cells[S.gridEdit.i];
      out.push(sep(), tbtn('換圖', null, () => pickImageFor(e, S.gridEdit.i), { icon: 'replace' }), tbtn('移除圖片', null, () => { cell.asset = null; commit(); requestRender(); }, { icon: 'trash', disabled: !cell.asset }), tbtn('完成', null, () => { S.gridEdit = null; hideHint(); renderCtxbar(true); requestRender(); }, { cls: 'primary' }));
    } else out.push(h('span', { class: 'cb-note' }, '把圖片拖到格子上即可放入；雙擊格子可調整位置'));
  } else if (t === 'draw') {
    out.push(colorButton(e.color, '筆畫顏色', (v, final) => setProps(x => x.color = v, final)));
    out.push(sliderInline('粗細', e.width, 1, 120, v => setProps(x => x.width = v, false), () => commit()));
    out.push(flipBtn());
  } else if (t === 'svg') {
    const cols = Object.keys(e.colors || {});
    cols.slice(0, 8).forEach(k => out.push(colorButton(e.colors[k], '換色（原 ' + k + '）', (v, final) => setProps(x => { if (x.colors && k in x.colors) x.colors[k] = paintCssSimple(v); }, final))));
    if (e.strokeW != null) out.push(sliderInline('線條', e.strokeW, .5, 4, v => setProps(x => x.strokeW = v, false), () => commit(), .25));
    out.push(sep(), ibtn('sparkle', '陰影', (ev, b) => openPop(b, shadowPop(), { width: 280 })), flipBtn());
  } else if (t === 'qr') {
    out.push(tbtn('編輯內容', '網址或文字', () => promptModal('QR code 內容', e.data, v => setProps(x => x.data = v || ' ')), { icon: 'link' }));
    out.push(colorButton(e.fg, '前景色', (v, final) => setProps(x => x.fg = paintCssSimple(v), final)));
    out.push(colorButton(e.bg, '背景色', (v, final) => setProps(x => x.bg = v ? paintCssSimple(v) : 'transparent', final), { allowNone: true }));
    out.push(sliderInline('邊距', e.margin ?? 2, 0, 8, v => setProps(x => x.margin = v, false), () => commit()));
    out.push(h('select', { class: 'input sm', 'data-tip': '容錯等級', onchange: ev => setProps(x => x.ecc = ev.target.value) }, ['L', 'M', 'Q', 'H'].map(v => h('option', { value: v, selected: e.ecc === v }, '容錯 ' + v))));
  } else if (t === 'barcode') {
    out.push(tbtn('編輯內容', null, () => promptModal('條碼內容（EAN-13 需 12 或 13 位數字）', e.data, v => setProps(x => x.data = v || ' ')), { icon: 'barcode' }));
    out.push(h('select', { class: 'input sm', onchange: ev => setProps(x => x.format = ev.target.value) }, h('option', { value: 'ean13', selected: e.format === 'ean13' }, 'EAN-13'), h('option', { value: 'code128', selected: e.format === 'code128' }, 'Code 128')));
    out.push(colorButton(e.fg, '條碼顏色', (v, final) => setProps(x => x.fg = paintCssSimple(v), final)));
    out.push(colorButton(e.bg, '背景色', (v, final) => setProps(x => x.bg = v ? paintCssSimple(v) : 'transparent', final), { allowNone: true }));
    out.push(ibtn('type', '顯示數字', () => setProps(x => x.showText = !x.showText), { active: e.showText }));
  }
  if (els.length > 1) out.push(sep(), ...groupButtons(els));
  if (S.enteredGroup) out.push(sep(), tbtn('從群組移除', null, removeFromGroup, { icon: 'ungroup' }));
  return out;
}
function multiToolbar(els) {
  return [h('span', { class: 'cb-note' }, `已選取 ${els.length} 個元素`), sep(), ...groupButtons(els), sep(),
    tbtn('對齊', null, (ev, b) => openPop(b, alignPop(), { width: 260 }), { icon: 'alL', caret: true }),
    ibtn('tidy', '整齊排列', tidyUp), flipBtn()];
}
function groupButtons(els) {
  const grouped = els.every(e => e.group && e.group === els[0].group);
  return [grouped ? tbtn('取消群組', 'Ctrl+Shift+G', ungroupSel, { icon: 'ungroup' }) : tbtn('建立群組', 'Ctrl+G', groupSel, { icon: 'group' })];
}
function flipBtn() {
  return ibtn('flip', '翻轉', (ev, b) => openPop(b, h('div', { class: 'col' }, h('button', { class: 'menu-btn', onclick: () => { flipSel('x'); closePop(); } }, '水平翻轉'), h('button', { class: 'menu-btn', onclick: () => { flipSel('y'); closePop(); } }, '垂直翻轉')), { width: 180 }));
}
function sliderInline(label, value, min, max, onInput, onCommit, step = 1) {
  const b = tbtn(label + ' ' + round(value, 2), null, (ev, btn) => openPop(btn, sliderRow(label, value, min, max, step, v => { value = v; btn.querySelector('span').textContent = label + ' ' + round(v, 2); onInput(v); }, onCommit), { width: 260 }), { caret: true });
  return b;
}

/* ---------- 文字控制 ---------- */
function textControls(s, isEl) {
  const st = S.editingText ? (curTextStyle() || s) : s;
  const fontBtn = tbtn(fontLabel(st.fontFamily), '字型 (Ctrl+Shift+F)', (ev, b) => {
    const orig = textTargets().map(t => t.spec.fontFamily);
    openPop(b, fontPop(st.fontFamily, f => { setTextProp('fontFamily', f); b.querySelector('span').textContent = fontLabel(f); },
      f => { const tg = textTargets(); tg.forEach((t, i) => { t.spec.fontFamily = f || orig[i]; }); tg.forEach(t => fitAuto(t.el)); layoutCache.clear(); requestRender(); }), { width: 300 });
  }, { cls: 'font-btn', caret: true });
  fontBtn.style.fontFamily = `"${st.fontFamily}", ${FALLBACK_FONTS}`;
  const size = numInput(st.fontSize, v => { const tg = textTargets(); tg.forEach(t => t.spec.fontSize = Math.max(1, v)); afterTextChange(tg); }, { cls: 'size-in', dec: 1, min: 1 });
  size.setAttribute('data-tip', '字級');
  const sizeBox = h('div', { class: 'size-box' }, ibtn('minus', '縮小字級 (Ctrl+Shift+,)', () => bumpFontSize(-1), { size: 16 }), size, ibtn('plus', '放大字級 (Ctrl+Shift+.)', () => bumpFontSize(1), { size: 16 }));
  const color = colorButton(st.color, '文字顏色（可選取部分文字分別上色）', (v, final) => setTextProp('color', v, final), { text: true, gradient: true });
  const alignIc = { left: 'alignLeft', center: 'alignCenter', right: 'alignRight', justify: 'justify' };
  const order = ['left', 'center', 'right', 'justify'];
  const out = [fontBtn, sizeBox, color,
    ibtn('bold', '粗體 (Ctrl+B)', () => toggleTextStyle('bold'), { active: (st.fontWeight || 400) >= 600 }),
    ibtn('italic', '斜體 (Ctrl+I)', () => toggleTextStyle('italic'), { active: st.italic }),
    ibtn('underline', '底線 (Ctrl+U)', () => toggleTextStyle('underline'), { active: st.underline }),
    ibtn('strike', '刪除線 (Ctrl+Shift+X)', () => toggleTextStyle('strike'), { active: st.strike }),
    ibtn('textCase', '大小寫 (Ctrl+Shift+K)', cycleCase, { active: !!st.textCase }),
    ibtn(alignIc[st.align] || 'alignLeft', '對齊 (Ctrl+Shift+L/C/R/J)', () => setTextAlign(order[(order.indexOf(st.align) + 1) % 4])),
    ibtn(st.list === 'number' ? 'listNum' : 'list', '清單 (Ctrl+Shift+8 項目符號 / 7 編號)', () => setTextProp('list', st.list === 'bullet' ? 'number' : st.list === 'number' ? null : 'bullet'), { active: !!st.list }),
    ibtn('spacing', '字距與行距', (ev, b) => openPop(b, spacingPop(st, !isEl), { width: 280 })),
  ];
  if (isEl) {
    out.push(ibtn('vertical', '直書', () => setTextProp('vertical', !st.vertical), { active: st.vertical }));
    out.push(tbtn('特效', '陰影、描邊、彎曲文字、底色…', () => openPanel('fx'), { icon: 'effects', active: S.panel === 'fx' }));
  }
  return out;
}
function spacingPop(st, withValign) {
  const box = h('div', { class: 'col' },
    sliderRow('字距', st.letterSpacing || 0, -200, 800, 10, v => setTextProp('letterSpacing', v, false), () => commit()),
    sliderRow('行距', st.lineHeight, .5, 3, .05, v => setTextProp('lineHeight', v, false), () => commit()));
  box.append(h('div', { class: 'pop-title' }, '垂直對齊'), segmented([['top', '上', 'valignT'], ['middle', '中', 'valignM'], ['bottom', '下', 'valignB']], st.valign || 'top', v => setTextProp('valign', v)));
  void withValign;
  return box;
}

/* ---------- 表格 ---------- */
function tableToolbar(e) {
  const out = [];
  const te = S.tableEdit && S.tableEdit.id === e.id ? S.tableEdit : null;
  const firstSpec = te ? e.cells[te.r][te.c].spec : e.cells[0][0].spec;
  out.push(colorButton(te ? e.cells[te.r][te.c].bg : null, te ? '儲存格底色' : '所有儲存格底色', (v, final) => {
    if (te) forTableSel(cl => cl.bg = v); else e.cells.forEach(r => r.forEach(cl => cl.bg = v));
    if (final) commit(); else markDirty(); requestRender();
  }, { allowNone: true, gradient: true }));
  out.push(ibtn('border', '框線與內距', (ev, b) => openPop(b, tableBorderPop(e), { width: 280 })));
  out.push(sep(), ...textControls(firstSpec, false).slice(0, 8));
  out.push(sep());
  if (te) {
    out.push(ibtn('plus', '新增列（下方）', () => { tableInsertRow(e, te.r + 1, te.r); fitTable(e); commit(); requestRender(); }));
    out.push(tbtn('', '列、欄與合併', (ev, b) => { const r = b.getBoundingClientRect(); showMenu(r.left, r.bottom + 6, contextItems()); }, { icon: 'table', caret: true }));
    out.push(tbtn('完成', null, () => { S.tableEdit = null; renderCtxbar(true); requestRender(); }));
  } else out.push(tbtn('編輯儲存格', '雙擊儲存格或按 Enter', () => { S.tableEdit = { id: e.id, r: 0, c: 0 }; renderCtxbar(true); requestRender(); }, { icon: 'table' }));
  return out;
}
function tableBorderPop(e) {
  return h('div', { class: 'col' },
    sliderRow('框線粗細', e.borderWidth || 0, 0, 12, .5, v => setProps(x => x.borderWidth = v, false), () => commit()),
    h('div', { class: 'row between' }, h('label', {}, '框線顏色'), colorButton(e.borderColor, '框線顏色', (v, final) => setProps(x => x.borderColor = paintCssSimple(v), final))),
    sliderRow('儲存格內距', e.pad || 0, 0, 60, 1, v => setProps(x => x.pad = v, false), () => commit()));
}

/* ---------- 各種浮動面板 ---------- */
function opacityPop() {
  const e = selEls()[0];
  return sliderRow('透明度', Math.round((e.opacity ?? 1) * 100), 0, 100, 1, v => setProps(x => x.opacity = v / 100, false), () => commit(), '%');
}
function shadowPop() {
  const e = selEls()[0], sh = e.shadow || null;
  const box = h('div', { class: 'col' });
  const build = () => {
    const s = selEls()[0].shadow;
    box.innerHTML = '';
    box.append(toggleRow('陰影', !!s, on => { setProps(x => x.shadow = on ? { ...DEFAULT_SHADOW } : null); build(); }));
    if (s) {
      box.append(sliderRow('模糊', s.blur, 0, 100, 1, v => setProps(x => x.shadow.blur = v, false), () => commit()),
        sliderRow('水平位移', s.x, -100, 100, 1, v => setProps(x => x.shadow.x = v, false), () => commit()),
        sliderRow('垂直位移', s.y, -100, 100, 1, v => setProps(x => x.shadow.y = v, false), () => commit()),
        sliderRow('不透明度', Math.round(colorAlpha(s.color) * 100), 0, 100, 1, v => setProps(x => x.shadow.color = withAlpha(x.shadow.color, v / 100), false), () => commit(), '%'),
        h('div', { class: 'row between' }, h('label', {}, '顏色'), colorButton(toHex(s.color), '陰影顏色', (v, final) => setProps(x => x.shadow.color = withAlpha(paintCssSimple(v), colorAlpha(x.shadow.color)), final))));
    }
  };
  build(); void sh;
  return box;
}
function borderPop() {
  const e = selEls()[0];
  const box = h('div', { class: 'col' },
    h('div', { class: 'pop-title' }, '外框樣式'),
    segmented([['none', '無'], ['solid', '實線'], ['dashed', '虛線'], ['dotted', '點線']], e.strokeWidth > 0 ? (e.dash || 'solid') : 'none', v => setProps(x => { if (v === 'none') x.strokeWidth = 0; else { x.dash = v; if (!x.strokeWidth) x.strokeWidth = Math.max(2, Math.round(Math.min(x.w, x.h) * .02)); if (!x.stroke) x.stroke = '#1f2937'; } })),
    sliderRow('粗細', e.strokeWidth || 0, 0, 100, 1, v => setProps(x => x.strokeWidth = v, false), () => commit()),
    h('div', { class: 'row between' }, h('label', {}, '外框顏色'), colorButton(e.stroke, '外框顏色', (v, final) => setProps(x => { x.stroke = v; if (!x.strokeWidth) x.strokeWidth = 4; }, final))));
  if (e.kind === 'rect' || e.kind === 'roundrect') box.append(sliderRow('圓角', e.radius || 0, 0, Math.round(Math.min(e.w, e.h) / 2), 1, v => setProps(x => { x.radius = v; if (x.kind === 'roundrect') x.kind = 'rect'; }, false), () => commit()));
  return box;
}
function polyPop(e) {
  if (e.kind === 'star') return h('div', { class: 'col' },
    sliderRow('角數', e.points || 5, 3, 30, 1, v => setProps(x => x.points = v, false), () => commit()),
    sliderRow('內徑', Math.round((e.inner || .45) * 100), 5, 95, 1, v => setProps(x => x.inner = v / 100, false), () => commit(), '%'));
  return sliderRow('邊數', e.sides || 6, 3, 30, 1, v => setProps(x => x.sides = v, false), () => commit());
}
function imageBorderPop(e) {
  const b = e.border || { width: 0, color: '#ffffff' };
  return h('div', { class: 'col' },
    sliderRow('圓角', e.radius || 0, 0, Math.round(Math.min(e.w, e.h) / 2), 1, v => setProps(x => x.radius = v, false), () => commit()),
    sliderRow('外框粗細', b.width || 0, 0, Math.round(Math.min(e.w, e.h) * .1), 1, v => setProps(x => x.border = { ...(x.border || { color: '#ffffff' }), width: v }, false), () => commit()),
    h('div', { class: 'row between' }, h('label', {}, '外框顏色'), colorButton(b.color, '外框顏色', (v, final) => setProps(x => x.border = { ...(x.border || { width: 8 }), color: v }, final))),
    segmented([['solid', '實線'], ['dashed', '虛線'], ['dotted', '點線']], b.dash || 'solid', v => setProps(x => x.border = { ...(x.border || { width: 8, color: '#fff' }), dash: v })));
}
const MASKS = [null, 'ellipse', 'roundrect', 'triangle', 'diamond', 'hexagon', 'star', 'heart', 'star4', 'burst', 'cloud', 'bubble', 'arc', 'badge', 'pentagon', 'octagon'];
function maskPop(e) {
  const grid = h('div', { class: 'tile-grid sm' });
  MASKS.forEach(m => grid.append(h('button', { class: 'tile' + ((e.mask || null) === m ? ' on' : ''), 'data-tip': m ? SHAPE_NAMES[m] : '無（矩形）', html: m ? shapeThumbSvg(m, '#3d6bf5') : shapeThumbSvg('rect', '#c4c6d0'), onclick: () => { setProps(x => x.mask = m); closePop(); } })));
  return h('div', { class: 'col' }, h('div', { class: 'pop-title' }, '遮罩相框'), grid,
    h('button', { class: 'link-btn', onclick: () => importMaskSvg(e) }, '＋ 用 SVG 檔自訂相框形狀'));
}
function importMaskSvg(e) {
  const inp = h('input', { type: 'file', accept: '.svg,image/svg+xml' });
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    const txt = await readAsText(f);
    const ds = [...txt.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map(m => m[1]);
    const vbm = /viewBox="([^"]+)"/.exec(txt);
    if (!ds.length) { toast('SVG 中找不到路徑（path）'); return; }
    const vb = vbm ? vbm[1].trim().split(/[\s,]+/).map(Number) : [0, 0, 100, 100];
    setProps(x => x.mask = { d: ds.join(' '), vb }); closePop();
  };
  inp.click();
}
function linePop() {
  const e = selEls()[0];
  return h('div', { class: 'col' },
    segmented([['solid', '實線'], ['dashed', '虛線'], ['long', '長虛線'], ['dotted', '點線']], e.dash || 'solid', v => setProps(x => x.dash = v)),
    sliderRow('粗細', e.strokeWidth, 1, 80, 1, v => setProps(x => { x.strokeWidth = v; fitAuto(x); }, false), () => commit()));
}
const CAPS = [['none', '無'], ['arrow', '箭頭'], ['triangle', '實心三角'], ['circle', '圓點'], ['square', '方塊'], ['bar', '直線']];
function capPop(which) {
  const e = selEls()[0];
  return h('div', { class: 'col' }, CAPS.map(([v, n]) => h('button', { class: 'menu-btn' + (e[which] === v ? ' on' : ''), onclick: () => { setProps(x => x[which] = v); closePop(); } }, n)));
}
function alignPop() {
  return h('div', { class: 'col' },
    h('div', { class: 'grid3' },
      [['left', '靠左', 'alL'], ['center', '置中', 'alC'], ['right', '靠右', 'alR'], ['top', '靠上', 'alT'], ['middle', '中間', 'alM'], ['bottom', '靠下', 'alB']]
        .map(([k, n, ic]) => h('button', { class: 'menu-btn', html: icon(ic, 18) + `<span>${n}</span>`, onclick: () => alignEls(k) }))),
    h('div', { class: 'grid3' },
      h('button', { class: 'menu-btn', html: icon('distH', 18) + '<span>水平分配</span>', onclick: () => distribute('h') }),
      h('button', { class: 'menu-btn', html: icon('distV', 18) + '<span>垂直分配</span>', onclick: () => distribute('v') }),
      h('button', { class: 'menu-btn', html: icon('tidy', 18) + '<span>整齊排列</span>', onclick: tidyUp })));
}
function gridLayoutPop(e) {
  const box = h('div', { class: 'tile-grid sm' });
  Object.keys(GRID_LAYOUTS).forEach(k => box.append(h('button', { class: 'tile' + (e.layout === k ? ' on' : ''), html: gridThumbSvg(k), onclick: () => {
    setProps(x => { const old = x.cells; x.layout = k; x.cells = GRID_LAYOUTS[k].map((_, i) => old[i] || { asset: null, ox: .5, oy: .5, z: 1 }); }); closePop();
  } })));
  return box;
}

/* ---------- 裁切 / 手繪 ---------- */
function cropToolbar(e) {
  const ratios = [[null, '自由'], [1, '1:1'], [4 / 3, '4:3'], [3 / 4, '3:4'], [16 / 9, '16:9'], [9 / 16, '9:16']];
  return [h('span', { class: 'cb-note', html: icon('crop', 16) + '<span>裁切</span>' }),
    ...ratios.map(([r, n]) => tbtn(n, null, () => { setCropRatio(r); renderCtxbar(true); }, { active: S.cropRatio === r })),
    sep(),
    sliderInline('拉直', e.cropRot || 0, -45, 45, v => { e.cropRot = v; requestRender(); }, () => commit()),
    tbtn('重設', null, resetCrop),
    h('span', { class: 'cb-grow' }),
    tbtn('完成', 'Enter', exitCrop, { cls: 'primary' })];
}
function drawToolbar() {
  const o = S.drawOpts;
  return [h('span', { class: 'cb-note', html: icon('pen', 16) + '<span>繪圖</span>' }),
    segmented([['pen', '畫筆', 'pen'], ['highlighter', '螢光筆', 'highlighter'], ['eraser', '橡皮擦', 'eraser']], o.mode, v => { o.mode = v; setTool('draw'); }),
    o.mode !== 'eraser' ? colorButton(o.color, '顏色', v => { o.color = paintCssSimple(v); }) : null,
    sliderInline('粗細', o.width, 1, 80, v => { o.width = v; }),
    h('span', { class: 'cb-grow' }),
    tbtn('完成', 'Esc', () => setTool(null), { cls: 'primary' })];
}

/* ---------- 浮動小工具列 ---------- */
function positionFloatbar() {
  let fb = $('#floatbar');
  const els = selEls();
  const show = els.length && !S.editingText && !S.cropping && !S.tool && !(typeof drag !== 'undefined' && drag && drag.moved) && S.view !== 'grid';
  if (!show) { if (fb) fb.style.display = 'none'; return; }
  if (!fb) {
    fb = h('div', { id: 'floatbar' });
    $('#viewport').append(fb);
  }
  const key = S.sel.join() + '|' + els.map(e => e.locked).join();
  if (fb._key !== key) {
    fb._key = key;
    fb.innerHTML = '';
    const locked = els.every(e => e.locked);
    fb.append(
      ibtn(locked ? 'lock' : 'unlock', locked ? '解除鎖定' : '鎖定 (Alt+Shift+L)', () => toggleLock(true), { size: 16, active: locked }),
      ibtn('copy', '建立副本 (Ctrl+D)', duplicateSel, { size: 16 }),
      ibtn('trash', '刪除', deleteSel, { size: 16 }),
      ibtn('more', '更多', (ev, b) => { const r = b.getBoundingClientRect(); showMenu(r.left, r.bottom + 6, contextItems()); }, { size: 16 }));
  }
  fb.style.display = 'flex';
  const b = unionBox(els), p = w2s(b.x + b.w / 2, b.y);
  const fw = fb.offsetWidth;
  let top = p.y - 48;
  if (top < 4) { const q = w2s(b.x + b.w / 2, b.y + b.h); top = q.y + 44; }
  fb.style.left = clamp(p.x - fw / 2, 4, VW - fw - 4) + 'px';
  fb.style.top = clamp(top, 4, VH - 40) + 'px';
}

/* ---------- 小縮圖 ---------- */
function shapeThumbSvg(kind, color = '#9aa4b8') {
  const r = new PathRec(); r.translate(24, 24);
  shapePath(r, kind, 40, kind === 'arrow' || kind === 'arrowL' || kind === 'banner' || kind === 'tag' ? 26 : 40, { r: kind === 'roundrect' ? 8 : 0, points: 5, inner: .45, sides: 6 });
  return `<svg viewBox="0 0 48 48" width="100%" height="100%"><path d="${r}" fill="${color}" fill-rule="evenodd"/></svg>`;
}
function gridThumbSvg(k) {
  const rects = GRID_LAYOUTS[k].map(([x, y, w, hh]) => `<rect x="${x * 40 + 4 + 1}" y="${y * 40 + 4 + 1}" width="${w * 40 - 2}" height="${hh * 40 - 2}" rx="1.5" fill="#c9bdfb"/>`).join('');
  return `<svg viewBox="0 0 48 48" width="100%" height="100%">${rects}</svg>`;
}
