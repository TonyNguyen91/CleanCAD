# Memory — CleanCAD

## Thông tin dự án
- Repo: https://github.com/TonyNguyen91/CleanCAD (public, nhánh main)
- Mục tiêu: xoá metadata nhận dạng trong file STEP/STP, X_T, STL, OBJ, IGES ngay trên trình duyệt
- Phiên bản hiện tại: 0.7.0

## Quyết định đã chốt
- [2026-12-12] Mặc định xoá trắng; trường bắt buộc có giá trị thì dùng giá trị tối thiểu (IGES `1H `, OBJ `o object_N` / `g group_N`) — để file vẫn hợp lệ
- [2026-12-12] Mọi mốc thời gian → 2000-01-01 00:00:00 (cả trong ZIP)
- [2026-12-12] Xuất: ZIP tự viết (store) hoặc chọn thư mục (File System Access API); trùng tên thì hỏi; không cho ghi đè file gốc
- [2026-12-12] Không tự kiểm tra lại file xuất — người dùng không cần
- [2026-12-12] OBJ `mtllib` giữ nguyên — xoá sẽ mất liên kết vật liệu
- [2026-12-12] Không dùng ES module — `file://` chặn module; dùng script thường, namespace `CC`
- [2026-12-12] Sửa file bằng danh sách edit {start,end,data} + ghép `Blob.slice` — không copy phần hình học, nhẹ RAM với file 300 MB
- [2026-12-12] CSP chỉ khoá mạng (`connect-src 'none'`), không khoá `script-src 'self'` vì có thể chặn script khi mở bằng `file://`
- [2026-12-12] Bật GitHub Pages
- [2026-12-12] STEP: quét toàn file (PERSON/ORGANIZATION/ADDRESS/ngày giờ/múi giờ nằm trong DATA); tên PRODUCT chưa làm (NICE TO HAVE)
- [2026-12-12] Bản Windows: launcher Go nhúng app web, server 127.0.0.1:47613 (bận → cổng ngẫu nhiên), mở Edge `--app` với profile riêng %LOCALAPPDATA%\CleanCAD\Browser; tự tắt khi trang ngừng gửi /__alive (ping bằng <img> vì CSP chặn fetch) — chọn Go vì biên dịch chéo ra 1 exe ~6 MB, không CGO
- [2026-12-12] Thư mục đầu ra + Cài đặt (v0.6.0): exe lưu `%LOCALAPPDATA%\CleanCAD\settings.json` (outputDir rỗng = Downloads\CleanCAD, outMode zip|folder); web lưu localStorage + handle thư mục trong IndexedDB
- [2026-12-12] Exe: index.html được server sửa `connect-src 'self'` + gắn meta `cleancad-token`; mọi /__api/ cần header X-CleanCAD-Token; ghi file theo chunk 8 MB vào `.cleancad-part` rồi rename
- [2026-12-12] Exe: hộp chọn thư mục qua PowerShell (script qua stdin, không dùng -EncodedCommand để tránh bị diệt virus nghi ngờ); bị chặn thì dán đường dẫn
- [2026-12-12] Người dùng chỉ chọn 2 cài đặt: thư mục + kiểu xuất (không làm: trùng tên mặc định, hậu tố, ngày thay thế, tự mở thư mục)
- [2026-12-13] Phân tích nguồn gốc (v0.7.0): (1) chuỗi ghi rõ tên phần mềm → chắc chắn; (2) dấu vân tay định dạng chỉ dùng đặc điểm CleanCAD KHÔNG sửa (để file sạch vẫn so được); tự học từ file ghi rõ phần mềm + gán tay, lưu localStorage `cleancad.origin`; ngưỡng ≥0.9 khá chắc, ≥0.75 có thể — không viết sẵn quy tắc từng phần mềm vì chưa có file mẫu thật
- [2026-12-13] STEP: khi viết lại câu lệnh giữ nguyên kiểu `#1=` / `#1 = ` (là dấu vân tay)
- [2026-12-12] exe chưa ký số → SmartScreen cảnh báo; chưa có icon riêng (không cài được công cụ tạo resource)
- [2026-12-12] OBJ: tên đã có dạng object_N/group_N coi là sạch

## Quy ước & sở thích
- Giao diện song ngữ VI/EN, mặc định VI, nhớ lựa chọn
- Luôn hiện rõ tiến trình (thanh tổng + từng file, %, bước, thời gian) để người dùng không tưởng app bị đơ
- Ưu tiên Chrome; file 50–70 MB thường, tối đa ~300 MB; batch 5–7 file, tối đa ~30
- Không đưa thông tin cá nhân của người dùng vào PRD/app

## Cấu trúc file
- `index.html` — trang chính, CSP khoá mạng
- `css/style.css` — giao diện
- `js/i18n.js` — từ điển VI/EN (`CC.i18n`)
- `js/util.js` — đọc byte theo chunk, `applyEdits`, CRC32 (`CC.util`)
- `js/formats/registry.js` — danh sách định dạng; mỗi file trong `js/formats/` gắn `scan()`
- `js/formats/step.js|iges.js|xt.js|stl.js|obj.js` — bộ quét + tạo edit từng định dạng
- `tests/run.js` — kiểm thử Node (`node tests/run.js [--perf] [-v]`), kể cả chunk 1–64 byte
- `js/settings.js` — cài đặt + adapter thư mục đích (exe API / FS Access handle) (`CC.settings`)
- `js/origin.js` — phân tích nguồn gốc: KNOWN regex, trích dấu vân tay 5 định dạng, học/so khớp (`CC.origin`)
- `js/zip.js` — ZIP store tự viết, thời gian 2000-01-01, giới hạn 4 GB (`CC.zip`)
- `js/output.js` — tải về / ghi thư mục, hỏi khi trùng tên, nhận diện file gốc bằng size+lastModified (`CC.output`)
- `js/app.js` — giao diện, hàng đợi quét, xuất; `APP_VERSION`
- `desktop/` — launcher Go (`main.go` server + mở Edge, `api.go` API nội bộ, `sys_windows.go`/`sys_other.go` hộp lỗi, chọn thư mục, Explorer), `build.sh` copy app web vào `desktop/web/` rồi build `dist/CleanCAD.exe`
- `dist/CleanCAD.exe` — bản Windows đã build (commit vào repo để tải qua GitHub Pages)
- `PRD.md`, `memory.md`, `Progress.md`, `CHANGELOG.md`, `VERSION`

## Lỗi đã gặp & cách sửa
- [2026-12-13] v0.6.0: người dùng gặp "Cannot read properties of undefined (reading 'exe')" — `js/settings.js` không được tải (nghi trình duyệt trộn file cũ/mới trong cache). Sửa: gắn `?v=<version>` cho mọi css/js trong index.html (bump tự cập nhật) + app kiểm tra thiếu module và báo rõ
- [2026-12-12] Môi trường cloud chặn API bật GitHub Pages (403) — người dùng tự bật: Settings → Pages → Deploy from branch → main / (root)
- [2026-12-12] Môi trường cloud của Claude bị proxy chặn push tag (HTTP 403) — commit vẫn push được; tag giữ ở clone, người dùng tự `git push --tags` hoặc tạo release trên GitHub

## Không làm
- Làm sạch hình học
- X_B, file gốc CATPart/prt/sldprt (ngoài phạm vi MVP)
