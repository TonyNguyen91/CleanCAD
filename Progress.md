# Progress — CleanCAD

## Phiên 2026-12-12 19:50 — v0.4.0
### ✅ Đã làm
- MVP đủ Feature 1–3: nạp nhiều file, quét metadata 6 định dạng, làm sạch + xuất ZIP / ghi thư mục
- Hộp thoại trùng tên (Ghi đè / _clean / Bỏ qua + áp dụng tất cả), chặn ghi đè file gốc
- Thanh tiến trình tổng + từng file, %, thời gian chạy; cảnh báo khi đóng tab lúc đang xử lý
- Song ngữ VI/EN
- Kiểm thử: `node tests/run.js` (6 file mẫu, chunk 1–64 byte), thử trên Chrome headless với file 280 MB

### 🔄 Đang dở
- (không)

### 🐞 Lỗi còn tồn
- Chưa thử với file CAD thật (CATIA / Onshape / NX / SolidWorks xuất ra) — cần anh thử Tuần 1
- Tag git (v0.1.0…) chưa lên GitHub do môi trường cloud chặn push tag

### ➡️ Bước tiếp theo
1. Anh thử với batch file thật, mở lại file sạch trong CAD
2. Feature 4 — tuỳ chọn từng trường
3. Feature 5 — xem trước / sau + báo cáo

### 📝 Ghi chú cho phiên sau
- Thời gian sửa tay hiện tại (mục ⑧) còn TBD
- Tên PRODUCT trong STEP chưa làm sạch (NICE TO HAVE)

## Phiên 2026-12-12 19:30 — v0.1.0
### ✅ Đã làm
- Kết nối repo GitHub, thêm `.gitignore`
- Phỏng vấn và viết `PRD.md` (①→⑨)
- Tạo `memory.md`, `Progress.md`, `CHANGELOG.md`, `VERSION`

### 🔄 Đang dở
- Code MVP (Feature 1–3)

### 🐞 Lỗi còn tồn

### ➡️ Bước tiếp theo
1. Feature 1 — giao diện, nạp file, song ngữ, thanh tiến trình
2. Feature 2 — quét metadata
3. Feature 3 — làm sạch, xuất ZIP / thư mục

### 📝 Ghi chú cho phiên sau
- Thời gian sửa tay hiện tại (mục ⑧) còn TBD
