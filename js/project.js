'use strict';
/* ---------- 專案檔（.qinghui = ZIP：doc.json + assets/ + fonts/） ---------- */

const FS_OK = 'showSaveFilePicker' in window;
const PROJ_TYPES = [{ description: '輕繪專案', accept: { 'application/x-qinghui': ['.qinghui'] } }];
const EXT_OF = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/avif': 'avif' };

async function buildProjectBlob(doc = S.doc) {
  const d = clone(doc);
  pruneAssets(d);
  const files = [];
  const assetMap = {};
  for (const [id, url] of Object.entries(d.assets)) {
    if (typeof url !== 'string' || !url.startsWith('data:')) { assetMap[id] = url; continue; }
    const mime = url.slice(5, url.indexOf(';')) || 'application/octet-stream';
    const name = `assets/${id}.${EXT_OF[mime] || 'bin'}`;
    files.push({ name, data: dataURLtoBytes(url), store: /png|jpe?g|webp|gif|avif/.test(mime) });
    assetMap[id] = { file: name, mime };
  }
  d.assets = {};
  // 字型（只帶上傳過且有用到的）
  const fonts = [];
  if (IDB.db) {
    const used = new Set(docFonts());
    for (const f of await IDB.all('fonts')) if (used.has(f.family)) {
      const name = `fonts/${safeName(f.family)}.font`;
      files.push({ name, data: dataURLtoBytes(f.data) });
      fonts.push({ family: f.family, file: name, mime: f.data.slice(5, f.data.indexOf(';')) });
    }
  }
  files.unshift({ name: 'doc.json', data: te.encode(JSON.stringify({ app: 'qinghui', v: 2, doc: d, assets: assetMap, fonts })) });
  files.unshift({ name: 'mimetype', data: te.encode('application/x-qinghui'), store: true });
  return makeZip(files, 'application/x-qinghui');
}

async function parseProject(buf) {
  const bytes = new Uint8Array(buf);
  if (bytes[0] === 0x50 && bytes[1] === 0x4B) {
    const zip = await readZip(bytes);
    const main = zip.get('doc.json');
    if (!main) throw new Error('不是有效的專案檔');
    const o = JSON.parse(td.decode(main));
    const doc = o.doc;
    doc.assets = {};
    for (const [id, a] of Object.entries(o.assets || {})) {
      if (typeof a === 'string') { doc.assets[id] = a; continue; }
      const data = zip.get(a.file); if (!data) continue;
      doc.assets[id] = `data:${a.mime};base64,${bytesToBase64(data)}`;
    }
    const fonts = (o.fonts || []).map(f => { const data = zip.get(f.file); return data ? { family: f.family, data: `data:${f.mime || 'font/ttf'};base64,${bytesToBase64(data)}` } : null; }).filter(Boolean);
    return { doc, fonts };
  }
  // 舊版 .qinghui.json
  const o = JSON.parse(td.decode(bytes));
  const doc = o.doc || o;
  return { doc, fonts: o.fonts || [] };
}

async function installFonts(fonts) {
  for (const ft of fonts) {
    try {
      if (document.fonts.check(`16px "${ft.family}"`) && FONTS.some(f => f.family === ft.family)) continue;
      const ff = new FontFace(ft.family, dataURLtoBytes(ft.data).buffer); await ff.load(); document.fonts.add(ff);
      if (IDB.db) await IDB.put('fonts', { id: ft.family, family: ft.family, data: ft.data });
      addFontFamilies([ft.family], 'upload');
    } catch (e) { console.warn('font', ft.family, e); }
  }
  clearMeasure();
}

async function importProjectFile(file, handle = null) {
  try {
    const { doc, fonts } = await parseProject(await file.arrayBuffer());
    if (!doc || !doc.pages) throw new Error('不是有效的專案檔');
    await installFonts(fonts);
    if (S.dirty) await saveDesign();
    if (!doc.name) doc.name = file.name.replace(/\.qinghui(\.json)?$|\.json$/i, '');
    loadDoc(doc, uid(), handle);
    await saveDesign();
    toast('已開啟：' + doc.name);
  } catch (err) { console.error(err); toast('無法開啟：' + err.message); }
}

async function openProjectFile() {
  if (!('showOpenFilePicker' in window)) { $('#file-proj').click(); return; }
  try {
    const [handle] = await showOpenFilePicker({ types: [{ description: '輕繪專案', accept: { 'application/x-qinghui': ['.qinghui'], 'application/json': ['.json'] } }] });
    const file = await handle.getFile();
    await importProjectFile(file, /\.qinghui$/i.test(file.name) ? handle : null);
  } catch (err) { if (err.name !== 'AbortError') { console.error(err); toast('無法開啟：' + err.message); } }
}

async function writeHandle(handle, blob) {
  if (handle.queryPermission && (await handle.queryPermission({ mode: 'readwrite' })) !== 'granted') {
    if ((await handle.requestPermission({ mode: 'readwrite' })) !== 'granted') throw new Error('沒有寫入權限');
  }
  const w = await handle.createWritable();
  await w.write(blob); await w.close();
}

async function saveProjectAs() {
  if (S.editingText) finishTextEdit();
  if (!FS_OK) { await exportProject(); return; }
  try {
    const handle = await showSaveFilePicker({ suggestedName: safeName(S.doc.name) + '.qinghui', types: PROJ_TYPES });
    await writeHandle(handle, await buildProjectBlob());
    S.fileHandle = handle;
    setSaveState('已儲存 · ' + handle.name);
    toast('已儲存到 ' + handle.name);
  } catch (err) { if (err.name !== 'AbortError') { console.error(err); toast('儲存失敗：' + err.message); } }
}

let writing = false, writeAgain = false;
async function writeFileNow() {
  if (!S.fileHandle) return;
  if (writing) { writeAgain = true; return; }
  writing = true;
  const handle = S.fileHandle;
  try { await writeHandle(handle, await buildProjectBlob()); setSaveState('已儲存 · ' + handle.name); }
  catch (err) { console.error(err); setSaveState('檔案未同步'); toast('無法寫入 ' + handle.name + '：' + err.message + '（作品仍保存在瀏覽器中）', 4000); }
  writing = false;
  if (writeAgain) { writeAgain = false; writeFileNow(); }
}
const writeFileSoon = debounce(writeFileNow, 2500);

async function saveNow() {
  if (S.editingText) finishTextEdit();
  saveSoon.flush && saveSoon.flush();
  await saveDesign();
  if (S.fileHandle) { writeFileSoon.flush ? writeFileSoon.flush() : writeFileNow(); toast('已儲存到 ' + S.fileHandle.name); }
  else toast('已自動儲存在這台電腦的瀏覽器中。要存成檔案請用「另存專案檔」（Ctrl+Shift+S）', 3500);
}

async function exportProject() {
  download(await buildProjectBlob(), `${safeName(S.doc.name)}.qinghui`);
  toast('已下載專案檔');
}
