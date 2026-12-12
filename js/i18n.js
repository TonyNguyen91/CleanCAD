/* CleanCAD — song ngữ VI/EN */
(function (CC) {
  'use strict';

  const DICT = {
    vi: {
      tagline: 'Xoá thông tin nhận dạng trong file CAD/3D trước khi gửi ra ngoài',
      offlineBadge: 'Xử lý 100% trên máy — file không rời khỏi máy',
      dropTitle: 'Kéo thả file CAD/3D vào đây',
      dropHint: 'Có thể chọn nhiều file, nhiều định dạng một lúc',
      pickFiles: 'Chọn file…',
      filesTitle: 'Danh sách file',
      clearAll: 'Xoá hết',
      colName: 'Tên file', colFormat: 'Định dạng', colSize: 'Dung lượng', colFound: 'Metadata', colStatus: 'Trạng thái',
      summary: '{n} file · {size}',
      remove: 'Bỏ file này',
      details: 'Xem chi tiết',
      st_queued: 'Đang chờ', st_scanning: 'Đang quét… {p}%', st_found: 'Tìm thấy {n} mục', st_clean: 'Đã sạch',
      st_error: 'Lỗi', st_unsupported: 'Không hỗ trợ', st_done: 'Đã xuất ✓', st_skipped: 'Đã bỏ qua', st_writeFail: 'Ghi lỗi',
      fieldCol: 'Trường', valueCol: 'Giá trị hiện tại', afterCol: 'Sau khi làm sạch',
      emptyVal: '(trống)', keepVal: 'Giữ nguyên', moreItems: '… và {n} mục khác',
      noMeta: 'Không tìm thấy thông tin nhận dạng trong file này.',
      exportTitle: 'Làm sạch & xuất',
      outZip: 'Tải về file ZIP',
      outFolder: 'Ghi vào thư mục (chọn thư mục output)',
      folderUnsupported: 'Trình duyệt này không hỗ trợ ghi thư mục — hãy dùng Chrome hoặc Edge.',
      cleanNote: 'Mọi trường nhận dạng sẽ bị xoá trắng, thời gian đưa về 01/01/2000. Phần hình học giữ nguyên, file gốc không bị thay đổi. Tên file giữ nguyên — hãy kiểm tra tên file trước khi gửi.',
      btnClean: 'Làm sạch & xuất {n} file',
      btnCleanNone: 'Chưa có file để xuất',
      progScan: 'Đang quét file {i}/{n}',
      progBuild: 'Đang làm sạch {i}/{n}',
      progZip: 'Đang tạo ZIP — file {i}/{n}',
      progWrite: 'Đang ghi file {i}/{n}',
      progPickFolder: 'Đang chờ chọn thư mục…',
      progFinish: 'Đang hoàn tất…',
      elapsed: 'Đã chạy {t}',
      fileProgress: '{name} — {p}%',
      resultTitle: 'Hoàn tất',
      resultLine: '{ok} thành công · {err} lỗi · {skip} bỏ qua',
      resultZip: 'Đã tải về {name}. Kiểm tra thư mục Downloads của trình duyệt.',
      resultFolder: 'Đã ghi vào thư mục "{name}".',
      conflictTitle: 'File đã tồn tại',
      conflictMsg: 'Thư mục output đã có file "{name}". Bạn muốn làm gì?',
      conflictOriginal: 'File này có vẻ chính là file gốc nên không được ghi đè.',
      conflictOverwrite: 'Ghi đè', conflictSuffix: 'Thêm hậu tố _clean', conflictSkip: 'Bỏ qua',
      conflictAll: 'Áp dụng cho tất cả file trùng tên',
      leaveWarn: 'CleanCAD đang xử lý file. Rời trang sẽ huỷ quá trình.',
      footerPrivacy: 'Không kết nối mạng · Không lưu file',
      downloadExe: 'Tải bản Windows (.exe)',
      // field labels
      'f.filename': 'Tên file gốc', 'f.timestamp': 'Thời gian tạo', 'f.author': 'Tác giả', 'f.org': 'Tổ chức',
      'f.preprocessor': 'Bộ xuất (preprocessor)', 'f.software': 'Phần mềm', 'f.authorization': 'Người duyệt',
      'f.description': 'Mô tả', 'f.comment': 'Chú thích', 'f.person': 'Người (PERSON)',
      'f.organization': 'Tổ chức (ORGANIZATION)', 'f.address': 'Địa chỉ', 'f.date': 'Ngày', 'f.time': 'Giờ', 'f.timezone': 'Múi giờ',
      'f.startSection': 'Start section', 'f.productId': 'Mã sản phẩm (bên gửi)', 'f.receivingId': 'Mã sản phẩm (bên nhận)',
      'f.nativeSystem': 'Hệ thống gốc', 'f.modDate': 'Ngày sửa', 'f.machine': 'Máy tính', 'f.os': 'Hệ điều hành',
      'f.site': 'Site', 'f.user': 'Người dùng', 'f.partKey': 'Tên part (KEY)', 'f.path': 'Đường dẫn file',
      'f.stlHeader': 'Header STL', 'f.solidName': 'Tên solid', 'f.objectName': 'Tên object', 'f.groupName': 'Tên group',
      'f.mtllib': 'File vật liệu (mtllib)',
      // errors
      'err.notStep': 'Không phải file STEP hợp lệ (thiếu dòng ISO-10303-21).',
      'err.notIges': 'Không phải file IGES ASCII hợp lệ.',
      'err.igesCompressed': 'IGES dạng nén/nhị phân chưa được hỗ trợ.',
      'err.notXt': 'Không phải file Parasolid X_T dạng text hợp lệ.',
      'err.notStl': 'Không phải file STL hợp lệ.',
      'err.notObj': 'Không phải file OBJ dạng text.',
      'err.read': 'Không đọc được file: {msg}',
      'err.memory': 'Không đủ bộ nhớ để xử lý file này. Hãy xử lý ít file hơn mỗi lần.',
      'err.zipTooBig': 'Tổng dung lượng vượt 4 GB — giới hạn của ZIP. Hãy chọn "Ghi vào thư mục".',
      'err.folderDenied': 'Không có quyền ghi vào thư mục. Hãy chọn thư mục khác hoặc tải về ZIP.',
      'err.unknown': 'Lỗi không xác định: {msg}',
      'err.write': 'Ghi file lỗi: {msg}'
    },
    en: {
      tagline: 'Strip identifying info from CAD/3D files before sending them out',
      offlineBadge: '100% on your computer — files never leave it',
      dropTitle: 'Drop CAD/3D files here',
      dropHint: 'Multiple files and formats at once',
      pickFiles: 'Choose files…',
      filesTitle: 'Files',
      clearAll: 'Clear all',
      colName: 'File name', colFormat: 'Format', colSize: 'Size', colFound: 'Metadata', colStatus: 'Status',
      summary: '{n} files · {size}',
      remove: 'Remove this file',
      details: 'Show details',
      st_queued: 'Waiting', st_scanning: 'Scanning… {p}%', st_found: '{n} items found', st_clean: 'Already clean',
      st_error: 'Error', st_unsupported: 'Not supported', st_done: 'Exported ✓', st_skipped: 'Skipped', st_writeFail: 'Write failed',
      fieldCol: 'Field', valueCol: 'Current value', afterCol: 'After cleaning',
      emptyVal: '(empty)', keepVal: 'Kept', moreItems: '… and {n} more',
      noMeta: 'No identifying info found in this file.',
      exportTitle: 'Clean & export',
      outZip: 'Download as ZIP',
      outFolder: 'Write to a folder (choose output folder)',
      folderUnsupported: 'This browser cannot write to folders — use Chrome or Edge.',
      cleanNote: 'All identifying fields are blanked and dates set to 2000-01-01. Geometry is untouched and original files are never changed. File names are kept — check them before sending.',
      btnClean: 'Clean & export {n} files',
      btnCleanNone: 'No files to export yet',
      progScan: 'Scanning file {i}/{n}',
      progBuild: 'Cleaning {i}/{n}',
      progZip: 'Building ZIP — file {i}/{n}',
      progWrite: 'Writing file {i}/{n}',
      progPickFolder: 'Waiting for folder selection…',
      progFinish: 'Finishing…',
      elapsed: 'Elapsed {t}',
      fileProgress: '{name} — {p}%',
      resultTitle: 'Done',
      resultLine: '{ok} succeeded · {err} failed · {skip} skipped',
      resultZip: 'Downloaded {name}. Check your browser Downloads folder.',
      resultFolder: 'Written to folder "{name}".',
      conflictTitle: 'File already exists',
      conflictMsg: 'The output folder already has "{name}". What should happen?',
      conflictOriginal: 'This looks like the original file, so it cannot be overwritten.',
      conflictOverwrite: 'Overwrite', conflictSuffix: 'Add _clean suffix', conflictSkip: 'Skip',
      conflictAll: 'Apply to all name conflicts',
      leaveWarn: 'CleanCAD is still processing. Leaving will cancel it.',
      footerPrivacy: 'No network access · Nothing stored',
      downloadExe: 'Download Windows app (.exe)',
      'f.filename': 'Original file name', 'f.timestamp': 'Created', 'f.author': 'Author', 'f.org': 'Organization',
      'f.preprocessor': 'Preprocessor', 'f.software': 'Software', 'f.authorization': 'Authorization',
      'f.description': 'Description', 'f.comment': 'Comment', 'f.person': 'Person (PERSON)',
      'f.organization': 'Organization (ORGANIZATION)', 'f.address': 'Address', 'f.date': 'Date', 'f.time': 'Time', 'f.timezone': 'Time zone',
      'f.startSection': 'Start section', 'f.productId': 'Product ID (sender)', 'f.receivingId': 'Product ID (receiver)',
      'f.nativeSystem': 'Native system', 'f.modDate': 'Modified', 'f.machine': 'Machine', 'f.os': 'Operating system',
      'f.site': 'Site', 'f.user': 'User', 'f.partKey': 'Part name (KEY)', 'f.path': 'File path',
      'f.stlHeader': 'STL header', 'f.solidName': 'Solid name', 'f.objectName': 'Object name', 'f.groupName': 'Group name',
      'f.mtllib': 'Material file (mtllib)',
      'err.notStep': 'Not a valid STEP file (missing ISO-10303-21 line).',
      'err.notIges': 'Not a valid ASCII IGES file.',
      'err.igesCompressed': 'Compressed/binary IGES is not supported yet.',
      'err.notXt': 'Not a valid Parasolid X_T text file.',
      'err.notStl': 'Not a valid STL file.',
      'err.notObj': 'Not a text OBJ file.',
      'err.read': 'Cannot read file: {msg}',
      'err.memory': 'Not enough memory for this file. Process fewer files at a time.',
      'err.zipTooBig': 'Total size exceeds 4 GB, the ZIP limit. Choose "Write to a folder".',
      'err.folderDenied': 'No permission to write to that folder. Choose another folder or download a ZIP.',
      'err.unknown': 'Unknown error: {msg}',
      'err.write': 'Write failed: {msg}'
    }
  };

  let lang = 'vi';
  try { const saved = localStorage.getItem('cleancad.lang'); if (saved && DICT[saved]) lang = saved; } catch (e) { /* storage not available */ }

  function t(key, params) {
    let s = (DICT[lang] && DICT[lang][key]) || DICT.vi[key] || key;
    if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? params[k] : m));
    return s;
  }

  function apply(root) {
    (root || document).querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    (root || document).querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
    document.documentElement.lang = lang;
  }

  function setLang(l) {
    if (!DICT[l]) return;
    lang = l;
    try { localStorage.setItem('cleancad.lang', l); } catch (e) { /* ignore */ }
  }

  CC.i18n = { t, apply, setLang, get lang() { return lang; } };
})(globalThis.CC = globalThis.CC || {});
