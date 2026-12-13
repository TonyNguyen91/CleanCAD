/* CleanCAD — giao diện chính */
(function (CC) {
  'use strict';

  const APP_VERSION = '0.7.0';
  const U = CC.util;
  const t = (k, p) => CC.i18n.t(k, p);
  const $ = (s) => document.querySelector(s);
  const MAX_FIELDS_SHOWN = 40;

  // Kiểm tra đủ các file script: thiếu (trình duyệt dùng bản cũ trong cache, tải lỗi…) thì báo rõ thay vì hỏng ngầm
  const missing = [];
  if (!CC.settings) missing.push('js/settings.js');
  if (!CC.zip) missing.push('js/zip.js');
  if (!CC.output) missing.push('js/output.js');
  if (!CC.origin) missing.push('js/origin.js');
  ['step', 'iges', 'xt', 'stl', 'obj'].forEach((id) => { const f = CC.formats && CC.formats.get(id); if (!f || !f.scan) missing.push('js/formats/' + id + '.js'); });
  if (!CC.settings) {
    CC.settings = { exe: false, outMode: 'zip', folderLabel: '', isDefault: true, canPick: false,
      load: async () => {}, setMode: async () => {}, pickFolder: async () => false, resetFolder: async () => {}, getDir: async () => null };
  }

  const state = {
    items: [],
    nextId: 1,
    busy: false,
    scanning: false,
    run: null // { ids: Set, start } — đợt quét hiện tại
  };

  // ---------- DOM helper (luôn dùng textContent để không chèn HTML từ nội dung file) ----------
  function el(tag, attrs, children) {
    const e = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'class') e.className = v;
        else if (k === 'text') e.textContent = v;
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : v);
      }
    }
    (children || []).forEach((c) => { if (c !== null && c !== undefined) e.append(c); });
    return e;
  }

  function errText(e) {
    if (e && e.key) return t(e.key, e.params);
    if (e instanceof RangeError) return t('err.memory');
    return t('err.unknown', { msg: (e && e.message) || String(e) });
  }

  // ---------- Thêm file ----------
  function addFiles(files) {
    if (!files || !files.length) return;
    for (const f of files) {
      const fmt = CC.formats.byName(f.name);
      state.items.push({
        id: state.nextId++, file: f, fmt,
        status: fmt ? 'queued' : 'unsupported',
        progress: 0, fields: [], edits: [], info: '', error: '', open: false, scanned: false
      });
    }
    hideResult();
    renderAll();
    runScanQueue();
  }

  // ---------- Quét lần lượt từng file ----------
  async function runScanQueue() {
    const queued = () => state.items.filter((it) => it.status === 'queued' && it.fmt && it.fmt.scan);
    if (!queued().length) return;
    if (!state.run) state.run = { ids: new Set(), start: performance.now() };
    queued().forEach((it) => state.run.ids.add(it.id));
    if (state.scanning) return;
    state.scanning = true;
    setBusy(true);
    try {
      let it;
      while ((it = queued()[0])) {
        state.run.ids.add(it.id);
        it.status = 'scanning';
        it.progress = 0;
        renderRow(it);
        updateScanProgress(it);
        try {
          const res = await it.fmt.scan(it.file, (p) => { it.progress = p; updateRowProgress(it); updateScanProgress(it); });
          it.fields = res.fields || [];
          it.edits = res.edits || [];
          it.info = res.info || '';
          it.scanned = true;
          it.status = countFields(it) ? 'found' : 'clean';
          try {
            it.origin = await CC.origin.analyze(it.file, it.fmt.id);
            if (it.origin && it.origin.explicit.length) CC.origin.learn(it.fmt.id, it.origin.explicit[0].name, it.origin.features, it.origin.sig, 'auto');
          } catch (e) { console.error(e); it.origin = null; }
        } catch (e) {
          if (!(e instanceof U.CCError)) console.error(e);
          it.status = 'error';
          it.error = errText(e);
        }
        it.progress = 1;
        if (state.items.includes(it)) renderRow(it);
      }
    } finally {
      refreshOrigins();
      state.scanning = false;
      state.run = null;
      setBusy(false);
      hideProgress();
      renderAll();
    }
  }

  function countFields(it) { return it.fields.filter((f) => !f.keep).length; }

  function updateScanProgress(cur) {
    const run = state.run;
    if (!run) return;
    const items = state.items.filter((x) => run.ids.has(x.id));
    let total = 0, done = 0, idx = 0;
    items.forEach((x, i) => {
      total += x.file.size || 1;
      if (x.status === 'scanning') { done += (x.file.size || 1) * x.progress; idx = i + 1; }
      else if (x.status !== 'queued') done += x.file.size || 1;
    });
    showProgress(
      t('progScan', { i: idx || items.length, n: items.length }),
      total ? done / total : 0,
      t('fileProgress', { name: cur.file.name, p: Math.round(cur.progress * 100) })
    );
  }

  // ---------- Tiến trình ----------
  let timer = null, busyStart = 0;
  function setBusy(b) {
    state.busy = b;
    if (b && !timer) {
      busyStart = performance.now();
      timer = setInterval(() => { $('#progTime').textContent = t('elapsed', { t: U.formatTime(performance.now() - busyStart) }); }, 250);
    } else if (!b && timer) {
      clearInterval(timer);
      timer = null;
    }
    renderControls();
  }

  function showProgress(title, frac, detail) {
    const card = $('#progressCard');
    card.hidden = false;
    const p = Math.max(0, Math.min(1, frac || 0));
    $('#progTitle').textContent = title;
    $('#progPct').textContent = Math.floor(p * 100) + '%';
    $('#progBar').style.width = (p * 100).toFixed(1) + '%';
    $('#progDetail').textContent = detail || '';
    if (timer) $('#progTime').textContent = t('elapsed', { t: U.formatTime(performance.now() - busyStart) });
  }

  function hideProgress() { $('#progressCard').hidden = true; }

  // ---------- Vẽ bảng ----------
  function statusCell(it) {
    const wrap = el('div', { class: 'status' });
    if (it.status === 'scanning') {
      const bar = el('div', { class: 'mini-bar' }, [el('div', { style: 'width:' + Math.round(it.progress * 100) + '%' })]);
      wrap.append(bar, el('span', { class: 'scan-text', text: t('st_scanning', { p: Math.round(it.progress * 100) }) }));
    } else if (it.status === 'found') {
      wrap.append(el('span', { class: 'pill found', text: t('st_found', { n: countFields(it) }) }));
    } else {
      wrap.append(el('span', { class: 'pill ' + it.status, text: t('st_' + it.status) }));
    }
    const box = el('div', null, [wrap]);
    if (it.error) box.append(el('div', { class: 'err-text', text: it.error }));
    return box;
  }

  function rowsFor(it) {
    const clickable = it.scanned;
    const tr = el('tr', { class: 'row' + (clickable ? ' clickable' : '') + (it.open ? ' open' : ''), 'data-id': it.id });
    if (clickable) tr.addEventListener('click', (e) => { if (e.target.closest('button')) return; it.open = !it.open; renderRow(it); });
    tr.append(
      el('td', null, [el('span', { class: 'caret', text: clickable ? '▸' : '' }), el('span', { class: 'fname', text: it.file.name })]),
      el('td', null, [
        el('span', { class: 'fmt-tag', text: it.fmt ? it.fmt.label : (U.ext(it.file.name) || '?').toUpperCase() }),
        it.info ? el('span', { class: 'fmt-info', text: it.info }) : null
      ]),
      el('td', { class: 'num', text: U.formatSize(it.file.size) }),
      el('td', null, [originCell(it)]),
      el('td', null, [statusCell(it)]),
      el('td', { class: 'act' }, [el('button', {
        type: 'button', class: 'icon-btn', title: t('remove'), text: '✕',
        disabled: state.busy, onclick: () => removeItem(it)
      })])
    );
    const out = [tr];
    if (it.open && it.scanned) out.push(detailRow(it));
    return out;
  }

  function detailRow(it) {
    const td = el('td', { colspan: 6 });
    const shown = it.fields;
    if (!shown.length) {
      td.append(el('div', { class: 'no-meta', text: t('noMeta') }));
    } else {
      const tbody = el('tbody');
      shown.slice(0, MAX_FIELDS_SHOWN).forEach((f) => {
        const after = f.keep ? t('keepVal') : (f.to ? f.to : t('emptyVal'));
        tbody.append(el('tr', null, [
          el('td', { class: 'label' }, [document.createTextNode(t('f.' + f.k)), f.sub ? el('span', { class: 'sub', text: ' ' + f.sub }) : null]),
          el('td', { class: 'val', text: truncate(f.v, 300) }),
          el('td', { class: 'after' + (f.keep ? ' keep' : ''), text: after })
        ]));
      });
      if (shown.length > MAX_FIELDS_SHOWN) {
        tbody.append(el('tr', null, [el('td', { colspan: 3, class: 'muted', text: t('moreItems', { n: shown.length - MAX_FIELDS_SHOWN }) })]));
      }
      td.append(el('table', { class: 'fields' }, [
        el('thead', null, [el('tr', null, [el('th', { text: t('fieldCol') }), el('th', { text: t('valueCol') }), el('th', { text: t('afterCol') })])]),
        tbody
      ]));
    }
    if (it.origin) td.append(originBox(it));
    return el('tr', { class: 'detail', 'data-detail': it.id }, [td]);
  }

  // ---------- Nguồn gốc ----------
  function refreshOrigins() {
    if (!CC.origin) return;
    state.items.forEach((it) => {
      const o = it.origin;
      if (!o) return;
      o.pred = CC.origin.predict(o.fmt, o.features, o.sig);
      o.manual = CC.origin.manualLabel(o.fmt, o.sig);
    });
    const dl = $('#orgNames');
    if (dl) dl.replaceChildren(...CC.origin.knownNames().map((n) => el('option', { value: n })));
  }

  function originCell(it) {
    const o = it.origin;
    if (!it.scanned || !o) return el('span', { class: 'muted', text: '—' });
    if (o.manual) return el('span', { class: 'org manual', text: o.manual, title: t('orgManualTip') });
    if (o.explicit.length) return el('span', { class: 'org sure', text: o.explicit[0].name, title: t('orgExplicitTip') });
    if (o.pred) return el('span', { class: 'org guess', text: '≈ ' + o.pred.name + ' · ' + Math.round(o.pred.score * 100) + '%', title: t('orgGuessTip') });
    return el('span', { class: 'muted small', text: t('orgUnknown') });
  }

  function originBox(it) {
    const o = it.origin;
    const box = el('div', { class: 'origin-box' }, [el('h4', { text: t('orgTitle') })]);
    if (o.manual) box.append(el('p', null, [el('strong', { text: t('orgManual', { name: o.manual }) })]));
    o.explicit.forEach((x) => box.append(el('p', null, [
      el('strong', { text: t('orgExplicit', { name: x.name }) }),
      document.createTextNode(' «'), el('span', { class: 'ev', text: x.evidence }), document.createTextNode('»' + t('orgWillClean'))
    ])));
    if (o.hints.length) box.append(el('p', { text: t('orgHints', { list: o.hints.join(', ') }) }));
    if (o.kernel) box.append(el('p', { text: t('orgKernel', { v: o.kernel }) }));
    if (o.pred) {
      box.append(el('p', { text: t('orgPred', { name: o.pred.name, score: Math.round(o.pred.score * 100), n: o.pred.n }) + (o.pred.close ? t('orgClose', { name: o.pred.close }) : '') }));
      if (o.explicit.length) box.append(el('p', { class: 'warn', text: t('orgResidual', { name: o.pred.name }) }));
    } else {
      box.append(el('p', { class: 'muted', text: CC.origin.stats().samples > (o.explicit.length ? 1 : 0) ? t('orgNoMatch') : t('orgNoData') }));
    }
    const input = el('input', { type: 'text', list: 'orgNames', placeholder: t('orgAssignPh'), value: o.manual || '' });
    const save = () => {
      const v = input.value.trim();
      if (!v) return;
      CC.origin.learn(o.fmt, v, o.features, o.sig, 'manual');
      refreshOrigins();
      renderAll();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
    box.append(el('div', { class: 'assign' }, [el('span', { text: t('orgAssign') }), input, el('button', { type: 'button', class: 'secondary', text: t('orgSave'), onclick: save })]));
    const feats = Object.entries(o.features).map(([k, v]) => k + ' = ' + v).join('\n');
    box.append(el('details', null, [el('summary', { text: t('orgFeatures', { n: Object.keys(o.features).length }) }), el('pre', { text: feats })]));
    return box;
  }

  function truncate(s, n) { s = String(s); return s.length > n ? s.slice(0, n) + '…' : s; }

  function renderRow(it) {
    const tbody = $('#fileRows');
    const old = tbody.querySelector('tr.row[data-id="' + it.id + '"]');
    if (!old) { renderAll(); return; }
    const oldDetail = tbody.querySelector('tr.detail[data-detail="' + it.id + '"]');
    if (oldDetail) oldDetail.remove();
    const rows = rowsFor(it);
    old.replaceWith(...rows);
    renderSummary();
    renderControls();
  }

  function updateRowProgress(it) {
    const row = $('#fileRows').querySelector('tr.row[data-id="' + it.id + '"]');
    if (!row) return;
    const fill = row.querySelector('.mini-bar > div');
    const txt = row.querySelector('.scan-text');
    const p = Math.round(it.progress * 100);
    if (fill) fill.style.width = p + '%';
    if (txt) txt.textContent = t('st_scanning', { p });
  }

  function renderAll() {
    const tbody = $('#fileRows');
    tbody.replaceChildren(...state.items.flatMap(rowsFor));
    const has = state.items.length > 0;
    $('#listCard').hidden = !has;
    $('#exportCard').hidden = !has;
    $('#drop').classList.toggle('compact', has);
    renderSummary();
    renderControls();
  }

  function renderSummary() {
    const size = state.items.reduce((a, it) => a + it.file.size, 0);
    $('#listSummary').textContent = t('summary', { n: state.items.length, size: U.formatSize(size) });
  }

  function exportable() { return state.items.filter((it) => it.scanned); }

  function renderControls() {
    const n = exportable().length;
    const canExport = !!(CC.zip && CC.output);
    const btn = $('#btnClean');
    btn.textContent = n ? t('btnClean', { n }) : t('btnCleanNone');
    btn.disabled = state.busy || !n || !canExport;
    $('#btnClear').disabled = state.busy;
    $('#btnPick').disabled = state.busy && !state.scanning;
    document.querySelectorAll('#fileRows .icon-btn').forEach((b) => { b.disabled = state.busy; });
    const folderOK = !!(CC.output && CC.output.canPickFolder());
    const folderRadio = document.querySelector('input[name="out"][value="folder"]');
    folderRadio.disabled = !folderOK || state.busy;
    $('#optFolder').classList.toggle('disabled', !folderOK);
    $('#folderNote').hidden = folderOK || !CC.output;
    if (!folderOK && folderRadio.checked) document.querySelector('input[name="out"][value="zip"]').checked = true;
    document.querySelectorAll('.lang button').forEach((b) => b.classList.toggle('active', b.dataset.lang === CC.i18n.lang));

    const S = CC.settings;
    $('#outZipLabel').textContent = S.exe ? t('outZipExe') : t('outZip');
    $('#outFolderLabel').textContent = S.folderLabel ? t('outFolderTo', { dir: S.folderLabel }) : t('outFolderAsk');
    const ob = $('#btnOutDir');
    ob.hidden = !S.canPick;
    ob.disabled = state.busy;
    ob.title = S.exe ? t('outDirTipExe', { dir: S.folderLabel }) : (S.folderLabel ? t('outDirTipWebSet', { dir: S.folderLabel }) : t('outDirTipWeb'));
    $('#btnSettings').disabled = state.busy;
  }

  // ---------- Cài đặt ----------
  function renderSettings() {
    const S = CC.settings;
    $('#setFolderLabel').textContent = S.folderLabel ? S.folderLabel + (S.exe && S.isDefault ? t('setDefaultTag') : '') : t('setFolderNone');
    $('#setReset').textContent = S.exe ? t('setResetExe') : t('setResetWeb');
    $('#setReset').hidden = S.exe ? S.isDefault : !S.folderLabel;
    $('#setPick').hidden = !S.canPick;
    $('#setPathRow').hidden = !S.exe;
    $('#setPath').placeholder = t('setPathPh');
    $('#setFolderNote').textContent = S.exe ? t('setNoteExe') : t('setNoteWeb');
    $('#setModeZip').textContent = S.exe ? t('setModeZipExe') : t('setModeZipWeb');
    const fr = document.querySelector('input[name="defMode"][value="folder"]');
    fr.disabled = !S.canPick;
    document.querySelector('input[name="defMode"][value="' + (S.canPick ? S.outMode : 'zip') + '"]').checked = true;
    if (CC.origin) $('#setOrgStats').textContent = t('setOrgStats', CC.origin.stats());
  }

  async function settingsAction(fn) {
    $('#setErr').hidden = true;
    try { await fn(); } catch (e) {
      $('#setErr').textContent = errText(e);
      $('#setErr').hidden = false;
    }
    renderSettings();
    renderControls();
  }

  function setExportRadio(mode) {
    const r = document.querySelector('input[name="out"][value="' + mode + '"]');
    if (r && !r.disabled) r.checked = true;
  }

  async function onOutDirButton() {
    const S = CC.settings;
    try {
      if (S.exe) await S.openFolder();
      else { await S.pickFolder(); renderControls(); }
    } catch (e) {
      showResult({ fatal: errText(e) });
    }
  }

  function removeItem(it) {
    if (state.busy) return;
    state.items = state.items.filter((x) => x !== it);
    renderAll();
  }

  // ---------- Kết quả ----------
  function showResult(res) {
    const card = $('#resultCard');
    card.hidden = false;
    card.classList.toggle('has-error', res.err > 0 || !!res.fatal);
    $('#resultLine').textContent = res.fatal ? '' : t('resultLine', { ok: res.ok, err: res.err, skip: res.skip });
    $('#resultMsg').textContent = res.fatal || res.msg || '';
    $('#btnResultOpen').hidden = !res.openable;
    $('#resultErrors').replaceChildren(...(res.errors || []).map((e) => el('li', { text: e })));
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function hideResult() { $('#resultCard').hidden = true; }

  // ---------- Xuất ----------
  async function doExport() {
    if (state.busy || !CC.zip || !CC.output) return;
    const items = exportable();
    if (!items.length) return;
    const mode = document.querySelector('input[name="out"]:checked').value;
    hideResult();
    setBusy(true);
    renderAll();
    const res = { ok: 0, err: 0, skip: 0, errors: [], msg: '' };
    state.items.filter((x) => x.status === 'error').forEach((x) => { res.err++; res.errors.push(x.file.name + ': ' + x.error); });
    try {
      const outs = [];
      for (let i = 0; i < items.length; i++) {
        showProgress(t('progBuild', { i: i + 1, n: items.length }), i / items.length, items[i].file.name);
        outs.push({ it: items[i], name: items[i].file.name, src: items[i].file, blob: U.applyEdits(items[i].file, items[i].edits) });
      }
      if (mode === 'zip') {
        const used = new Set();
        outs.forEach((o) => {
          let n = o.name, k = 2;
          while (used.has(n.toLowerCase())) n = CC.output.withSuffix(o.name, '_' + k++);
          used.add(n.toLowerCase());
          o.zipName = n;
        });
        const zipBlob = await CC.zip.build(outs.map((o) => ({ name: o.zipName, blob: o.blob })), (i, n, name, fileFrac, overall) => {
          showProgress(t('progZip', { i, n }), overall, t('fileProgress', { name, p: Math.round(fileFrac * 100) }));
        });
        showProgress(t('progFinish'), 1, '');
        let zipName = 'CleanCAD_' + stamp() + '.zip';
        if (CC.settings.exe) {
          const dir = CC.settings.exeDir();
          const r = await CC.output.writeToFolder(dir, [{ name: zipName, blob: zipBlob, src: null }], async () => ({ action: 'suffix', all: true }),
            (i, n, name, fileFrac, overall) => showProgress(t('progWrite', { i, n }), overall, t('fileProgress', { name, p: Math.round(fileFrac * 100) })));
          if (r[0].status !== 'done') throw r[0].error;
          zipName = r[0].name;
          res.msg = t('resultSaved', { name: zipName, dir: CC.settings.folderLabel });
          res.openable = true;
        } else {
          CC.output.download(zipBlob, zipName);
          res.msg = t('resultZip', { name: zipName });
        }
        outs.forEach((o) => { o.it.status = 'done'; o.it.error = ''; });
        res.ok = outs.length;
      } else {
        showProgress(t('progPickFolder'), 0, '');
        const dir = await CC.settings.getDir();
        if (!dir) { res.cancelled = true; return; }
        renderControls();
        const results = await CC.output.writeToFolder(dir, outs, askConflict, (i, n, name, fileFrac, overall) => {
          showProgress(t('progWrite', { i, n }), overall, t('fileProgress', { name, p: Math.round(fileFrac * 100) }));
        });
        results.forEach((r, i) => {
          const it = outs[i].it;
          if (r.status === 'done') { res.ok++; it.status = 'done'; it.error = ''; }
          else if (r.status === 'skipped') { res.skip++; it.status = 'skipped'; it.error = ''; }
          else { res.err++; it.status = 'writeFail'; it.error = errText(r.error); res.errors.push(it.file.name + ': ' + it.error); }
        });
        res.msg = t('resultFolder', { name: dir.name || CC.settings.folderLabel });
        res.openable = CC.settings.exe && res.ok > 0;
      }
    } catch (e) {
      console.error(e);
      res.fatal = errText(e);
    } finally {
      setBusy(false);
      hideProgress();
      renderAll();
      if (!res.cancelled) showResult(res);
    }
  }

  function stamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  // Hộp thoại khi trùng tên — trả về { action: 'overwrite'|'suffix'|'skip', all }
  function askConflict(info) {
    return new Promise((resolve) => {
      const dlg = $('#conflictDlg');
      $('#conflictMsg').textContent = t('conflictMsg', { name: info.name });
      $('#conflictOriginal').hidden = !info.isOriginal;
      $('#cOverwrite').hidden = !!info.isOriginal;
      $('#conflictAll').checked = false;
      const done = (action) => {
        const all = $('#conflictAll').checked;
        ['#cOverwrite', '#cSuffix', '#cSkip'].forEach((s) => { $(s).onclick = null; });
        dlg.oncancel = null;
        dlg.close();
        resolve({ action, all });
      };
      $('#cOverwrite').onclick = () => done('overwrite');
      $('#cSuffix').onclick = () => done('suffix');
      $('#cSkip').onclick = () => done('skip');
      dlg.oncancel = (e) => { e.preventDefault(); done('skip'); };
      dlg.showModal();
    });
  }

  // ---------- Sự kiện ----------
  function init() {
    CC.i18n.apply();
    $('#appVersion').textContent = 'v' + APP_VERSION;

    const input = $('#fileInput');
    const drop = $('#drop');
    $('#btnPick').addEventListener('click', (e) => { e.stopPropagation(); input.click(); });
    drop.addEventListener('click', () => { if (!$('#btnPick').disabled) input.click(); });
    drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', () => { addFiles(Array.from(input.files)); input.value = ''; });

    // chặn trình duyệt tự mở file khi thả ra ngoài vùng drop
    ['dragover', 'drop'].forEach((ev) => window.addEventListener(ev, (e) => e.preventDefault()));
    drop.addEventListener('dragenter', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', (e) => { if (!drop.contains(e.relatedTarget)) drop.classList.remove('over'); });
    drop.addEventListener('drop', (e) => {
      e.preventDefault();
      drop.classList.remove('over');
      if (state.busy && !state.scanning) return;
      addFiles(Array.from(e.dataTransfer.files || []));
    });

    $('#btnOutDir').addEventListener('click', onOutDirButton);
    $('#btnResultOpen').addEventListener('click', onOutDirButton);
    $('#btnSettings').addEventListener('click', () => { renderSettings(); $('#setErr').hidden = true; $('#settingsDlg').showModal(); });
    $('#setPick').addEventListener('click', () => settingsAction(() => CC.settings.pickFolder()));
    $('#setReset').addEventListener('click', () => settingsAction(() => CC.settings.resetFolder()));
    $('#setPathApply').addEventListener('click', () => settingsAction(async () => {
      const v = $('#setPath').value.trim();
      if (!v) return;
      await CC.settings.setFolderPath(v);
      $('#setPath').value = '';
    }));
    document.querySelectorAll('input[name="defMode"]').forEach((r) => r.addEventListener('change', () => settingsAction(async () => {
      await CC.settings.setMode(r.value);
      setExportRadio(CC.settings.outMode);
    })));

    $('#setOrgClear').addEventListener('click', () => {
      if (!window.confirm(t('setOrgConfirm'))) return;
      CC.origin.clear();
      refreshOrigins();
      renderSettings();
      renderAll();
    });

    $('#btnClear').addEventListener('click', () => { if (!state.busy) { state.items = []; hideResult(); renderAll(); } });
    $('#btnClean').addEventListener('click', doExport);

    document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => {
      CC.i18n.setLang(b.dataset.lang);
      CC.i18n.apply();
      renderAll();
    }));

    window.addEventListener('beforeunload', (e) => {
      if (state.busy) { e.preventDefault(); e.returnValue = t('leaveWarn'); return e.returnValue; }
    });

    // Bản exe (phục vụ nội bộ 127.0.0.1): báo cho CleanCAD.exe biết cửa sổ còn mở
    if (location.protocol === 'http:' && location.hostname === '127.0.0.1') {
      const ping = () => { const img = new Image(); img.src = '/__alive?' + Date.now(); };
      ping();
      setInterval(ping, 5000);
    }
    // Bản web online: hiện link tải bản Windows
    $('#exeLink').hidden = location.protocol !== 'https:';

    refreshOrigins();
    renderAll();
    if (missing.length) showResult({ fatal: t('err.missingFiles', { list: missing.join(', ') }) });
    CC.settings.load()
      .then(() => { setExportRadio(CC.settings.canPick ? CC.settings.outMode : 'zip'); renderControls(); })
      .catch((e) => { console.error(e); renderControls(); });
  }

  CC.app = { APP_VERSION, state, addFiles };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(globalThis.CC = globalThis.CC || {});
