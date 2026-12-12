/* CleanCAD — xuất file: tải về, hoặc ghi vào thư mục (adapter từ CC.settings: exists / write) */
(function (CC) {
  'use strict';
  const U = CC.util;

  function canPickFolder() { return !!(CC.settings && CC.settings.canPick); }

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

  async function freeName(dir, name) {
    let n = withSuffix(name, '_clean'), k = 2;
    while ((await dir.exists(n)).exists) n = withSuffix(name, '_clean_' + k++);
    return n;
  }

  /* dir: adapter { exists(name, src), write(name, blob, onFrac, overwrite) }
     outs: [{ name, blob, src }], askConflict({ name, isOriginal }) -> { action, all }
     onProgress(i, n, name, fileFrac, overallFrac). Trả về [{ status: 'done'|'skipped'|'error', name, error }] */
  async function writeToFolder(dir, outs, askConflict, onProgress) {
    const total = outs.reduce((a, o) => a + o.blob.size, 0) || 1;
    let done = 0, remembered = null;
    const results = [];
    for (let i = 0; i < outs.length; i++) {
      const o = outs[i];
      onProgress(i + 1, outs.length, o.name, 0, done / total);
      try {
        let name = o.name, overwrite = false;
        const ex = await dir.exists(name, o.src);
        if (ex.exists) {
          let action = remembered;
          if (!action) {
            const ans = await askConflict({ name, isOriginal: !!ex.isOriginal });
            action = ans.action;
            if (ans.all) remembered = action;
          }
          if (action === 'overwrite' && ex.isOriginal) action = 'suffix'; // không bao giờ ghi đè file gốc
          if (action === 'skip') { results.push({ status: 'skipped', name }); done += o.blob.size; continue; }
          if (action === 'suffix') name = await freeName(dir, name);
          else overwrite = true;
        }
        await dir.write(name, o.blob, (f) => onProgress(i + 1, outs.length, name, f, (done + f * o.blob.size) / total), overwrite);
        done += o.blob.size;
        results.push({ status: 'done', name });
      } catch (e) {
        console.error(e);
        results.push({ status: 'error', name: o.name, error: e instanceof U.CCError ? e : new U.CCError('err.write', { msg: e.message || String(e) }) });
      }
    }
    return results;
  }

  CC.output = { canPickFolder, withSuffix, download, writeToFolder };
})(globalThis.CC = globalThis.CC || {});
