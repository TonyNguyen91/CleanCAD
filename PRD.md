# PRD — CleanCAD

> Mô tả ngắn: App chạy trên trình duyệt, xoá thông tin nhận dạng (người tạo, công ty, phần mềm, đường dẫn, thời gian) trong file CAD/3D trước khi gửi ra ngoài. File không rời khỏi máy.

---

## ① Overview

- **App name:** CleanCAD
- **Tagline:** Xoá thông tin nhận dạng trong file CAD/3D trước khi gửi ra ngoài.
- **Problem:** File gửi cho nhà cung cấp/khách hàng mang theo tên người vẽ, tên công ty, tên + phiên bản phần mềm, đường dẫn thư mục trên máy, tên file gốc, mốc thời gian, ghi chú. Hiện phải sửa tay bằng trình soạn thảo văn bản — chậm, dễ sót, dễ làm hỏng file.
- **Solution:** Kéo thả nhiều file vào trình duyệt → app liệt kê metadata tìm được → bấm một nút để xoá trắng → xuất ZIP hoặc ghi thẳng vào thư mục. Phần hình học giữ nguyên từng byte. Chạy offline 100%.
- **Định dạng:** STEP (.step, .stp), Parasolid text (.x_t, .xmt_txt), STL (ASCII + nhị phân), OBJ, IGES (.igs, .iges)
- **Ngoài phạm vi:** làm sạch hình học; X_B (Parasolid nhị phân); file gốc CATPart/prt/sldprt…
- **Platform:** Web (trình duyệt máy tính, ưu tiên Chrome) + file `CleanCAD.exe` chạy trực tiếp trên Windows 10/11

---

## ② Target User

**Persona chính:**
- Kỹ sư thiết kế / kỹ thuật viên thường gửi file CAD/3D cho nhà cung cấp, xưởng gia công, khách hàng.
- Hằng ngày: xuất file từ phần mềm CAD rồi gửi ra ngoài, thường nhiều file một lúc (5–7 file, tối đa ~30).
- Nỗi đau: sửa metadata bằng tay mất thời gian, dễ sót, có thể làm hỏng file.
- Tool hiện tại: sửa tay bằng trình soạn thảo văn bản.
- Quy định công ty bắt buộc: không có.

---

## ③ Features & User Stories

### 🟢 MUST (MVP)

#### Feature 1: Nạp nhiều file
**Story:** Là kỹ sư, tôi muốn kéo thả hoặc chọn nhiều file (lẫn định dạng) một lúc, để xử lý cả batch trong một lần.

**Done khi:**
- ✅ Kéo thả hoặc bấm chọn nhiều file; nạp thêm file được nhiều lần
- ✅ Tự nhận định dạng theo đuôi file, kiểm tra nội dung (STL tự phân biệt ASCII/nhị phân)
- ✅ Bảng danh sách: tên, định dạng, dung lượng, trạng thái; xoá từng file / xoá hết
- ✅ Giao diện song ngữ Việt/Anh, nhớ lựa chọn
- ❌ Nạp cả thư mục con

#### Feature 2: Quét và hiển thị metadata
**Story:** Là kỹ sư, tôi muốn thấy trong file đang chứa thông tin gì, để biết cái gì sẽ bị xoá.

**Done khi:**
- ✅ STEP: FILE_NAME (tên file, thời gian, tác giả, tổ chức, preprocessor, phần mềm, người duyệt), FILE_DESCRIPTION, chú thích `/* */`; trong DATA: PERSON, ORGANIZATION, ADDRESS, CALENDAR_DATE, ORDINAL_DATE, LOCAL_TIME, múi giờ (COORDINATED_UNIVERSAL_TIME_OFFSET → UTC+0)
- ✅ IGES: Start section; Global section (product ID gửi/nhận, tên file, native system, preprocessor, ngày tạo, ngày sửa, tác giả, tổ chức)
- ✅ X_T: header PART1 (MC, MC_MODEL, MC_ID, OS, OS_RELEASE, FRU, APPL, SITE, USER, KEY, FILE, DATE)
- ✅ STL: header 80 byte (nhị phân) / tên sau `solid`, `endsolid` (ASCII)
- ✅ OBJ: dòng chú thích `#`, tên object `o`, tên group `g`; `mtllib` chỉ hiển thị (giữ nguyên để không mất liên kết vật liệu)
- ✅ Mỗi file hiện số trường tìm thấy, bấm để xem chi tiết; file không có metadata → "đã sạch"
- ❌ Tên part/product trong STEP (để NICE TO HAVE)

#### Feature 3: Làm sạch hàng loạt và xuất
**Story:** Là kỹ sư, tôi muốn bấm một nút để làm sạch tất cả và lấy file ra, để gửi đi ngay.

**Done khi:**
- ✅ Mặc định **xoá trắng** mọi trường nhận dạng; trường mà định dạng bắt buộc phải có giá trị thì dùng giá trị trung tính tối thiểu (IGES: `1H ` một dấu cách; OBJ: `o object_N`, `g group_N`)
- ✅ Mọi mốc thời gian đưa về **2000-01-01 00:00:00** theo đúng định dạng ngày của từng loại file (kể cả thời gian trong file ZIP)
- ✅ Phần hình học giữ nguyên từng byte; không bao giờ ghi đè file gốc
- ✅ Xuất 1: tải về **ZIP** (tự viết, không thư viện)
- ✅ Xuất 2: **chọn thư mục output** (Chrome/Edge). Trùng tên → hỏi: Ghi đè / Thêm hậu tố `_clean` / Bỏ qua, có ô "áp dụng cho tất cả". Nếu file trùng tên chính là file gốc → không cho ghi đè
- ✅ Báo cáo cuối: X thành công, Y lỗi, Z bỏ qua
- ❌ Tự kiểm tra lại file xuất (đã thống nhất không cần)

#### Feature 6: Bản Windows `CleanCAD.exe`
**Story:** Là kỹ sư, tôi muốn bấm đúp một file `.exe` là dùng được CleanCAD, không cần mở trình duyệt hay vào link.

**Done khi:**
- ✅ Một file exe duy nhất, không cài đặt, không cần quyền admin, chạy trên Windows 10/11
- ✅ Nhúng toàn bộ app web; mở thành cửa sổ riêng bằng Edge (có sẵn trên Windows), không thanh địa chỉ
- ✅ Chỉ phục vụ nội bộ trên 127.0.0.1, không kết nối ra ngoài; đóng cửa sổ là tắt hẳn
- ✅ Bấm đúp lần nữa khi đang chạy → mở thêm cửa sổ, không lỗi
- ✅ Không có Edge → thử Chrome → mở trình duyệt mặc định
- ✅ Bản web (GitHub Pages) có link tải `CleanCAD.exe`
- ❌ Chữ ký số (cần chứng thư trả phí); icon riêng cho exe (để sau)

#### Feature 7: Thư mục đầu ra mặc định + Cài đặt
**Story:** Là kỹ sư, tôi muốn file sạch luôn vào một thư mục cố định và mở nhanh thư mục đó, để không phải chọn lại mỗi lần.

**Done khi:**
- ✅ Nút **📂 Thư mục đầu ra** trên thanh trên cùng
  - Exe: mở Explorer tới thư mục đầu ra (mặc định `Downloads\CleanCAD`, tự tạo nếu chưa có)
  - Web: chọn và ghi nhớ thư mục; lần sau xuất ghi thẳng vào đó (Chrome có thể hỏi lại quyền khi mở lại trang)
- ✅ Hộp **⚙ Cài đặt**: thư mục đầu ra mặc định (chọn / về mặc định; exe cho dán đường dẫn), kiểu xuất mặc định (ZIP / từng file vào thư mục)
- ✅ Exe: file ZIP cũng lưu thẳng vào thư mục đầu ra; xuất xong có nút "Mở thư mục"
- ✅ Cài đặt lưu trên máy (exe: `%LOCALAPPDATA%\CleanCAD\settings.json`; web: bộ nhớ trình duyệt)
- ❌ Tự mở thư mục sau khi xuất; trùng tên mặc định; đổi hậu tố; đổi ngày thay thế

#### Feature 8: Phân tích nguồn gốc
**Story:** Là kỹ sư, tôi muốn biết một file (kể cả file đã sạch metadata) nhiều khả năng được xuất từ phần mềm CAD nào, để hiểu file nhận về và biết file mình gửi đi còn lộ gì.

**Done khi:**
- ✅ Nhận diện **chuỗi ghi rõ** tên phần mềm (header STEP, Global IGES, APPL của X_T, header STL, chú thích OBJ) → "chắc chắn", ghi chú là sẽ bị xoá khi làm sạch
- ✅ Trích **dấu vân tay định dạng** (phần CleanCAD không sửa): cách viết số, cách đánh ID, chuẩn STEP, dung sai, loại entity, tham số IGES, phiên bản Parasolid, kiểu pháp tuyến STL, kiểu mặt OBJ, kiểu xuống dòng…
- ✅ **Tự học trên máy**: file nào ghi rõ phần mềm thì dấu vân tay của nó được ghi nhớ; file không ghi rõ được so với dữ liệu đã học → "có thể là X (độ giống %)"
- ✅ Gán nguồn gốc bằng tay cho một file để dạy app
- ✅ Cột "Nguồn gốc" trong bảng + chi tiết bằng chứng; cảnh báo nếu file sau khi làm sạch vẫn giống dấu vân tay của phần mềm đã biết
- ✅ Cài đặt: xem số mẫu đã học, xoá dữ liệu học
- ❌ Bộ quy tắc dựng sẵn cho từng phần mềm (chưa có file mẫu thật để kiểm chứng); chia sẻ dữ liệu học cho cả team (để sau)

### 🔵 SHOULD

#### Feature 4: Tuỳ chọn từng trường
**Story:** Là kỹ sư, tôi muốn chọn trường nào giữ/xoá và tự nhập giá trị thay thế, để linh hoạt theo từng khách hàng.

**Done khi:**
- ✅ Tick chọn từng trường, nhập giá trị thay thế
- ❌ Lưu preset (để NICE TO HAVE)

#### Feature 5: Xem trước / sau
**Story:** Là kỹ sư, tôi muốn so sánh giá trị trước và sau khi làm sạch, để yên tâm trước khi gửi.

**Done khi:**
- ✅ Bảng trước/sau cho từng file, báo cáo các trường đã đổi
- ❌ Xem hình 3D

### 🟠 NICE TO HAVE

- [ ] Đổi tên part/product bên trong STEP (mã dự án trong tên part)
- [ ] Lưu cấu hình làm sạch (preset)
- [ ] Đổi tên file khi xuất (hậu tố `_clean`…)
- [ ] Hỗ trợ X_B (Parasolid nhị phân)

---

## ④ Tech Stack

| Layer | Tech | Lý do chọn |
|---|---|---|
| Frontend | HTML + CSS + JavaScript thuần, song ngữ VI/EN | Mở `index.html` là chạy, không build |
| Xử lý file | JS tự viết, đọc theo từng đoạn (chunk) và ghép lại bằng `Blob.slice` | Chỉ thay đúng đoạn metadata, phần còn lại không copy, file 300 MB vẫn nhẹ RAM |
| ZIP | Tự viết (store, không nén, CRC32) | Không cần thư viện |
| Ghi ra thư mục | File System Access API | Ghi thẳng vào thư mục, Chrome/Edge |
| Backend / DB / Auth | Không có | Offline, file không rời máy |
| Hosting | GitHub Pages + chạy local bằng file `index.html` | Cả team dùng qua link |
| Bản Windows | Go (biên dịch chéo, không CGO) nhúng app web + mở Edge `--app` | 1 file ~7 MB, không cần cài, sửa web là exe cập nhật theo |

Không dùng ES module (`type="module"` bị chặn khi mở bằng `file://`) → dùng script thường, chung namespace `CC`.

---

## ⑤ Integration Points

Không có tích hợp bên thứ 3. App không gọi API, không gửi dữ liệu đi đâu.

---

## ⑥ Non-Functional Requirements

- **Performance:** file thường 50–70 MB, lớn nhất ~300 MB; batch thường 5–7 file, tối đa ~30 file.
  - IGES, X_T, STL nhị phân: chỉ đọc/sửa đoạn đầu (+ cuối với IGES) → gần như tức thì.
  - STEP, OBJ, STL ASCII: phải quét hết file vì thông tin có thể nằm rải rác (PERSON/ORGANIZATION trong DATA, chú thích `#`…) → mục tiêu ≤ 10 s cho file 300 MB (đo thực tế trên Chrome: STEP 280 MB + STL 280 MB quét xong trong ~5,5 s, tạo ZIP ~3,5 s).
- **Tiến trình (bắt buộc):** luôn hiển thị rõ app đang làm gì — thanh tiến trình tổng + thanh tiến trình từng file, % và tên file đang xử lý, bước hiện tại (đang quét / đang làm sạch / đang nén / đang ghi), thời gian đã chạy. Giao diện không bị treo (xử lý theo chunk, nhường luồng giữa các chunk).
- **Security:** không kết nối mạng (CSP `connect-src 'none'`), không CDN, không analytics.
- **Toàn vẹn file:** phần hình học giữ nguyên từng byte; không ghi đè file gốc.
- **Responsive:** desktop (≥ 1280 px).
- **Concurrency / Uptime:** không áp dụng (chạy riêng trên máy từng người; link Pages do GitHub đảm bảo).

---

## ⑦ Edge Cases & Error States

| Tình huống | Hành vi mong muốn |
|---|---|
| File không thuộc định dạng hỗ trợ | Đánh dấu "không hỗ trợ", bỏ qua; file khác vẫn chạy |
| Đuôi đúng nhưng nội dung sai / hỏng | Báo lỗi riêng file đó, không xuất |
| STL không rõ ASCII hay nhị phân | Tự nhận theo nội dung (kích thước = 84 + 50×số tam giác → nhị phân) |
| File không có metadata | Báo "đã sạch", vẫn cho xuất |
| File quá lớn so với RAM | Báo lỗi rõ ràng, gợi ý xử lý ít file hơn |
| Huỷ chọn thư mục / Chrome từ chối quyền ghi | Báo lỗi, gợi ý tải ZIP |
| Thư mục output trùng tên file | Hỏi: Ghi đè / `_clean` / Bỏ qua (+ áp dụng cho tất cả) |
| File trùng tên chính là file gốc | Không cho ghi đè, chỉ `_clean` hoặc bỏ qua |
| Hai file cùng tên trong một batch | Trong ZIP tự đổi thành `ten_2.ext` |
| Tổng dung lượng ZIP > 4 GB | Báo lỗi, gợi ý dùng chế độ ghi ra thư mục |
| Batch có file lỗi | File tốt vẫn xuất; báo cáo tổng X thành công / Y lỗi |
| Trình duyệt không hỗ trợ ghi thư mục | Ẩn lựa chọn thư mục, chỉ cho ZIP |
| Tên file chứa thông tin nhận dạng | Chỉ cảnh báo, giữ nguyên tên (đổi tên là NICE TO HAVE) |
| Đóng tab khi đang xử lý | Trình duyệt hỏi xác nhận |
| Exe: Windows SmartScreen cảnh báo (exe chưa ký số) | Hướng dẫn bấm More info → Run anyway; máy công ty có thể cần IT cho phép |
| Exe: cổng 47613 bị chương trình khác chiếm | Tự chọn cổng ngẫu nhiên |
| Exe: hộp chọn thư mục không mở được (PowerShell bị chặn) | Cho dán đường dẫn thư mục trong Cài đặt |
| Thư mục đầu ra đã bị xoá / ổ đĩa rút ra | Exe tự tạo lại; không tạo được → báo lỗi, gợi ý chọn thư mục khác |
| Phân tích nguồn gốc chưa có dữ liệu học | Hiện "Chưa xác định" + gợi ý nạp vài file gốc (chưa làm sạch) của từng phần mềm để app học |
| Exe: máy không có Edge | Dùng Chrome; không có thì mở trình duyệt mặc định |

---

## ⑧ Success Metrics

- **Tuần 1:** làm sạch được batch 5–7 file thật đủ 6 định dạng, mở lại trong CAD vẫn ổn, không còn tên người / tên phần mềm.
- **Tháng 1:** cả team dùng CleanCAD qua link GitHub Pages thay cho sửa tay.
- **Tháng 3:** không còn lần gửi file nào bị lộ thông tin; thời gian làm sạch một batch < 30 giây (thời gian sửa tay hiện tại: TBD).

---

## ⑨ Constraints & Assumptions

**Giới hạn:**
- Budget: 0 (không dùng dịch vụ trả phí)
- Timeline: TBD — đề xuất MVP (Feature 1–3) trong 1 phiên, SHOULD ở các phiên sau
- Team size: 1 người dùng/duyệt + Claude viết code
- Tech constraints: chỉ chạy trong trình duyệt, ưu tiên Chrome; không thư viện ngoài; ZIP tối đa 4 GB

**Assumptions (giả định):**
- File được xuất đúng chuẩn bởi phần mềm CAD (STEP ISO 10303-21 dạng text, IGES dạng ASCII fixed 80 cột, X_T dạng text).
- Trường bị xoá trắng không làm phần mềm CAD từ chối mở file (cần kiểm chứng ở Tuần 1 với file thật).
- Tên part/product trong STEP chưa được làm sạch ở MVP.

---

## Changelog

| Ngày | Thay đổi | Người cập nhật |
|---|---|---|
| 2026-12-12 | v1 — draft đầu tiên (v0.1.0) | Tung + Claude |
| 2026-12-12 | v0.2.0 — Giao diện, nạp nhiều file, song ngữ VI/EN, thanh tiến trình | Claude |
| 2026-12-12 | v0.3.0 — Quét metadata 6 định dạng: STEP, IGES, X_T, STL ASCII/nhị phân, OBJ | Claude |
| 2026-12-12 | v0.4.0 — Làm sạch và xuất: ZIP hoặc ghi vào thư mục, hỏi khi trùng tên, chặn ghi đè file gốc | Claude |
| 2026-12-12 | v0.5.0 — Bản Windows CleanCAD.exe: 1 file, không cài đặt, mở cửa sổ riêng bằng Edge | Claude |
| 2026-12-12 | v0.6.0 — Nút Thư mục đầu ra + hộp Cài đặt (thư mục mặc định, kiểu xuất mặc định) | Claude |
| 2026-12-13 | v0.7.0 — Phân tích nguồn gốc: nhận diện tên phần mềm ghi trong file + dấu vân tay định dạng tự học, gán nguồn gốc bằng tay | Claude |
