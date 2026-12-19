//go:build portable

package main

import (
	"embed"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
)

//go:embed webdist
var portableWeb embed.FS

func init() {
	applicationLauncher = runPortableApplication
	upgrader.CheckOrigin = func(r *http.Request) bool {
		_, portText, err := net.SplitHostPort(r.Host)
		if err != nil {
			return false
		}
		port, err := strconv.Atoi(portText)
		return err == nil && portableOriginAllowed(r, port)
	}
}

func portableHostAllowed(host string, port int) bool {
	hostname, portText, err := net.SplitHostPort(host)
	if err != nil {
		return false
	}
	actualPort, err := strconv.Atoi(portText)
	if err != nil || actualPort != port {
		return false
	}
	hostname = strings.TrimSuffix(strings.ToLower(hostname), ".")
	return hostname == "127.0.0.1" || hostname == "localhost" || hostname == "::1"
}

func portableOriginAllowed(r *http.Request, port int) bool {
	origin := r.Header.Get("Origin")
	if origin == "" {
		return true
	}
	u, err := url.Parse(origin)
	if err != nil || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Path != "" || u.Scheme != "http" {
		return false
	}
	originHost, originPortText, err := net.SplitHostPort(u.Host)
	if err != nil {
		return false
	}
	originPort, err := strconv.Atoi(originPortText)
	if err != nil || originPort != port || !portableHostAllowed(u.Host, port) {
		return false
	}
	requestHost, requestPortText, err := net.SplitHostPort(r.Host)
	if err != nil {
		return false
	}
	requestPort, err := strconv.Atoi(requestPortText)
	return err == nil && requestPort == port && strings.EqualFold(strings.TrimSuffix(originHost, "."), strings.TrimSuffix(requestHost, "."))
}

func portableHandler(port int) (http.Handler, error) {
	webFS, err := fs.Sub(portableWeb, "webdist")
	if err != nil {
		return nil, err
	}
	files := http.FileServer(http.FS(webFS))
	mux := http.NewServeMux()
	mux.HandleFunc("/ws", handleConnections)
	mux.HandleFunc("/metrics", handleMetrics)
	mux.HandleFunc("/history", handleHistory)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		// URL paths use forward slashes even on Windows. Only fall back for client routes.
		if r.URL.Path != "/" && path.Ext(r.URL.Path) == "" {
			r.URL.Path = "/"
		}
		files.ServeHTTP(w, r)
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !portableHostAllowed(r.Host, port) {
			http.Error(w, "invalid host", http.StatusBadRequest)
			return
		}
		mux.ServeHTTP(w, r)
	}), nil
}

func listenPortable() (net.Listener, error) {
	listener, err := net.Listen("tcp", "127.0.0.1:17837")
	if err == nil {
		return listener, nil
	}
	return net.Listen("tcp", "127.0.0.1:0")
}

func portableDatabasePath() (string, error) {
	cacheDir, err := os.UserCacheDir()
	if err != nil {
		return "", err
	}
	dir := filepath.Join(cacheDir, "AIPokerArena")
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return "", err
	}
	return filepath.Join(dir, "poker.db"), nil
}

func runPortableApplication() {
	noBrowser := flag.Bool("no-browser", false, "do not open the browser (for automated verification)")
	flag.Parse()

	// Portable mode must not inherit server credentials or load local .env files.
	for _, key := range []string{"OPENROUTER_API_KEY", "OPENAI_API_KEY", "POKER_API_KEY", "POKER_API_BASE_URL", "POKER_MODEL_IDS"} {
		_ = os.Unsetenv(key)
	}
	path, err := portableDatabasePath()
	if err != nil {
		log.Fatalf("cannot locate portable database: %v", err)
	}
	initDBAt(path)

	listener, err := listenPortable()
	if err != nil {
		log.Fatalf("cannot bind loopback listener: %v", err)
	}
	defer listener.Close()
	port := listener.Addr().(*net.TCPAddr).Port
	address := fmt.Sprintf("http://127.0.0.1:%d/", port)
	fmt.Println(address)
	if !*noBrowser && runtime.GOOS == "windows" {
		if err := exec.Command("rundll32", "url.dll,FileProtocolHandler", address).Start(); err != nil {
			log.Printf("could not open browser: %v", err)
		}
	}
	handler, err := portableHandler(port)
	if err != nil {
		log.Fatalf("cannot initialize embedded frontend: %v", err)
	}
	log.Printf("Poker Arena portable listening at %s", address)
	if err := http.Serve(listener, handler); err != nil {
		log.Fatal(err)
	}
}
