/* CleanCAD — Wavefront OBJ
   - Dòng chú thích # : xoá hẳn
   - o <tên>, g <tên> : đổi thành object_N / group_N (cùng tên cũ -> cùng tên mới)
   - mtllib : chỉ hiển thị, giữ nguyên (cần để liên kết vật liệu) */
(function (CC) {
  'use strict';
  const U = CC.util;
  const HASH = 35, O = 111, G = 103, M = 109, T = 116, SP = 32, TAB = 9;

  async function scan(file, onProgress) {
    const head = await U.readBytes(file, 0, Math.min(file.size, 4096));
    if (head.some((b) => b === 0)) throw new U.CCError('err.notObj');

    const fields = [], edits = [];
    const objMap = new Map(), grpMap = new Map();
    await U.scanLines(file,
      (c0, c1) => c0 === HASH || ((c0 === O || c0 === G) && (c1 === SP || c1 === TAB)) || (c0 === M && c1 === T),
      (text, start, contentEnd, lineEnd) => {
        const line = text.replace(/^\s+/, '');
        if (line[0] === '#') {
          const v = line.slice(1).trim();
          if (v) fields.push({ k: 'comment', v: U.display(v) });
          edits.push(U.edit(start, lineEnd, ''));
          return;
        }
        const m = /^(o|g|mtllib)\s+(.*)$/.exec(line);
        if (!m) return;
        const name = m[2].trim();
        if (!name) return;
        if (m[1] === 'mtllib') { fields.push({ k: 'mtllib', v: U.display(name), keep: true }); return; }
        if (/^(object|group)_\d+$/.test(name)) return; // đã là tên trung tính
        const map = m[1] === 'o' ? objMap : grpMap;
        let nn = map.get(name);
        if (!nn) {
          nn = (m[1] === 'o' ? 'object_' : 'group_') + (map.size + 1);
          map.set(name, nn);
          fields.push({ k: m[1] === 'o' ? 'objectName' : 'groupName', v: U.display(name), to: nn });
        }
        edits.push(U.edit(start, contentEnd, m[1] + ' ' + nn));
      }, onProgress);
    return { fields, edits };
  }

  CC.formats.register('obj', { scan });
})(globalThis.CC = globalThis.CC || {});
