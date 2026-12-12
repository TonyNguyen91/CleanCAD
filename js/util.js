/* CleanCAD — tiện ích dùng chung (đọc byte, ghép edit, CRC32) */
(function (CC) {
  'use strict';

  const U = {};
  U.CHUNK = 8 * 1024 * 1024; // 8 MB mỗi lần đọc

  class CCError extends Error {
    constructor(key, params) { super(key); this.key = key; this.params = params || {}; }
  }
  U.CCError = CCError;

  U.readBytes = async function (blob, start, end) {
    try {
      return new Uint8Array(await blob.slice(start, end).arrayBuffer());
    } catch (e) {
      if (e && (e.name === 'NotReadableError' || e.name === 'NotFoundError')) throw new CCError('err.read', { msg: e.message });
      if (e instanceof RangeError) throw new CCError('err.memory');
      throw e;
    }
  };

  // byte -> chuỗi latin1 (mỗi ký tự = 1 byte, giữ nguyên vị trí)
  U.latin1 = function (bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return s;
  };

  U.latin1Bytes = function (str) {
    const b = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) b[i] = str.charCodeAt(i) & 255;
    return b;
  };

  // hiển thị: nếu chuỗi latin1 thực chất là UTF-8 hợp lệ thì giải mã UTF-8 (tên tiếng Việt)
  U.display = function (latinStr) {
    if (!/[\x80-\xff]/.test(latinStr)) return latinStr;
    try { return new TextDecoder('utf-8', { fatal: true }).decode(U.latin1Bytes(latinStr)); } catch (e) { return latinStr; }
  };

  // nhường luồng cho giao diện vẽ lại thanh tiến trình
  U.yieldUI = function () { return new Promise((r) => setTimeout(r, 0)); };

  // Ghép file mới: phần không đổi lấy thẳng từ file gốc bằng slice (không copy)
  U.applyEdits = function (blob, edits) {
    const list = edits.slice().sort((a, b) => a.start - b.start);
    const parts = [];
    let pos = 0;
    for (const e of list) {
      if (e.start < pos) throw new Error('Overlapping edits');
      if (e.start > pos) parts.push(blob.slice(pos, e.start));
      if (e.data && e.data.length) parts.push(e.data);
      pos = e.end;
    }
    if (pos < blob.size) parts.push(blob.slice(pos));
    return new Blob(parts, { type: 'application/octet-stream' });
  };

  U.edit = function (start, end, str) { return { start, end, data: U.latin1Bytes(str || '') }; };

  U.formatSize = function (n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
    return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  };

  U.formatTime = function (ms) {
    const s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  U.ext = function (name) {
    const i = name.lastIndexOf('.');
    return i < 0 ? '' : name.slice(i + 1).toLowerCase();
  };

  /* Quét file theo dòng (STL ASCII, OBJ). Chỉ dòng mà want(c0,c1,c2,c3) — 4 ký tự đầu sau khoảng trắng —
     trả về true mới được giải mã và gửi cho onLine(text, lineStart, contentEnd, lineEnd). */
  U.scanLines = async function (file, want, onLine, onProgress) {
    const size = file.size;
    const CAP = 64 * 1024;
    let p0 = 0, p1 = 0, p2 = 0, p3 = 0, pn = 0;
    let lineStart = 0, carry = null, overflow = false;
    const emit = async (buf, off, contentEnd, lineEnd) => {
      let bytes;
      if (overflow) bytes = await U.readBytes(file, lineStart, contentEnd);
      else if (carry) {
        const tail = buf ? buf.subarray(0, Math.max(0, contentEnd - off)) : new Uint8Array(0);
        bytes = new Uint8Array(carry.length + tail.length); bytes.set(carry); bytes.set(tail, carry.length);
        bytes = bytes.subarray(0, contentEnd - lineStart);
      } else bytes = buf.subarray(lineStart - off, contentEnd - off);
      onLine(U.latin1(bytes), lineStart, contentEnd, lineEnd);
    };
    for (let off = 0; off < size; off += U.CHUNK) {
      const buf = await U.readBytes(file, off, Math.min(size, off + U.CHUNK));
      const n = buf.length;
      for (let i = 0; i < n; i++) {
        const c = buf[i];
        if (c === 10) {
          if (pn > 0 && want(p0, p1, p2, p3)) {
            const abs = off + i;
            const before = i > 0 ? buf[i - 1] : (carry && carry.length ? carry[carry.length - 1] : 0);
            await emit(buf, off, abs > lineStart && before === 13 ? abs - 1 : abs, abs + 1);
          }
          pn = 0; p0 = p1 = p2 = p3 = 0; carry = null; overflow = false; lineStart = off + i + 1;
          continue;
        }
        if (pn < 4) {
          if (pn === 0) { if (c === 32 || c === 9 || c === 13) continue; p0 = c; }
          else if (pn === 1) p1 = c; else if (pn === 2) p2 = c; else p3 = c;
          pn++;
        }
      }
      // dòng đang dở sang chunk sau: giữ lại phần đã đọc
      if (lineStart < off + n) {
        const part = buf.subarray(Math.max(0, lineStart - off));
        if (overflow || (carry ? carry.length : 0) + part.length > CAP) { overflow = true; carry = null; }
        else if (carry) { const m = new Uint8Array(carry.length + part.length); m.set(carry); m.set(part, carry.length); carry = m; }
        else carry = part.slice();
      }
      if (onProgress) onProgress(Math.min(1, (off + n) / size));
      await U.yieldUI();
    }
    if (lineStart < size && pn > 0 && want(p0, p1, p2, p3)) {
      let end = size;
      if (carry && carry.length && carry[carry.length - 1] === 13) end--;
      await emit(null, size, end, size);
    }
  };

  // CRC32 cho ZIP
  const CRC_TABLE = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  U.crc32Update = function (crc, bytes) {
    let c = crc ^ 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  CC.util = U;
})(globalThis.CC = globalThis.CC || {});
