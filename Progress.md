# Progress — CleanCAD

## Phiên 2026-12-13 17:20 — v0.7.0
### ✅ Đã làm
- v0.6.1: sửa lỗi "reading 'exe'" (thiếu js/settings.js) — gắn ?v= cho css/js, báo rõ file thiếu
- v0.7.0: Phân tích nguồn gốc — cột Nguồn gốc, khung chi tiết (bằng chứng, dấu vân tay, cảnh báo còn lộ sau khi làm sạch), gán tay, xoá dữ liệu học trong Cài đặt
- Test Node: file sạch của 5 định dạng được nhận ra đúng phần mềm từ mẫu đã học

### 🔄 Đang dở
- (không)

### 🐞 Lỗi còn tồn
- Độ chính xác nguồn gốc mới thử trên file mẫu tự tạo — cần file thật từ Onshape / CATIA / NX… để kiểm chứng
- Chưa thử exe v0.6.x/v0.7.0 trên Windows thật

### ➡️ Bước tiếp theo
1. Anh nạp file gốc thật của từng phần mềm để app học, rồi thử với file đã sạch
2. (Đề xuất) Chia sẻ dữ liệu học cho cả team (xuất/nhập file)
3. Feature 4, 5

### 📝 Ghi chú cho phiên sau
- Sửa web xong nhớ chạy `bash desktop/build.sh`

## Phiên 2026-12-12 22:35 — v0.6.0
### ✅ Đã làm
- Nút 📂 Thư mục đầu ra (exe: mở Explorer; web: chọn & nhớ thư mục)
- Hộp ⚙ Cài đặt: thư mục đầu ra mặc định, kiểu xuất mặc định
- Exe: ZIP lưu thẳng vào thư mục đầu ra, nút "Mở thư mục" sau khi xuất
- Test: exe (bản Linux) qua 127.0.0.1 — đặt thư mục, xuất từng file / trùng tên / ZIP, API không token bị chặn; web với thư mục giả lập

### 🔄 Đang dở
- (không)

### 🐞 Lỗi còn tồn
- Chưa thử trên Windows thật: hộp chọn thư mục PowerShell, mở Explorer
- GitHub Pages chưa bật

### ➡️ Bước tiếp theo
1. Anh thử CleanCAD.exe v0.6.0 trên Windows
2. Thử batch file CAD thật
3. Feature 4, 5

### 📝 Ghi chú cho phiên sau
- Sửa web xong nhớ chạy `bash desktop/build.sh`

## Phiên 2026-12-12 21:50 — v0.5.0
### ✅ Đã làm
- Bản Windows `dist/CleanCAD.exe` (Feature 6): nhúng app web, mở cửa sổ Edge riêng, tự tắt khi đóng cửa sổ
- Link tải exe ở footer bản web (chỉ hiện trên https)
- Kiểm tra server nội bộ trên Linux: chặn Host lạ, chặn đọc file ngoài, mở lần 2 không lỗi, luồng ZIP/thư mục chạy qua 127.0.0.1

### 🔄 Đang dở
- (không)

### 🐞 Lỗi còn tồn
- Chưa chạy thử exe trên Windows thật
- GitHub Pages chưa bật (người dùng cần tự bật)

### ➡️ Bước tiếp theo
1. Anh chạy thử CleanCAD.exe trên Win 10/11, báo lỗi nếu có
2. Thử batch file CAD thật
3. Feature 4, 5

### 📝 Ghi chú cho phiên sau
- Mỗi lần sửa app web phải chạy lại `bash desktop/build.sh` để exe cập nhật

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
