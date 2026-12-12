/* CleanCAD — IGES (ASCII, bản ghi 80 cột)
   Chỉ sửa Start section (S), Global section (G) ở đầu file và số dòng G trong Terminate (T) ở cuối file. */
(function (CC) {
  'use strict';
  const U = CC.util;

  const DATE = '15H20000101.000000';
  const BLANK = '1H '; // chuỗi bắt buộc: dùng 1 dấu cách để file vẫn hợp lệ
  // chỉ số tham số Global (bắt đầu từ 0) -> loại trường
  const STR_PARAMS = [[2, 'productId'], [3, 'filename'], [4, 'nativeSystem'], [5, 'preprocessor'], [11, 'receivingId'], [20, 'author'], [21, 'org']];
  const DATE_PARAMS = [[17, 'timestamp'], [24, 'modDate']];

  // Tách bản ghi: hỗ trợ cả có xuống dòng và dạng 80 ký tự liền nhau
  function detectLayout(text) {
    const nl = text.indexOf('\n');
    if (nl >= 0 && nl <= 200) return { mode: 'nl', eol: text[nl - 1] === '\r' ? '\r\n' : '\n' };
    if (text.length >= 80) return { mode: 'fixed', eol: '' };
    return null;
  }

  function splitRecords(text, layout, isWhole) {
    const recs = [];
    if (layout.mode === 'fixed') {
      for (let p = 0; p + 80 <= text.length; p += 80) recs.push(mkRec(text.substr(p, 80), p, p + 80));
      return recs;
    }
    let p = 0;
    while (p < text.length) {
      const nl = text.indexOf('\n', p);
      if (nl < 0) { if (isWhole && text.slice(p).trim()) recs.push(mkRec(text.slice(p), p, text.length)); break; }
      let line = text.slice(p, nl);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      if (line.trim()) recs.push(mkRec(line, p, nl + 1));
      p = nl + 1;
    }
    return recs;
  }

  function mkRec(line, start, end) {
    const L = line.length;
    if (L < 8) return { start, end, sec: '?', content: line };
    return { start, end, sec: line[L - 8], content: line.slice(0, L - 8).padEnd(72, ' ').slice(0, 72) };
  }

  // Phân tích Global section (có Hollerith nH...)
  function parseGlobal(g) {
    let p = 0, pd = ',', rd = ';';
    const params = [];
    const ws = () => { while (p < g.length && g[p] === ' ') p++; };
    // tham số 1: dấu phân cách tham số
    ws();
    if (g[p] === ',') { params.push({ raw: '' }); p++; }
    else if (/^1H/.test(g.substr(p, 2))) { pd = g[p + 2]; params.push({ raw: g.substr(p, 3) }); p += 3; ws(); p++; }
    else throw new U.CCError('err.notIges');
    // tham số 2: dấu kết thúc bản ghi
    ws();
    if (g[p] === pd) { params.push({ raw: '' }); p++; }
    else if (/^1H/.test(g.substr(p, 2))) { rd = g[p + 2]; params.push({ raw: g.substr(p, 3) }); p += 3; ws(); if (g[p] === rd) return { params, pd, rd }; p++; }
    else throw new U.CCError('err.notIges');
    while (p < g.length) {
      const start = p;
      const m = /^\s*(\d+)H/.exec(g.substr(p, 16));
      let val, isStr = false;
      if (m) {
        const n = parseInt(m[1], 10);
        const hs = p + m[0].length;
        val = g.substr(hs, n);
        p = hs + n;
        isStr = true;
      } else {
        while (p < g.length && g[p] !== pd && g[p] !== rd) p++;
      }
      const raw = g.slice(start, p).trim();
      ws();
      params.push({ raw, val, isStr });
      if (g[p] === rd || p >= g.length) break;
      if (g[p] === pd) { p++; continue; }
      throw new U.CCError('err.notIges');
    }
    return { params, pd, rd };
  }

  async function scan(file, onProgress) {
    const size = file.size;
    let len = Math.min(size, 1 << 20), text, layout, recs;
    for (;;) {
      text = U.latin1(await U.readBytes(file, 0, len));
      layout = layout || detectLayout(text);
      if (!layout) throw new U.CCError('err.notIges');
      recs = splitRecords(text, layout, len === size);
      if (recs.some((r) => r.sec === 'D') || len === size) break;
      len = Math.min(size, len * 4);
    }
    if (onProgress) onProgress(0.4);
    if (!recs.length) throw new U.CCError('err.notIges');
    if (recs[0].sec === 'C' || recs[0].sec === 'B' || /^[\x00-\x08]/.test(text)) throw new U.CCError('err.igesCompressed');
    if (recs[0].sec !== 'S') throw new U.CCError('err.notIges');

    let i = 0;
    const S = [], G = [];
    while (i < recs.length && recs[i].sec === 'S') S.push(recs[i++]);
    while (i < recs.length && recs[i].sec === 'G') G.push(recs[i++]);
    if (!G.length || i >= recs.length || recs[i].sec !== 'D') throw new U.CCError('err.notIges');
    const dStart = recs[i].start;

    const fields = [];
    // Start section
    const sText = S.map((r) => r.content.trimEnd()).join(' ').replace(/\s+/g, ' ').trim();
    if (sText) fields.push({ k: 'startSection', v: U.display(sText) });

    // Global section
    const gText = G.map((r) => r.content).join('');
    const { params, pd, rd } = parseGlobal(gText);
    for (const [idx, k] of STR_PARAMS) {
      const p = params[idx];
      if (p && p.isStr && p.val.trim() !== '') { fields.push({ k, v: U.display(p.val.trim()) }); p.raw = BLANK; }
    }
    for (const [idx, k] of DATE_PARAMS) {
      const p = params[idx];
      if (p && p.isStr && !/^(20000101|000101)\.000000$/.test(p.val.trim())) { fields.push({ k, v: p.val.trim(), to: '20000101.000000' }); p.raw = DATE; }
    }
    if (!fields.length) { if (onProgress) onProgress(1); return { fields, edits: [] }; }

    // Viết lại S + G
    const lines = S.map((r, n) => ' '.repeat(72) + 'S' + String(n + 1).padStart(7, '0'));
    const newG = params.map((p) => p.raw).join(pd) + rd;
    let gCount = 0;
    for (let p = 0; p < newG.length; p += 72) lines.push(newG.substr(p, 72).padEnd(72, ' ') + 'G' + String(++gCount).padStart(7, '0'));
    const eol = layout.eol;
    const head = lines.join(eol) + eol;
    const edits = [U.edit(recs[0].start, dStart, head)];

    // Cập nhật số dòng G trong bản ghi T (cuối file)
    if (gCount !== G.length) {
      const tailStart = Math.max(dStart, size - 4096);
      const tail = U.latin1(await U.readBytes(file, tailStart, size));
      let tRec = null;
      if (layout.mode === 'fixed') {
        const base = tailStart + ((80 - ((tailStart - recs[0].start) % 80)) % 80);
        for (let p = base - tailStart; p + 80 <= tail.length; p += 80) { const r = mkRec(tail.substr(p, 80), tailStart + p, tailStart + p + 80); if (r.sec === 'T') tRec = r; }
      } else {
        splitRecords(tail, layout, true).forEach((r) => { if (r.sec === 'T') tRec = { ...r, start: r.start + tailStart }; });
      }
      if (!tRec || !/^S\d{7}G\d{7}/.test(tRec.content)) throw new U.CCError('err.notIges');
      edits.push(U.edit(tRec.start + 8, tRec.start + 16, 'G' + String(gCount).padStart(7, '0')));
    }
    if (onProgress) onProgress(1);
    return { fields, edits };
  }

  CC.formats.register('iges', { scan, _test: { parseGlobal } });
})(globalThis.CC = globalThis.CC || {});
