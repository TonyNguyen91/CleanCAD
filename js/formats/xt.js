/* CleanCAD — Parasolid X_T (text). Chỉ sửa phần header **PART1; ở đầu file. */
(function (CC) {
  'use strict';
  const U = CC.util;

  const KEYS = {
    MC: 'machine', MC_MODEL: 'machine', MC_ID: 'machine',
    OS: 'os', OS_RELEASE: 'os',
    FRU: 'software', APPL: 'software',
    SITE: 'site', USER: 'user', KEY: 'partKey', FILE: 'path', DATE: 'timestamp'
  };

  function newDate(old) {
    if (/^\d{4}-\d{2}-\d{2}/.test(old)) return '2000-01-01';
    return 'Sat Jan 01 00:00:00 2000';
  }

  async function scan(file, onProgress) {
    const size = file.size;
    const head = U.latin1(await U.readBytes(file, 0, Math.min(size, 512 * 1024)));
    const i1 = head.indexOf('**PART1;');
    const i2 = head.indexOf('**PART2;', i1);
    const iEnd = head.indexOf('**END_OF_HEADER', i2);
    if (!head.startsWith('**') || i1 < 0 || i2 < 0 || iEnd < 0) throw new U.CCError('err.notXt');
    if (onProgress) onProgress(0.5);

    const eol = head.slice(0, 400).includes('\r\n') ? '\r\n' : '\n';
    const region = head.slice(i1, i2);
    const width = Math.max(40, ...region.split(/\r?\n/).map((l) => l.length));
    const joined = region.slice(8).replace(/\r?\n/g, '');
    const parts = joined.split(';');
    if (parts.length && parts[parts.length - 1].trim() === '') parts.pop();

    const fields = [];
    const out = parts.map((p) => {
      const k = p.indexOf('=');
      if (k < 0) return p;
      const key = p.slice(0, k), val = p.slice(k + 1);
      const type = KEYS[key.trim().toUpperCase()];
      if (!type || val.trim() === '') return p;
      if (type === 'timestamp') {
        const nd = newDate(val.trim());
        if (val.trim() === nd) return p;
        fields.push({ k: type, sub: key, v: val.trim(), to: nd });
        return key + '=' + nd;
      }
      fields.push({ k: type, sub: key, v: U.display(val.trim()) });
      return key + '=';
    });
    if (!fields.length) { if (onProgress) onProgress(1); return { fields, edits: [] }; }

    const s = '**PART1;' + out.join(';') + ';';
    const lines = [];
    for (let p = 0; p < s.length; p += width) lines.push(s.substr(p, width));
    if (onProgress) onProgress(1);
    return { fields, edits: [U.edit(i1, i2, lines.join(eol) + eol)] };
  }

  CC.formats.register('xt', { scan });
})(globalThis.CC = globalThis.CC || {});
