'use strict';
/* ---------- 滑鼠、鍵盤互動與編輯操作 ---------- */

let drag = null;
let spaceDown = false;
const SNAP_PX = 6;
const MIN_SIZE = 4;

const screenPt = ev => { const r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
const s2w = p => ({ x: (p.x - S.panX) / S.zoom, y: (p.y - S.panY) / S.zoom });
const toLocal = (wp, pi = S.page) => { const o = pageOrigin(pi); return { x: wp.x - o.x, y: wp.y - o.y }; };
function pageAtWorld(wp, pad = 0) {
  for (let i = 0; i < S.doc.pages.length; i++) {
    const o = pageOrigin(i), p = S.doc.pages[i];
    if (wp.x >= o.x - pad && wp.x <= o.x + p.w + pad && wp.y >= o.y - pad && wp.y <= o.y + p.h + pad) return i;
  }
  return -1;
}
function hitOne(e, lp) {
  if (e.hidden) return false;
  if (e.type === 'line') return hitLine(e, lp.x, lp.y, Math.max(e.strokeWidth / 2 + 2, 10 / S.zoom));
  return hitEl(e, lp.x, lp.y, e.type === 'text' ? 4 / S.zoom : 0);
}
function hitTestEls(lp, pi, all) {
  const els = S.doc.pages[pi].els, out = [];
  for (let i = els.length - 1; i >= 0; i--) if (hitOne(els[i], lp)) { if (!all) return els[i]; out.push(els[i]); }
  return all ? out : null;
}
function hitHandle(sp) {
  const hs = getHandles();
  for (const kind of ['end', 'mid', 'rot', 'corner', 'side']) for (const hd of hs) {
    if (hd.kind !== kind) continue;
    const r = kind === 'rot' ? 14 : kind === 'side' ? 11 : 10;
    if (Math.hypot(sp.x - hd.x, sp.y - hd.y) <= r) return hd;
  }
  return null;
}
function cursorFor(hd) {
  if (hd.kind === 'rot') return 'grab';
  if (hd.kind === 'end' || hd.kind === 'mid') return 'move';
  const [dx, dy] = DIRS[hd.id];
  const a = (((Math.atan2(dy, dx) + hd.rot) / D2R) % 180 + 180) % 180;
  return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][Math.round(a / 45) % 4];
}
/** 元素本地座標（相對中心、未旋轉） */
function elLocal(e, lp) { return rotPt(lp.x - (e.x + e.w / 2), lp.y - (e.y + e.h / 2), -(e.rot || 0) * D2R); }
function guideAt(sp) {
  if (!S.rulers && !(cur().guides.x.length || cur().guides.y.length)) return null;
  if (S.guidesLocked) return null;
  const g = cur().guides, o = w2s(0, 0);
  for (let i = 0; i < g.x.length; i++) if (Math.abs(o.x + g.x[i] * S.zoom - sp.x) < 4) return { axis: 'x', i };
  for (let i = 0; i < g.y.length; i++) if (Math.abs(o.y + g.y[i] * S.zoom - sp.y) < 4) return { axis: 'y', i };
  return null;
}

/* ---------- pointer down ---------- */
cv.addEventListener('pointerdown', ev => {
  if (!S.doc) return;
  closeMenu();
  if (S.stripFocus) { S.stripFocus = false; renderStrip(); }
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
      if (S.tableEdit) { const e = getEl(S.tableEdit.id); if (e && hitOne(e, toLocal(wp))) return; }
      const e = pickAt(toLocal(wp), pi, false);
      if (e && !S.sel.includes(e.id)) setSel(selectIdsFor(e));
      else if (!e) setSel([]);
    }
    return;
  }
  if (ev.button !== 0) return;
  cv.setPointerCapture(ev.pointerId);

  // 尺規拉出參考線
  if (S.rulers && (sp.y < RULER || sp.x < RULER)) {
    if (sp.x < RULER && sp.y < RULER) return;
    drag = { mode: 'guide', axis: sp.y < RULER ? 'y' : 'x', idx: -1 };
    S.guideDrag = { axis: drag.axis, s: drag.axis === 'x' ? sp.x : sp.y };
    return;
  }
  // 手繪工具
  if (S.tool === 'draw') { startDrawing(wp); return; }

  if (S.cropping) {
    const e = getEl(S.cropping), lp = toLocal(wp);
    const P = elCorners(e).map(p => w2s(p.x, p.y));
    const ci = P.findIndex(p => Math.hypot(p.x - sp.x, p.y - sp.y) < 10);
    if (ci >= 0) { drag = { mode: 'cropframe', id: e.id, corner: [[-1, -1], [1, -1], [1, 1], [-1, 1]][ci], orig: clone(e), moved: false }; return; }
    const g = e && cropGeom(e);
    if (g) {
      const q = elLocal(e, lp);
      if (q.x >= g.fx && q.x <= g.fx + g.fw && q.y >= g.fy && q.y <= g.fy + g.fh) {
        drag = { mode: 'croppan', id: e.id, start: lp, crop0: { ...e.crop }, moved: false };
        return;
      }
    }
    exitCrop();
  }
  if (S.gridEdit) {
    const e = getEl(S.gridEdit.id), lp = toLocal(wp);
    if (e && hitOne(e, lp)) {
      const q = elLocal(e, lp), i = gridCellAt(e, q.x, q.y);
      if (i === S.gridEdit.i) { const cell = e.cells[i]; drag = { mode: 'gridpan', id: e.id, i, start: q, o0: { ox: cell.ox ?? .5, oy: cell.oy ?? .5 }, moved: false }; return; }
      if (i >= 0) { S.gridEdit.i = i; requestRender(); renderCtxbar(true); return; }
    }
    S.gridEdit = null; hideHint(); renderCtxbar(true);
  }
  if (S.tableEdit) {
    const e = getEl(S.tableEdit.id), lp = toLocal(wp);
    if (e && hitEl(e, lp.x, lp.y, 4 / S.zoom)) {
      const q = elLocal(e, lp), lx = q.x + e.w / 2, ly = q.y + e.h / 2;
      const g = tableGeom(e), th = 5 / S.zoom;
      const ci = g.xs.findIndex((x, i) => i > 0 && Math.abs(x - lx) < th);
      if (ci > 0) { drag = { mode: 'tablecol', id: e.id, ci: ci - 1, start: lx, w0: e.colsW.slice(), moved: false }; return; }
      const ri = g.ys.findIndex((y, i) => i > 0 && Math.abs(y - ly) < th);
      if (ri > 0) { drag = { mode: 'tablerow', id: e.id, ri: ri - 1, start: ly, h0: g.rows.slice(), moved: false }; return; }
      const cell = tableCellAt(e, lx, ly);
      if (cell) {
        if (ev.shiftKey) { S.tableEdit.r2 = cell.r; S.tableEdit.c2 = cell.c; }
        else { S.tableEdit = { id: e.id, r: cell.r, c: cell.c }; drag = { mode: 'tablesel', id: e.id, moved: false }; }
        requestRender(); renderCtxbar(true);
        return;
      }
    }
    S.tableEdit = null; renderCtxbar(true);
  }

  const hd = hitHandle(sp);
  if (hd) { startTransform(hd, wp, ev); return; }

  // 拖曳使用者參考線
  const ga = guideAt(sp);
  if (ga && !hitTestEls(toLocal(wp), S.page)) { drag = { mode: 'guide', axis: ga.axis, idx: ga.i }; S.guideDrag = { axis: ga.axis, s: ga.axis === 'x' ? sp.x : sp.y }; return; }

  const pi = pageAtWorld(wp);
  if (pi >= 0 && pi !== S.page) setPage(pi);
  const lp = toLocal(wp);
  const hit = pi >= 0 ? pickAt(lp, pi, ev.altKey) : null;
  let inSelBox = false;
  if (!hit && S.sel.length > 1) {
    const b = unionBox(selEls());
    inSelBox = lp.x >= b.x && lp.x <= b.x + b.w && lp.y >= b.y && lp.y <= b.y + b.h;
  }
  if (hit || inSelBox) {
    let collapseTo = null;
    if (hit) {
      const ids = selectIdsFor(hit);
      if (ev.shiftKey) {
        if (S.sel.includes(hit.id)) { setSel(S.sel.filter(id => !ids.includes(id))); requestRender(); return; }
        setSel([...S.sel, ...ids]);
      } else if (!S.sel.includes(hit.id)) setSel(ids);
      else if (S.sel.length > ids.length) collapseTo = ids;
    }
    const els = selEls().filter(e => !isPosLocked(e));
    if (!els.length) { requestRender(); return; }
    drag = { mode: 'move', start: lp, sp, orig: els.map(e => ({ id: e.id, x: e.x, y: e.y })), box0: unionBox(els), moved: false, alt: ev.altKey && !hit, altDup: ev.altKey, collapseTo };
    requestRender();
    return;
  }
  if (!ev.shiftKey) { S.enteredGroup = null; setSel([]); }
  drag = { mode: 'marquee', sp, base: ev.shiftKey ? [...S.sel] : [], moved: false };
});

/** 點選：Alt = 穿透選取下層元素 */
function pickAt(lp, pi, through) {
  const hits = hitTestEls(lp, pi, true);
  if (!hits.length) return null;
  if (S.enteredGroup) {
    const inG = hits.find(e => e.group === S.enteredGroup);
    if (inG) return inG;
  }
  if (through && hits.length > 1) {
    const i = hits.findIndex(e => S.sel.includes(e.id));
    return hits[(i + 1) % hits.length];
  }
  return hits[0];
}
function selectIdsFor(e) {
  if (S.enteredGroup && e.group === S.enteredGroup) return [e.id];
  if (S.enteredGroup && e.group !== S.enteredGroup) S.enteredGroup = null;
  return expandGroups([e.id]);
}

function startTransform(hd, wp, ev) {
  const els = selEls(), lp = toLocal(wp);
  if (hd.kind === 'end') { drag = { mode: 'lineend', id: els[0].id, end: hd.id, orig: clone(els[0]), moved: false }; return; }
  if (hd.kind === 'mid') { drag = { mode: 'linemid', id: els[0].id, orig: clone(els[0]), moved: false }; return; }
  if (hd.kind === 'rot') {
    let c;
    if (els.length === 1) c = { x: els[0].x + els[0].w / 2, y: els[0].y + els[0].h / 2 };
    else { const b = unionBox(els); c = { x: b.x + b.w / 2, y: b.y + b.h / 2 }; }
    drag = { mode: 'rotate', c, a0: Math.atan2(lp.y - c.y, lp.x - c.x), orig: els.map(clone), moved: false };
    cv.style.cursor = 'grabbing';
  } else {
    drag = { mode: 'resize', hd: DIRS[hd.id], orig: els.map(clone), box0: els.length > 1 ? unionBox(els) : null, moved: false };
  }
  void ev;
}

/* ---------- pointer move ---------- */
window.addEventListener('pointermove', ev => {
  if (!S.doc || S.view === 'grid') return;
  const sp = screenPt(ev);
  if (!drag) { if (ev.target === cv) hoverUpdate(sp, ev); return; }
  const wp = s2w(sp), lp = toLocal(wp);
  switch (drag.mode) {
    case 'pan': S.panX = drag.px + ev.clientX - drag.sx; S.panY = drag.py + ev.clientY - drag.sy; break;
    case 'move': moveDrag(lp, sp, ev); break;
    case 'resize': resizeDrag(lp, sp, ev); break;
    case 'rotate': rotateDrag(lp, sp, ev); break;
    case 'marquee': marqueeDrag(sp); break;
    case 'croppan': cropPanDrag(lp); break;
    case 'cropframe': cropFrameDrag(lp, ev); break;
    case 'lineend': lineEndDrag(lp, ev); break;
    case 'linemid': lineMidDrag(lp); break;
    case 'gridpan': gridPanDrag(lp); break;
    case 'tablecol': { drag.moved = true; const e = getEl(drag.id), q = elLocal(e, lp), lx = q.x + e.w / 2; const d = lx - drag.start; const a = drag.w0[drag.ci], b = drag.w0[drag.ci + 1]; if (b != null) { const nd = clamp(d, 12 - a, b - 12); e.colsW[drag.ci] = a + nd; e.colsW[drag.ci + 1] = b - nd; } else { e.colsW[drag.ci] = Math.max(12, a + d); } fitTable(e); break; }
    case 'tablerow': { drag.moved = true; const e = getEl(drag.id), q = elLocal(e, lp), ly = q.y + e.h / 2; e.rowsH[drag.ri] = Math.max(8, drag.h0[drag.ri] + ly - drag.start); fitTable(e); break; }
    case 'tablesel': { const e = getEl(drag.id), q = elLocal(e, lp); const cell = tableCellAt(e, q.x + e.w / 2, q.y + e.h / 2); if (cell && (cell.r !== S.tableEdit.r || cell.c !== S.tableEdit.c)) { S.tableEdit.r2 = cell.r; S.tableEdit.c2 = cell.c; drag.moved = true; } break; }
    case 'draw': drawMove(wp); break;
    case 'guide': S.guideDrag.s = drag.axis === 'x' ? sp.x : sp.y; break;
  }
  requestRender();
});

function hoverUpdate(sp, ev) {
  if (spaceDown) { cv.style.cursor = 'grab'; return; }
  if (S.tool === 'draw') { cv.style.cursor = 'crosshair'; return; }
  if (S.rulers && (sp.x < RULER || sp.y < RULER)) { cv.style.cursor = sp.y < RULER ? 'row-resize' : 'col-resize'; return; }
  const hd = hitHandle(sp);
  if (hd) { cv.style.cursor = cursorFor(hd); if (S.hover) { S.hover = null; requestRender(); } return; }
  const ga = guideAt(sp);
  const wp = s2w(sp), pi = pageAtWorld(wp);
  if (S.tableEdit && pi === S.page) {
    const e = getEl(S.tableEdit.id), lp = toLocal(wp);
    if (e && hitEl(e, lp.x, lp.y, 4 / S.zoom)) {
      const q = elLocal(e, lp), g = tableGeom(e), th = 5 / S.zoom;
      if (g.xs.some((x, i) => i > 0 && Math.abs(x - (q.x + e.w / 2)) < th)) { cv.style.cursor = 'col-resize'; return; }
      if (g.ys.some((y, i) => i > 0 && Math.abs(y - (q.y + e.h / 2)) < th)) { cv.style.cursor = 'row-resize'; return; }
      cv.style.cursor = 'cell'; return;
    }
  }
  const e = pi >= 0 ? pickAt(toLocal(wp, pi), pi, false) : null;
  if (ga && !e) { cv.style.cursor = ga.axis === 'x' ? 'col-resize' : 'row-resize'; return; }
  const id = e && pi === S.page ? e.id : null;
  cv.style.cursor = S.cropping ? 'move' : (id && S.sel.includes(id) && !isPosLocked(e) ? 'move' : 'default');
  if (id !== S.hover) { S.hover = id; requestRender(); }
  void ev;
}

/* ---------- 吸附 ---------- */
function snapTargets(excl) {
  const W = pageW(), H = pageH();
  const xs = [{ v: 0 }, { v: W / 2 }, { v: W }], ys = [{ v: 0 }, { v: H / 2 }, { v: H }];
  if (S.showMargins) { const m = Math.round(Math.min(W, H) * .05); xs.push({ v: m }, { v: W - m }); ys.push({ v: m }, { v: H - m }); }
  const g = cur().guides || { x: [], y: [] };
  g.x.forEach(v => xs.push({ v, user: true })); g.y.forEach(v => ys.push({ v, user: true }));
  for (const e of cur().els) {
    if (excl.has(e.id) || e.hidden) continue;
    const b = elBox(e);
    xs.push({ v: b.x, b }, { v: b.x + b.w / 2, b }, { v: b.x + b.w, b });
    ys.push({ v: b.y, b }, { v: b.y + b.h / 2, b }, { v: b.y + b.h, b });
  }
  return { xs, ys };
}
function bestSnap(vals, ts, th) {
  let r = null;
  for (const v of vals) for (const t of ts) { const d = t.v - v; if (Math.abs(d) <= th && (r == null || Math.abs(d) < Math.abs(r))) r = d; }
  return r;
}
function snapBox(b0, dx, dy, excl) {
  const th = SNAP_PX / S.zoom;
  const { xs, ys } = snapTargets(excl);
  const bx = b0.x + dx, by = b0.y + dy;
  let sx = bestSnap([bx, bx + b0.w / 2, bx + b0.w], xs, th);
  let sy = bestSnap([by, by + b0.h / 2, by + b0.h], ys, th);
  // 等距吸附
  const others = cur().els.filter(e => !excl.has(e.id) && !e.hidden).map(elBox);
  const sp = [];
  const eq = (axis) => {
    const X = axis === 'x';
    const nb = { x: b0.x + dx + (X ? 0 : sx || 0), y: b0.y + dy + (X ? sy || 0 : 0), w: b0.w, h: b0.h };
    const P = X ? 'x' : 'y', Sz = X ? 'w' : 'h', Q = X ? 'y' : 'x', Qz = X ? 'h' : 'w';
    const row = others.filter(o => o[Q] < nb[Q] + nb[Qz] && o[Q] + o[Qz] > nb[Q]);
    const left = row.filter(o => o[P] + o[Sz] <= nb[P] + th).sort((a, b) => (b[P] + b[Sz]) - (a[P] + a[Sz]))[0];
    const right = row.filter(o => o[P] >= nb[P] + nb[Sz] - th).sort((a, b) => a[P] - b[P])[0];
    if (left && right) {
      const gl = nb[P] - (left[P] + left[Sz]), gr = right[P] - (nb[P] + nb[Sz]);
      if (Math.abs(gl - gr) <= th * 2) {
        const target = (left[P] + left[Sz] + right[P] - nb[Sz]) / 2;
        return { d: target - nb[P], left, right, gap: (right[P] - left[P] - left[Sz] - nb[Sz]) / 2, nb };
      }
    }
    // 和既有間距相同
    if (left) {
      const gl = nb[P] - (left[P] + left[Sz]);
      for (const a of row) for (const b of row) {
        if (a === b || a[P] + a[Sz] > b[P]) continue;
        const gap = b[P] - (a[P] + a[Sz]);
        if (gap > 0 && Math.abs(gl - gap) <= th) return { d: gap - gl, left, gap, pair: [a, b], nb };
      }
    }
    return null;
  };
  if (sx == null) { const r = eq('x'); if (r) { sx = r.d; sp.push({ axis: 'x', r }); } }
  if (sy == null) { const r = eq('y'); if (r) { sy = r.d; sp.push({ axis: 'y', r }); } }
  if (sx != null) dx += sx;
  if (sy != null) dy += sy;
  const nb = { x: b0.x + dx, y: b0.y + dy, w: b0.w, h: b0.h }, guides = [], spacing = [];
  if (sx != null && !sp.some(s => s.axis === 'x')) for (const v of [nb.x, nb.x + nb.w / 2, nb.x + nb.w]) for (const t of xs) if (Math.abs(t.v - v) < 0.5)
    guides.push(t.b ? { x: t.v, y1: Math.min(t.b.y, nb.y), y2: Math.max(t.b.y + t.b.h, nb.y + nb.h) } : { x: t.v });
  if (sy != null && !sp.some(s => s.axis === 'y')) for (const v of [nb.y, nb.y + nb.h / 2, nb.y + nb.h]) for (const t of ys) if (Math.abs(t.v - v) < 0.5)
    guides.push(t.b ? { y: t.v, x1: Math.min(t.b.x, nb.x), x2: Math.max(t.b.x + t.b.w, nb.x + nb.w) } : { y: t.v });
  for (const { axis, r } of sp) {
    if (axis === 'x') {
      const cy = nb.y + nb.h / 2;
      spacing.push({ x1: r.left.x + r.left.w, y1: cy, x2: nb.x, y2: cy, d: nb.x - r.left.x - r.left.w });
      if (r.right) spacing.push({ x1: nb.x + nb.w, y1: cy, x2: r.right.x, y2: cy, d: r.right.x - nb.x - nb.w });
      if (r.pair) { const [a, b] = r.pair, yy = Math.max(a.y, b.y) + Math.min(a.h, b.h) / 2; spacing.push({ x1: a.x + a.w, y1: yy, x2: b.x, y2: yy, d: b.x - a.x - a.w }); }
    } else {
      const cx = nb.x + nb.w / 2;
      spacing.push({ x1: cx, y1: r.left.y + r.left.h, x2: cx, y2: nb.y, d: nb.y - r.left.y - r.left.h });
      if (r.right) spacing.push({ x1: cx, y1: nb.y + nb.h, x2: cx, y2: r.right.y, d: r.right.y - nb.y - nb.h });
      if (r.pair) { const [a, b] = r.pair, xx = Math.max(a.x, b.x) + Math.min(a.w, b.w) / 2; spacing.push({ x1: xx, y1: a.y + a.h, x2: xx, y2: b.y, d: b.y - a.y - a.h }); }
    }
  }
  return { dx, dy, guides, spacing };
}

function moveDrag(lp, sp, ev) {
  if (!drag.moved) {
    if (Math.hypot(sp.x - drag.sp.x, sp.y - drag.sp.y) < 3) return;
    drag.moved = true;
    if (drag.altDup) {           // Alt + 拖曳 = 複製
      const gmap = {};
      const clones = drag.orig.map(o => {
        const c = clone(getEl(o.id)); c.id = uid();
        if (c.group) c.group = gmap[c.group] || (gmap[c.group] = uid());
        return c;
      });
      cur().els.push(...clones);
      drag.orig = clones.map(c => ({ id: c.id, x: c.x, y: c.y }));
      S.sel = clones.map(c => c.id);
      drag.alt = true;
    }
  }
  let dx = lp.x - drag.start.x, dy = lp.y - drag.start.y;
  if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
  S.guides = []; S.spacing = [];
  if (!(ev.ctrlKey || ev.metaKey)) {
    const r = snapBox(drag.box0, dx, dy, new Set(drag.orig.map(o => o.id)));
    dx = r.dx; dy = r.dy; S.guides = r.guides; S.spacing = r.spacing;
  }
  for (const o of drag.orig) { const e = getEl(o.id); if (e) { e.x = o.x + dx; e.y = o.y + dy; } }
  // 拖到相框／格線上：高亮
  S.dropTarget = null;
  const els = selEls();
  if (els.length === 1 && els[0].type === 'image' && els[0].asset) {
    const t = hitTestEls(lp, S.page, true).find(x => x.id !== els[0].id && ((x.type === 'image' && x.mask && !x.asset) || x.type === 'grid'));
    if (t) { S.dropTarget = t.id; S.hover = t.id; }
  }
}

function placeAt(e, c0, ncx, ncy, th, w, hh) {
  const o = rotPt(ncx, ncy, th);
  e.w = w; e.h = hh; e.x = c0.x + o.x - w / 2; e.y = c0.y + o.y - hh / 2;
}
function scaleTextSpec(s, k) {
  s.fontSize = round(s.fontSize * k, 2);
  if (s.strokes) s.strokes = s.strokes.map(st => ({ ...st, width: st.width * k }));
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
      e.strokes = (e0.strokes || []).map(st => ({ ...st, width: st.width * s }));
      w = e0.w * s; if (e.vertical) e.h = e0.h * s;
    } else if (e.vertical) { e.h = Math.max(hh, e0.fontSize); w = e0.w; }
    else w = Math.max(w, Math.max(12, e0.fontSize * 0.6));
    e.w = w; fitText(e); hh = e.h; w = e.w;
    const ncx = hx ? ax + hx * w / 2 : 0;
    const ncy = hy ? ay + hy * hh / 2 : (hh - e0.h) / 2;
    placeAt(e, c0, ncx, ncy, th, w, hh);
    return;
  }
  if (e.type === 'table') {
    const k = Math.max(.1, (corner ? Math.max(w / e0.w, hh / e0.h) : w / e0.w));
    e.colsW = e0.colsW.map(v => v * k);
    if (corner) {
      e.rowsH = e0.rowsH.map(v => v * k); e.pad = e0.pad * k;
      e.cells.forEach((row, r) => row.forEach((cl, c) => { cl.spec.fontSize = e0.cells[r][c].spec.fontSize * k; }));
    }
    fitTable(e);
    placeAt(e, c0, hx ? ax + hx * e.w / 2 : 0, corner ? ay + hy * e.h / 2 : (e.h - e0.h) / 2, th, e.w, e.h);
    return;
  }
  const keepRatio = corner && (!free || e.type === 'image' || e.type === 'qr' || e.type === 'svg' && !free);
  if (keepRatio || e.type === 'qr') {
    let s = Math.max(w / e0.w, hh / e0.h);
    s = Math.max(s, MIN_SIZE / Math.min(e0.w, e0.h));
    w = e0.w * s; hh = e0.h * s;
    if (e.type === 'shape' && e0.label) { e.label = clone(e0.label); scaleTextSpec(e.label, s); }
    if (e.type === 'draw') e.width = e0.width * s;
    if (e.type === 'shape' && e0.strokeWidth) e.strokeWidth = e0.strokeWidth * s;
  } else { w = Math.max(w, MIN_SIZE); hh = Math.max(hh, MIN_SIZE); }

  if (e.type === 'image' && !corner && e0.asset) {          // 圖片側邊 = 裁切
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
/** 未旋轉單一元素縮放時吸附邊緣 */
function snapResize(e, hx, hy, ev) {
  if ((e.rot || 0) % 360 || ev.ctrlKey || ev.metaKey || e.type === 'text' || e.type === 'table') return;
  const th = SNAP_PX / S.zoom, { xs, ys } = snapTargets(new Set([e.id]));
  const corner = hx && hy;
  if (corner) return;   // 角落保持比例，不做吸附
  S.guides = [];
  if (hx) {
    const edge = hx > 0 ? e.x + e.w : e.x, d = bestSnap([edge], xs, th);
    if (d != null) { if (hx > 0) e.w += d; else { e.x += d; e.w -= d; } S.guides.push({ x: edge + d }); }
  }
  if (hy) {
    const edge = hy > 0 ? e.y + e.h : e.y, d = bestSnap([edge], ys, th);
    if (d != null) { if (hy > 0) e.h += d; else { e.y += d; e.h -= d; } S.guides.push({ y: edge + d }); }
  }
}
function resizeDrag(lp, sp, ev) {
  drag.moved = true;
  const [hx, hy] = drag.hd;
  let tip;
  if (drag.orig.length === 1) {
    const e0 = drag.orig[0], e = getEl(e0.id);
    resizeSingle(e0, e, hx, hy, lp, ev.shiftKey);
    if (e.type !== 'image') snapResize(e, hx, hy, ev);
    tip = e.type === 'text' && hx && hy ? `字級 ${round(e.fontSize, 1)}` : `寬 ${Math.round(e.w)}  高 ${Math.round(e.h)}`;
  } else {
    const b0 = drag.box0;
    const ax = hx > 0 ? b0.x : b0.x + b0.w, ay = hy > 0 ? b0.y : b0.y + b0.h;
    const s = Math.max(Math.max((lp.x - ax) * hx / b0.w, (lp.y - ay) * hy / b0.h), 0.02);
    for (const o of drag.orig) {
      const e = getEl(o.id);
      const cx = ax + (o.x + o.w / 2 - ax) * s, cy = ay + (o.y + o.h / 2 - ay) * s;
      e.w = o.w * s; e.h = o.h * s;
      if (e.type === 'text') { e.fontSize = o.fontSize * s; e.strokes = (o.strokes || []).map(st => ({ ...st, width: st.width * s })); fitText(e); }
      if (e.type === 'line' || e.type === 'shape') e.strokeWidth = o.strokeWidth * s;
      if (e.type === 'shape' && o.label) { e.label = clone(o.label); scaleTextSpec(e.label, s); }
      if (e.type === 'line') e.h = Math.max(2, e.strokeWidth);
      if (e.type === 'draw') e.width = o.width * s;
      if (e.type === 'table') { e.colsW = o.colsW.map(v => v * s); e.rowsH = o.rowsH.map(v => v * s); e.pad = o.pad * s; e.cells.forEach((row, r) => row.forEach((cl, c) => cl.spec.fontSize = o.cells[r][c].spec.fontSize * s)); fitTable(e); }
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

function lineEndDrag(lp, ev) {
  drag.moved = true;
  const e = getEl(drag.id), L = lineEnds(drag.orig);
  let fx, fy, px = lp.x, py = lp.y;
  if (drag.end === 'p1') { fx = L.x2; fy = L.y2; } else { fx = L.x1; fy = L.y1; }
  if (ev.shiftKey) {
    const a = Math.round(Math.atan2(py - fy, px - fx) / (15 * D2R)) * 15 * D2R, len = Math.hypot(px - fx, py - fy);
    px = fx + Math.cos(a) * len; py = fy + Math.sin(a) * len;
  } else if (!(ev.ctrlKey || ev.metaKey)) {
    const th = SNAP_PX / S.zoom, { xs, ys } = snapTargets(new Set([e.id]));
    const sx = bestSnap([px], xs, th), sy = bestSnap([py], ys, th);
    S.guides = [];
    if (sx != null) { px += sx; S.guides.push({ x: px }); }
    if (sy != null) { py += sy; S.guides.push({ y: py }); }
  }
  if (drag.end === 'p1') setLineEnds(e, px, py, fx, fy); else setLineEnds(e, fx, fy, px, py);
  S.tip = { text: `${Math.round(e.w)} px  ${Math.round(e.rot)}°`, x: w2s(lp.x, lp.y).x, y: w2s(lp.x, lp.y).y + 20 };
}
function lineMidDrag(lp) {
  drag.moved = true;
  const e = getEl(drag.id), L = lineEnds(e);
  if (e.lineType === 'elbow') {
    const dx = L.x2 - L.x1;
    e.bend = Math.abs(dx) < 1 ? 0 : clamp((lp.x - L.x1) / dx - .5, -.5, .5);
  } else {
    const len = Math.hypot(L.x2 - L.x1, L.y2 - L.y1) || 1, nx = -(L.y2 - L.y1) / len, ny = (L.x2 - L.x1) / len;
    const mx = (L.x1 + L.x2) / 2, my = (L.y1 + L.y2) / 2;
    e.bend = clamp(((lp.x - mx) * nx + (lp.y - my) * ny) / len, -1.5, 1.5);
  }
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
    if (e.hidden || e.locked === true) return false;
    const eb = elBox(e);
    if (!boxesIntersect(eb, box)) return false;
    const containsMarquee = eb.x <= box.x && eb.y <= box.y && eb.x + eb.w >= box.x + box.w && eb.y + eb.h >= box.y + box.h;
    return !containsMarquee;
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
/** 拖曳裁切框角落：框變小／變大，圖片位置不動 */
function cropFrameDrag(lp, ev) {
  drag.moved = true;
  const e = getEl(drag.id), o = drag.orig, [hx, hy] = drag.corner;
  const img = ensureImage(o.asset); if (!img) return;
  const iw = img.naturalWidth, ih = img.naturalHeight, k = o.w / (o.crop.w * iw);
  const th = (o.rot || 0) * D2R, c0 = { x: o.x + o.w / 2, y: o.y + o.h / 2 };
  const q = rotPt(lp.x - c0.x, lp.y - c0.y, -th);
  const ax = -hx * o.w / 2, ay = -hy * o.h / 2;
  // 本地座標中，影像範圍
  const fx = -o.w / 2 - o.crop.x * iw * k, fy = -o.h / 2 - o.crop.y * ih * k;
  let nx = clamp(q.x, fx, fx + iw * k), ny = clamp(q.y, fy, fy + ih * k);
  let w = Math.max(10, hx * (nx - ax)), hh = Math.max(10, hy * (ny - ay));
  const ratio = S.cropRatio;
  if (ratio) { if (w / hh > ratio) w = hh * ratio; else hh = w / ratio; }
  void ev;
  const x1 = hx > 0 ? ax : ax - w, y1 = hy > 0 ? ay : ay - hh;
  const cx = x1 + w / 2, cy = y1 + hh / 2;
  e.crop = { x: (x1 - fx) / (iw * k), y: (y1 - fy) / (ih * k), w: w / (iw * k), h: hh / (ih * k) };
  e.crop.x = clamp(e.crop.x, 0, 1 - e.crop.w); e.crop.y = clamp(e.crop.y, 0, 1 - e.crop.h);
  placeAt(e, c0, cx, cy, th, w, hh);
}
function gridPanDrag(lp) {
  drag.moved = true;
  const e = getEl(drag.id), q = elLocal(e, lp), cell = e.cells[drag.i], R = gridCellRects(e)[drag.i];
  const img = ensureImage(cell.asset); if (!img || !img.naturalWidth) return;
  const s = Math.max(R.w / img.naturalWidth, R.h / img.naturalHeight) * (cell.z || 1);
  const ex = img.naturalWidth * s - R.w, ey = img.naturalHeight * s - R.h;
  cell.ox = ex > 0 ? clamp(drag.o0.ox - (q.x - drag.start.x) / ex, 0, 1) : .5;
  cell.oy = ey > 0 ? clamp(drag.o0.oy - (q.y - drag.start.y) / ey, 0, 1) : .5;
}

/* ---------- 手繪 ---------- */
function startDrawing(wp) {
  const pi = pageAtWorld(wp, 40);
  if (pi < 0) return;
  if (pi !== S.page) setPage(pi);
  if (cur().locked) { toast('此頁已鎖定'); return; }
  const o = S.drawOpts;
  S.drawing = { pts: [toLocal(wp)], color: o.color, width: o.mode === 'highlighter' ? o.width * 2.5 : o.width, mode: o.mode };
  drag = { mode: 'draw', moved: false };
}
function drawMove(wp) {
  const p = toLocal(wp), d = S.drawing; if (!d) return;
  const last = d.pts[d.pts.length - 1];
  if (Math.hypot(p.x - last.x, p.y - last.y) * S.zoom < 1.5) return;
  d.pts.push(p); drag.moved = true;
  if (d.mode === 'eraser') eraseAt(p, d.width / 2 + 2);
}
function eraseAt(p, r) {
  let changed = false;
  for (const e of cur().els.slice()) {
    if (e.type !== 'draw' || isLocked(e)) continue;
    const sx = e.w / (e.w0 || e.w), sy = e.h / (e.h0 || e.h);
    const q = elLocal(e, p); const lx = (q.x + e.w / 2) / sx, ly = (q.y + e.h / 2) / sy;
    const out = []; let hit = false;
    for (let i = 0; i < e.pts.length; i++) {
      if (e.pts[i] === null) { out.push(null); continue; }
      const x = e.pts[i], y = e.pts[i + 1]; i++;
      if (Math.hypot(x - lx, y - ly) < r / Math.sqrt(sx * sy)) { hit = true; if (out.length && out[out.length - 1] !== null) out.push(null); continue; }
      out.push(x, y);
    }
    if (hit) { changed = true; while (out.length && out[out.length - 1] === null) out.pop(); if (out.filter(v => v !== null).length < 4) cur().els = cur().els.filter(x => x !== e); else e.pts = out; }
  }
  if (changed) requestRender();
}
function finishDrawing() {
  const d = S.drawing; S.drawing = null;
  if (!d) return;
  if (d.mode === 'eraser') { commit(); return; }
  if (d.pts.length < 2) d.pts.push({ x: d.pts[0].x + .5, y: d.pts[0].y + .5 });
  const pad = d.width / 2 + 1;
  const xs = d.pts.map(p => p.x), ys = d.pts.map(p => p.y);
  const x1 = Math.min(...xs) - pad, y1 = Math.min(...ys) - pad, x2 = Math.max(...xs) + pad, y2 = Math.max(...ys) + pad;
  const w = Math.max(2, x2 - x1), hh = Math.max(2, y2 - y1);
  const pts = []; d.pts.forEach(p => pts.push(round(p.x - x1, 1), round(p.y - y1, 1)));
  const e = makeEl('draw', { x: x1, y: y1, w, h: hh, w0: w, h0: hh, pts, color: d.color, width: d.width, mode: d.mode });
  cur().els.push(e); commit(); requestRender();
}

/* ---------- pointer up ---------- */
function endDrag(ev) {
  if (!drag) return;
  const d = drag; drag = null;
  S.guides = []; S.spacing = []; S.marquee = null; S.tip = null; cv.style.cursor = '';
  if (d.mode === 'draw') { finishDrawing(); return; }
  if (d.mode === 'guide') {
    const g = S.guideDrag; S.guideDrag = null;
    const pg = cur(), o = w2s(0, 0);
    const v = round(((g.axis === 'x' ? g.s - o.x : g.s - o.y) / S.zoom), 1);
    const max = g.axis === 'x' ? pg.w : pg.h;
    const arr = pg.guides[g.axis];
    if (d.idx >= 0) arr.splice(d.idx, 1);
    if (v >= 0 && v <= max && !(S.rulers && g.s < RULER)) arr.push(v);
    commit(); requestRender(); return;
  }
  if (d.mode === 'move' && !d.moved && d.collapseTo) setSel(d.collapseTo);
  if (d.mode === 'move' && d.moved && S.dropTarget) { dropImageInto(S.dropTarget, selEls()[0]); S.dropTarget = null; return; }
  if (d.mode === 'marquee') onSelChanged();
  if (d.mode === 'move' && d.moved && d.alt) onSelChanged();
  if (d.mode === 'pan') syncPageFromScroll();
  if (d.mode === 'tablesel') renderCtxbar(true);
  if (d.moved && d.mode !== 'pan' && d.mode !== 'marquee' && d.mode !== 'tablesel') commit();
  requestRender();
  if (ev && ev.target === cv) hoverUpdate(screenPt(ev), ev);
}
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

/** 把圖片元素放進相框或格線格子 */
function dropImageInto(targetId, imgEl) {
  const t = getEl(targetId); if (!t || !imgEl) return;
  if (t.type === 'grid') {
    const c = imgEl.x + imgEl.w / 2, cy = imgEl.y + imgEl.h / 2;
    const q = elLocal(t, { x: c, y: cy }); let i = gridCellAt(t, q.x, q.y); if (i < 0) i = 0;
    t.cells[i].asset = imgEl.asset; t.cells[i].ox = .5; t.cells[i].oy = .5; t.cells[i].z = 1;
  } else {
    t.asset = imgEl.asset; t.adj = clone(imgEl.adj || {}); t.filter = imgEl.filter ? clone(imgEl.filter) : null;
    coverCrop(t);
  }
  cur().els = cur().els.filter(x => x !== imgEl);
  setSel([t.id]); commit(); requestRender();
}
/** 讓圖片以填滿方式置入目前框架 */
function coverCrop(e) {
  const img = ensureImage(e.asset); if (!img || !img.naturalWidth) { e.crop = { x: 0, y: 0, w: 1, h: 1 }; return; }
  const ia = img.naturalWidth / img.naturalHeight, fa = e.w / e.h;
  e.crop = ia > fa ? { x: (1 - fa / ia) / 2, y: 0, w: fa / ia, h: 1 } : { x: 0, y: (1 - ia / fa) / 2, w: 1, h: ia / fa };
}

/* ---------- 雙擊 ---------- */
cv.addEventListener('dblclick', ev => {
  if (!S.doc || S.tool) return;
  const wp = s2w(screenPt(ev)); const pi = pageAtWorld(wp);
  if (pi !== S.page) return;
  const lp = toLocal(wp);
  const hits = hitTestEls(lp, pi, true);
  let e = hits[0];
  if (!e) return;
  if (e.group && S.enteredGroup !== e.group) { S.enteredGroup = e.group; setSel([e.id]); requestRender(); return; }
  if (isLocked(e)) return;
  if (e.type === 'text') { setSel([e.id]); startTextEdit(e, true); }
  else if (e.type === 'shape') { setSel([e.id]); if (!e.label) e.label = makeTextSpec({ fontSize: Math.max(12, Math.round(Math.min(e.w, e.h) * .14)), align: 'center', valign: 'middle', color: '#ffffff', fontFamily: lastFont || 'Microsoft JhengHei' }); startTextEdit(e, true, 'label'); }
  else if (e.type === 'line') { setSel([e.id]); if (!e.label) e.label = makeTextSpec({ fontSize: Math.max(14, e.strokeWidth * 3), align: 'center', color: paintCssSimple(e.stroke) }); startTextEdit(e, true, 'label'); }
  else if (e.type === 'image') { if (!e.asset) { setSel([e.id]); pickImageFor(e); } else if (S.cropping === e.id) exitCrop(); else enterCrop(e); }
  else if (e.type === 'grid') {
    const q = elLocal(e, lp), i = gridCellAt(e, q.x, q.y);
    if (i >= 0) { setSel([e.id]); if (!e.cells[i].asset) pickImageFor(e, i); else { S.gridEdit = { id: e.id, i }; showHint('拖曳調整圖片位置 · 滾輪縮放 · Esc 完成'); renderCtxbar(true); requestRender(); } }
  } else if (e.type === 'table') {
    const q = elLocal(e, lp), cell = tableCellAt(e, q.x + e.w / 2, q.y + e.h / 2);
    if (cell) { setSel([e.id]); S.tableEdit = { id: e.id, r: cell.r, c: cell.c }; startTextEdit(e, true, { cell: [cell.r, cell.c] }); }
  } else if (e.type === 'svg' || e.type === 'qr' || e.type === 'barcode') { setSel([e.id]); renderCtxbar(true); }
});
function pickImageFor(e, cellIdx) {
  const inp = $('#file-img');
  inp.onchange = async () => {
    const f = inp.files[0]; inp.value = ''; inp.onchange = null;
    if (!f) return;
    const r = await readImageFile(f); if (!r) return;
    const id = addAsset(r.url);
    saveUpload(r.url, r.w, r.h, f.name);
    if (e.type === 'grid') { e.cells[cellIdx].asset = id; } else { e.asset = id; coverCrop(e); }
    commit(); requestRender();
    inp.onchange = null;
  };
  inp.click();
}

function enterCrop(e) {
  if (!e || e.type !== 'image' || isPosLocked(e) || !e.asset) return;
  setSel([e.id]); S.cropping = e.id; S.cropRatio = null;
  showHint('拖曳移動圖片 · 拖曳角落調整範圍 · 滾輪縮放 · Enter 完成');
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
/** 裁切比例（null = 自由） */
function setCropRatio(r) {
  S.cropRatio = r;
  const e = getEl(S.cropping); if (!e || !r) return;
  const img = ensureImage(e.asset); if (!img) return;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  let cw = e.crop.w * iw, ch = e.crop.h * ih;
  if (cw / ch > r) cw = ch * r; else ch = cw / r;
  const k = e.w / (e.crop.w * iw), cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  const ncx = e.crop.x + e.crop.w / 2, ncy = e.crop.y + e.crop.h / 2;
  e.crop = { w: cw / iw, h: ch / ih, x: clamp(ncx - cw / iw / 2, 0, 1 - cw / iw), y: clamp(ncy - ch / ih / 2, 0, 1 - ch / ih) };
  e.w = cw * k; e.h = ch * k; e.x = cx - e.w / 2; e.y = cy - e.h / 2;
  commit(); requestRender();
}
function resetCrop() {
  const e = selEls()[0]; if (!e || e.type !== 'image') return;
  const img = ensureImage(e.asset); if (!img || !img.naturalWidth) return;
  const cw = e.w, c = { x: e.x + e.w / 2, y: e.y + e.h / 2 };
  e.crop = { x: 0, y: 0, w: 1, h: 1 }; e.cropRot = 0;
  e.w = cw; e.h = cw * img.naturalHeight / img.naturalWidth;
  e.x = c.x - e.w / 2; e.y = c.y - e.h / 2;
  commit(); requestRender();
}

/* ---------- 滾輪：平移 / 縮放 ---------- */
cv.addEventListener('wheel', ev => {
  if (!S.doc) return;
  ev.preventDefault();
  const sp = screenPt(ev);
  const k = ev.deltaMode === 1 ? 33 : 1;
  if (S.cropping && !(ev.ctrlKey || ev.metaKey)) { cropZoom(ev.deltaY * k); return; }
  if (S.gridEdit && !(ev.ctrlKey || ev.metaKey)) {
    const e = getEl(S.gridEdit.id), cell = e && e.cells[S.gridEdit.i];
    if (cell) { cell.z = clamp((cell.z || 1) * Math.pow(1.0015, -ev.deltaY * k), 1, 6); requestRender(); cropCommit(); }
    return;
  }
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
  const L = pagesLayout(), W = L.maxW * S.zoom, T = L.total * S.zoom + 80;
  S.panX = clamp(S.panX, Math.min(80 - W, VW / 2 - W / 2), Math.max(VW - 80, VW / 2 - W / 2));
  S.panY = clamp(S.panY, Math.min(VH * 0.4 - T, VH / 2 - T / 2), Math.max(VH - 80, VH / 2 - T / 2));
}
function fitView(mode = 'fit') {
  if (!S.doc || !VW) return;
  const pad = 56 + (S.rulers ? RULER : 0), pg = cur(), o = pageOrigin();
  if (mode === 'fit') S.zoom = clamp(Math.min((VW - pad * 2) / pg.w, (VH - pad * 2) / pg.h), 0.05, 8);
  else if (mode === 'fill') S.zoom = clamp(Math.max((VW - pad) / pg.w, (VH - pad) / pg.h), 0.05, 8);
  else if (mode === 'actual') S.zoom = 1;
  S.panX = (VW - pg.w * S.zoom) / 2 - o.x * S.zoom;
  S.panY = mode === 'fill' && pg.h * S.zoom > VH ? 40 - o.y * S.zoom : (VH - pg.h * S.zoom) / 2 + 8 - o.y * S.zoom;
  updateZoomUI(); requestRender();
}
function scrollToPage(i) {
  const pg = S.doc.pages[i], o = pageOrigin(i);
  S.panY = (VH - pg.h * S.zoom) / 2 + 8 - o.y * S.zoom;
  if (pg.h * S.zoom > VH) S.panY = 40 - o.y * S.zoom;
  S.panX = (VW - pg.w * S.zoom) / 2 - o.x * S.zoom;
  clampPan(); requestRender();
}
function syncPageFromScroll() {
  if (S.editingText || (drag && drag.mode !== 'pan') || S.doc.pages.length < 2) return;
  const cy = s2w({ x: 0, y: VH / 2 }).y;
  if (S.sel.length) {   // 有選取時，只在目前頁完全捲出畫面才換頁
    const o = pageOrigin(S.page), top = S.panY + o.y * S.zoom, bot = top + cur().h * S.zoom;
    if (bot > 0 && top < VH) return;
  }
  let best = 0, bd = Infinity;
  S.doc.pages.forEach((p, i) => { const d = Math.abs(pageOrigin(i).y + p.h / 2 - cy); if (d < bd) { bd = d; best = i; } });
  if (best !== S.page) { S.page = best; renderBottombar(); if (S.panel === 'layers') renderPanel(); renderCtxbar(); requestRender(); }
}

/* ---------- 新增元素 ---------- */
const defaultSize = () => Math.round(Math.min(pageW(), pageH()) * 0.3);
function textSizes() {
  const m = Math.min(pageW(), pageH());
  return { heading: Math.round(m * 0.085), sub: Math.round(m * 0.05), body: Math.round(m * 0.03) };
}
function makeText(text, fontSize, extra) {
  const e = makeEl('text', Object.assign({ runs: [{ t: text }], fontSize, fontFamily: lastFont || 'Microsoft JhengHei' }, extra || {}));
  syncText(e);
  e.w = Math.min(Math.ceil(naturalTextWidth(e)), pageW() * 0.85);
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
  const tall = { arrow: .6, arrowL: .6, banner: .45, tag: .55, parallelogram: .6, trapezoid: .65 };
  const e = makeEl('shape', { kind, w: s, h: s * (tall[kind] || 1), fill: lastFill || '#9aa4b8' });
  placeNew(e, at); addEls([e]);
  return e;
}
function addLine(opts, at) {
  const e = makeEl('line', Object.assign({ w: Math.round(pageW() * 0.35), h: 6 }, opts || {}));
  e.h = Math.max(e.strokeWidth, 2);
  placeNew(e, at); addEls([e]);
}
function addEmoji(ch, at) {
  const fs = Math.round(Math.min(pageW(), pageH()) * 0.16);
  const e = makeText(ch, fs, { align: 'center', lineHeight: 1.2, fontFamily: 'Segoe UI Emoji' });
  placeNew(e, at); addEls([e]);
}
function addImageEl(url, iw, ih, at) {
  const id = addAsset(url);
  iw = iw || 512; ih = ih || 512;
  const s = Math.min(1, pageW() * 0.6 / iw, pageH() * 0.6 / ih);
  const e = makeEl('image', { asset: id, w: iw * s, h: ih * s });
  placeNew(e, at);
  // 放到相框／格子上
  if (at) {
    const t = hitTestEls(at, S.page, true).find(x => (x.type === 'image' && (x.mask || !x.asset) && !isLocked(x)) || x.type === 'grid');
    if (t) { cur().els.push(e); dropImageInto(t.id, e); return t; }
  }
  addEls([e]);
  return e;
}
function addFrame(mask, at) {
  const s = defaultSize() * 1.2;
  const e = makeEl('image', { asset: null, mask, w: s, h: s });
  placeNew(e, at); addEls([e]);
}
function addGridEl(layout, at) {
  const w = pageW() * .8, hh = Math.min(pageH() * .8, w * (layout === '2h' || layout === '3h' ? .6 : 1));
  const e = makeGrid(layout, w, hh); placeNew(e, at); addEls([e]);
}
function addTableEl(rows = 3, cols = 3, at) {
  const fs = Math.max(12, Math.round(Math.min(pageW(), pageH()) * .028));
  const e = makeTable(rows, cols, pageW() * .7, fs);
  e.cells[0].forEach(c => { c.bg = '#eef2f8'; });
  fitTable(e); placeNew(e, at); addEls([e]);
  return e;
}
function addSvgEl(src, at, name) {
  const vb = /viewBox="([^"]+)"/.exec(src);
  let ar = 1;
  if (vb) { const p = vb[1].trim().split(/[\s,]+/).map(Number); if (p[2] > 0 && p[3] > 0) ar = p[2] / p[3]; }
  const s = defaultSize();
  const colors = {}; svgColors(src).forEach(c => colors[c] = c === 'currentColor' ? '#1f2937' : c);
  const e = makeEl('svg', { src, colors, w: ar >= 1 ? s : s * ar, h: ar >= 1 ? s / ar : s, name: name || null });
  placeNew(e, at); addEls([e]);
  return e;
}
function addIcon(name, at) {
  const src = iconSvg(name); if (!src) return;
  const e = addSvgEl(src, at, name);
  e.strokeW = 2; e.colors = { '#000000': lastFill && typeof lastFill === 'string' ? lastFill : '#1f2937' };
  commit();
}
function addQr(data, at) {
  const s = defaultSize();
  const e = makeEl('qr', { data: data || 'https://example.com', w: s, h: s });
  placeNew(e, at); addEls([e]); return e;
}
function addBarcode(data, format, at) {
  const w = defaultSize() * 1.4;
  const e = makeEl('barcode', { data: data || '4710000000000', format: format || 'ean13', w, h: w * .45 });
  placeNew(e, at); addEls([e]); return e;
}
async function readImageFile(f) {
  try {
    if (/heic|heif/i.test(f.type) || /\.hei[cf]$/i.test(f.name)) {
      if (typeof heic2any !== 'function') { toast('HEIC 轉換元件未載入'); return null; }
      toast('轉換 HEIC 中…');
      const out = await heic2any({ blob: f, toType: 'image/jpeg', quality: 0.92 });
      f = new File([Array.isArray(out) ? out[0] : out], f.name.replace(/\.hei[cf]$/i, '.jpg'), { type: 'image/jpeg' });
    }
    let url = await readAsDataURL(f);
    const img = await loadImg(url);
    let iw = img.naturalWidth || 512, ih = img.naturalHeight || 512;
    const MAX = 4096;
    if (Math.max(iw, ih) > MAX && f.type !== 'image/svg+xml') {
      const s = MAX / Math.max(iw, ih);
      const c = document.createElement('canvas');
      c.width = Math.round(iw * s); c.height = Math.round(ih * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      url = c.toDataURL(f.type === 'image/png' || f.type === 'image/webp' ? 'image/png' : 'image/jpeg', 0.92);
      iw = c.width; ih = c.height;
    }
    return { url, w: iw, h: ih };
  } catch (err) { console.error(err); toast('無法讀取圖片：' + f.name); return null; }
}
async function addImageFile(f, at) {
  if (f.type === 'image/svg+xml' || /\.svg$/i.test(f.name)) {
    const txt = await readAsText(f);
    saveUpload('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(txt), 0, 0, f.name, txt);
    addSvgEl(txt, at, f.name);
    return;
  }
  const r = await readImageFile(f); if (!r) return;
  saveUpload(r.url, r.w, r.h, f.name);
  addImageEl(r.url, r.w, r.h, at);
}

/* ---------- 編輯操作 ---------- */
function duplicateSel() {
  const els = selEls(); if (!els.length) return;
  const gmap = {};
  const off = Math.round(Math.min(pageW(), pageH()) * 0.02) || 10;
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
  S.enteredGroup = null;
  commit(); toast('已建立群組'); renderCtxbar(true);
}
function ungroupSel() {
  const els = selEls(); if (!els.some(e => e.group)) return;
  const gs = new Set(els.map(e => e.group).filter(Boolean));
  cur().els.forEach(e => { if (gs.has(e.group)) delete e.group; });
  S.enteredGroup = null;
  commit(); toast('已取消群組'); renderCtxbar(true);
}
function removeFromGroup() {
  const els = selEls(); els.forEach(e => delete e.group);
  // 只剩一個成員的群組自動解散
  const cnt = {}; cur().els.forEach(e => { if (e.group) cnt[e.group] = (cnt[e.group] || 0) + 1; });
  cur().els.forEach(e => { if (e.group && cnt[e.group] < 2) delete e.group; });
  S.enteredGroup = null; commit(); renderCtxbar(true); requestRender();
}
/** 鎖定：mode = true（完全鎖定）| 'pos'（只鎖位置） */
function toggleLock(mode = true) {
  const els = selEls(); if (!els.length) return;
  const lock = !els.every(e => e.locked === mode);
  els.forEach(e => e.locked = lock ? mode : false);
  commit(); renderCtxbar(true); requestRender();
  toast(lock ? (mode === 'pos' ? '已鎖定位置' : '已鎖定') : '已解除鎖定');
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
function alignEls(kind, toPage) {
  const els = selEls().filter(e => !isPosLocked(e)); if (!els.length) return;
  const groups = new Map();
  for (const e of els) { const k = (!S.enteredGroup && e.group) || e.id; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
  const ref = toPage || groups.size === 1 ? { x: 0, y: 0, w: pageW(), h: pageH() } : unionBox(els);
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
  const els = selEls().filter(e => !isPosLocked(e)); if (els.length < 3) { toast('至少選取 3 個元素才能平均分配'); return; }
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
/** 整齊排列：自動判斷成一列、一欄或格狀 */
function tidyUp() {
  const els = selEls().filter(e => !isPosLocked(e)); if (els.length < 2) return;
  const items = els.map(e => ({ e, b: elBox(e) }));
  const box = unionBox(els);
  const gapAvg = Math.max(8, Math.round(Math.min(pageW(), pageH()) * .02));
  const rowLike = box.h <= Math.max(...items.map(i => i.b.h)) * 1.5;
  const colLike = box.w <= Math.max(...items.map(i => i.b.w)) * 1.5;
  if (rowLike || colLike) {
    const X = rowLike;
    items.sort((a, b) => X ? a.b.x - b.b.x : a.b.y - b.b.y);
    const span = X ? box.w : box.h, total = items.reduce((s, i) => s + (X ? i.b.w : i.b.h), 0);
    const gap = Math.max(gapAvg * .5, (span - total) / (items.length - 1));
    let pos = X ? box.x : box.y; const mid = X ? box.y + box.h / 2 : box.x + box.w / 2;
    for (const it of items) {
      if (X) { it.e.x += pos - it.b.x; it.e.y += mid - (it.b.y + it.b.h / 2); pos += it.b.w + gap; }
      else { it.e.y += pos - it.b.y; it.e.x += mid - (it.b.x + it.b.w / 2); pos += it.b.h + gap; }
    }
  } else {
    const n = items.length, cols = Math.ceil(Math.sqrt(n));
    items.sort((a, b) => (Math.round(a.b.y / (box.h / cols)) - Math.round(b.b.y / (box.h / cols))) || a.b.x - b.b.x);
    const cw = Math.max(...items.map(i => i.b.w)), chh = Math.max(...items.map(i => i.b.h));
    items.forEach((it, i) => {
      const cx = box.x + (i % cols) * (cw + gapAvg) + cw / 2, cy = box.y + Math.floor(i / cols) * (chh + gapAvg) + chh / 2;
      it.e.x += cx - (it.b.x + it.b.w / 2); it.e.y += cy - (it.b.y + it.b.h / 2);
    });
  }
  commit(); requestRender(); toast('已整齊排列');
}
/** 翻轉（群組或多選時以整體中心鏡射） */
function flipSel(axis) {
  const els = selEls().filter(e => !isLocked(e)); if (!els.length) return;
  const b = unionBox(els), k = axis === 'x' ? 'flipX' : 'flipY';
  for (const e of els) {
    if (els.length > 1) {
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      if (axis === 'x') e.x = 2 * (b.x + b.w / 2) - cx - e.w / 2; else e.y = 2 * (b.y + b.h / 2) - cy - e.h / 2;
      if (e.rot) e.rot = round((360 - e.rot) % 360, 2);
    }
    if (e.type === 'line') { const L = lineEnds(e); if (els.length === 1) { const c = { x: e.x + e.w / 2, y: e.y + e.h / 2 }; if (axis === 'x') setLineEnds(e, 2 * c.x - L.x1, L.y1, 2 * c.x - L.x2, L.y2); else setLineEnds(e, L.x1, 2 * c.y - L.y1, L.x2, 2 * c.y - L.y2); } }
    else if (e.type !== 'text' && e.type !== 'table' && e.type !== 'qr' && e.type !== 'barcode') e[k] = !e[k];
  }
  commit(); requestRender();
}
function setAsBackground() {
  const e = selEls()[0]; if (!e || e.type !== 'image' || !e.asset) return;
  cur().bg = { type: 'image', asset: e.asset };
  cur().els = cur().els.filter(x => x !== e);
  setSel([]); commit(); requestRender(); toast('已設為背景');
  if (S.panel === 'background') renderPanel();
}
function detachBackground() {
  const bg = normPaint(cur().bg);
  if (!isPaintObj(bg) || bg.type !== 'image') return;
  const img = ensureImage(bg.asset);
  const e = makeEl('image', { asset: bg.asset, x: 0, y: 0, w: pageW(), h: pageH() });
  coverCrop(e);
  cur().bg = '#ffffff';
  cur().els.unshift(e); setSel([e.id]); commit(); requestRender(); toast('已將背景分離成圖片');
  void img;
}
/** 換圖：保留位置與尺寸 */
function replaceImage(e, url, iw, ih) {
  e.asset = addAsset(url);
  coverCrop(e); void iw; void ih;
  commit(); requestRender();
}
const nudgeCommit = debounce(() => commit(), 400);
function nudge(dx, dy) {
  const els = selEls().filter(e => !isPosLocked(e)); if (!els.length) return;
  els.forEach(e => { e.x += dx; e.y += dy; });
  requestRender(); nudgeCommit();
}

/* ---------- 複製樣式 ---------- */
let styleClip = null;
const STYLE_KEYS = {
  text: ['fontFamily', 'fontSize', 'fontWeight', 'italic', 'underline', 'strike', 'color', 'align', 'lineHeight', 'letterSpacing', 'fx', 'strokes', 'bgBox', 'textCase', 'opacity', 'list'],
  shape: ['fill', 'stroke', 'strokeWidth', 'dash', 'radius', 'shadow', 'opacity'],
  image: ['adj', 'filter', 'duotone', 'radius', 'border', 'effect', 'opacity'],
  line: ['stroke', 'strokeWidth', 'dash', 'start', 'end', 'lineType', 'opacity', 'shadow'],
  svg: ['colors', 'opacity', 'shadow'],
  table: ['borderColor', 'borderWidth', 'pad', 'opacity'],
  draw: ['color', 'width', 'opacity'],
};
function copyStyle() {
  const e = selEls()[0]; if (!e) return;
  const keys = STYLE_KEYS[e.type] || ['opacity'];
  styleClip = { type: e.type, props: {} };
  keys.forEach(k => { if (e[k] !== undefined) styleClip.props[k] = clone(e[k]); });
  if (e.type === 'text' && e.runs[0] && e.runs[0].color) styleClip.props.color = e.runs[0].color;
  toast('已複製樣式，選取其他元素後按 Ctrl+Alt+V 貼上');
  renderCtxbar(true);
}
function pasteStyle() {
  if (!styleClip) { toast('尚未複製樣式'); return; }
  const els = selEls().filter(e => !isLocked(e)); if (!els.length) return;
  for (const e of els) {
    const fillLike = { shape: 'fill', svg: null, text: 'color', line: 'stroke', draw: 'color' };
    if (e.type === styleClip.type) {
      Object.assign(e, clone(styleClip.props));
      if (e.type === 'text') { e.runs = e.runs.map(r => ({ t: r.t })); syncText(e); }
    } else {
      // 跨類型：只套顏色與透明度
      const src = styleClip.props[fillLike[styleClip.type]] ?? (styleClip.props.colors ? Object.values(styleClip.props.colors)[0] : null);
      if (src && fillLike[e.type]) { e[fillLike[e.type]] = clone(src); if (e.type === 'text') e.runs = e.runs.map(r => ({ t: r.t })); }
      if (e.type === 'svg' && src) { const k = Object.keys(e.colors)[0]; if (k) e.colors[k] = paintCssSimple(src); }
      if (styleClip.props.opacity != null) e.opacity = styleClip.props.opacity;
    }
    fitAuto(e);
  }
  commit(); requestRender(); toast('已貼上樣式');
}

/* ---------- 剪貼簿 ---------- */
const CLIP_MARK = '⁣qinghui:';
let lastClip = null;
function clipPayload() {
  const els = selEls().map(clone), assets = {};
  const add = a => { if (a && S.doc.assets[a]) assets[a] = S.doc.assets[a]; };
  els.forEach(e => { add(e.asset); add(e.blurMask); add(e.origAsset); if (e.cells && e.type === 'grid') e.cells.forEach(c => add(c.asset)); });
  return CLIP_MARK + JSON.stringify({ els, assets });
}
function pastePayload(txt) {
  let o; try { o = JSON.parse(txt.slice(CLIP_MARK.length)); } catch (e) { return; }
  const amap = {}, gmap = {};
  for (const id in o.assets) amap[id] = addAsset(o.assets[id]);
  const els = o.els.map(e => {
    e.id = uid(); e.locked = false;
    if (e.asset) e.asset = amap[e.asset] || e.asset;
    if (e.blurMask) e.blurMask = amap[e.blurMask] || e.blurMask;
    if (e.origAsset) e.origAsset = amap[e.origAsset] || e.origAsset;
    if (e.type === 'grid') e.cells.forEach(c => { if (c.asset) c.asset = amap[c.asset] || c.asset; });
    if (e.group) e.group = gmap[e.group] || (gmap[e.group] = uid());
    migrateEl(e);
    return e;
  });
  const off = Math.round(Math.min(pageW(), pageH()) * 0.02) || 10;
  let guard = 0;
  while (guard++ < 50 && els.some(e => cur().els.some(x => Math.abs(x.x - e.x) < 1 && Math.abs(x.y - e.y) < 1))) els.forEach(e => { e.x += off; e.y += off; });
  addEls(els);
}
function copySel() { if (S.sel.length) { lastClip = clipPayload(); return lastClip; } return null; }
document.addEventListener('copy', ev => {
  if (isTyping() || !S.sel.length || !S.doc) return;
  ev.clipboardData.setData('text/plain', copySel()); ev.preventDefault();
  toast('已複製');
});
document.addEventListener('cut', ev => {
  if (isTyping() || !S.sel.length || !S.doc) return;
  ev.clipboardData.setData('text/plain', copySel()); ev.preventDefault();
  deleteSel();
});
document.addEventListener('paste', async ev => {
  if (isTyping() || !S.doc) return;
  const dt = ev.clipboardData; if (!dt) return;
  const files = Array.from(dt.files || []).filter(f => f.type.startsWith('image/'));
  if (files.length) { ev.preventDefault(); for (const f of files) await addImageFile(f); return; }
  const txt = dt.getData('text/plain');
  if (txt) { ev.preventDefault(); pasteText(txt); }
});
function pasteText(txt) {
  if (txt.startsWith(CLIP_MARK)) { pastePayload(txt); return; }
  const tsv = parseTSV(txt);
  if (tsv) {
    if (S.tableEdit) { const e = getEl(S.tableEdit.id); tableFill(e, S.tableEdit.r, S.tableEdit.c, tsv); fitTable(e); commit(); requestRender(); return; }
    const e = addTableEl(tsv.length, Math.max(...tsv.map(r => r.length)));
    tableFill(e, 0, 0, tsv); fitTable(e); centerOnPage(e); commit(); requestRender();
    toast('已從試算表貼上成表格');
    return;
  }
  if (/^\s*<svg[\s>]/i.test(txt)) { addSvgEl(txt.trim()); return; }
  if (txt.trim()) { const e = makeText(txt.trim().slice(0, 5000), textSizes().body); centerOnPage(e); addEls([e]); }
}
function menuPaste() {
  if (lastClip) { pastePayload(lastClip); return; }
  if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(t => { if (t) pasteText(t); }).catch(() => toast('請使用 Ctrl+V 貼上'));
}

/* ---------- 鍵盤 ---------- */
function cycleSel(dir) {
  const els = cur().els.filter(e => !e.hidden);
  if (!els.length) return;
  const i = els.findIndex(e => e.id === S.sel[S.sel.length - 1]);
  const n = els[(i + dir + els.length) % els.length];
  setSel(S.enteredGroup ? [n.id] : expandGroups([n.id]));
}
function selTexts() { return selEls().filter(e => e.type === 'text'); }
window.addEventListener('keydown', ev => {
  if (!S.doc) return;
  if (ev.code === 'Space' && !isTyping()) {
    if (!spaceDown) { spaceDown = true; if (!drag) cv.style.cursor = 'grab'; }
    ev.preventDefault(); return;
  }
  if (isTyping()) return;
  if ($('.present')) return;
  if ($('.modal-back')) { if (ev.key === 'Escape') closeModal(); return; }
  const mod = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase(), sh = ev.shiftKey, alt = ev.altKey;
  const code = ev.code;
  let handled = true;
  if (mod && k === 'z' && !sh) undo();
  else if (mod && (k === 'y' || (k === 'z' && sh))) redo();
  else if (mod && k === 's') { if (sh) saveProjectAs(); else saveNow(); }
  else if (mod && k === 'o') openProjectFile();
  else if (mod && k === 'd') { if (S.sel.length) duplicateSel(); else duplicatePage(); }
  else if (mod && k === 'a') setSel(cur().els.filter(e => !e.hidden && e.locked !== true).map(e => e.id));
  else if (mod && k === 'g') sh ? ungroupSel() : groupSel();
  else if (mod && alt && code === 'KeyC') copyStyle();
  else if (mod && alt && code === 'KeyV') pasteStyle();
  else if (alt && sh && code === 'KeyL') toggleLock(true);
  else if (alt && sh && (code === 'BracketRight')) arrange('front');
  else if (alt && sh && (code === 'BracketLeft')) arrange('back');
  else if (mod && code === 'BracketRight') arrange(alt ? 'front' : 'up');
  else if (mod && code === 'BracketLeft') arrange(alt ? 'back' : 'down');
  else if (mod && (k === '=' || k === '+')) zoomAt(S.zoom * 1.25);
  else if (mod && k === '-') zoomAt(S.zoom / 1.25);
  else if (mod && alt && k === '0') fitView('fit');
  else if (mod && k === '0') fitView('actual');
  else if (mod && k === 'enter') addPage();
  else if (mod && k === 'f' && sh) openFontMenuShortcut();
  else if (mod && k === 'f') openFindReplace();
  else if (mod && alt && k === 'p') startPresent();
  else if (mod && k === 'b') toggleTextStyle('bold');
  else if (mod && k === 'i') toggleTextStyle('italic');
  else if (mod && k === 'u') toggleTextStyle('underline');
  else if (mod && sh && k === 'x') toggleTextStyle('strike');
  else if (mod && sh && k === 'k') cycleCase();
  else if (mod && sh && (k === 'l' || k === 'c' || k === 'r' || k === 'j') && selTexts().length) setTextAlign({ l: 'left', c: 'center', r: 'right', j: 'justify' }[k]);
  else if (mod && sh && (code === 'Digit7' || code === 'Digit8') && selTexts().length) toggleList(code === 'Digit7' ? 'number' : 'bullet');
  else if (mod && sh && (code === 'Period' || code === 'Comma') && selTexts().length) bumpFontSize(code === 'Period' ? 1 : -1);
  else if (alt && (k === 'arrowup' || k === 'arrowdown') && selTexts().length) bumpLineHeight(k === 'arrowup' ? -.1 : .1);
  else if (k === 'delete' || k === 'backspace') {
    if (S.tableEdit) { const e = getEl(S.tableEdit.id); forTableSel(cl => setSpecText(cl.spec, '')); fitTable(e); commit(); requestRender(); }
    else if (S.sel.length) deleteSel();
    else if (S.stripFocus) deletePage(S.page);
    else handled = false;
  }
  else if (k === 'escape') {
    if (S.tool) setTool(null);
    else if (S.cropping) exitCrop();
    else if (S.gridEdit) { S.gridEdit = null; hideHint(); renderCtxbar(true); requestRender(); }
    else if (S.tableEdit) { S.tableEdit = null; renderCtxbar(true); requestRender(); }
    else if (closeMenu() || closePop()) { /* closed */ }
    else if (S.enteredGroup) { const g = S.enteredGroup; S.enteredGroup = null; setSel(cur().els.filter(e => e.group === g).map(e => e.id)); }
    else setSel([]);
  }
  else if (k === 'tab') cycleSel(sh ? -1 : 1);
  else if (k === 'enter') {
    const els = selEls();
    if (S.cropping) exitCrop();
    else if (S.tableEdit) { const e = getEl(S.tableEdit.id); startTextEdit(e, true, { cell: [S.tableEdit.r, S.tableEdit.c] }); }
    else if (els.length === 1 && els[0].type === 'text' && !isLocked(els[0])) startTextEdit(els[0], true);
    else if (els.length === 1 && els[0].type === 'image') enterCrop(els[0]);
    else if (els.length === 1 && els[0].type === 'table') { S.tableEdit = { id: els[0].id, r: 0, c: 0 }; renderCtxbar(true); requestRender(); }
    else if (els.length && els.every(e => e.group) && !S.enteredGroup) { S.enteredGroup = els[0].group; setSel([els[0].id]); }
    else handled = false;
  }
  else if (k.startsWith('arrow') && S.stripFocus && !S.sel.length && !S.tableEdit) {
    setPageScroll(S.page + (k === 'arrowleft' || k === 'arrowup' ? -1 : 1)); renderStrip();
  }
  else if (k.startsWith('arrow')) {
    if (S.tableEdit && !sh) {
      const e = getEl(S.tableEdit.id), te = S.tableEdit;
      const dr = k === 'arrowup' ? -1 : k === 'arrowdown' ? 1 : 0, dc = k === 'arrowleft' ? -1 : k === 'arrowright' ? 1 : 0;
      te.r = clamp(te.r + dr, 0, e.cells.length - 1); te.c = clamp(te.c + dc, 0, e.colsW.length - 1); delete te.r2; delete te.c2;
      requestRender(); renderCtxbar(true);
    } else {
      const st = sh ? 10 : 1;
      nudge(k === 'arrowleft' ? -st : k === 'arrowright' ? st : 0, k === 'arrowup' ? -st : k === 'arrowdown' ? st : 0);
    }
  }
  else if (k === 'pagedown') setPageScroll(S.page + 1);
  else if (k === 'pageup') setPageScroll(S.page - 1);
  else if (k === '/' && !mod) openCommandPalette();
  else if (ev.key === '?') openShortcuts();
  else if (sh && !mod && !alt && k === 'r') { S.rulers = !S.rulers; requestRender(); toast(S.rulers ? '顯示尺規（從尺規拖出參考線）' : '隱藏尺規'); }
  else if (S.tableEdit && ev.key.length === 1 && !mod && !alt) {
    const e = getEl(S.tableEdit.id); const cl = e.cells[S.tableEdit.r][S.tableEdit.c];
    setSpecText(cl.spec, ''); startTextEdit(e, false, { cell: [S.tableEdit.r, S.tableEdit.c] });
    handled = false;      // 讓字元輸入進編輯框
  }
  else if (!mod && !alt && !sh && k === 't') addText('body');
  else if (!mod && !alt && !sh && k === 'r') addShape('rect');
  else if (!mod && !alt && !sh && k === 'c') addShape('ellipse');
  else if (!mod && !alt && !sh && k === 'l') addLine();
  else if (!mod && !alt && !sh && k === 'd') setTool(S.tool === 'draw' ? null : 'draw');
  else handled = false;
  if (handled) ev.preventDefault();
});
window.addEventListener('keyup', ev => {
  if (ev.code === 'Space') { spaceDown = false; if (!drag) cv.style.cursor = ''; }
});
window.addEventListener('blur', () => { spaceDown = false; });
function setPageScroll(i) { i = clamp(i, 0, S.doc.pages.length - 1); setPage(i); scrollToPage(i); }
function forTableSel(fn) {
  const te = S.tableEdit, e = getEl(te.id);
  const r1 = Math.min(te.r, te.r2 ?? te.r), r2 = Math.max(te.r, te.r2 ?? te.r), c1 = Math.min(te.c, te.c2 ?? te.c), c2 = Math.max(te.c, te.c2 ?? te.c);
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (!e.cells[r][c].hidden) fn(e.cells[r][c], r, c);
}
function setTool(t) {
  S.tool = t;
  if (t) { setSel([]); showHint(S.drawOpts.mode === 'eraser' ? '橡皮擦：在筆畫上拖曳擦除 · Esc 結束' : '在頁面上拖曳繪圖 · Esc 結束'); } else hideHint();
  cv.style.cursor = t ? 'crosshair' : '';
  renderCtxbar(true); requestRender();
}

/* ---------- 拖放檔案 / 面板項目 ---------- */
(function setupDrop() {
  const vp = $('#viewport');
  vp.addEventListener('dragover', ev => {
    ev.preventDefault(); vp.classList.add('dropping');
    if (!S.doc) return;
    const wp = s2w(screenPt(ev)), pi = pageAtWorld(wp);
    let id = null;
    if (pi === S.page) { const t = hitTestEls(toLocal(wp), pi, true).find(x => (x.type === 'image' && (x.mask || !x.asset)) || x.type === 'grid'); id = t ? t.id : null; }
    if (id !== S.hover) { S.hover = id; requestRender(); }
  });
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
      if (f.type.startsWith('image/') || /\.(hei[cf]|svg)$/i.test(f.name)) await addImageFile(f, at);
      else if (/\.(ttf|otf|woff2?)$/i.test(f.name)) await uploadFontFiles([f]);
      else if (/\.(qinghui|json)$/i.test(f.name)) await importProjectFile(f);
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
  else if (sp.t === 'icon') addIcon(sp.name, at);
  else if (sp.t === 'frame') addFrame(sp.mask, at);
  else if (sp.t === 'grid') addGridEl(sp.layout, at);
  else if (sp.t === 'table') addTableEl(sp.r, sp.c, at);
  else if (sp.t === 'lib') useLibraryItem(sp.id, at);
  else if (sp.t === 'textstyle') addTextStyle(sp.id, at);
}
