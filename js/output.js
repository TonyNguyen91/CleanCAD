/* CleanCAD — xuất file: tải về, hoặc ghi vào thư mục (File System Access API — Chrome/Edge) */
(function (CC) {
  'use strict';
  const U = CC.util;

  function canPickFolder() { return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function'; }

  function withSuffix(name, suffix) {
    const i = name.lastIndexOf('.');
    return i <= 0 ? name + suffix : name.slice(0, i) + suffix + name.slice(i);
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  }

  async function pickFolder() {
    const dir = await window.showDirectoryPicker({ id: 'cleancad-out', mode: 'readwrite' });
    if (dir.requestPermission) {
      const perm = await dir.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') throw new U.CCError('err.folderDenied');
    }
    return dir;
  }

  async function getExisting(dir, name) {
    try { return await dir.getFileHandle(name); } catch (e) {
      if (e.name === 'NotFoundError') return null;
      if (e.name === 'TypeMismatchError') return 'dir';
      throw e;
    }
  }

  async function freeName(dir, name) {
    let n = withSuffix(name, '_clean'), k = 2;
    while (await getExisting(dir, n)) n = withSuffix(name, '_clean_' + k++);
    return n;
  }

  /* outs: [{ name, blob, src }], askConflict({ name, isOriginal }) -> { action, all }
     onProgress(i, n, name, fileFrac, overallFrac). Trả về [{ status: 'done'|'skipped'|'error', name, error }] */
  async function writeToFolder(dir, outs, askConflict, onProgress) {
    const total = outs.reduce((a, o) => a + o.blob.size, 0) || 1;
    let done = 0, remembered = null;
    const results = [];
    for (let i = 0; i < outs.length; i++) {
      const o = outs[i];
      onProgress(i + 1, outs.length, o.name, 0, done / total);
      try {
        let name = o.name;
        const existing = await getExisting(dir, name);
        if (existing) {
          let isOriginal = existing === 'dir';
          if (!isOriginal) {
            const f = await existing.getFile();
            isOriginal = f.size === o.src.size && f.lastModified === o.src.lastModified;
          }
          let action = remembered;
          if (!action) {
            const ans = await askConflict({ name, isOriginal });
            action = ans.action;
            if (ans.all) remembered = action;
          }
          if (action === 'overwrite' && isOriginal) action = 'suffix'; // không bao giờ ghi đè file gốc
          if (action === 'skip') { results.push({ status: 'skipped', name }); done += o.blob.size; continue; }
          if (action === 'suffix') name = await freeName(dir, name);
        }
        const fh = await dir.getFileHandle(name, { create: true });
        const w = await fh.createWritable();
        try {
          const size = o.blob.size;
          if (!size) onProgress(i + 1, outs.length, name, 1, done / total);
          for (let off = 0; off < size; off += U.CHUNK) {
            const end = Math.min(size, off + U.CHUNK);
            await w.write(o.blob.slice(off, end));
            onProgress(i + 1, outs.length, name, end / size, (done + end) / total);
          }
          await w.close();
        } catch (e) {
          try { await w.abort(); } catch (e2) { /* ignore */ }
          throw e;
        }
        done += o.blob.size;
        results.push({ status: 'done', name });
      } catch (e) {
        console.error(e);
        results.push({ status: 'error', name: o.name, error: e instanceof U.CCError ? e : new U.CCError('err.write', { msg: e.message || String(e) }) });
      }
    }
    return results;
  }

  CC.output = { canPickFolder, withSuffix, download, pickFolder, writeToFolder };
})(globalThis.CC = globalThis.CC || {});
