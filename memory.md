# Memory — CleanCAD

## Thông tin dự án
- Repo: https://github.com/TonyNguyen91/CleanCAD (public, nhánh main)
- Mục tiêu: xoá metadata nhận dạng trong file STEP/STP, X_T, STL, OBJ, IGES ngay trên trình duyệt
- Phiên bản hiện tại: 0.1.0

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

## Quy ước & sở thích
- Giao diện song ngữ VI/EN, mặc định VI, nhớ lựa chọn
- Luôn hiện rõ tiến trình (thanh tổng + từng file, %, bước, thời gian) để người dùng không tưởng app bị đơ
- Ưu tiên Chrome; file 50–70 MB thường, tối đa ~300 MB; batch 5–7 file, tối đa ~30
- Không đưa thông tin cá nhân của người dùng vào PRD/app

## Cấu trúc file
- `PRD.md`, `memory.md`, `Progress.md`, `CHANGELOG.md`, `VERSION`

## Lỗi đã gặp & cách sửa

## Không làm
- Làm sạch hình học
- X_B, file gốc CATPart/prt/sldprt (ngoài phạm vi MVP)
