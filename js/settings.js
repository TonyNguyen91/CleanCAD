/* CleanCAD — cài đặt + thư mục đầu ra mặc định
   - Bản exe: lưu ở exe (settings.json), ghi file qua API nội bộ, mở Explorer được
   - Bản web: lưu trong trình duyệt (localStorage + thư mục trong IndexedDB) */
(function (CC) {
  'use strict';
  const U = CC.util;
  const tokenMeta = typeof document !== 'undefined' ? document.querySelector('meta[name="cleancad-token"]') : null;
  const EXE = !!tokenMeta;
  const TOKEN = tokenMeta ? tokenMeta.content : '';

  async function api(method, url, body, raw) {
    const headers = { 'X-CleanCAD-Token': TOKEN };
    if (body !== undefined && !raw) headers['Content-Type'] = 'application/json';
    let r;
    try {
      r = await fetch(url, { method, headers, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
    } catch (e) {
      throw new U.CCError('err.exeGone');
    }
    const txt = await r.text();
    let data = {};
    try { data = txt ? JSON.parse(txt) : {}; } catch (e) { /* không phải JSON */ }
    if (!r.ok) throw new U.CCError(data.key || 'err.unknown', { msg: data.error || ('HTTP ' + r.status) });
    return data;
  }

  // ---- bộ nhớ trình duyệt (bản web) ----
  const LS = 'cleancad.settings';
  const lsGet = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } };
  const lsSet = (o) => { try { localStorage.setItem(LS, JSON.stringify(o)); } catch (e) { /* ignore */ } };
  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('cleancad', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function idbGet(k) {
    try {
      const db = await idb();
      return await new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); });
    } catch (e) { return null; }
  }
  async function idbSet(k, v) {
    try {
      const db = await idb();
      await new Promise((res, rej) => {
        const tx = db.transaction('kv', 'readwrite');
        if (v === null) tx.objectStore('kv').delete(k); else tx.objectStore('kv').put(v, k);
        tx.oncomplete = res; tx.onerror = () => rej(tx.error);
      });
      return true;
    } catch (e) { return false; }
  }

  // ---- thư mục đích dạng "adapter": exists(name, src), write(name, blob, onFrac) ----
  function exeDir() {
    return {
      name: S.folderLabel,
      async exists(name, src) {
        const qs = new URLSearchParams({ name });
        if (src) { qs.set('size', src.size); qs.set('mtime', src.lastModified); }
        return api('GET', '/__api/exists?' + qs);
      },
      async write(name, blob, onFrac, overwrite) {
        const size = blob.size;
        let off = 0;
        do {
          const end = Math.min(size, off + U.CHUNK);
          const qs = new URLSearchParams({ name, offset: off, final: end >= size ? '1' : '0', overwrite: overwrite ? '1' : '0' });
          await api('PUT', '/__api/write?' + qs, blob.slice(off, end), true);
          off = end;
          onFrac(size ? off / size : 1);
        } while (off < size);
      }
    };
  }

  function handleDir(h) {
    return {
      name: h.name,
      async exists(name, src) {
        let e;
        try { e = await h.getFileHandle(name); } catch (err) {
          if (err.name === 'NotFoundError') return { exists: false };
          if (err.name === 'TypeMismatchError') return { exists: true, isOriginal: true };
          throw err;
        }
        if (!src) return { exists: true, isOriginal: false };
        const f = await e.getFile();
        return { exists: true, isOriginal: f.size === src.size && f.lastModified === src.lastModified };
      },
      async write(name, blob, onFrac) {
        const fh = await h.getFileHandle(name, { create: true });
        const w = await fh.createWritable();
        try {
          const size = blob.size;
          if (!size) onFrac(1);
          for (let off = 0; off < size; off += U.CHUNK) {
            const end = Math.min(size, off + U.CHUNK);
            await w.write(blob.slice(off, end));
            onFrac(end / size);
          }
          await w.close();
        } catch (e) {
          try { await w.abort(); } catch (e2) { /* ignore */ }
          throw e;
        }
      }
    };
  }

  const S = {
    exe: EXE,
    outMode: 'zip',
    folderLabel: '',     // exe: đường dẫn đầy đủ; web: tên thư mục
    isDefault: true,
    nativePick: false,
    handle: null,
    get canPick() { return EXE || (typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function'); }
  };

  function applyExe(d) {
    S.outMode = d.outMode === 'folder' ? 'folder' : 'zip';
    S.folderLabel = d.outputDir || '';
    S.isDefault = !!d.isDefault;
    S.nativePick = !!d.canPick;
  }

  S.load = async function () {
    if (EXE) { applyExe(await api('GET', '/__api/settings')); return S; }
    const o = lsGet();
    S.outMode = o.outMode === 'folder' ? 'folder' : 'zip';
    S.handle = typeof indexedDB !== 'undefined' ? await idbGet('outDir') : null;
    S.folderLabel = S.handle ? S.handle.name : '';
    return S;
  };

  S.setMode = async function (m) {
    S.outMode = m === 'folder' ? 'folder' : 'zip';
    if (EXE) applyExe(await api('POST', '/__api/settings', { outMode: S.outMode }));
    else { const o = lsGet(); o.outMode = S.outMode; lsSet(o); }
  };

  // Chọn thư mục đầu ra mặc định. Trả về false nếu người dùng huỷ.
  S.pickFolder = async function () {
    if (EXE) {
      const r = await api('POST', '/__api/pick');
      if (r.cancelled) return false;
      await S.setFolderPath(r.path);
      return true;
    }
    let h;
    try { h = await window.showDirectoryPicker({ id: 'cleancad-out', mode: 'readwrite' }); } catch (e) {
      if (e && e.name === 'AbortError') return false;
      throw new U.CCError('err.folderDenied');
    }
    S.handle = h;
    S.folderLabel = h.name;
    await idbSet('outDir', h);
    return true;
  };

  S.setFolderPath = async function (p) {
    applyExe(await api('POST', '/__api/settings', { outputDir: p }));
  };

  S.resetFolder = async function () {
    if (EXE) return S.setFolderPath('');
    S.handle = null;
    S.folderLabel = '';
    await idbSet('outDir', null);
  };

  S.openFolder = async function () { return api('POST', '/__api/open'); };

  S.exeDir = exeDir;

  // Thư mục để ghi file khi xuất "từng file vào thư mục". null = người dùng huỷ chọn.
  S.getDir = async function () {
    if (EXE) return exeDir();
    if (!S.handle) { if (!(await S.pickFolder())) return null; }
    const h = S.handle;
    if (h.queryPermission && (await h.queryPermission({ mode: 'readwrite' })) !== 'granted') {
      let p = 'denied';
      try { p = await h.requestPermission({ mode: 'readwrite' }); } catch (e) { /* mất quyền tương tác */ }
      if (p !== 'granted') {
        if (!(await S.pickFolder())) return null; // thư mục cũ không dùng được → chọn lại
      }
    }
    return handleDir(S.handle);
  };

  CC.settings = S;
})(globalThis.CC = globalThis.CC || {});
