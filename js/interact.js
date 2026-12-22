'use strict';
/* ---------- 滑鼠、鍵盤互動與編輯操作 ---------- */

let drag = null;
let spaceDown = false;
const SNAP_PX = 6;
const MIN_SIZE = 4;

const screenPt = ev => { const r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
const s2w = p => ({ x: (p.x - S.panX) / S.zoom, y: (p.y - S.panY) / S.zoom });
const toLocal = (wp, pi = S.page) => ({ x: wp.x, y: wp.y - pageY(pi) });
function pageAtWorld(wp) {
  for (let i = 0; i < S.doc.pages.length; i++) {
    const y0 = pageY(i);
    if (wp.x >= 0 && wp.x <= S.doc.w && wp.y >= y0 && wp.y <= y0 + S.doc.h) return i;
  }
  return -1;
}
function hitTestEls(lp, pi) {
  const els = S.doc.pages[pi].els;
  for (let i = els.length - 1; i >= 0; i--) {
    const e = els[i];
    if (e.hidden) continue;
    const pad = e.type === 'line' ? Math.max(e.strokeWidth, 10 / S.zoom) : e.type === 'text' ? 4 / S.zoom : 0;
    if (hitEl(e, lp.x, lp.y, pad)) return e;
  }
  return null;
}
function hitHandle(sp) {
  const hs = getHandles();
  for (const kind of ['rot', 'corner', 'side']) for (const hd of hs) {
    if (hd.kind !== kind) continue;
    const r = kind === 'rot' ? 14 : kind === 'corner' ? 10 : 11;
    if (Math.hypot(sp.x - hd.x, sp.y - hd.y) <= r) return hd;
  }
  return null;
}
function cursorFor(hd) {
  if (hd.kind === 'rot') return 'grab';
  const [dx, dy] = DIRS[hd.id];
  const a = (((Math.atan2(dy, dx) + hd.rot) / D2R) % 180 + 180) % 180;
  return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][Math.round(a / 45) % 4];
}

/* ---------- pointer down ---------- */
cv.addEventListener('pointerdown', ev => {
  if (!S.doc) return;
  closeMenu();
  if (S.editingText) finishTextEdit();
  const sp = screenPt(ev);
  if (ev.button === 1 || (ev.button === 0 && spaceDown)) {
    drag = { mode: 'pan', sx: ev.clientX, sy: ev.clientY, px: S.panX, py: S.panY };
    cv.setPointerCapture(ev.pointerId); cv.style.cursor = 'grabbing'; ev.preventDefault();
    return;
  }
  const wp = s2w(sp);
  if (ev.button === 2) {
    const pi = pageAtWorld(wp);
    if (pi >= 0) {
      if (pi !== S.page) setPage(pi);
      const e = hitTestEls(toLocal(wp), pi);
      if (e && !S.sel.includes(e.id)) setSel(expandGroups([e.id]));
      else if (!e) setSel([]);
    }
    return;
  }
  if (ev.button !== 0) return;
  cv.setPointerCapture(ev.pointerId);

  if (S.cropping) {
    const e = getEl(S.cropping), lp = toLocal(wp);
    const g = e && cropGeom(e);
    if (g) {
      const q = rotPt(lp.x - (e.x + e.w / 2), lp.y - (e.y + e.h / 2), -(e.rot || 0) * D2R);
      if (q.x >= g.fx && q.x <= g.fx + g.fw && q.y >= g.fy && q.y <= g.fy + g.fh) {
        drag = { mode: 'croppan', id: e.id, start: lp, crop0: { ...e.crop }, moved: false };
        return;
      }
    }
    exitCrop();
  }

  const hd = hitHandle(sp);
  if (hd) { startTransform(hd, wp); return; }

  const pi = pageAtWorld(wp);
  if (pi >= 0 && pi !== S.page) setPage(pi);
  const lp = toLocal(wp);
  const hit = pi >= 0 ? hitTestEls(lp, pi) : null;
  let inSelBox = false;
  if (!hit && S.sel.length > 1) {
    const b = unionBox(selEls());
    inSelBox = lp.x >= b.x && lp.x <= b.x + b.w && lp.y >= b.y && lp.y <= b.y + b.h;
  }
  if (hit || inSelBox) {
    let collapseTo = null;
    if (hit) {
      const ids = expandGroups([hit.id]);
      if (ev.shiftKey) {
        if (S.sel.includes(hit.id)) { setSel(S.sel.filter(id => !ids.includes(id))); requestRender(); return; }
        setSel([...S.sel, ...ids]);
      } else if (!S.sel.includes(hit.id)) setSel(ids);
      else if (S.sel.length > ids.length) collapseTo = ids;
    }
    const els = selEls().filter(e => !e.locked);
    if (!els.length) { requestRender(); return; }
    drag = { mode: 'move', start: lp, sp, orig: els.map(e => ({ id: e.id, x: e.x, y: e.y })), box0: unionBox(els), moved: false, alt: ev.altKey, collapseTo };
    requestRender();
    return;
  }
  if (!ev.shiftKey) setSel([]);
  drag = { mode: 'marquee', sp, base: ev.shiftKey ? [...S.sel] : [], moved: false };
});

function startTransform(hd, wp) {
  const els = selEls(), lp = toLocal(wp);
  if (hd.kind === 'rot') {
    let c;
    if (els.length === 1) c = { x: els[0].x + els[0].w / 2, y: els[0].y + els[0].h / 2 };
    else { const b = unionBox(els); c = { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
    drag = { mode: 'rotate', c, a0: Math.atan2(lp.y - c.y, lp.x - c.x), orig: els.map(clone), moved: false };
    cv.style.cursor = 'grabbing';
  } else {
    drag = { mode: 'resize', hd: DIRS[hd.id], orig: els.map(clone), box0: els.length > 1 ? unionBox(els) : null, moved: false };
  }
}

/* ---------- pointer move ---------- */
window.addEventListener('pointermove', ev => {
  if (!S.doc) return;
  const sp = screenPt(ev);
  if (!drag) { if (ev.target === cv) hoverUpdate(sp); return; }
  const lp = toLocal(s2w(sp));
  switch (drag.mode) {
    case 'pan': S.panX = drag.px + ev.clientX - drag.sx; S.panY = drag.py + ev.clientY - drag.sy; break;
    case 'move': moveDrag(lp, sp, ev); break;
    case 'resize': resizeDrag(lp, sp, ev); break;
    case 'rotate': rotateDrag(lp, sp, ev); break;
    case 'marquee': marqueeDrag(sp); break;
    case 'croppan': cropPanDrag(lp); break;
  }
  requestRender();
});

function hoverUpdate(sp) {
  if (spaceDown) { cv.style.cursor = 'grab'; return; }
  const hd = hitHandle(sp);
  if (hd) { cv.style.cursor = cursorFor(hd); if (S.hover) { S.hover = null; requestRender(); } return; }
  const wp = s2w(sp), pi = pageAtWorld(wp);
  const e = pi >= 0 ? hitTestEls(toLocal(wp, pi), pi) : null;
  const id = e && pi === S.page ? e.id : null;
  cv.style.cursor = S.cropping ? 'move' : (id && S.sel.includes(id) && !e.locked ? 'move' : 'default');
  if (id !== S.hover) { S.hover = id; requestRender(); }
}

function snapBox(b0, dx, dy, excl) {
  const W = S.doc.w, H = S.doc.h, th = SNAP_PX / S.zoom;
  const xs = [{ v: 0 }, { v: W / 2 }, { v: W }], ys = [{ v: 0 }, { v: H / 2 }, { v: H }];
  for (const e of cur().els) {
    if (excl.has(e.id) || e.hidden) continue;
    const b = elBox(e);
    xs.push({ v: b.x, b }, { v: b.x + b.w / 2, b }, { v: b.x + b.w, b });
    ys.push({ v: b.y, b }, { v: b.y + b.h / 2, b }, { v: b.y + b.h, b });
  }
  const best = (vals, ts) => {
    let r = null;
    for (const v of vals) for (const t of ts) { const d = t.v - v; if (Math.abs(d) <= th && (!r || Math.abs(d) < Math.abs(r))) r = d; }
    return r;
  };
  const bx = b0.x + dx, by = b0.y + dy;
  const sx = best([bx, bx + b0.w / 2, bx + b0.w], xs);
  const sy = best([by, by + b0.h / 2, by + b0.h], ys);
  if (sx != null) dx += sx;
  if (sy != null) dy += sy;
  const nb = { x: b0.x + dx, y: b0.y + dy, w: b0.w, h: b0.h }, guides = [];
  if (sx != null) for (const v of [nb.x, nb.x + nb.w / 2, nb.x + nb.w]) for (const t of xs) if (Math.abs(t.v - v) < 0.5)
    guides.push(t.b ? { x: t.v, y1: Math.min(t.b.y, nb.y), y2: Math.max(t.b.y + t.b.h, nb.y + nb.h) } : { x: t.v });
  if (sy != null) for (const v of [nb.y, nb.y + nb.h / 2, nb.y + nb.h]) for (const t of ys) if (Math.abs(t.v - v) < 0.5)
    guides.push(t.b ? { y: t.v, x1: Math.min(t.b.x, nb.x), x2: Math.max(t.b.x + t.b.w, nb.x + nb.w) } : { y: t.v });
  return { dx, dy, guides };
}

function moveDrag(lp, sp, ev) {
  if (!drag.moved) {
    if (Math.hypot(sp.x - drag.sp.x, sp.y - drag.sp.y) < 3) return;
    drag.moved = true;
    if (drag.alt) {           // Alt + 拖曳 = 複製
      const gmap = {};
      const clones = drag.orig.map(o => {
        const c = clone(getEl(o.id)); c.id = uid();
        if (c.group) c.group = gmap[c.group] || (gmap[c.group] = uid());
        return c;
      });
      cur().els.push(...clones);
      drag.orig = clones.map(c => ({ id: c.id, x: c.x, y: c.y }));
      S.sel = clones.map(c => c.id);
    }
  }
  let dx = lp.x - drag.start.x, dy = lp.y - drag.start.y;
  if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
  S.guides = [];
  if (!(ev.ctrlKey || ev.metaKey)) {
    const r = snapBox(drag.box0, dx, dy, new Set(drag.orig.map(o => o.id)));
    dx = r.dx; dy = r.dy; S.guides = r.guides;
  }
  for (const o of drag.orig) { const e = getEl(o.id); if (e) { e.x = o.x + dx; e.y = o.y + dy; } }
}

function placeAt(e, c0, ncx, ncy, th, w, hh) {
  const o = rotPt(ncx, ncy, th);
  e.w = w; e.h = hh; e.x = c0.x + o.x - w / 2; e.y = c0.y + o.y - hh / 2;
}
function resizeSingle(e0, e, hx, hy, p, free) {
  const th = (e0.rot || 0) * D2R;
  const c0 = { x: e0.x + e0.w / 2, y: e0.y + e0.h / 2 };
  const q = rotPt(p.x - c0.x, p.y - c0.y, -th);
  const ax = -hx * e0.w / 2, ay = -hy * e0.h / 2;
  let w = e0.w, hh = e0.h;
  if (hx) w = hx * (q.x - ax);
  if (hy) hh = hy * (q.y - ay);
  const corner = hx && hy;

  if (e.type === 'text') {
    if (corner) {
      const s = Math.max(Math.max(w / e0.w, hh / e0.h), 4 / e0.fontSize);
      e.fontSize = round(e0.fontSize * s, 2);
      w = e0.w * s;
      if (e0.strokeW) e.strokeW = e0.strokeW * s;
    } else w = Math.max(w, Math.max(12, e0.fontSize * 0.6));
    e.w = w; fitText(e); hh = e.h;
    const ncx = hx ? ax + hx * w / 2 : 0;
    const ncy = corner ? ay + hy * hh / 2 : (hh - e0.h) / 2;
    placeAt(e, c0, ncx, ncy, th, w, hh);
    return;
  }
  if (e.type === 'line') {
    w = Math.max(w, 2); hh = e0.h;
    placeAt(e, c0, ax + hx * w / 2, 0, th, w, hh);
    return;
  }
  if (corner && (!free || e.type === 'image')) {
    let s = Math.max(w / e0.w, hh / e0.h);
    s = Math.max(s, MIN_SIZE / Math.min(e0.w, e0.h));
    w = e0.w * s; hh = e0.h * s;
  } else { w = Math.max(w, MIN_SIZE); hh = Math.max(hh, MIN_SIZE); }

  if (e.type === 'image' && !corner) {          // 圖片側邊 = 裁切
    const img = ensureImage(e0.asset);
    if (img && img.naturalWidth) {
      const iw = img.naturalWidth, ih = img.naturalHeight, cr = e0.crop, k = e0.w / (cr.w * iw);
      if (hx) {
        const maxCw = hx > 0 ? 1 - cr.x : cr.x + cr.w;
        w = Math.min(w, maxCw * iw * k);
        const cw = w / (k * iw);
        e.crop = { ...cr, w: cw, x: hx > 0 ? cr.x : cr.x + cr.w - cw };
      }
      if (hy) {
        const maxCh = hy > 0 ? 1 - cr.y : cr.y + cr.h;
        hh = Math.min(hh, maxCh * ih * k);
        const ch = hh / (k * ih);
        e.crop = { ...cr, h: ch, y: hy > 0 ? cr.y : cr.y + cr.h - ch };
      }
    }
  }
  placeAt(e, c0, hx ? ax + hx * w / 2 : 0, hy ? ay + hy * hh / 2 : 0, th, w, hh);
}

function resizeDrag(lp, sp, ev) {
  drag.moved = true;
  const [hx, hy] = drag.hd;
  let tip;
  if (drag.orig.length === 1) {
    const e0 = drag.orig[0], e = getEl(e0.id);
    resizeSingle(e0, e, hx, hy, lp, ev.shiftKey);
    tip = e.type === 'text' && hx && hy ? `字級 ${round(e.fontSize, 1)}` : `寬 ${Math.round(e.w)}  高 ${Math.round(e.h)}`;
  } else {
    const b0 = drag.box0;
    const ax = hx > 0 ? b0.x : b0.x + b0.w, ay = hy > 0 ? b0.y : b0.y + b0.h;
    const s = Math.max(Math.max((lp.x - ax) * hx / b0.w, (lp.y - ay) * hy / b0.h), 0.02);
    for (const o of drag.orig) {
      const e = getEl(o.id);
      const cx = ax + (o.x + o.w / 2 - ax) * s, cy = ay + (o.y + o.h / 2 - ay) * s;
      e.w = o.w * s; e.h = o.h * s;
      if (e.type === 'text') { e.fontSize = o.fontSize * s; if (o.strokeW) e.strokeW = o.strokeW * s; fitText(e); }
      if (e.type === 'line' || e.type === 'shape') e.strokeWidth = o.strokeWidth * s;
      if (e.type === 'line') e.h = o.h * s;
      e.x = cx - e.w / 2; e.y = cy - e.h / 2;
    }
    tip = `寬 ${Math.round(b0.w * s)}  高 ${Math.round(b0.h * s)}`;
  }
  S.tip = { text: tip, x: sp.x, y: sp.y + 22 };
}

function rotateDrag(lp, sp, ev) {
  drag.moved = true;
  const a = Math.atan2(lp.y - drag.c.y, lp.x - drag.c.x);
  let d = (a - drag.a0) / D2R;
  let shown;
  if (drag.orig.length === 1) {
    const o = drag.orig[0], e = getEl(o.id);
    let r = (((o.rot || 0) + d) % 360 + 360) % 360;
    if (ev.shiftKey) r = Math.round(r / 15) * 15;
    else { const n = Math.round(r / 45) * 45; if (Math.abs(r - n) < 4) r = n; }
    e.rot = round(r % 360, 1);
    shown = e.rot;
  } else {
    if (ev.shiftKey) d = Math.round(d / 15) * 15;
    const rad = d * D2R;
    for (const o of drag.orig) {
      const e = getEl(o.id);
      const p = rotPt(o.x + o.w / 2 - drag.c.x, o.y + o.h / 2 - drag.c.y, rad);
      e.x = drag.c.x + p.x - o.w / 2; e.y = drag.c.y + p.y - o.h / 2;
      e.rot = round(((((o.rot || 0) + d) % 360) + 360) % 360, 1);
    }
    shown = ((d % 360) + 360) % 360;
  }
  S.tip = { text: `${Math.round(shown)}°`, x: sp.x, y: sp.y + 24 };
}

function marqueeDrag(sp) {
  const x = Math.min(sp.x, drag.sp.x), y = Math.min(sp.y, drag.sp.y);
  const w = Math.abs(sp.x - drag.sp.x), hh = Math.abs(sp.y - drag.sp.y);
  if (!drag.moved && w + hh < 4) return;
  drag.moved = true;
  S.marquee = { x, y, w, h: hh };
  const a = toLocal(s2w({ x, y })), b = toLocal(s2w({ x: x + w, y: y + hh }));
  const box = { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
  const ids = cur().els.filter(e => {
    if (e.hidden || e.locked) return false;
    const eb = elBox(e);
    if (!boxesIntersect(eb, box)) return false;
    const containsMarquee = eb.x <= box.x && eb.y <= box.y && eb.x + eb.w >= box.x + box.w && eb.y + eb.h >= box.y + box.h;
    return !containsMarquee;      // 不要把完全蓋住框選範圍的大背景也選進來
  }).map(e => e.id);
  S.sel = expandGroups([...new Set([...drag.base, ...ids])]);
}

function cropPanDrag(lp) {
  drag.moved = true;
  const e = getEl(drag.id); const g = cropGeom(e); if (!g) return;
  const d = rotPt(lp.x - drag.start.x, lp.y - drag.start.y, -(e.rot || 0) * D2R);
  let dx = d.x, dy = d.y;
  if (e.flipX) dx = -dx;
  if (e.flipY) dy = -dy;
  const c0 = drag.crop0;
  e.crop = { ...c0, x: clamp(c0.x - dx / (g.k * g.iw), 0, 1 - c0.w), y: clamp(c0.y - dy / (g.k * g.ih), 0, 1 - c0.h) };
}

/* ---------- pointer up ---------- */
function endDrag(ev) {
  if (!drag) return;
  const d = drag; drag = null;
  S.guides = []; S.marquee = null; S.tip = null; cv.style.cursor = '';
  if (d.mode === 'move' && !d.moved && d.collapseTo) setSel(d.collapseTo);
  if (d.mode === 'marquee') onSelChanged();
  if (d.mode === 'move' && d.moved && d.alt) onSelChanged();
  if (d.mode === 'pan') syncPageFromScroll();
  if (d.moved && d.mode !== 'pan' && d.mode !== 'marquee') commit();
  requestRender();
  if (ev && ev.target === cv) hoverUpdate(screenPt(ev));
}
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

/* ---------- 雙擊：編輯文字 / 裁切圖片 ---------- */
cv.addEventListener('dblclick', ev => {
  if (!S.doc) return;
  const wp = s2w(screenPt(ev)); const pi = pageAtWorld(wp);
  if (pi !== S.page) return;
  const e = hitTestEls(toLocal(wp), pi);
  if (!e || e.locked) return;
  if (e.type === 'text') { setSel([e.id]); startTextEdit(e, true); }
  else if (e.type === 'image') { if (S.cropping === e.id) exitCrop(); else enterCrop(e); }
});

function enterCrop(e) {
  if (!e || e.type !== 'image' || e.locked) return;
  setSel([e.id]); S.cropping = e.id;
  showHint('拖曳移動圖片 · 滾輪縮放 · Enter 或點擊外面完成');
  renderCtxbar(true); requestRender();
}
function exitCrop() {
  if (!S.cropping) return;
  S.cropping = null; hideHint();
  commit(); renderCtxbar(true); requestRender();
}
function cropZoom(deltaY) {
  const e = getEl(S.cropping); if (!e) return;
  const cr = e.crop;
  let f = Math.pow(1.0015, deltaY);
  f = Math.min(f, 1 / cr.w, 1 / cr.h);
  if (cr.w * f < 0.02) return;
  const cx = cr.x + cr.w / 2, cy = cr.y + cr.h / 2, nw = cr.w * f, nh = cr.h * f;
  e.crop = { w: nw, h: nh, x: clamp(cx - nw / 2, 0, 1 - nw), y: clamp(cy - nh / 2, 0, 1 - nh) };
  requestRender();
  cropCommit();
}
const cropCommit = debounce(() => commit(), 500);
function resetCrop() {
  const e = selEls()[0]; if (!e || e.type !== 'image') return;
  const img = ensureImage(e.asset); if (!img || !img.naturalWidth) return;
  const cw = e.w, c = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
  e.crop = { x: 0, y: 0, w: 1, h: 1 };
  e.w = cw; e.h = cw * img.naturalHeight / img.naturalWidth;
  e.x = c.x - e.w / 2; e.y = c.y - e.h / 2;
  commit(); requestRender();
}

/* ---------- 文字編輯 ---------- */
let editorEl = null;
function startTextEdit(e, selectAll) {
  if (S.editingText) finishTextEdit();
  if (S.cropping) exitCrop();
  S.editingText = e.id;
  S.sel = [e.id];
  const ta = h('textarea', { class: 'text-editor', spellcheck: 'false' });
  ta.value = e.text;
  ta.addEventListener('input', () => {
    const el = getEl(S.editingText); if (!el) return;
    el.text = ta.value; fitText(el); requestRender();
  });
  ta.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' || (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey))) { ev.preventDefault(); finishTextEdit(); }
    ev.stopPropagation();
  });
  ta.addEventListener('blur', () => setTimeout(() => { if (editorEl === ta && document.activeElement !== ta) finishTextEdit(); }, 0));
  editorEl = ta;
  $('#viewport').append(ta);
  positionEditor();
  ta.focus();
  if (selectAll) ta.select(); else ta.setSelectionRange(ta.value.length, ta.value.length);
  onSelChanged();
}
function positionEditor() {
  const e = getEl(S.editingText);
  if (!e || !editorEl) return;
  const z = S.zoom, c = w2s(e.x + e.w / 2, e.y + e.h / 2), st = editorEl.style;
  st.font = cssFont(e, e.fontSize * z);
  st.lineHeight = e.lineHeight;
  st.letterSpacing = lsPx(e) * z + 'px';
  st.textAlign = e.align; st.color = e.color;
  st.textDecoration = e.underline ? 'underline' : 'none';
  st.opacity = e.opacity == null ? 1 : e.opacity;
  st.width = (e.w * z + 2) + 'px';
  st.height = 'auto';
  const hh = Math.max(e.h * z, editorEl.scrollHeight);
  st.height = hh + 'px';
  st.left = (c.x - e.w * z / 2 - 1) + 'px';
  st.top = (c.y - e.h * z / 2) + 'px';
  st.transform = `rotate(${e.rot || 0}deg)`;
}
function finishTextEdit() {
  if (!S.editingText) return;
  const id = S.editingText;
  S.editingText = null;
  const ta = editorEl; editorEl = null;
  if (ta) ta.remove();
  const e = getEl(id);
  if (e && !e.text.trim()) {
    cur().els = cur().els.filter(x => x !== e);
    S.sel = S.sel.filter(x => x !== id);
  }
  commit(); onSelChanged(); requestRender();
}

/* ---------- 滾輪：平移 / 縮放 ---------- */
cv.addEventListener('wheel', ev => {
  if (!S.doc) return;
  ev.preventDefault();
  const sp = screenPt(ev);
  const k = ev.deltaMode === 1 ? 33 : 1;
  if (S.cropping && !(ev.ctrlKey || ev.metaKey)) { cropZoom(ev.deltaY * k); return; }
  if (ev.ctrlKey || ev.metaKey) zoomAt(S.zoom * Math.pow(1.0018, -ev.deltaY * k), sp);
  else {
    if (ev.shiftKey && !ev.deltaX) S.panX -= ev.deltaY * k;
    else { S.panX -= ev.deltaX * k; S.panY -= ev.deltaY * k; }
    clampPan(); requestRender(); syncPageFromScroll();
  }
}, { passive: false });

function zoomAt(z, sp) {
  sp = sp || { x: VW / 2, y: VH / 2 };
  const wp = s2w(sp);
  S.zoom = clamp(z, 0.05, 8);
  S.panX = sp.x - wp.x * S.zoom; S.panY = sp.y - wp.y * S.zoom;
  clampPan(); updateZoomUI(); requestRender();
}
function clampPan() {
  const W = S.doc.w * S.zoom, T = (pageY(S.doc.pages.length - 1) + S.doc.h) * S.zoom;
  S.panX = clamp(S.panX, Math.min(80 - W, VW / 2 - W / 2), Math.max(VW - 80, VW / 2 - W / 2));
  S.panY = clamp(S.panY, Math.min(80 - T, VH / 2 - T / 2), Math.max(VH - 80, VH / 2 - T / 2));
}
function fitView() {
  if (!S.doc || !VW) return;
  const pad = 56;
  S.zoom = clamp(Math.min((VW - pad * 2) / S.doc.w, (VH - pad * 2) / S.doc.h), 0.05, 8);
  S.panX = (VW - S.doc.w * S.zoom) / 2;
  S.panY = (VH - S.doc.h * S.zoom) / 2 + 8 - pageY(S.page) * S.zoom;
  updateZoomUI(); requestRender();
}
function scrollToPage(i) {
  S.panY = (VH - S.doc.h * S.zoom) / 2 + 8 - pageY(i) * S.zoom;
  clampPan(); requestRender();
}
function syncPageFromScroll() {
  if (S.sel.length || S.editingText || S.doc.pages.length < 2) return;
  const cy = s2w({ x: 0, y: VH / 2 }).y;
  let best = 0, bd = Infinity;
  S.doc.pages.forEach((_, i) => { const d = Math.abs(pageY(i) + S.doc.h / 2 - cy); if (d < bd) { bd = d; best = i; } });
  if (best !== S.page) { S.page = best; renderBottombar(); if (S.panel === 'layers') renderPanel(); renderCtxbar(); requestRender(); }
}

/* ---------- 編輯操作 ---------- */
const defaultSize = () => Math.round(Math.min(S.doc.w, S.doc.h) * 0.3);
function textSizes() {
  const m = Math.min(S.doc.w, S.doc.h);
  return { heading: Math.round(m * 0.085), sub: Math.round(m * 0.05), body: Math.round(m * 0.03) };
}
function makeText(text, fontSize, extra) {
  const e = makeEl('text', Object.assign({ text, fontSize, fontFamily: lastFont || 'Microsoft JhengHei' }, extra || {}));
  mctx.font = cssFont(e); mctx.letterSpacing = lsPx(e) + 'px';
  const longest = Math.max(...text.split('\n').map(l => mctx.measureText(l).width));
  e.w = Math.min(Math.ceil(longest) + 4, S.doc.w * 0.85);
  fitText(e);
  return e;
}
function addText(kind, at) {
  const sz = textSizes();
  const spec = {
    heading: ['新增標題', sz.heading, { fontWeight: 700 }],
    sub: ['新增副標題', sz.sub, { fontWeight: 600 }],
    body: ['新增一段內文', sz.body, {}],
  }[kind] || ['文字', sz.body, {}];
  const e = makeText(spec[0], spec[1], spec[2]);
  placeNew(e, at);
  addEls([e]);
  return e;
}
function placeNew(e, at) {
  if (at) { e.x = at.x - e.w / 2; e.y = at.y - e.h / 2; } else centerOnPage(e);
}
function addShape(kind, at) {
  const s = defaultSize();
  const e = makeEl('shape', { kind, w: s, h: kind === 'arrow' ? s * 0.6 : s, fill: lastFill || '#9b8cff' });
  if (kind === 'roundrect') { e.kind = 'rect'; e.radius = Math.round(s * 0.15); }
  placeNew(e, at); addEls([e]);
}
function addLine(opts, at) {
  const e = makeEl('line', Object.assign({ w: Math.round(S.doc.w * 0.35), h: 12 }, opts || {}));
  e.h = Math.max(e.strokeWidth, 2);
  placeNew(e, at); addEls([e]);
}
function addEmoji(ch, at) {
  const fs = Math.round(Math.min(S.doc.w, S.doc.h) * 0.16);
  const e = makeText(ch, fs, { align: 'center', lineHeight: 1.2, fontFamily: 'Segoe UI Emoji' });
  placeNew(e, at); addEls([e]);
}
function addImageEl(url, iw, ih, at) {
  const id = addAsset(url);
  iw = iw || 512; ih = ih || 512;
  const s = Math.min(1, S.doc.w * 0.6 / iw, S.doc.h * 0.6 / ih);
  const e = makeEl('image', { asset: id, w: iw * s, h: ih * s });
  placeNew(e, at); addEls([e]);
  return e;
}
async function addImageFile(f, at) {
  try {
    let url = await readAsDataURL(f);
    const img = await loadImg(url);
    let iw = img.naturalWidth || 512, ih = img.naturalHeight || 512;
    const MAX = 4096;
    if (Math.max(iw, ih) > MAX && f.type !== 'image/svg+xml') {
      const s = MAX / Math.max(iw, ih);
      const c = document.createElement('canvas');
      c.width = Math.round(iw * s); c.height = Math.round(ih * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      url = c.toDataURL(f.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.92);
      iw = c.width; ih = c.height;
    }
    saveUpload(url, iw, ih, f.name);
    addImageEl(url, iw, ih, at);
  } catch (err) { console.error(err); toast('無法讀取圖片：' + f.name); }
}

function duplicateSel() {
  const els = selEls(); if (!els.length) return;
  const gmap = {};
  const off = Math.round(Math.min(S.doc.w, S.doc.h) * 0.02) || 10;
  const clones = els.map(e => {
    const c = clone(e); c.id = uid(); c.x += off; c.y += off; c.locked = false;
    if (c.group) c.group = gmap[c.group] || (gmap[c.group] = uid());
    return c;
  });
  addEls(clones);
}
function groupSel() {
  const els = selEls(); if (els.length < 2) return;
  const g = uid(); els.forEach(e => e.group = g);
  commit(); toast('已建立群組'); renderCtxbar(true);
}
function ungroupSel() {
  const els = selEls(); if (!els.some(e => e.group)) return;
  els.forEach(e => delete e.group);
  commit(); toast('已取消群組'); renderCtxbar(true);
}
function toggleLock() {
  const els = selEls(); if (!els.length) return;
  const lock = !els.every(e => e.locked);
  els.forEach(e => e.locked = lock);
  commit(); renderCtxbar(true); requestRender();
}
function arrange(kind) {
  const pg = cur(), s = new Set(S.sel);
  if (!s.size) return;
  let a = pg.els.slice();
  if (kind === 'front') a = [...a.filter(e => !s.has(e.id)), ...a.filter(e => s.has(e.id))];
  else if (kind === 'back') a = [...a.filter(e => s.has(e.id)), ...a.filter(e => !s.has(e.id))];
  else if (kind === 'up') { for (let i = a.length - 2; i >= 0; i--) if (s.has(a[i].id) && !s.has(a[i + 1].id)) [a[i], a[i + 1]] = [a[i + 1], a[i]]; }
  else if (kind === 'down') { for (let i = 1; i < a.length; i++) if (s.has(a[i].id) && !s.has(a[i - 1].id)) [a[i], a[i - 1]] = [a[i - 1], a[i]]; }
  pg.els = a; commit(); requestRender();
}
function alignEls(kind) {
  const els = selEls().filter(e => !e.locked); if (!els.length) return;
  const ref = els.length === 1 || selEls().length === 1 ? { x: 0, y: 0, w: S.doc.w, h: S.doc.h } : unionBox(els);
  const groups = new Map();         // 群組成員一起移動
  for (const e of els) { const k = e.group || e.id; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
  for (const list of groups.values()) {
    const b = unionBox(list); let dx = 0, dy = 0;
    if (kind === 'left') dx = ref.x - b.x;
    if (kind === 'center') dx = ref.x + ref.w / 2 - (b.x + b.w / 2);
    if (kind === 'right') dx = ref.x + ref.w - (b.x + b.w);
    if (kind === 'top') dy = ref.y - b.y;
    if (kind === 'middle') dy = ref.y + ref.h / 2 - (b.y + b.h / 2);
    if (kind === 'bottom') dy = ref.y + ref.h - (b.y + b.h);
    list.forEach(e => { e.x += dx; e.y += dy; });
  }
  commit(); requestRender();
}
function distribute(axis) {
  const els = selEls().filter(e => !e.locked); if (els.length < 3) { toast('至少選取 3 個元素才能平均分配'); return; }
  const items = els.map(e => ({ e, b: elBox(e) }));
  const X = axis === 'h';
  items.sort((a, b) => X ? a.b.x - b.b.x : a.b.y - b.b.y);
  const first = items[0].b, last = items[items.length - 1].b;
  const span = X ? last.x + last.w - first.x : last.y + last.h - first.y;
  const total = items.reduce((s, it) => s + (X ? it.b.w : it.b.h), 0);
  const gap = (span - total) / (items.length - 1);
  let pos = X ? first.x : first.y;
  for (const it of items) {
    if (X) { it.e.x += pos - it.b.x; pos += it.b.w + gap; } else { it.e.y += pos - it.b.y; pos += it.b.h + gap; }
  }
  commit(); requestRender();
}
function setAsBackground() {
  const e = selEls()[0]; if (!e || e.type !== 'image') return;
  const img = ensureImage(e.asset); if (!img || !img.naturalWidth) return;
  const W = S.doc.w, H = S.doc.h, iw = img.naturalWidth, ih = img.naturalHeight;
  const ia = iw / ih, pa = W / H;
  e.crop = ia > pa ? { x: (1 - pa / ia) / 2, y: 0, w: pa / ia, h: 1 } : { x: 0, y: (1 - ia / pa) / 2, w: 1, h: ia / pa };
  Object.assign(e, { x: 0, y: 0, w: W, h: H, rot: 0, radius: 0 });
  cur().els = [e, ...cur().els.filter(x => x !== e)];
  commit(); requestRender(); toast('已設為背景（可在圖層面板鎖定）');
}
const nudgeCommit = debounce(() => commit(), 400);
function nudge(dx, dy) {
  const els = selEls().filter(e => !e.locked); if (!els.length) return;
  els.forEach(e => { e.x += dx; e.y += dy; });
  requestRender(); nudgeCommit();
}

/* ---------- 剪貼簿 ---------- */
const CLIP_MARK = '⁣qinghui:';
let lastClip = null;
function clipPayload() {
  const els = selEls().map(clone), assets = {};
  els.forEach(e => { if (e.type === 'image') assets[e.asset] = S.doc.assets[e.asset]; });
  return CLIP_MARK + JSON.stringify({ els, assets });
}
function pastePayload(txt) {
  let o; try { o = JSON.parse(txt.slice(CLIP_MARK.length)); } catch (e) { return; }
  const amap = {}, gmap = {};
  for (const id in o.assets) amap[id] = addAsset(o.assets[id]);
  const els = o.els.map(e => {
    e.id = uid(); e.locked = false;
    if (e.type === 'image') e.asset = amap[e.asset] || e.asset;
    if (e.group) e.group = gmap[e.group] || (gmap[e.group] = uid());
    return e;
  });
  const off = Math.round(Math.min(S.doc.w, S.doc.h) * 0.02) || 10;
  while (els.some(e => cur().els.some(x => Math.abs(x.x - e.x) < 1 && Math.abs(x.y - e.y) < 1))) els.forEach(e => { e.x += off; e.y += off; });
  addEls(els);
}
function copySel() { if (S.sel.length) { lastClip = clipPayload(); return lastClip; } return null; }
document.addEventListener('copy', ev => {
  if (isTyping() || !S.sel.length) return;
  ev.clipboardData.setData('text/plain', copySel()); ev.preventDefault();
  toast('已複製');
});
document.addEventListener('cut', ev => {
  if (isTyping() || !S.sel.length) return;
  ev.clipboardData.setData('text/plain', copySel()); ev.preventDefault();
  deleteSel();
});
document.addEventListener('paste', async ev => {
  if (isTyping() || !S.doc) return;
  const dt = ev.clipboardData; if (!dt) return;
  const files = Array.from(dt.files || []).filter(f => f.type.startsWith('image/'));
  if (files.length) { ev.preventDefault(); for (const f of files) await addImageFile(f); return; }
  const txt = dt.getData('text/plain');
  if (txt && txt.startsWith(CLIP_MARK)) { ev.preventDefault(); pastePayload(txt); return; }
  if (txt && txt.trim()) {
    ev.preventDefault();
    const e = makeText(txt.trim().slice(0, 5000), textSizes().body);
    centerOnPage(e); addEls([e]);
  }
});
function menuPaste() {
  if (lastClip) { pastePayload(lastClip); return; }
  if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(t => {
    if (t && t.startsWith(CLIP_MARK)) pastePayload(t);
    else if (t && t.trim()) { const e = makeText(t.trim(), textSizes().body); centerOnPage(e); addEls([e]); }
  }).catch(() => toast('請使用 Ctrl+V 貼上'));
}

/* ---------- 鍵盤 ---------- */
window.addEventListener('keydown', ev => {
  if (!S.doc) return;
  if (ev.code === 'Space' && !isTyping()) {
    if (!spaceDown) { spaceDown = true; if (!drag) cv.style.cursor = 'grab'; }
    ev.preventDefault(); return;
  }
  if (isTyping()) return;
  if ($('.modal-back')) { if (ev.key === 'Escape') closeModal(); return; }
  const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
  let handled = true;
  if (mod && k === 'z' && !ev.shiftKey) undo();
  else if (mod && (k === 'y' || (k === 'z' && ev.shiftKey))) redo();
  else if (mod && k === 's') { saveSoon.flush(); saveDesign(); toast('已儲存到「我的設計」'); }
  else if (mod && k === 'd') duplicateSel();
  else if (mod && k === 'a') setSel(cur().els.filter(e => !e.hidden && !e.locked).map(e => e.id));
  else if (mod && k === 'g') ev.shiftKey ? ungroupSel() : groupSel();
  else if (mod && k === 'l' && ev.shiftKey) toggleLock();
  else if (mod && (k === ']' || ev.code === 'BracketRight')) arrange(ev.altKey ? 'front' : 'up');
  else if (mod && (k === '[' || ev.code === 'BracketLeft')) arrange(ev.altKey ? 'back' : 'down');
  else if (mod && (k === '=' || k === '+')) zoomAt(S.zoom * 1.25);
  else if (mod && k === '-') zoomAt(S.zoom / 1.25);
  else if (mod && k === '0') fitView();
  else if (mod && k === 'b') toggleTextStyle('bold');
  else if (mod && k === 'i') toggleTextStyle('italic');
  else if (mod && k === 'u') toggleTextStyle('underline');
  else if (k === 'delete' || k === 'backspace') { if (S.sel.length) deleteSel(); else handled = false; }
  else if (k === 'escape') { if (S.cropping) exitCrop(); else if (closeMenu() || closePop()) { /* closed */ } else setSel([]); }
  else if (k === 'enter') {
    const els = selEls();
    if (S.cropping) exitCrop();
    else if (els.length === 1 && els[0].type === 'text' && !els[0].locked) startTextEdit(els[0], true);
    else if (els.length === 1 && els[0].type === 'image') enterCrop(els[0]);
    else handled = false;
  }
  else if (k.startsWith('arrow')) {
    const st = ev.shiftKey ? 10 : 1;
    nudge(k === 'arrowleft' ? -st : k === 'arrowright' ? st : 0, k === 'arrowup' ? -st : k === 'arrowdown' ? st : 0);
  }
  else if (!mod && !ev.altKey && k === 't') addText('body');
  else if (!mod && !ev.altKey && k === 'r') addShape('rect');
  else if (!mod && !ev.altKey && k === 'c') addShape('ellipse');
  else if (!mod && !ev.altKey && k === 'l') addLine();
  else handled = false;
  if (handled) ev.preventDefault();
});
window.addEventListener('keyup', ev => {
  if (ev.code === 'Space') { spaceDown = false; if (!drag) cv.style.cursor = ''; }
});
window.addEventListener('blur', () => { spaceDown = false; });

/* ---------- 拖放檔案 / 面板項目 ---------- */
(function setupDrop() {
  const vp = $('#viewport');
  vp.addEventListener('dragover', ev => { ev.preventDefault(); vp.classList.add('dropping'); });
  vp.addEventListener('dragleave', ev => { if (!vp.contains(ev.relatedTarget)) vp.classList.remove('dropping'); });
  vp.addEventListener('drop', async ev => {
    ev.preventDefault(); vp.classList.remove('dropping');
    if (!S.doc) return;
    const wp = s2w(screenPt(ev));
    let pi = pageAtWorld(wp);
    if (pi >= 0 && pi !== S.page) setPage(pi);
    const at = pi >= 0 ? toLocal(wp) : null;
    const spec = ev.dataTransfer.getData('text/x-qh');
    if (spec) { addFromSpec(JSON.parse(spec), at); return; }
    for (const f of Array.from(ev.dataTransfer.files)) {
      if (f.type.startsWith('image/')) await addImageFile(f, at);
      else if (/\.(ttf|otf|woff2?)$/i.test(f.name)) await uploadFontFiles([f]);
      else if (/\.json$/i.test(f.name)) await importProjectFile(f);
    }
  });
})();
function addFromSpec(sp, at) {
  if (sp.t === 'shape') addShape(sp.kind, at);
  else if (sp.t === 'line') addLine(sp.opts, at);
  else if (sp.t === 'text') addText(sp.kind, at);
  else if (sp.t === 'emoji') addEmoji(sp.ch, at);
  else if (sp.t === 'upload') useUpload(sp.id, at);
  else if (sp.t === 'combo') addCombo(sp.i, at);
}
