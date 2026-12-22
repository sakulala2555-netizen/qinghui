'use strict';
/* ---------- 編碼器：色彩量化、PNG-8、GIF、PDF、PPTX ---------- */

/* ---------- 色彩量化（中位切割，含透明度） ---------- */
function quantize(data, maxColors = 256, alphaMode = 'full') {
  const n = data.length / 4;
  const step = Math.max(1, Math.floor(n / 120000));
  const px = [];
  let hasTransparent = false;
  for (let i = 0; i < n; i += step) {
    const a = data[i * 4 + 3];
    if (alphaMode === 'binary' && a < 128) { hasTransparent = true; continue; }
    if (alphaMode === 'full' && a === 0) { hasTransparent = true; continue; }
    px.push([data[i * 4], data[i * 4 + 1], data[i * 4 + 2], alphaMode === 'binary' ? 255 : a]);
  }
  const reserve = hasTransparent ? 1 : 0;
  const target = Math.max(2, maxColors - reserve);
  let boxes = [px.length ? px : [[0, 0, 0, 255]]];
  const range = b => { const mn = [255, 255, 255, 255], mx = [0, 0, 0, 0]; for (const p of b) for (let k = 0; k < 4; k++) { if (p[k] < mn[k]) mn[k] = p[k]; if (p[k] > mx[k]) mx[k] = p[k]; } return mx.map((v, k) => v - mn[k]); };
  while (boxes.length < target) {
    let bi = -1, best = 0, bk = 0;
    boxes.forEach((b, i) => { if (b.length < 2) return; const r = range(b); const k = r.indexOf(Math.max(...r)); const score = r[k] * Math.sqrt(b.length); if (score > best) { best = score; bi = i; bk = k; } });
    if (bi < 0) break;
    const b = boxes[bi].sort((p, q) => p[bk] - q[bk]);
    const mid = b.length >> 1;
    boxes.splice(bi, 1, b.slice(0, mid), b.slice(mid));
  }
  const pal = boxes.map(b => { const s = [0, 0, 0, 0]; for (const p of b) for (let k = 0; k < 4; k++) s[k] += p[k]; return s.map(v => Math.round(v / b.length)); });
  if (hasTransparent) pal.unshift([0, 0, 0, 0]);
  // 對應每個像素
  const idx = new Uint8Array(n), cache = new Map();
  for (let i = 0; i < n; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2], a = data[i * 4 + 3];
    if (hasTransparent && (alphaMode === 'binary' ? a < 128 : a === 0)) { idx[i] = 0; continue; }
    const aa = alphaMode === 'binary' ? 255 : a;
    const key = (r >> 2) << 18 | (g >> 2) << 12 | (b >> 2) << 6 | (aa >> 2);
    let c = cache.get(key);
    if (c === undefined) {
      let bd = Infinity; c = 0;
      for (let j = reserve; j < pal.length; j++) { const p = pal[j]; const d = (p[0] - r) ** 2 * 2 + (p[1] - g) ** 2 * 3 + (p[2] - b) ** 2 + (p[3] - aa) ** 2 * 2; if (d < bd) { bd = d; c = j; } }
      cache.set(key, c);
    }
    idx[i] = c;
  }
  return { pal, idx, transparent: hasTransparent ? 0 : -1 };
}

/* ---------- PNG-8 ---------- */
function pngChunk(type, data) {
  const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  const tb = te.encode(type); out.set(tb, 4); out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
async function encodePNG8(imgData, colors = 256) {
  const { width: W, height: H, data } = imgData;
  const q = quantize(data, colors, 'full');
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W); dv.setUint32(4, H); ihdr[8] = 8; ihdr[9] = 3;
  const plte = new Uint8Array(q.pal.length * 3); q.pal.forEach((p, i) => { plte[i * 3] = p[0]; plte[i * 3 + 1] = p[1]; plte[i * 3 + 2] = p[2]; });
  const anyA = q.pal.some(p => p[3] < 255);
  const raw = new Uint8Array((W + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (W + 1)] = 0; raw.set(q.idx.subarray(y * W, y * W + W), y * (W + 1) + 1); }
  const idat = await zlibDeflate(raw);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', ihdr), pngChunk('PLTE', plte)];
  if (anyA) parts.push(pngChunk('tRNS', new Uint8Array(q.pal.map(p => p[3]))));
  parts.push(pngChunk('IDAT', idat), pngChunk('IEND', new Uint8Array(0)));
  return new Blob(parts, { type: 'image/png' });
}

/* ---------- GIF（可多頁輪播） ---------- */
function gifLzw(indices, minCode) {
  const out = []; let cur = 0, shift = 0;
  const clear = 1 << minCode, eoi = clear + 1;
  let next = eoi + 1, size = minCode + 1, table = new Map();
  const emit = c => { cur |= c << shift; shift += size; while (shift >= 8) { out.push(cur & 255); cur >>>= 8; shift -= 8; } };
  emit(clear);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i], key = prefix << 8 | k;
    const c = table.get(key);
    if (c === undefined) {
      emit(prefix);
      if (next === 4096) { emit(clear); next = eoi + 1; size = minCode + 1; table = new Map(); }
      else { if (next >= (1 << size)) size++; table.set(key, next++); }
      prefix = k;
    } else prefix = c;
  }
  emit(prefix); emit(eoi);
  if (shift > 0) out.push(cur & 255);
  return out;
}
/** frames: [{ imageData, delay(ms) }] */
function encodeGIF(frames, W, H, loop = true) {
  const bytes = [];
  const w16 = v => bytes.push(v & 255, (v >> 8) & 255);
  bytes.push(...te.encode('GIF89a')); w16(W); w16(H);
  bytes.push(0x70, 0, 0);       // 無全域色盤
  if (loop && frames.length > 1) bytes.push(0x21, 0xFF, 11, ...te.encode('NETSCAPE2.0'), 3, 1, 0, 0, 0);
  for (const f of frames) {
    const q = quantize(f.imageData.data, 256, 'binary');
    let bits = 1; while ((1 << bits) < q.pal.length) bits++;
    const palSize = 1 << bits;
    bytes.push(0x21, 0xF9, 4, (q.transparent >= 0 ? 1 : 0) | (2 << 2)); w16(Math.round((f.delay || 0) / 10)); bytes.push(Math.max(0, q.transparent), 0);
    bytes.push(0x2C); w16(0); w16(0); w16(W); w16(H); bytes.push(0x80 | (bits - 1));
    for (let i = 0; i < palSize; i++) { const p = q.pal[i] || [0, 0, 0]; bytes.push(p[0], p[1], p[2]); }
    const minCode = Math.max(2, bits);
    bytes.push(minCode);
    const data = gifLzw(q.idx, minCode);
    for (let i = 0; i < data.length; i += 255) { const chunk = data.slice(i, i + 255); bytes.push(chunk.length, ...chunk); }
    bytes.push(0);
  }
  bytes.push(0x3B);
  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}

/* ---------- PDF ---------- */
const PDF_PAD = new Uint8Array([0x28, 0xBF, 0x4E, 0x5E, 0x4E, 0x75, 0x8A, 0x41, 0x64, 0x00, 0x4E, 0x56, 0xFF, 0xFA, 0x01, 0x08, 0x2E, 0x2E, 0x00, 0xB6, 0xD0, 0x68, 0x3E, 0x80, 0x2F, 0x0C, 0xA9, 0xFE, 0x64, 0x53, 0x69, 0x7A]);
const hexOf = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
class PdfWriter {
  constructor(password) {
    this.objs = [null];
    this.id = new Uint8Array(16); crypto.getRandomValues(this.id);
    if (password) this.setupEncryption(password);
  }
  alloc() { this.objs.push(null); return this.objs.length - 1; }
  set(n, dict, stream) { this.objs[n] = { dict, stream: stream ? toBytes(stream) : null }; return n; }
  add(dict, stream) { return this.set(this.alloc(), dict, stream); }
  padPw(pw) { const b = te.encode(pw).slice(0, 32), out = new Uint8Array(32); out.set(b); out.set(PDF_PAD.subarray(0, 32 - b.length), b.length); return out; }
  setupEncryption(pw) {
    const P = -1028;      // 允許列印與複製
    const user = this.padPw(pw), owner = this.padPw(pw + '\u0001owner');
    let ok = md5(owner); for (let i = 0; i < 50; i++) ok = md5(ok);
    let O = rc4(ok, user); for (let i = 1; i <= 19; i++) O = rc4(ok.map(b => b ^ i), O);
    const pb = new Uint8Array(4); new DataView(pb.buffer).setInt32(0, P, true);
    let key = md5(concatBytes([user, O, pb, this.id])); for (let i = 0; i < 50; i++) key = md5(key.subarray(0, 16));
    key = key.subarray(0, 16);
    let U = rc4(key, md5(concatBytes([PDF_PAD, this.id]))); for (let i = 1; i <= 19; i++) U = rc4(key.map(b => b ^ i), U);
    const U32 = new Uint8Array(32); U32.set(U);
    this.key = key;
    this.encId = this.add(`<< /Filter /Standard /V 2 /R 3 /Length 128 /P ${P} /O <${hexOf(O)}> /U <${hexOf(U32)}> >>`);
  }
  objKey(n) { return md5(concatBytes([this.key, new Uint8Array([n & 255, (n >> 8) & 255, (n >> 16) & 255, 0, 0])])).subarray(0, 16); }
  /** 字串（物件編號 n 內），自動加密；回傳 <hex> */
  str(n, s) {
    const u = new Uint8Array(2 + s.length * 2); u[0] = 0xFE; u[1] = 0xFF;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); u[2 + i * 2] = c >> 8; u[3 + i * 2] = c & 255; }
    return '<' + hexOf(this.key ? rc4(this.objKey(n), u) : u) + '>';
  }
  build(rootId, infoId) {
    const parts = [te.encode('%PDF-1.6\n%\xE2\xE3\xCF\xD3\n')];
    let off = parts[0].length;
    const xref = [];
    for (let n = 1; n < this.objs.length; n++) {
      const o = this.objs[n];
      xref[n] = off;
      let stream = o.stream;
      if (stream && this.key && n !== this.encId) stream = rc4(this.objKey(n), stream);
      let dict = o.dict;
      if (stream) dict = dict.replace(/>>\s*$/, ` /Length ${stream.length} >>`);
      const head = te.encode(`${n} 0 obj\n${dict}\n${stream ? 'stream\n' : ''}`);
      const tail = te.encode(`${stream ? '\nendstream' : ''}\nendobj\n`);
      parts.push(head); off += head.length;
      if (stream) { parts.push(stream); off += stream.length; }
      parts.push(tail); off += tail.length;
    }
    let x = `xref\n0 ${this.objs.length}\n0000000000 65535 f \n`;
    for (let n = 1; n < this.objs.length; n++) x += String(xref[n]).padStart(10, '0') + ' 00000 n \n';
    x += `trailer\n<< /Size ${this.objs.length} /Root ${rootId} 0 R${infoId ? ` /Info ${infoId} 0 R` : ''} /ID [<${hexOf(this.id)}><${hexOf(this.id)}>]${this.encId ? ` /Encrypt ${this.encId} 0 R` : ''} >>\nstartxref\n${off}\n%%EOF\n`;
    parts.push(te.encode(x));
    return new Blob(parts, { type: 'application/pdf' });
  }
}
/** 不嵌入字型的隱形文字層字型（可選取、搜尋文字） */
function pdfTextFont(pdf) {
  const ranges = [];
  for (let hi = 0; hi < 256; hi++) { if (hi >= 0xD8 && hi <= 0xDF) continue; const h2 = hi.toString(16).padStart(2, '0'); ranges.push(`<${h2}00> <${h2}ff> <${h2}00>`); }
  let cmap = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n';
  for (let i = 0; i < ranges.length; i += 100) { const chunk = ranges.slice(i, i + 100); cmap += `${chunk.length} beginbfrange\n${chunk.join('\n')}\nendbfrange\n`; }
  cmap += 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n';
  const tu = pdf.add('<< >>', cmap);
  const desc = pdf.add('<< /Type /FontDescriptor /FontName /QinghuiText /Flags 4 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 880 /Descent -120 /CapHeight 700 /StemV 80 >>');
  const cid = pdf.add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /QinghuiText /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${desc} 0 R /DW 1000 /CIDToGIDMap /Identity >>`);
  return pdf.add(`<< /Type /Font /Subtype /Type0 /BaseFont /QinghuiText /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${tu} 0 R >>`);
}
function pdfHexText(s) { let o = ''; for (let i = 0; i < s.length; i++) o += s.charCodeAt(i).toString(16).padStart(4, '0'); return '<' + o + '>'; }

/* ---------- PPTX ---------- */
const xmlEsc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const EMU = 9525;
const PPTX_THEME = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Qinghui"><a:themeElements><a:clrScheme name="Qinghui"><a:dk1><a:srgbClr val="000000"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F2937"/></a:dk2><a:lt2><a:srgbClr val="F3F4F6"/></a:lt2><a:accent1><a:srgbClr val="8B5CF6"/></a:accent1><a:accent2><a:srgbClr val="06B6D4"/></a:accent2><a:accent3><a:srgbClr val="F59E0B"/></a:accent3><a:accent4><a:srgbClr val="10B981"/></a:accent4><a:accent5><a:srgbClr val="EF4444"/></a:accent5><a:accent6><a:srgbClr val="3B82F6"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fontScheme name="Qinghui"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface="Microsoft JhengHei"/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface="Microsoft JhengHei"/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Qinghui"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;
const P_NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const EMPTY_TREE = '<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr></p:spTree></p:cSld>';
/**
 * slides: [{ bg: 'RRGGBB'|null, items: [{ kind:'pic', bytes, ext, x,y,w,h,rot } | { kind:'text', xml, x,y,w,h,rot }] }]
 */
async function buildPPTX(slides, W, H) {
  const files = [];
  const add = (name, data) => files.push({ name, data });
  let media = 0;
  const ct = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>',
    '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>',
    '<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>',
    '<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>',
    '<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>'];
  slides.forEach((_, i) => ct.push(`<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`));
  ct.push('</Types>');
  add('[Content_Types].xml', ct.join(''));
  add('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>');
  const cx = Math.round(W * EMU), cy = Math.round(H * EMU);
  add('ppt/presentation.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation ${P_NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${cx}" cy="${cy}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`);
  add('ppt/_rels/presentation.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>${slides.map((_, i) => `<Relationship Id="rId${i + 3}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`).join('')}</Relationships>`);
  add('ppt/slideMasters/slideMaster1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldMaster ${P_NS}>${EMPTY_TREE}<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`);
  add('ppt/slideMasters/_rels/slideMaster1.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>');
  add('ppt/slideLayouts/slideLayout1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldLayout ${P_NS} type="blank" preserve="1">${EMPTY_TREE.replace('<p:cSld>', '<p:cSld name="Blank">')}<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`);
  add('ppt/slideLayouts/_rels/slideLayout1.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>');
  add('ppt/theme/theme1.xml', PPTX_THEME);
  slides.forEach((sl, si) => {
    const rels = ['<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>'];
    let shapes = '', sid = 2;
    const xfrm = it => `<a:xfrm${it.rot ? ` rot="${Math.round(it.rot * 60000)}"` : ''}><a:off x="${Math.round(it.x * EMU)}" y="${Math.round(it.y * EMU)}"/><a:ext cx="${Math.max(1, Math.round(it.w * EMU))}" cy="${Math.max(1, Math.round(it.h * EMU))}"/></a:xfrm>`;
    for (const it of sl.items) {
      const id = sid++;
      if (it.kind === 'pic') {
        media++;
        const name = `image${media}.${it.ext}`;
        add('ppt/media/' + name, it.bytes);
        const rid = 'rId' + (rels.length + 1);
        rels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${name}"/>`);
        shapes += `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${xmlEsc(it.name || 'Picture ' + id)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${xfrm(it)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
      } else {
        shapes += `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${xmlEsc(it.name || 'Text ' + id)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm(it)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>${it.xml}</p:sp>`;
      }
    }
    const bg = sl.bg ? `<p:bg><p:bgPr><a:solidFill><a:srgbClr val="${sl.bg}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>` : '';
    add(`ppt/slides/slide${si + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld ${P_NS}><p:cSld>${bg}<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`);
    add(`ppt/slides/_rels/slide${si + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
  });
  return makeZip(files, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
}
/** 文字元素 → PPTX txBody */
function pptxTextBody(e) {
  const algn = { left: 'l', center: 'ctr', right: 'r', justify: 'just' }[e.align] || 'l';
  const anchor = { top: 't', middle: 'ctr', bottom: 'b' }[e.valign] || 't';
  const sz = Math.round(e.fontSize * 0.75 * 100);
  const spc = Math.round((e.letterSpacing || 0) / 1000 * e.fontSize * 0.75 * 100);
  const paras = [[]];
  for (const r of e.runs) {
    const parts = applyCase(r.t, e.textCase).split('\n');
    parts.forEach((t, i) => { if (i > 0) paras.push([]); if (t) paras[paras.length - 1].push({ ...r, t }); });
  }
  const rpr = r => {
    const st = { ...e, ...styleOf(r) };
    const col = toHex(paintCssSimple(st.color)).slice(1).toUpperCase();
    return `<a:rPr lang="zh-TW" sz="${sz}"${st.fontWeight >= 600 ? ' b="1"' : ''}${st.italic ? ' i="1"' : ''}${st.underline ? ' u="sng"' : ''}${st.strike ? ' strike="sngStrike"' : ''}${spc ? ` spc="${spc}"` : ''} dirty="0"><a:solidFill><a:srgbClr val="${col}"/></a:solidFill><a:latin typeface="${xmlEsc(e.fontFamily)}"/><a:ea typeface="${xmlEsc(e.fontFamily)}"/></a:rPr>`;
  };
  const bullet = e.list === 'bullet' ? '<a:buFont typeface="Arial"/><a:buChar char="•"/>' : e.list === 'number' ? '<a:buFont typeface="+mj-lt"/><a:buAutoNum type="arabicPeriod"/>' : '<a:buNone/>';
  const ind = e.list ? ` marL="${Math.round(e.fontSize * 1.3 * EMU)}" indent="-${Math.round(e.fontSize * 1.3 * EMU)}"` : '';
  const ps = paras.map(runs => `<a:p><a:pPr algn="${algn}"${ind}><a:lnSpc><a:spcPct val="${Math.round(e.lineHeight * 100000 / 1.2)}"/></a:lnSpc>${bullet}</a:pPr>${runs.map(r => `<a:r>${rpr(r)}<a:t>${xmlEsc(r.t)}</a:t></a:r>`).join('')}<a:endParaRPr lang="zh-TW" sz="${sz}" dirty="0"/></a:p>`).join('');
  return `<p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${anchor}"${e.vertical ? ' vert="eaVert"' : ''}><a:noAutofit/></a:bodyPr><a:lstStyle/>${ps}</p:txBody>`;
}
