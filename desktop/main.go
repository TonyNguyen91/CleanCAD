// CleanCAD.exe — nhúng app web CleanCAD, phục vụ nội bộ trên 127.0.0.1 và mở thành cửa sổ riêng bằng Edge.
// Không kết nối ra ngoài. Tự tắt khi không còn cửa sổ nào mở (trang gửi tín hiệu /__alive mỗi 5 giây).
package main

import (
	"crypto/rand"
	"embed"
	"encoding/hex"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"time"
)

//go:embed web
var webFS embed.FS

var version = "dev"

const (
	fixedPort  = 47613
	markerPath = "/__cleancad"
	alivePath  = "/__alive"
	// connect-src 'self': trang chỉ được gọi API nội bộ của chính exe, không ra mạng ngoài
	csp = "connect-src 'self'; object-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'"
)

// Đặt MIME cố định: trên Windows, registry có thể khai sai .js và trình duyệt sẽ chặn script.
var mimeTypes = map[string]string{
	".html": "text/html; charset=utf-8",
	".css":  "text/css; charset=utf-8",
	".js":   "text/javascript; charset=utf-8",
	".svg":  "image/svg+xml",
	".png":  "image/png",
	".ico":  "image/x-icon",
	".json": "application/json",
	".md":   "text/plain; charset=utf-8",
}

var lastAlive atomic.Int64

func handler(root fs.FS, host string, token string) http.Handler {
	api := newAPI(token)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Chỉ nhận đúng địa chỉ nội bộ (chống DNS rebinding)
		if r.Host != host {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		h := w.Header()
		if strings.HasPrefix(r.URL.Path, "/__api/") {
			h.Set("Cache-Control", "no-store")
			api.ServeHTTP(w, r)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Cache-Control", "no-store")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Content-Security-Policy", csp)

		switch r.URL.Path {
		case markerPath:
			h.Set("Content-Type", "text/plain; charset=utf-8")
			fmt.Fprint(w, "CleanCAD "+version)
			return
		case alivePath:
			lastAlive.Store(time.Now().Unix())
			w.WriteHeader(http.StatusNoContent)
			return
		}
		p := r.URL.Path
		if p == "/" || p == "" {
			p = "/index.html"
		}
		name := strings.TrimPrefix(path.Clean(p), "/")
		data, err := fs.ReadFile(root, name)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		if name == "index.html" {
			// cho phép gọi API nội bộ + gắn token của phiên chạy này
			html := strings.Replace(string(data), "connect-src 'none'", "connect-src 'self'", 1)
			html = strings.Replace(html, "<meta charset=\"utf-8\">", "<meta charset=\"utf-8\">\n  <meta name=\"cleancad-token\" content=\""+token+"\">", 1)
			data = []byte(html)
		}
		ct, ok := mimeTypes[strings.ToLower(path.Ext(name))]
		if !ok {
			ct = "application/octet-stream"
		}
		h.Set("Content-Type", ct)
		w.Write(data)
	})
}

// Kiểm tra cổng cố định có phải CleanCAD đang chạy không
func isCleanCAD(base string) bool {
	c := http.Client{Timeout: 2 * time.Second}
	resp, err := c.Get(base + strings.TrimPrefix(markerPath, "/"))
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	buf := make([]byte, 16)
	n, _ := resp.Body.Read(buf)
	return strings.HasPrefix(string(buf[:n]), "CleanCAD")
}

func browserCandidates() []string {
	if runtime.GOOS == "windows" {
		var out []string
		for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
			if base := os.Getenv(env); base != "" {
				out = append(out, filepath.Join(base, "Microsoft", "Edge", "Application", "msedge.exe"))
			}
		}
		for _, env := range []string{"ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"} {
			if base := os.Getenv(env); base != "" {
				out = append(out, filepath.Join(base, "Google", "Chrome", "Application", "chrome.exe"))
			}
		}
		return out
	}
	return []string{"/usr/bin/microsoft-edge", "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"}
}

func profileDir() string {
	base, err := os.UserCacheDir() // Windows: %LOCALAPPDATA%
	if err != nil {
		base = os.TempDir()
	}
	return filepath.Join(base, "CleanCAD", "Browser")
}

// Mở cửa sổ app. Trả về lỗi nếu không mở được gì.
func openWindow(url string) error {
	for _, b := range browserCandidates() {
		if _, err := os.Stat(b); err != nil {
			continue
		}
		cmd := exec.Command(b,
			"--app="+url,
			"--user-data-dir="+profileDir(),
			"--no-first-run",
			"--no-default-browser-check",
			"--window-size=1320,900",
		)
		if err := cmd.Start(); err == nil {
			go cmd.Wait()
			return nil
		}
	}
	// Không có Edge/Chrome: mở trình duyệt mặc định
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	case "darwin":
		cmd = exec.Command("open", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	return cmd.Start()
}

func main() {
	root, err := fs.Sub(webFS, "web")
	if err != nil {
		fatal(err)
	}
	noBrowser := os.Getenv("CLEANCAD_NO_BROWSER") == "1"

	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", fixedPort))
	if err != nil {
		existing := fmt.Sprintf("http://127.0.0.1:%d/", fixedPort)
		if isCleanCAD(existing) { // đã có CleanCAD chạy: chỉ mở thêm cửa sổ
			if !noBrowser {
				if err := openWindow(existing); err != nil {
					fatal(err)
				}
			}
			return
		}
		ln, err = net.Listen("tcp", "127.0.0.1:0") // cổng bị chương trình khác chiếm
		if err != nil {
			fatal(err)
		}
	}
	addr := ln.Addr().String()
	url := "http://" + addr + "/"
	srv := &http.Server{Handler: handler(root, addr, newToken()), ReadHeaderTimeout: 10 * time.Second}
	go func() {
		if err := srv.Serve(ln); err != nil && err != http.ErrServerClosed {
			fatal(err)
		}
	}()

	if noBrowser {
		fmt.Println("CleanCAD " + version + " → " + url)
		select {}
	}
	if err := openWindow(url); err != nil {
		fatal(fmt.Errorf("không mở được trình duyệt: %v", err))
	}

	// Tự tắt khi không còn cửa sổ: trang gửi /__alive mỗi 5 s (cửa sổ thu nhỏ có thể chậm tới ~1 phút).
	start := time.Now()
	stale := 0
	for range time.Tick(30 * time.Second) {
		last := lastAlive.Load()
		var idle time.Duration
		if last == 0 {
			idle = time.Since(start) - 2*time.Minute // cho trình duyệt 2 phút để mở
		} else {
			idle = time.Since(time.Unix(last, 0))
		}
		if idle > 3*time.Minute {
			stale++
		} else {
			stale = 0
		}
		if stale >= 3 {
			return
		}
	}
}

func newToken() string {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		fatal(err)
	}
	return hex.EncodeToString(b)
}
