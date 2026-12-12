package main

import (
	"os"
	"syscall"
	"unsafe"
)

// Hiện hộp thoại lỗi (exe chạy không có cửa sổ console)
func fatal(err error) {
	user32 := syscall.NewLazyDLL("user32.dll")
	box := user32.NewProc("MessageBoxW")
	title, _ := syscall.UTF16PtrFromString("CleanCAD")
	msg, _ := syscall.UTF16PtrFromString("CleanCAD không khởi động được / could not start:\n\n" + err.Error())
	box.Call(0, uintptr(unsafe.Pointer(msg)), uintptr(unsafe.Pointer(title)), 0x10)
	os.Exit(1)
}
