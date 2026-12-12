/* CleanCAD — danh sách định dạng. Mỗi file định dạng gắn hàm scan(file, onProgress) vào đây.
   scan trả về { fields: [{k, v, sub?, to?, keep?}], edits: [{start, end, data}], info? } */
(function (CC) {
  'use strict';

  const list = [
    { id: 'step', label: 'STEP', exts: ['step', 'stp'] },
    { id: 'iges', label: 'IGES', exts: ['igs', 'iges'] },
    { id: 'xt', label: 'X_T', exts: ['x_t', 'xmt_txt'] },
    { id: 'stl', label: 'STL', exts: ['stl'] },
    { id: 'obj', label: 'OBJ', exts: ['obj'] }
  ];

  CC.formats = {
    list,
    get(id) { return list.find((f) => f.id === id) || null; },
    byName(name) {
      const e = CC.util.ext(name);
      return list.find((f) => f.exts.includes(e)) || null;
    },
    register(id, impl) { Object.assign(this.get(id), impl); }
  };
})(globalThis.CC = globalThis.CC || {});
