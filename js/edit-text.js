'use strict';
/* ---------- 文字編輯：可對選取範圍套樣式的編輯框、文字格式指令 ---------- */

let editorEl = null;
let editSpec = null;

function specFor(e, sub) {
  if (!sub) return e;
  if (sub === 'label') return e.label;
  if (sub.cell) return e.cells[sub.cell[0]][sub.cell[1]].spec;
  return e;
}
function startTextEdit(e, selectAll, sub = null) {
  if (S.editingText) finishTextEdit();
  if (S.cropping) exitCrop();
  if (isLocked(e)) return;
  S.editingText = e.id; S.editingSub = sub;
  S.sel = [e.id];
  editSpec = specFor(e, sub);
  const ed = h('div', { class: 'text-editor', spellcheck: 'false' });
  ed.contentEditable = 'plaintext-only';
  if (ed.contentEditable !== 'plaintext-only') ed.contentEditable = 'true';
  fillEditor(ed, editSpec);
  ed.addEventListener('input', onEditorInput);
  ed.addEventListener('compositionend', () => setTimeout(() => onEditorInput(null), 0));
  ed.addEventListener('keydown', onEditorKey);
  ed.addEventListener('blur', () => setTimeout(() => { if (editorEl === ed && document.activeElement !== ed && !document.activeElement.closest('#ctxbar, #pop-root')) finishTextEdit(); }, 0));
  ed.addEventListener('paste', ev => {
    const txt = ev.clipboardData.getData('text/plain'); ev.preventDefault();
    if (txt) document.execCommand('insertText', false, txt.replace(/\r/g, ''));
  });
  editorEl = ed;
  $('#viewport').append(ed);
  positionEditor();
  ed.focus();
  const sel = getSelection(), r = document.createRange();
  r.selectNodeContents(ed);
  if (!selectAll) r.collapse(false);
  sel.removeAllRanges(); sel.addRange(r);
  onSelChanged(); requestRender();
}
function runCss(s, r) {
  const st = [];
  const col = r.color != null ? r.color : s.color;
  st.push('color:' + paintCssSimple(col));
  const wt = r.fontWeight != null ? r.fontWeight : s.fontWeight; st.push('font-weight:' + (wt || 400));
  const it = r.italic != null ? r.italic : s.italic; st.push('font-style:' + (it ? 'italic' : 'normal'));
  const ul = r.underline != null ? r.underline : s.underline, sk = r.strike != null ? r.strike : s.strike;
  st.push('text-decoration:' + ([ul ? 'underline' : '', sk ? 'line-through' : ''].join(' ').trim() || 'none'));
  return st.join(';');
}
function fillEditor(ed, s) {
  ed.innerHTML = '';
  ed._base = s.runs.map(r => ({ ...r }));
  s.runs.forEach((r, i) => { if (r.t) ed.append(h('span', { 'data-ri': i, style: runCss(s, r) }, r.t)); });
  if (s.text.endsWith('\n') || !s.text) ed.append(h('br', { 'data-tail': '1' }));
}
function domToRuns(root, base) {
  const runs = [];
  const walk = (node, st) => {
    for (const ch of node.childNodes) {
      if (ch.nodeType === 3) runs.push({ ...st, t: ch.nodeValue });
      else if (ch.nodeName === 'BR') { if (!ch.dataset.tail) runs.push({ ...st, t: '\n' }); }
      else if (ch.nodeType === 1) {
        const ri = ch.dataset ? ch.dataset.ri : null;
        const s2 = ri != null ? styleOf(base[+ri] || {}) : st;
        if ((ch.nodeName === 'DIV' || ch.nodeName === 'P') && runs.length) runs.push({ ...st, t: '\n' });
        walk(ch, s2);
      }
    }
  };
  walk(root, {});
  return runs.length ? runs : [{ t: '' }];
}
function editorOwner() { return getEl(S.editingText); }
function onEditorInput(ev) {
  const e = editorOwner(); if (!e || !editSpec) return;
  editSpec.runs = domToRuns(editorEl, editorEl._base || editSpec.runs);
  syncText(editSpec);
  // 輸入法組字中不要重建 DOM
  if (!(ev && ev.isComposing)) {
    const off = getSelOffsets();
    fillEditor(editorEl, editSpec);
    if (off) setSelOffsets(off[0], off[1]);
  }
  fitAuto(e); requestRender();
}
function onEditorKey(ev) {
  const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase(), code = ev.code;
  if (ev.key === 'Escape' || (ev.key === 'Enter' && mod)) { ev.preventDefault(); finishTextEdit(); return; }
  if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); document.execCommand('insertText', false, '\n'); return; }
  if (ev.key === 'Tab' && S.editingSub && S.editingSub.cell) {
    ev.preventDefault();
    const e = editorOwner(); let [r, c] = S.editingSub.cell;
    do { c += ev.shiftKey ? -1 : 1; if (c >= e.colsW.length) { c = 0; r++; } if (c < 0) { c = e.colsW.length - 1; r--; } } while (r >= 0 && r < e.cells.length && e.cells[r][c].hidden);
    if (r >= e.cells.length) { tableInsertRow(e, e.cells.length, e.cells.length - 1); c = 0; }
    r = clamp(r, 0, e.cells.length - 1);
    finishTextEdit(true);
    S.tableEdit = { id: e.id, r, c };
    startTextEdit(e, true, { cell: [r, c] });
    return;
  }
  let handled = true;
  if (mod && !ev.shiftKey && k === 'b') toggleTextStyle('bold');
  else if (mod && !ev.shiftKey && k === 'i') toggleTextStyle('italic');
  else if (mod && !ev.shiftKey && k === 'u') toggleTextStyle('underline');
  else if (mod && ev.shiftKey && k === 'x') toggleTextStyle('strike');
  else if (mod && ev.shiftKey && k === 'k') cycleCase();
  else if (mod && ev.shiftKey && (k === 'l' || k === 'c' || k === 'r' || k === 'j')) setTextAlign({ l: 'left', c: 'center', r: 'right', j: 'justify' }[k]);
  else if (mod && ev.shiftKey && (code === 'Digit7' || code === 'Digit8')) toggleList(code === 'Digit7' ? 'number' : 'bullet');
  else if (mod && ev.shiftKey && (code === 'Period' || code === 'Comma')) bumpFontSize(code === 'Period' ? 1 : -1);
  else if (ev.altKey && (k === 'arrowup' || k === 'arrowdown')) bumpLineHeight(k === 'arrowup' ? -.1 : .1);
  else if (mod && k === 'a') { const r = document.createRange(); r.selectNodeContents(editorEl); getSelection().removeAllRanges(); getSelection().addRange(r); }
  else handled = false;
  if (handled) ev.preventDefault();
  ev.stopPropagation();
}

/* ---------- 選取範圍 ↔ 字元位置 ---------- */
function nodeOffset(root, node, off) {
  let n = 0, found = false;
  const walk = el => {
    for (const ch of el.childNodes) {
      if (found) return;
      if (ch === node) { if (ch.nodeType === 3) n += off; else { for (let i = 0; i < off; i++) n += textLen(ch.childNodes[i]); } found = true; return; }
      if (ch.nodeType === 3) n += ch.nodeValue.length;
      else if (ch.nodeName === 'BR') n += ch.dataset.tail ? 0 : 1;
      else walk(ch);
    }
  };
  if (node === root) { for (let i = 0; i < off; i++) n += textLen(root.childNodes[i]); return n; }
  walk(root);
  return n;
}
function textLen(n) { if (!n) return 0; if (n.nodeType === 3) return n.nodeValue.length; if (n.nodeName === 'BR') return n.dataset.tail ? 0 : 1; let s = 0; for (const c of n.childNodes) s += textLen(c); return s; }
function getSelOffsets() {
  const sel = getSelection(); if (!sel.rangeCount || !editorEl) return null;
  const r = sel.getRangeAt(0);
  if (!editorEl.contains(r.startContainer)) return null;
  return [nodeOffset(editorEl, r.startContainer, r.startOffset), nodeOffset(editorEl, r.endContainer, r.endOffset)];
}
function locate(root, n) {
  let rest = n;
  const walk = el => {
    for (const ch of el.childNodes) {
      if (ch.nodeType === 3) { if (rest <= ch.nodeValue.length) return [ch, rest]; rest -= ch.nodeValue.length; }
      else if (ch.nodeName === 'BR') { if (ch.dataset.tail) continue; if (rest === 0) return [el, Array.prototype.indexOf.call(el.childNodes, ch)]; rest -= 1; }
      else { const r = walk(ch); if (r) return r; }
    }
    return null;
  };
  return walk(root) || [root, root.childNodes.length];
}
function setSelOffsets(a, b) {
  const [n1, o1] = locate(editorEl, a), [n2, o2] = locate(editorEl, b);
  const r = document.createRange(); r.setStart(n1, o1); r.setEnd(n2, o2);
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
}
/** 對字元範圍 [a, b) 的 runs 套用 fn(run) */
function styleRange(s, a, b, fn) {
  const out = []; let pos = 0;
  for (const r of s.runs) {
    const t = r.t, s0 = pos, s1 = pos + t.length; pos = s1;
    if (s1 <= a || s0 >= b) { out.push({ ...r }); continue; }
    const i0 = Math.max(0, a - s0), i1 = Math.min(t.length, b - s0);
    if (i0 > 0) out.push({ ...r, t: t.slice(0, i0) });
    const mid = { ...r, t: t.slice(i0, i1) }; fn(mid); out.push(mid);
    if (i1 < t.length) out.push({ ...r, t: t.slice(i1) });
  }
  s.runs = out; syncText(s);
}
function finishTextEdit(keepTable) {
  if (!S.editingText) return;
  const id = S.editingText, sub = S.editingSub;
  S.editingText = null; S.editingSub = null;
  const ed = editorEl; editorEl = null; editSpec = null;
  if (ed) ed.remove();
  const e = getEl(id);
  if (e) {
    if (!sub && e.type === 'text' && !e.text.trim()) { cur().els = cur().els.filter(x => x !== e); S.sel = S.sel.filter(x => x !== id); }
    else if (sub === 'label' && e.label && !specText(e.label).trim()) e.label = null;
    else fitAuto(e);
  }
  if (!keepTable && !(sub && sub.cell)) S.tableEdit = S.tableEdit && S.tableEdit.id === id ? S.tableEdit : null;
  commit(); onSelChanged(); requestRender();
}
/** 編輯框位置（每次重繪時更新） */
function positionEditor() {
  const e = getEl(S.editingText);
  if (!e || !editorEl || !editSpec) return;
  const z = S.zoom, s = editSpec, st = editorEl.style;
  let box, rot = e.rot || 0, cx, cy;
  if (!S.editingSub) box = { x: -e.w / 2, y: -e.h / 2, w: e.w, h: e.h };
  else if (S.editingSub === 'label' && e.type === 'shape') box = shapeTextBox(e);
  else if (S.editingSub === 'label' && e.type === 'line') {
    const m = lineMid(e); cx = m.x; cy = m.y; rot = 0;
    const w = Math.max(s.fontSize * 6, naturalTextWidth(s)); box = { x: -w / 2, y: -s.fontSize * s.lineHeight / 2, w, h: s.fontSize * s.lineHeight };
  } else if (S.editingSub.cell) {
    const g = tableGeom(e), R = cellRect(e, g, S.editingSub.cell[0], S.editingSub.cell[1]), p = e.pad || 0;
    box = { x: R.x - e.w / 2 + p, y: R.y - e.h / 2 + p, w: Math.max(4, R.w - p * 2), h: Math.max(4, R.h - p * 2) };
  }
  if (cx == null) { cx = e.x + e.w / 2; cy = e.y + e.h / 2; }
  const curved = s.curve && Math.abs(s.curve) >= 1;
  const L = layoutSpec(s, box.w, box.h);
  let oy = 0;
  if (L.mode === 'h' && S.editingSub) { if (s.valign === 'middle') oy = (box.h - L.height) / 2; else if (s.valign === 'bottom') oy = box.h - L.height; }
  st.font = cssFont(s, null, s.fontSize * z);
  st.lineHeight = s.lineHeight;
  st.letterSpacing = lsPx(s) * z + 'px';
  st.textAlign = s.align === 'justify' ? 'justify' : s.align;
  st.textTransform = { upper: 'uppercase', lower: 'lowercase', title: 'capitalize' }[s.textCase] || 'none';
  st.writingMode = s.vertical && !curved ? 'vertical-rl' : 'horizontal-tb';
  st.opacity = e.opacity == null ? 1 : e.opacity;
  st.paddingLeft = s.list ? (Math.max(s.fontSize * 1.3, s.fontSize) * z) + 'px' : '0';
  if (curved) { box = { x: -Math.max(e.w, s.fontSize * 4) / 2, y: -s.fontSize * s.lineHeight / 2, w: Math.max(e.w, s.fontSize * 4), h: s.fontSize * s.lineHeight }; st.background = 'rgba(255,255,255,.85)'; }
  else st.background = 'transparent';
  if (s.vertical && !curved) {
    st.height = box.h * z + 'px'; st.width = 'auto';
    const w = Math.max(box.w * z, editorEl.scrollWidth);
    st.width = w + 'px';
  } else {
    st.width = (box.w * z + 2) + 'px';
    st.height = 'auto';
    st.height = Math.max(L.mode === 'h' ? L.height * z : box.h * z, editorEl.scrollHeight) + 'px';
  }
  const sc = w2s(cx, cy);
  // 以元素中心為旋轉中心
  const lx = (box.x + (s.vertical && !curved ? box.w - parseFloat(st.width) / z : 0)) * z - 1, ly = (box.y + oy) * z;
  st.left = (sc.x + lx) + 'px'; st.top = (sc.y + ly) + 'px';
  st.transformOrigin = `${-lx}px ${-ly}px`;
  st.transform = `rotate(${rot}deg)`;
}

/* ---------- 文字格式指令 ---------- */
/** 目前可套用文字格式的對象：[{ spec, el }] */
function textTargets() {
  if (S.editingText) { const e = editorOwner(); return e && editSpec ? [{ spec: editSpec, el: e }] : []; }
  const out = [];
  for (const e of selEls()) {
    if (isLocked(e)) continue;
    if (e.type === 'text') out.push({ spec: e, el: e });
    else if (e.type === 'shape' && e.label) out.push({ spec: e.label, el: e });
    else if (e.type === 'line' && e.label) out.push({ spec: e.label, el: e });
    else if (e.type === 'table') {
      if (S.tableEdit && S.tableEdit.id === e.id) forTableSel(cl => out.push({ spec: cl.spec, el: e }));
      else e.cells.forEach(row => row.forEach(cl => { if (!cl.hidden) out.push({ spec: cl.spec, el: e }); }));
    }
  }
  return out;
}
function afterTextChange(tg, doCommit = true) {
  const els = new Set(tg.map(t => t.el));
  els.forEach(fitAuto);
  if (editorEl && editSpec) { const off = getSelOffsets(); fillEditor(editorEl, editSpec); if (off) setSelOffsets(off[0], off[1]); }
  layoutCache.clear();
  if (doCommit) commit(); else markDirty();
  requestRender(); renderCtxbar(true);
}
/** 設定文字屬性；若正在編輯且有選取範圍，且屬於 run 樣式，就只套用在選取文字 */
function setTextProp(key, value, doCommit = true) {
  const tg = textTargets(); if (!tg.length) return;
  const off = S.editingText ? getSelOffsets() : null;
  if (off && off[0] !== off[1] && RUN_KEYS.includes(key) && !isPaintObj(value)) {
    styleRange(editSpec, off[0], off[1], r => { r[key] = value; });
  } else {
    for (const { spec } of tg) {
      spec[key] = clone(value);
      if (RUN_KEYS.includes(key)) spec.runs.forEach(r => delete r[key]);
      syncText(spec);
    }
  }
  if (key === 'fontFamily') { lastFont = value; localStorage.setItem('qh-last-font', value); pushRecentFont(value); }
  afterTextChange(tg, doCommit);
}
function curTextStyle() {
  const tg = textTargets(); if (!tg.length) return null;
  const s = tg[0].spec;
  if (S.editingText) {
    const off = getSelOffsets();
    if (off) { let pos = 0; for (const r of s.runs) { if (off[0] < pos + r.t.length || pos + r.t.length >= s.text.length) return { ...s, ...styleOf(r) }; pos += r.t.length; } }
  }
  const r0 = s.runs.length === 1 ? styleOf(s.runs[0]) : {};
  return { ...s, ...r0 };
}
function toggleTextStyle(kind) {
  const st = curTextStyle(); if (!st) return;
  if (kind === 'bold') setTextProp('fontWeight', (st.fontWeight || 400) >= 600 ? 400 : 700);
  else if (kind === 'italic') setTextProp('italic', !st.italic);
  else if (kind === 'underline') setTextProp('underline', !st.underline);
  else if (kind === 'strike') setTextProp('strike', !st.strike);
}
function cycleCase() {
  const st = curTextStyle(); if (!st) return;
  const order = [undefined, 'upper', 'lower', 'title'];
  const n = order[(order.indexOf(st.textCase || undefined) + 1) % order.length];
  setTextProp('textCase', n || null);
  toast({ upper: '全部大寫', lower: '全部小寫', title: '字首大寫' }[n] || '原本大小寫');
}
function setTextAlign(a) { setTextProp('align', a); }
function toggleList(kind) { const st = curTextStyle(); if (st) setTextProp('list', st.list === kind ? null : kind); }
function bumpFontSize(d) {
  const tg = textTargets(); if (!tg.length) return;
  for (const { spec } of tg) { const v = spec.fontSize; const step = v < 20 ? 1 : v < 60 ? 2 : v < 120 ? 4 : 8; spec.fontSize = Math.max(4, round(v + d * step, 1)); }
  afterTextChange(tg);
}
function bumpLineHeight(d) {
  const tg = textTargets(); if (!tg.length) return;
  for (const { spec } of tg) spec.lineHeight = clamp(round(spec.lineHeight + d, 2), .5, 3);
  afterTextChange(tg); toast('行距 ' + tg[0].spec.lineHeight);
}
