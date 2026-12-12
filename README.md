# CleanCAD

Xoá thông tin nhận dạng (người tạo, công ty, phần mềm, đường dẫn, thời gian) trong file CAD/3D — STEP, X_T, STL, OBJ, IGES — ngay trên trình duyệt. File không rời khỏi máy.

Strip identifying metadata from CAD/3D files in the browser. Files never leave your computer.

## Dùng thế nào
- Online: https://tonynguyen91.github.io/CleanCAD/ (sau khi bật GitHub Pages)
- Offline: tải repo về, mở `index.html` bằng Chrome

Kéo thả file → xem metadata tìm được → **Làm sạch & xuất** → tải ZIP hoặc ghi vào thư mục.

## Kiểm thử
```
node tests/run.js          # 6 file mẫu
node tests/run.js --perf   # thêm đo tốc độ file 100 MB
```

Chi tiết: [PRD.md](PRD.md) · [CHANGELOG.md](CHANGELOG.md)
