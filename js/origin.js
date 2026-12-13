/* CleanCAD — Phân tích nguồn gốc: file được xuất từ phần mềm CAD nào?
   1) Chuỗi ghi rõ tên phần mềm (sẽ bị xoá khi làm sạch) → chắc chắn
   2) Dấu vân tay định dạng (CleanCAD không sửa): cách viết số, đánh ID, tham số, loại entity…
      App tự học: file nào ghi rõ phần mềm thì dấu vân tay được ghi nhớ trên máy;
      file không ghi rõ được so với dữ liệu đã học. */
(function (CC) {
  'use strict';
  const U = CC.util;
  const SAMPLE = 2 * 1024 * 1024;
  const STORE = 'cleancad.origin';
  const MAX_ITEMS = 400;

  // ---------- 1. Chuỗi ghi rõ tên phần mềm (cụ thể trước, chung sau) ----------
  const KNOWN = [
    ['CATIA V5', /CATIA\s*(?:V5|Version\s*5)/i],
    ['CATIA 3DEXPERIENCE', /3DEXPERIENCE|CATIA\s*V6/i],
    ['CATIA', /CATIA/i],
    ['SolidWorks', /SOLIDWORKS|SwSTEP/i],
    ['Siemens NX', /Siemens\s*NX|Unigraphics|\bNX\s?\d{1,4}\b|\bNX\b(?=[\s_-]*(?:STEP|IGES|translator))/i],
    ['Solid Edge', /Solid\s*Edge/i],
    ['Onshape', /Onshape/i],
    ['Creo / Pro-E', /\bCreo\b|Pro\/?ENGINEER|Pro\/E\b/i],
    ['Autodesk Fusion', /Fusion\s*360|Autodesk\s*Fusion/i],
    ['Autodesk Inventor', /\bInventor\b/i],
    ['Autodesk 3ds Max', /3ds\s*Max|3dsMax/i],
    ['Autodesk Maya', /\bMaya\b/i],
    ['Autodesk', /Autodesk/i],
    ['FreeCAD', /FreeCAD/i],
    ['Open CASCADE', /Open\s*CASCADE|OpenCASCADE|\bOCCT\b/i],
    ['Rhino', /Rhinoceros|\bRhino\b|openNURBS/i],
    ['SketchUp', /SketchUp/i],
    ['Blender', /Blender/i],
    ['Shapr3D', /Shapr3D/i],
    ['SpaceClaim', /SpaceClaim/i],
    ['ZBrush', /ZBrush/i],
    ['Meshmixer', /Meshmixer/i],
    ['Materialise', /Materialise|\bMagics\b/i],
    ['PrusaSlicer', /PrusaSlicer|Slic3r/i],
    ['Cura', /\bCura\b/i],
    ['KeyShot', /KeyShot/i]
  ];
  const HINTS = [
    ['ST-Developer (STEP Tools)', /ST-DEVELOPER/i],
    ['ACIS', /\bACIS\b|\bSpatial\b/i],
    ['Parasolid', /Parasolid/i]
  ];

  function explicitIn(text) {
    const found = [], seen = new Set();
    for (const [name, re] of KNOWN) {
      const m = re.exec(text);
      if (!m) continue;
      // bỏ tên chung nếu đã có tên cụ thể cùng hãng (CATIA V5 → bỏ CATIA)
      if ([...seen].some((s) => s.startsWith(name) || (name === 'Autodesk' && s.startsWith('Autodesk')))) continue;
      seen.add(name);
      const a = Math.max(0, m.index - 30), b = Math.min(text.length, m.index + m[0].length + 30);
      found.push({ name, evidence: U.display(text.slice(a, b).replace(/\s+/g, ' ').trim()) });
    }
    const hints = HINTS.filter(([, re]) => re.test(text)).map(([n]) => n);
    return { found, hints };
  }

  // ---------- 2. Dấu vân tay ----------
  const bucket = (x) => (x < 0.05 ? 'none' : x > 0.95 ? 'all' : 'mixed');
  function mode(arr) {
    const c = new Map();
    let best = null, bn = 0;
    for (const a of arr) { const n = (c.get(a) || 0) + 1; c.set(a, n); if (n > bn) { bn = n; best = a; } }
    return best;
  }
  function eolOf(t) { const i = t.indexOf('\n'); return i < 0 ? 'none' : t[i - 1] === '\r' ? 'CRLF' : 'LF'; }

  // Kiểu viết số: có số mũ không, E hay e, mấy chữ số mũ, có dấu +, có kiểu "1." không, mấy chữ số thập phân
  function numStyle(nums, prefix) {
    const f = {};
    if (nums.length < 5) return f;
    const exp = nums.filter((s) => /[EeDd]/.test(s));
    f[prefix + 'Exp'] = bucket(exp.length / nums.length);
    if (exp.length) {
      f[prefix + 'ExpChar'] = mode(exp.map((s) => s.match(/[EeDd]/)[0]));
      f[prefix + 'ExpDigits'] = String(mode(exp.map((s) => s.replace(/^.*[EeDd][-+]?/, '').length)));
      f[prefix + 'ExpPlus'] = bucket(exp.filter((s) => /[EeDd]\+/.test(s)).length / exp.length);
    }
    f[prefix + 'TrailDot'] = bucket(nums.filter((s) => /\.(?:$|[EeDd])/.test(s)).length / nums.length);
    f[prefix + 'LeadDot'] = bucket(nums.filter((s) => /^[-+]?\./.test(s)).length / nums.length);
    const plain = nums.filter((s) => !/[EeDd]/.test(s));
    if (plain.length) {
      const d = mode(plain.map((s) => (s.split('.')[1] || '').length));
      f[prefix + 'Frac'] = d >= 12 ? '12+' : String(d);
    }
    return f;
  }
  const NUM_RE = /(?<![#\w.])[-+]?\d*\.\d*(?:[EeDd][-+]?\d+)?/g;
  const numsIn = (t, max) => (t.match(NUM_RE) || []).filter((s) => /\d/.test(s)).slice(0, max || 5000);

  const STEP_ENTS = ['ADVANCED_BREP_SHAPE_REPRESENTATION', 'MANIFOLD_SOLID_BREP', 'SHELL_BASED_SURFACE_MODEL', 'STYLED_ITEM',
    'OVER_RIDING_STYLED_ITEM', 'PRESENTATION_LAYER_ASSIGNMENT', 'DRAUGHTING_PRE_DEFINED_COLOUR', 'COLOUR_RGB',
    'MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION', 'PROPERTY_DEFINITION', 'PRODUCT_RELATED_PRODUCT_CATEGORY',
    'APPLICATION_PROTOCOL_DEFINITION', 'SHAPE_DEFINITION_REPRESENTATION', 'ITEM_DEFINED_TRANSFORMATION', 'GEOMETRIC_CURVE_SET'];

  async function featuresStep(file) {
    const t = U.latin1(await U.readBytes(file, 0, Math.min(file.size, SAMPLE)));
    const di = t.search(/\bDATA\s*;/);
    const header = (di < 0 ? t : t.slice(0, di)).replace(/\/\*[\s\S]*?\*\//g, ''), data = di < 0 ? '' : t.slice(di + 5);
    const f = { eol: eolOf(t) };
    let m;
    if ((m = /FILE_SCHEMA\s*\(\s*\(\s*'([A-Za-z0-9_]+)/i.exec(header))) f.schema = m[1].toUpperCase();
    if ((m = /FILE_DESCRIPTION\s*\([\s\S]*?,\s*'([^']*)'\s*\)\s*;/i.exec(header))) f.impl = m[1];
    const ids = [];
    const idRe = /#(\d+)(\s*)=/g;
    while (ids.length < 400 && (m = idRe.exec(data))) ids.push([+m[1], m[2].length > 0]);
    if (ids.length) {
      f.idStart = String(Math.min(ids[0][0], 1000));
      let seq = 0;
      for (let i = 1; i < ids.length; i++) if (ids[i][0] === ids[i - 1][0] + 1) seq++;
      f.idSeq = ids.length > 1 ? bucket(seq / (ids.length - 1)) : 'none';
      f.idSpace = bucket(ids.filter((x) => x[1]).length / ids.length);
    }
    const chunk = data.slice(0, 300000);
    const lines = chunk.split('\n').filter((l) => l.trim());
    const nEnt = (chunk.match(/#\d+\s*=/g) || []).length;
    if (nEnt) f.layout = lines.length / nEnt < 1.2 ? 'one-line' : 'wrapped';
    if (lines.length) f.indent = bucket(lines.filter((l) => /^[ \t]/.test(l)).length / lines.length);
    f.caseEnt = /#\d+\s*=\s*[a-z]/.test(chunk) ? 'lower' : 'upper';
    Object.assign(f, numStyle(numsIn(chunk.replace(/'(?:[^']|'')*'/g, "''")), 'num'));
    if ((m = /UNCERTAINTY_MEASURE_WITH_UNIT\s*\(\s*(?:LENGTH_MEASURE\s*\(\s*)?([-+0-9.EeDd]+)/i.exec(data))) f.accuracy = String(parseFloat(m[1]));
    if ((m = /PRODUCT_DEFINITION\s*\(\s*'([^']{0,24})'\s*,\s*'([^']{0,24})'/i.exec(data))) {
      if (/^[A-Za-z _]*$/.test(m[1])) f.pdefId = m[1].toLowerCase();
      if (/^[A-Za-z _]*$/.test(m[2])) f.pdefDesc = m[2].toLowerCase();
    }
    if ((m = /PRODUCT_CONTEXT\s*\(\s*'[^']*'\s*,\s*#\d+\s*,\s*'([^']{0,24})'/i.exec(data))) f.pctx = m[1].toLowerCase();
    if ((m = /APPLICATION_PROTOCOL_DEFINITION\s*\([^;]*?,\s*(\d{4})\s*,/i.exec(data))) f.apdYear = m[1];
    for (const e of STEP_ENTS) f['ent_' + e] = new RegExp('[=(\\s]' + e + '\\s*\\(').test(data) ? '1' : '0';
    return { f, text: header };
  }

  async function featuresIges(file) {
    const t = U.latin1(await U.readBytes(file, 0, Math.min(file.size, SAMPLE)));
    const f = { eol: eolOf(t) };
    let lines;
    const nl = t.indexOf('\n');
    if (nl >= 0 && nl <= 200) { lines = t.split('\n').map((l) => l.replace(/\r$/, '')); f.layout = 'lines'; }
    else { lines = []; for (let p = 0; p + 80 <= t.length; p += 80) lines.push(t.substr(p, 80)); f.layout = 'fixed80'; }
    const rec = lines.filter((l) => l.length >= 8).map((l) => ({ sec: l[l.length - 8], c: l.slice(0, l.length - 8) }));
    const S = rec.filter((r) => r.sec === 'S'), G = rec.filter((r) => r.sec === 'G');
    const D = rec.filter((r) => r.sec === 'D'), P = rec.filter((r) => r.sec === 'P');
    f.sLines = S.length <= 1 ? '1' : S.length <= 3 ? '2-3' : '4+';
    f.width = String(mode(lines.slice(0, 50).filter(Boolean).map((l) => l.length)));
    let text = S.map((r) => r.c).join(' ');
    try {
      const g = G.map((r) => r.c.padEnd(72).slice(0, 72)).join('');
      text += ' ' + g;
      const { params } = CC.formats.get('iges')._test.parseGlobal(g);
      [[6, 'intBits'], [7, 'sExp'], [8, 'sSig'], [9, 'dExp'], [10, 'dSig'], [12, 'scale'], [13, 'units'], [15, 'lineW'],
        [16, 'lineWMax'], [18, 'resolution'], [19, 'maxCoord'], [22, 'version'], [23, 'drafting']]
        .forEach(([i, k]) => { if (params[i] && params[i].raw !== undefined) f['g_' + k] = params[i].raw.trim(); });
      if (params[25] && params[25].isStr) f.g_ap = params[25].val.trim();
    } catch (e) { /* Global lỗi: bỏ qua */ }
    const types = new Set();
    for (let i = 0; i < D.length && i < 8000; i += 2) { const ty = parseInt(D[i].c.slice(0, 8), 10); if (ty) types.add(ty); }
    [...types].forEach((ty) => { f['ent_' + ty] = '1'; });
    Object.assign(f, numStyle(numsIn(P.slice(0, 3000).map((r) => r.c.slice(0, 64)).join(',')), 'num'));
    return { f, text };
  }

  async function featuresXt(file) {
    const t = U.latin1(await U.readBytes(file, 0, Math.min(file.size, SAMPLE)));
    const f = { eol: eolOf(t) };
    const iEnd = t.indexOf('**END_OF_HEADER');
    const header = iEnd < 0 ? t.slice(0, 4000) : t.slice(0, iEnd);
    const p1 = /\*\*PART1;([\s\S]*?)\*\*PART2;/.exec(header);
    let kernel = '';
    if (p1) {
      const kv = p1[1].replace(/\r?\n/g, '').split(';').filter(Boolean).map((x) => x.split('=')[0]);
      f.keys = kv.join(',');
      f.width = String(Math.max(...header.split(/\r?\n/).map((l) => l.length)));
    }
    let m;
    if ((m = /SCH=([^;\s]+)/.exec(header))) { f.sch = m[1]; kernel = m[1]; }
    if ((m = /USFLD_SIZE=(\d+)/.exec(header))) f.usfld = m[1];
    const body = iEnd < 0 ? '' : t.slice(iEnd, iEnd + 300000);
    if ((m = /modeller version\s+(\d+)/i.exec(body))) { f.modeller = m[1]; kernel = 'v' + m[1] + (kernel ? ' · ' + kernel : ''); }
    if ((m = /^T(\d+)/m.exec(body))) f.tLen = m[1];
    Object.assign(f, numStyle(numsIn(body), 'num'));
    return { f, text: header, kernel };
  }

  async function featuresStl(file) {
    const h = await U.readBytes(file, 0, Math.min(file.size, 84));
    const size = file.size;
    const count = size >= 84 ? new DataView(h.buffer, h.byteOffset).getUint32(80, true) : -1;
    const binary = size >= 84 && 84 + 50 * count <= size && !(/^\s*solid/i.test(U.latin1(h)) && 84 + 50 * count !== size);
    const f = { kind: binary ? 'binary' : 'ascii' };
    if (binary) {
      const n = Math.min(count, 5000);
      const b = await U.readBytes(file, 84, 84 + n * 50);
      const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
      let zero = 0, attr = 0, unit = 0;
      for (let i = 0; i < n; i++) {
        const o = i * 50;
        const x = dv.getFloat32(o, true), y = dv.getFloat32(o + 4, true), z = dv.getFloat32(o + 8, true);
        if (x === 0 && y === 0 && z === 0) zero++;
        else if (Math.abs(x * x + y * y + z * z - 1) < 1e-5) unit++;
        if (dv.getUint16(o + 48, true) !== 0) attr++;
      }
      if (n) {
        f.normalsZero = bucket(zero / n);
        f.normalsUnit = bucket(unit / n);
        f.attr = bucket(attr / n);
      }
      return { f, text: U.latin1(h.subarray(0, 80)) };
    }
    const t = U.latin1(await U.readBytes(file, 0, Math.min(size, 300000)));
    f.eol = eolOf(t);
    const lines = t.split('\n').slice(1, 4000);
    const ind = (kw) => { const l = lines.find((x) => new RegExp('^\\s*' + kw, 'i').test(x)); return l ? JSON.stringify(l.match(/^\s*/)[0]) : 'none'; };
    f.indFacet = ind('facet');
    f.indLoop = ind('outer');
    f.indVertex = ind('vertex');
    f.caseKw = /^\s*FACET/m.test(t) ? 'upper' : 'lower';
    const normals = lines.filter((l) => /^\s*facet\s+normal/i.test(l)).map((l) => l.trim().split(/\s+/).slice(2).map(Number));
    if (normals.length) f.normalsZero = bucket(normals.filter((v) => v.every((x) => x === 0)).length / normals.length);
    Object.assign(f, numStyle(numsIn(lines.join('\n')), 'num'));
    return { f, text: t.split('\n')[0] };
  }

  async function featuresObj(file) {
    const t = U.latin1(await U.readBytes(file, 0, Math.min(file.size, SAMPLE)));
    const f = { eol: eolOf(t) };
    const lines = t.split('\n');
    const has = (re) => (lines.some((l) => re.test(l)) ? '1' : '0');
    f.vn = has(/^vn\s/); f.vt = has(/^vt\s/); f.s = has(/^s\s/); f.usemtl = has(/^usemtl\s/);
    f.o = has(/^o\s/); f.g = has(/^g\s/); f.vColor = has(/^v(\s+\S+){6}\s*$/);
    const faces = lines.filter((l) => /^f\s/.test(l)).slice(0, 2000);
    if (faces.length) {
      f.faceFmt = mode(faces.map((l) => { const tok = l.trim().split(/\s+/)[1] || ''; return tok.replace(/-?\d+/g, 'n'); }));
      f.faceNeg = has(/^f\s+-\d/);
      f.faceSize = String(mode(faces.map((l) => l.trim().split(/\s+/).length - 1)));
    }
    f.blank = bucket(lines.filter((l) => !l.trim()).length / Math.max(1, lines.length));
    const vlines = lines.filter((l) => /^v\s/.test(l)).slice(0, 2000);
    Object.assign(f, numStyle(numsIn(vlines.join('\n')), 'num'));
    const comments = lines.filter((l) => /^\s*#/.test(l)).slice(0, 200).join('\n');
    return { f, text: comments };
  }

  const EXTRACT = { step: featuresStep, iges: featuresIges, xt: featuresXt, stl: featuresStl, obj: featuresObj };

  // ---------- 3. Dữ liệu học (lưu trên máy) ----------
  let memDB = null;
  function loadDB() {
    if (memDB) return memDB;
    try { memDB = JSON.parse(localStorage.getItem(STORE)); } catch (e) { memDB = null; }
    if (!memDB || !Array.isArray(memDB.items)) memDB = { v: 1, items: [] };
    return memDB;
  }
  function saveDB() { try { localStorage.setItem(STORE, JSON.stringify(memDB)); } catch (e) { /* đầy / không có bộ nhớ */ } }

  function learn(fmt, name, features, sig, src) {
    if (!name || !features) return;
    const db = loadDB();
    const old = db.items.find((x) => x.s === sig && x.f === fmt);
    if (old) {
      if (old.src === 'manual' && src === 'auto') return; // gán tay ưu tiên hơn
      Object.assign(old, { n: name, x: features, src, t: Date.now() });
    } else {
      db.items.push({ f: fmt, n: name, x: features, s: sig, src, t: Date.now() });
      if (db.items.length > MAX_ITEMS) {
        const i = db.items.findIndex((x) => x.src === 'auto');
        db.items.splice(i < 0 ? 0 : i, 1);
      }
    }
    saveDB();
  }

  function weight(k) {
    if (k.startsWith('ent_')) return 0.5;
    if (/^(num|idSpace|layout|indent|accuracy|schema|sch|modeller|keys|g_intBits|g_sExp|g_sSig|g_dExp|g_dSig|g_resolution|g_maxCoord|ind|faceFmt|width)/.test(k)) return 2;
    return 1;
  }
  function similarity(a, b) {
    let tot = 0, m = 0;
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const w = weight(k);
      tot += w;
      if (a[k] === b[k]) m += w;
    }
    return tot ? m / tot : 0;
  }

  // Đoán phần mềm từ dấu vân tay (bỏ qua mẫu của chính file này)
  function predict(fmt, features, sig) {
    const best = new Map();
    for (const it of loadDB().items) {
      if (it.f !== fmt || it.s === sig) continue;
      const s = similarity(features, it.x);
      const cur = best.get(it.n);
      if (!cur || s > cur.score) best.set(it.n, { name: it.n, score: s, n: (cur ? cur.n : 0) + 1 });
      else cur.n++;
    }
    const list = [...best.values()].sort((a, b) => b.score - a.score);
    if (!list.length || list[0].score < 0.75) return null;
    const top = list[0];
    top.level = top.score >= 0.9 ? 'high' : 'medium';
    top.close = list[1] && list[1].score >= top.score - 0.03 ? list[1].name : null; // 2 phần mềm gần như ngang nhau
    return top;
  }

  function stats() {
    const items = loadDB().items;
    return { samples: items.length, software: new Set(items.map((x) => x.n)).size };
  }
  function clear() { memDB = { v: 1, items: [] }; saveDB(); }
  function knownNames() {
    return [...new Set([...loadDB().items.map((x) => x.n), ...KNOWN.map(([n]) => n)])].sort();
  }
  function manualLabel(fmt, sig) {
    const it = loadDB().items.find((x) => x.s === sig && x.f === fmt && x.src === 'manual');
    return it ? it.n : '';
  }

  async function analyze(file, fmt) {
    const ex = EXTRACT[fmt];
    if (!ex) return null;
    const r = await ex(file);
    const { found, hints } = explicitIn(r.text || '');
    const sig = [file.name, file.size, file.lastModified || 0].join('|');
    return { fmt, sig, features: r.f, explicit: found, hints, kernel: r.kernel || '' };
  }

  CC.origin = { analyze, learn, predict, stats, clear, knownNames, manualLabel, _test: { explicitIn, similarity, numStyle } };
})(globalThis.CC = globalThis.CC || {});
