//go:build !windows

package main

import (
	"fmt"
	"os"
)

func fatal(err error) {
	fmt.Fprintln(os.Stderr, "CleanCAD:", err)
	os.Exit(1)
}
