/* CleanCAD — STL (ASCII và nhị phân, tự nhận theo nội dung) */
(function (CC) {
  'use strict';
  const U = CC.util;

  function printable(bytes) {
    let s = '';
    for (const b of bytes) s += b >= 32 && b < 127 ? String.fromCharCode(b) : ' ';
    return s.replace(/\s+/g, ' ').trim();
  }

  async function scanBinary(file, h) {
    const header = h.subarray(0, 80);
    const fields = [];
    const txt = printable(header);
    if (txt) fields.push({ k: 'stlHeader', v: txt });
    const dirty = header.some((b) => b !== 0);
    return { fields, edits: dirty ? [{ start: 0, end: 80, data: new Uint8Array(80) }] : [], info: 'Binary' };
  }

  async function scanAscii(file, onProgress) {
    const fields = [], edits = [];
    const s = 115, e = 101; // 's', 'e'
    await U.scanLines(file,
      (c0, c1, c2, c3) => c0 === s || (c0 === e && c3 === s), // solid / endsolid
      (text, start, contentEnd) => {
        const m = /^(\s*)(endsolid|solid)(.*)$/i.exec(text);
        if (!m) return;
        const name = m[3].trim();
        if (!name) return;
        if (m[2].toLowerCase() === 'solid') fields.push({ k: 'solidName', v: U.display(name) });
        edits.push(U.edit(start, contentEnd, m[1] + m[2]));
      }, onProgress);
    return { fields, edits, info: 'ASCII' };
  }

  async function scan(file, onProgress) {
    const size = file.size;
    if (size < 15) throw new U.CCError('err.notStl');
    const h = await U.readBytes(file, 0, Math.min(size, 1024));
    const count = size >= 84 ? new DataView(h.buffer, h.byteOffset, h.byteLength).getUint32(80, true) : -1;
    if (size >= 84 && 84 + 50 * count === size) return scanBinary(file, h);
    const start = U.latin1(h);
    if (/^\s*solid/i.test(start) && /facet|endsolid/i.test(start)) return scanAscii(file, onProgress);
    if (size >= 84 && count > 0 && 84 + 50 * count <= size) return scanBinary(file, h);
    throw new U.CCError('err.notStl');
  }

  CC.formats.register('stl', { scan });
})(globalThis.CC = globalThis.CC || {});
