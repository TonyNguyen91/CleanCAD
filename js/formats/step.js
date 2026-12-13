/* CleanCAD — STEP (ISO 10303-21)
   Quét toàn file theo từng chunk bằng máy trạng thái (chuỗi '...', chú thích / * * /, câu lệnh kết thúc bằng ;).
   Chỉ ghi lại vị trí các câu lệnh cần làm sạch, sau đó đọc lại riêng các câu lệnh đó để viết lại. */
(function (CC) {
  'use strict';
  const U = CC.util;

  const DATE = '2000-01-01T00:00:00';
  const TARGETS = new Set([
    'FILE_NAME', 'FILE_DESCRIPTION',
    'PERSON', 'ORGANIZATION', 'ADDRESS', 'PERSONAL_ADDRESS', 'ORGANIZATIONAL_ADDRESS',
    'CALENDAR_DATE', 'ORDINAL_DATE', 'LOCAL_TIME', 'COORDINATED_UNIVERSAL_TIME_OFFSET'
  ]);
  const STRING_ENTITY = { PERSON: 'person', ORGANIZATION: 'organization', ADDRESS: 'address', PERSONAL_ADDRESS: 'address', ORGANIZATIONAL_ADDRESS: 'address' };

  // ---- Phân tích một câu lệnh STEP thành cây tham số ----
  function stripComments(s) {
    let out = '', i = 0, inStr = false;
    while (i < s.length) {
      const c = s[i];
      if (inStr) { out += c; if (c === "'") inStr = false; i++; continue; }
      if (c === "'") { inStr = true; out += c; i++; continue; }
      if (c === '/' && s[i + 1] === '*') { const j = s.indexOf('*/', i + 2); i = j < 0 ? s.length : j + 2; continue; }
      out += c; i++;
    }
    return out;
  }

  function parseList(s, p) {
    const items = [];
    for (;;) {
      while (p < s.length && /\s/.test(s[p])) p++;
      if (p >= s.length) throw new Error('unterminated');
      const ch = s[p];
      if (ch === ')') return { items, p: p + 1 };
      if (ch === ',') { p++; continue; }
      if (ch === "'") {
        let j = p + 1;
        for (;;) {
          if (j >= s.length) throw new Error('unterminated string');
          if (s[j] === "'") { if (s[j + 1] === "'") { j += 2; continue; } break; }
          j++;
        }
        items.push({ t: 's', raw: s.slice(p, j + 1), v: s.slice(p + 1, j).replace(/''/g, "'") });
        p = j + 1;
      } else if (ch === '(') {
        const r = parseList(s, p + 1);
        items.push({ t: 'l', items: r.items });
        p = r.p;
      } else {
        let j = p, depth = 0;
        while (j < s.length && !(depth === 0 && (s[j] === ',' || s[j] === ')'))) {
          if (s[j] === '(') depth++;
          else if (s[j] === ')') depth--;
          j++;
        }
        items.push({ t: 'r', raw: s.slice(p, j).trim() });
        p = j;
      }
    }
  }

  function parseEntity(text) {
    const s = stripComments(text);
    const m = /^\s*((?:#\d+\s*=\s*)?)([A-Za-z_][A-Za-z0-9_]*)\s*\(/.exec(s);
    if (!m) return null;
    const r = parseList(s, m[0].length);
    return { prefix: m[1].trim(), kw: m[2].toUpperCase(), args: r.items }; // giữ nguyên kiểu viết '#1=' / '#1 = ' (dấu vân tay)
  }

  function ser(it) {
    if (it.t === 's') return it.raw;
    if (it.t === 'l') return '(' + it.items.map(ser).join(',') + ')';
    return it.raw;
  }
  function blank(it) {
    if (it.t === 's') return { t: 's', raw: "''", v: '' };
    if (it.t === 'l') return { t: 'l', items: it.items.map(blank) };
    return it;
  }
  function strings(it) {
    if (!it) return [];
    if (it.t === 's') return [it.v];
    if (it.t === 'l') return it.items.flatMap(strings);
    return [];
  }

  // Giải mã ký tự đặc biệt STEP để hiển thị (\X2\..\X0\, \X\hh, \S\c)
  function decode(v) {
    const s = v
      .replace(/\\X2\\([0-9A-Fa-f]+)\\X0\\/g, (m, h) => { let r = ''; for (let i = 0; i + 4 <= h.length; i += 4) r += String.fromCharCode(parseInt(h.substr(i, 4), 16)); return r; })
      .replace(/\\X4\\([0-9A-Fa-f]+)\\X0\\/g, (m, h) => { let r = ''; for (let i = 0; i + 8 <= h.length; i += 8) r += String.fromCodePoint(parseInt(h.substr(i, 8), 16)); return r; })
      .replace(/\\X\\([0-9A-Fa-f]{2})/g, (m, h) => String.fromCharCode(parseInt(h, 16)))
      .replace(/\\S\\(.)/g, (m, c) => String.fromCharCode(c.charCodeAt(0) + 128))
      .replace(/\\\\/g, '\\');
    return U.display(s);
  }
  const joinVals = (arr) => arr.map(decode).filter((x) => x.trim() !== '').join(' · ');

  // ---- Viết lại từng loại câu lệnh; trả về { text, fields } hoặc null nếu không cần sửa ----
  function rewrite(ent) {
    const a = ent.args, fields = [];
    const add = (k, v, to) => { if (v && v.trim() !== '') fields.push({ k, v, to }); };
    switch (ent.kw) {
      case 'FILE_NAME': {
        add('filename', joinVals(strings(a[0])));
        const ts = strings(a[1]).join('');
        if (ts && ts !== DATE) add('timestamp', ts, DATE);
        add('author', joinVals(strings(a[2])));
        add('org', joinVals(strings(a[3])));
        add('preprocessor', joinVals(strings(a[4])));
        add('software', joinVals(strings(a[5])));
        add('authorization', joinVals(strings(a[6])));
        if (!fields.length) return null;
        return { fields, text: "FILE_NAME('','" + DATE + "',(''),(''),'','','');" };
      }
      case 'FILE_DESCRIPTION': {
        add('description', joinVals(strings(a[0])));
        if (!fields.length) return null;
        return { fields, text: "FILE_DESCRIPTION((''),'" + (a[1] ? ser(a[1]).replace(/^'|'$/g, '') : '2;1') + "');" };
      }
      case 'CALENDAR_DATE': case 'ORDINAL_DATE': {
        const nums = a.map((x) => x.raw);
        const target = ent.kw === 'CALENDAR_DATE' ? ['2000', '1', '1'] : ['2000', '1'];
        if (nums.slice(0, target.length).every((x, i) => Number(x) === Number(target[i]))) return null;
        const v = ent.kw === 'CALENDAR_DATE' ? nums[0] + '-' + String(nums[2]).padStart(2, '0') + '-' + String(nums[1]).padStart(2, '0') : nums.join('/');
        add('date', v, '2000-01-01');
        return { fields, text: ent.prefix + ent.kw + '(' + target.join(',') + ');' };
      }
      case 'LOCAL_TIME': {
        const raw = a.map(ser);
        const nums = raw.slice(0, 3);
        if (nums.every((x) => x === '$' || Number(x) === 0)) return null;
        add('time', nums.filter((x) => x !== '$').map((x) => String(Math.floor(Number(x))).padStart(2, '0')).join(':'), '00:00:00');
        const out = raw.slice();
        out[0] = '0';
        if (out.length > 1 && out[1] !== '$') out[1] = '0';
        if (out.length > 2 && out[2] !== '$') out[2] = '0.';
        return { fields, text: ent.prefix + ent.kw + '(' + out.join(',') + ');' };
      }
      case 'COORDINATED_UNIVERSAL_TIME_OFFSET': {
        const raw = a.map(ser);
        if (Number(raw[0]) === 0 && (raw[1] === '$' || Number(raw[1]) === 0) && /EXACT/i.test(raw[2] || '')) return null;
        const sign = /BEHIND/i.test(raw[2] || '') ? '-' : '+';
        add('timezone', 'UTC' + sign + raw[0] + (raw[1] && raw[1] !== '$' ? ':' + String(raw[1]).padStart(2, '0') : ''), 'UTC+0');
        return { fields, text: ent.prefix + ent.kw + '(0,$,.EXACT.);' };
      }
      default: {
        const k = STRING_ENTITY[ent.kw];
        if (!k) return null;
        add(k, joinVals(a.flatMap(strings)));
        if (!fields.length) return null;
        return { fields, text: ent.prefix + ent.kw + '(' + a.map(blank).map(ser).join(',') + ');' };
      }
    }
  }

  async function scan(file, onProgress) {
    const size = file.size;
    const first = U.latin1(await U.readBytes(file, 0, Math.min(size, 512))).replace(/^\xEF\xBB\xBF/, '');
    if (!/^\s*ISO-10303-21\s*;/i.test(first)) throw new U.CCError('err.notStep');

    const hits = [], comments = [];
    let state = 0; // 0 thường, 1 trong chuỗi, 2 trong chú thích
    let prev = 0, stmtStart = -1, head = '', headDone = false, target = null;
    let cStart = -1, cText = '';

    for (let off = 0; off < size; off += U.CHUNK) {
      const buf = await U.readBytes(file, off, Math.min(size, off + U.CHUNK));
      const n = buf.length;
      for (let i = 0; i < n; i++) {
        const c = buf[i];
        if (state === 1) { if (c === 39) state = 0; continue; } // '' tự xử lý bằng bật/tắt
        if (state === 2) {
          if (c === 47 && prev === 42) { state = 0; comments.push({ start: cStart, end: off + i + 1, text: cText.slice(0, -1) }); prev = 0; continue; }
          if (cText.length < 400) cText += String.fromCharCode(c);
          prev = c;
          continue;
        }
        if (c === 42 && prev === 47) { // bắt đầu /*
          state = 2; cStart = off + i - 1; cText = ''; prev = 0;
          if (!headDone && head.endsWith('/')) head = head.slice(0, -1);
          if (stmtStart === cStart) stmtStart = -1;
          continue;
        }
        prev = c;
        if (c === 32 || c === 9 || c === 10 || c === 13) continue;
        if (stmtStart < 0) stmtStart = off + i;
        if (c === 39) { state = 1; headDone = true; continue; }
        if (c === 59) { // ;
          if (target) hits.push({ start: stmtStart, end: off + i + 1 });
          stmtStart = -1; head = ''; headDone = false; target = null;
          continue;
        }
        if (!headDone) {
          if (c === 40) {
            headDone = true;
            const kw = head.replace(/^#\d+=/, '').toUpperCase();
            if (TARGETS.has(kw)) target = kw;
          } else if (head.length < 64) head += String.fromCharCode(c);
          else headDone = true;
        }
      }
      if (onProgress) onProgress(Math.min(1, (off + n) / size) * 0.97);
      await U.yieldUI();
    }

    const fields = [], edits = [];
    for (const h of hits) {
      const text = U.latin1(await U.readBytes(file, h.start, h.end));
      let ent;
      try { ent = parseEntity(text); } catch (e) { ent = null; }
      if (!ent) continue;
      const r = rewrite(ent);
      if (!r) continue;
      if (/^(PERSON|ORGANIZATION|.*ADDRESS|CALENDAR_DATE|ORDINAL_DATE|LOCAL_TIME|COORDINATED_UNIVERSAL_TIME_OFFSET)$/.test(ent.kw) && ent.prefix) r.fields.forEach((f) => { f.sub = ent.prefix.replace(/\s*=\s*$/, ''); });
      fields.push(...r.fields);
      edits.push(U.edit(h.start, h.end, r.text));
    }
    for (const c of comments) {
      if (edits.some((e) => c.start < e.end && c.end > e.start)) continue; // nằm trong câu lệnh đã viết lại
      const txt = U.display(c.text).trim();
      if (txt) fields.push({ k: 'comment', v: txt });
      edits.push(U.edit(c.start, c.end, ''));
    }
    if (onProgress) onProgress(1);
    return { fields, edits };
  }

  CC.formats.register('step', { scan, _test: { parseEntity, rewrite } });
})(globalThis.CC = globalThis.CC || {});
