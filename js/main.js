'use strict';
/* ---------- 啟動 ---------- */
(async function init() {
  buildStaticUI();
  new ResizeObserver(() => resizeCanvas()).observe($('#viewport'));
  resizeCanvas();
  try { await IDB.open(); }
  catch (err) { console.error(err); IDB.db = null; toast('無法使用本機資料庫，作品不會自動儲存，請記得匯出專案檔', 5000); }
  await initFonts();
  let ok = false;
  if (IDB.db) {
    try { const last = await IDB.get('kv', 'last'); if (last) ok = await openDesign(last.v); } catch (err) { console.error(err); }
  }
  if (!ok) await createDesign(1080, 1080, '未命名設計');
  renderPanel();
  document.fonts.addEventListener('loadingdone', () => {
    layoutCache.clear();
    if (S.doc) for (const p of S.doc.pages) for (const e of p.els) fitText(e);
    requestRender();
  });
  window.addEventListener('beforeunload', () => { saveSoon.flush(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveSoon.flush(); });
})();
