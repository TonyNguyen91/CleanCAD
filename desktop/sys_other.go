//go:build !windows

package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"runtime"
)

func fatal(err error) {
	fmt.Fprintln(os.Stderr, "CleanCAD:", err)
	os.Exit(1)
}

func canPickNative() bool { return false }

func pickFolderNative(initial string) (string, bool, error) {
	return "", false, errors.New("folder dialog is only available on Windows")
}

func openExplorer(dir string) error {
	if runtime.GOOS == "darwin" {
		return exec.Command("open", dir).Start()
	}
	return exec.Command("xdg-open", dir).Start()
}
