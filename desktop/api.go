package main

// API nội bộ cho bản exe: cài đặt, chọn / mở thư mục đầu ra, ghi file sạch.
// Mọi request phải có header X-CleanCAD-Token đúng với token của phiên chạy.

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"unicode"
)

type settings struct {
	OutputDir string `json:"outputDir"` // "" = mặc định Downloads\CleanCAD
	OutMode   string `json:"outMode"`   // "zip" | "folder"
}

type api struct {
	token string
	mu    sync.Mutex
	s     settings
}

func newAPI(token string) *api {
	a := &api{token: token, s: settings{OutMode: "zip"}}
	if b, err := os.ReadFile(settingsFile()); err == nil {
		_ = json.Unmarshal(b, &a.s)
	}
	if a.s.OutMode != "folder" {
		a.s.OutMode = "zip"
	}
	return a
}

func settingsFile() string {
	base, err := os.UserCacheDir()
	if err != nil {
		base = os.TempDir()
	}
	return filepath.Join(base, "CleanCAD", "settings.json")
}

func defaultOutputDir() string {
	home, err := os.UserHomeDir()
	if err != nil {
		home = os.TempDir()
	}
	return filepath.Join(home, "Downloads", "CleanCAD")
}

func (a *api) outDir() string {
	if a.s.OutputDir != "" {
		return a.s.OutputDir
	}
	return defaultOutputDir()
}

func (a *api) save() error {
	if err := os.MkdirAll(filepath.Dir(settingsFile()), 0o755); err != nil {
		return err
	}
	b, _ := json.MarshalIndent(a.s, "", "  ")
	return os.WriteFile(settingsFile(), b, 0o644)
}

type apiErr struct {
	Key   string `json:"key"`
	Error string `json:"error"`
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func fail400(w http.ResponseWriter, key string, err error) {
	msg := ""
	if err != nil {
		msg = err.Error()
	}
	writeJSON(w, http.StatusBadRequest, apiErr{Key: key, Error: msg})
}

// Tên file an toàn trên Windows, không cho thoát ra ngoài thư mục
func safeName(n string) bool {
	if n == "" || len(n) > 240 || n == "." || n == ".." {
		return false
	}
	if strings.ContainsAny(n, `<>:"/\|?*`) || strings.HasSuffix(n, ".") || strings.HasSuffix(n, " ") {
		return false
	}
	for _, r := range n {
		if unicode.IsControl(r) {
			return false
		}
	}
	return true
}

// Thư mục ghi được: tạo nếu chưa có, thử ghi một file tạm
func checkDir(dir string) error {
	if !filepath.IsAbs(dir) {
		return errors.New("not an absolute path")
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	f, err := os.CreateTemp(dir, ".cleancad-test-*")
	if err != nil {
		return err
	}
	name := f.Name()
	f.Close()
	return os.Remove(name)
}

func (a *api) settingsJSON() map[string]any {
	return map[string]any{"outputDir": a.outDir(), "isDefault": a.s.OutputDir == "", "outMode": a.s.OutMode, "canPick": canPickNative()}
}

func (a *api) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if subtle.ConstantTimeCompare([]byte(r.Header.Get("X-CleanCAD-Token")), []byte(a.token)) != 1 {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	q := r.URL.Query()

	switch r.URL.Path {
	case "/__api/settings":
		if r.Method == http.MethodPost {
			var in struct {
				OutputDir *string `json:"outputDir"`
				OutMode   *string `json:"outMode"`
			}
			if err := json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&in); err != nil {
				fail400(w, "err.unknown", err)
				return
			}
			if in.OutputDir != nil {
				d := strings.TrimSpace(strings.Trim(strings.TrimSpace(*in.OutputDir), `"`))
				if d != "" {
					d = filepath.Clean(d)
					if err := checkDir(d); err != nil {
						fail400(w, "err.badPath", err)
						return
					}
				}
				a.s.OutputDir = d
			}
			if in.OutMode != nil && (*in.OutMode == "zip" || *in.OutMode == "folder") {
				a.s.OutMode = *in.OutMode
			}
			if err := a.save(); err != nil {
				fail400(w, "err.unknown", err)
				return
			}
		}
		writeJSON(w, http.StatusOK, a.settingsJSON())

	case "/__api/pick":
		if r.Method != http.MethodPost {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		p, ok, err := pickFolderNative(a.outDir())
		if err != nil {
			fail400(w, "err.pick", err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"cancelled": !ok, "path": p})

	case "/__api/open":
		if r.Method != http.MethodPost {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		d := a.outDir()
		if err := os.MkdirAll(d, 0o755); err != nil {
			fail400(w, "err.badPath", err)
			return
		}
		if os.Getenv("CLEANCAD_NO_BROWSER") != "1" {
			if err := openExplorer(d); err != nil {
				fail400(w, "err.unknown", err)
				return
			}
		}
		writeJSON(w, http.StatusOK, map[string]any{"ok": true, "dir": d})

	case "/__api/exists":
		name := q.Get("name")
		if !safeName(name) {
			fail400(w, "err.badName", nil)
			return
		}
		fi, err := os.Stat(filepath.Join(a.outDir(), name))
		if err != nil {
			writeJSON(w, http.StatusOK, map[string]any{"exists": false})
			return
		}
		size, _ := strconv.ParseInt(q.Get("size"), 10, 64)
		mtime, _ := strconv.ParseInt(q.Get("mtime"), 10, 64)
		diff := fi.ModTime().UnixMilli() - mtime
		isOriginal := fi.IsDir() || (q.Get("size") != "" && fi.Size() == size && diff > -2000 && diff < 2000)
		writeJSON(w, http.StatusOK, map[string]any{"exists": true, "isOriginal": isOriginal})

	case "/__api/write":
		if r.Method != http.MethodPut {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		name := q.Get("name")
		if !safeName(name) {
			fail400(w, "err.badName", nil)
			return
		}
		dir := a.outDir()
		if err := os.MkdirAll(dir, 0o755); err != nil {
			fail400(w, "err.badPath", err)
			return
		}
		dest := filepath.Join(dir, name)
		part := dest + ".cleancad-part"
		offset, _ := strconv.ParseInt(q.Get("offset"), 10, 64)
		var f *os.File
		var err error
		if offset == 0 {
			f, err = os.Create(part)
		} else {
			f, err = os.OpenFile(part, os.O_WRONLY, 0o644)
			if err == nil {
				if fi, e2 := f.Stat(); e2 != nil || fi.Size() != offset {
					f.Close()
					fail400(w, "err.write", errors.New("offset mismatch"))
					return
				}
				_, err = f.Seek(offset, io.SeekStart)
			}
		}
		if err != nil {
			fail400(w, "err.write", err)
			return
		}
		_, err = io.Copy(f, http.MaxBytesReader(w, r.Body, 64<<20))
		if cerr := f.Close(); err == nil {
			err = cerr
		}
		if err != nil {
			os.Remove(part)
			fail400(w, "err.write", err)
			return
		}
		if q.Get("final") == "1" {
			if q.Get("overwrite") != "1" {
				if _, e := os.Stat(dest); e == nil {
					os.Remove(part)
					writeJSON(w, http.StatusConflict, apiErr{Key: "err.write", Error: "file exists"})
					return
				}
			}
			if err := os.Rename(part, dest); err != nil {
				os.Remove(part)
				fail400(w, "err.write", err)
				return
			}
		}
		writeJSON(w, http.StatusOK, map[string]any{"ok": true})

	default:
		http.NotFound(w, r)
	}
}
