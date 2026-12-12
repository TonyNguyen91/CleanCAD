package main

import (
	"errors"
	"os"
	"os/exec"
	"strings"
	"syscall"
	"unsafe"
)

const createNoWindow = 0x08000000

// Hiện hộp thoại lỗi (exe chạy không có cửa sổ console)
func fatal(err error) {
	user32 := syscall.NewLazyDLL("user32.dll")
	box := user32.NewProc("MessageBoxW")
	title, _ := syscall.UTF16PtrFromString("CleanCAD")
	msg, _ := syscall.UTF16PtrFromString("CleanCAD không khởi động được / could not start:\n\n" + err.Error())
	box.Call(0, uintptr(unsafe.Pointer(msg)), uintptr(unsafe.Pointer(title)), 0x10)
	os.Exit(1)
}

func canPickNative() bool { return true }

// Hộp chọn thư mục của Windows (qua PowerShell, script đưa vào stdin, không hiện cửa sổ console)
const pickScript = `Add-Type -AssemblyName System.Windows.Forms
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$f = New-Object System.Windows.Forms.Form; $f.TopMost = $true; $f.ShowInTaskbar = $false; $f.Opacity = 0; $f.StartPosition = 'CenterScreen'; $f.Show(); $f.Activate()
$d = New-Object System.Windows.Forms.FolderBrowserDialog; $d.Description = 'CleanCAD'; $d.ShowNewFolderButton = $true
if ($env:CLEANCAD_INIT -and (Test-Path -LiteralPath $env:CLEANCAD_INIT)) { $d.SelectedPath = $env:CLEANCAD_INIT }
$r = $d.ShowDialog($f); $f.Close()
if ($r -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output ('OK:' + $d.SelectedPath) } else { Write-Output 'CANCEL' }

`

func pickFolderNative(initial string) (string, bool, error) {
	cmd := exec.Command("powershell.exe", "-NoProfile", "-NonInteractive", "-STA", "-Command", "-")
	cmd.Stdin = strings.NewReader(pickScript)
	cmd.Env = append(os.Environ(), "CLEANCAD_INIT="+initial)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: createNoWindow}
	out, err := cmd.Output()
	if err != nil {
		return "", false, err
	}
	for _, line := range strings.Split(strings.ReplaceAll(string(out), "\r", ""), "\n") {
		line = strings.TrimPrefix(strings.TrimSpace(line), "\ufeff")
		if strings.HasPrefix(line, "OK:") {
			return strings.TrimPrefix(line, "OK:"), true, nil
		}
		if line == "CANCEL" {
			return "", false, nil
		}
	}
	return "", false, errors.New("no answer from folder dialog")
}

func openExplorer(dir string) error {
	return exec.Command("explorer.exe", dir).Start()
}
