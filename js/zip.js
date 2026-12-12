/* CleanCAD — tạo file ZIP không nén (store), không cần thư viện.
   Thời gian trong ZIP đặt về 2000-01-01 00:00:00 để không lộ thời điểm xuất. Giới hạn 4 GB (không dùng ZIP64). */
(function (CC) {
  'use strict';
  const U = CC.util;
  const DOS_DATE = ((2000 - 1980) << 9) | (1 << 5) | 1; // 2000-01-01
  const DOS_TIME = 0;
  const LIMIT = 0xffffffff;

  function header(size) { const b = new Uint8Array(size); return { b, v: new DataView(b.buffer) }; }

  // onProgress(i, n, name, fileFrac, overallFrac)
  async function build(entries, onProgress) {
    const total = entries.reduce((a, e) => a + e.blob.size, 0);
    const overhead = entries.reduce((a, e) => a + 30 + 46 + 2 * new TextEncoder().encode(e.name).length, 22);
    if (total + overhead >= LIMIT || entries.length >= 0xffff) throw new U.CCError('err.zipTooBig');

    const parts = [], central = [];
    let offset = 0, done = 0;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const name = new TextEncoder().encode(e.name);
      const size = e.blob.size;
      let crc = 0;
      for (let off = 0; off < size; off += U.CHUNK) {
        const chunk = await U.readBytes(e.blob, off, Math.min(size, off + U.CHUNK));
        crc = U.crc32Update(crc, chunk);
        done += chunk.length;
        onProgress(i + 1, entries.length, e.name, (off + chunk.length) / size, total ? done / total : 1);
        await U.yieldUI();
      }
      if (size === 0) onProgress(i + 1, entries.length, e.name, 1, total ? done / total : 1);

      const L = header(30 + name.length);
      L.v.setUint32(0, 0x04034b50, true);
      L.v.setUint16(4, 20, true);
      L.v.setUint16(6, 0x0800, true); // tên file UTF-8
      L.v.setUint16(8, 0, true);
      L.v.setUint16(10, DOS_TIME, true);
      L.v.setUint16(12, DOS_DATE, true);
      L.v.setUint32(14, crc, true);
      L.v.setUint32(18, size, true);
      L.v.setUint32(22, size, true);
      L.v.setUint16(26, name.length, true);
      L.v.setUint16(28, 0, true);
      L.b.set(name, 30);

      const C = header(46 + name.length);
      C.v.setUint32(0, 0x02014b50, true);
      C.v.setUint16(4, 20, true);
      C.v.setUint16(6, 20, true);
      C.v.setUint16(8, 0x0800, true);
      C.v.setUint16(10, 0, true);
      C.v.setUint16(12, DOS_TIME, true);
      C.v.setUint16(14, DOS_DATE, true);
      C.v.setUint32(16, crc, true);
      C.v.setUint32(20, size, true);
      C.v.setUint32(24, size, true);
      C.v.setUint16(28, name.length, true);
      C.v.setUint32(42, offset, true);
      C.b.set(name, 46);

      parts.push(L.b, e.blob);
      central.push(C.b);
      offset += L.b.length + size;
    }
    const cdSize = central.reduce((a, c) => a + c.length, 0);
    const E = header(22);
    E.v.setUint32(0, 0x06054b50, true);
    E.v.setUint16(8, entries.length, true);
    E.v.setUint16(10, entries.length, true);
    E.v.setUint32(12, cdSize, true);
    E.v.setUint32(16, offset, true);
    return new Blob([...parts, ...central, E.b], { type: 'application/zip' });
  }

  CC.zip = { build };
})(globalThis.CC = globalThis.CC || {});
