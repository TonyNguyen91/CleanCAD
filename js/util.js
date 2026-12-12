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
