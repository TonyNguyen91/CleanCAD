#!/bin/bash
# Build CleanCAD.exe (Windows 10/11, 64-bit) từ app web ở thư mục gốc.
# Cần Go >= 1.22. Chạy:  bash desktop/build.sh
set -euo pipefail
cd "$(dirname "$0")"
V=$(tr -d '[:space:]' < ../VERSION)
rm -rf web && mkdir web
cp -r ../index.html ../css ../js web/
mkdir -p ../dist
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -buildvcs=false \
  -ldflags "-s -w -H windowsgui -X main.version=$V" -o ../dist/CleanCAD.exe .
rm -rf web
echo "Đã build dist/CleanCAD.exe v$V ($(du -h ../dist/CleanCAD.exe | cut -f1))"
