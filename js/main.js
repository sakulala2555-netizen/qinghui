'use strict';
/* ---------- 啟動 ---------- */
(async function init() {
  buildStaticUI();
  new ResizeObserver(() => resizeCanvas()).observe($('#viewport'));
  resizeCanvas();
  try { await IDB.open(); }
  catch (err) { console.error(err); IDB.db = null; toast('無法使用本機資料庫，作品不會自動儲存，請記得另存專案檔', 5000); }
  await initFonts();
  let ok = false;
  // 從作業系統「開啟檔案」啟動（已安裝的 PWA）
  if ('launchQueue' in window) {
    launchQueue.setConsumer(async params => {
      for (const fh of params.files || []) { const f = await fh.getFile(); await importProjectFile(f, /\.qinghui$/i.test(f.name) ? fh : null); }
    });
  }
  if (IDB.db) {
    try { const last = await IDB.get('kv', 'last'); if (last) ok = await openDesign(last.v); } catch (err) { console.error(err); }
  }
  if (!ok) await createDesign(1080, 1080, '未命名設計');
  renderPanel();
  let fontTimer = null;
  document.fonts.addEventListener('loadingdone', () => {
    clearTimeout(fontTimer);
    fontTimer = setTimeout(() => {
      clearMeasure(); layoutCache.clear();
      if (S.doc) for (const p of S.doc.pages) for (const e of p.els) fitAuto(e);
      requestRender();
    }, 50);
  });
  window.addEventListener('beforeunload', () => { saveSoon.flush(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveSoon.flush(); });
  // 離線支援
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw && nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('輕繪有新版本，重新整理頁面即可更新', 6000); });
      });
    }).catch(err => console.warn('SW', err));
  }
})();
