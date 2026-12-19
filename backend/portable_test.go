//go:build portable

package main

import (
	"net/http/httptest"
	"strings"
	"testing"
)

func TestPortableHostValidation(t *testing.T) {
	tests := []struct {
		host string
		want bool
	}{
		{"127.0.0.1:17837", true},
		{"localhost:17837", true},
		{"127.0.0.1:9000", false},
		{"evil.example:17837", false},
		{"127.0.0.1.evil.example:17837", false},
	}
	for _, tc := range tests {
		t.Run(tc.host, func(t *testing.T) {
			if got := portableHostAllowed(tc.host, 17837); got != tc.want {
				t.Fatalf("portableHostAllowed(%q) = %t, want %t", tc.host, got, tc.want)
			}
		})
	}
}

func TestPortableWebSocketOriginValidation(t *testing.T) {
	for _, tc := range []struct {
		origin string
		host   string
		want   bool
	}{
		{"", "127.0.0.1:17837", true},
		{"http://127.0.0.1:17837", "127.0.0.1:17837", true},
		{"http://localhost:17837", "localhost:17837", true},
		{"http://localhost:17837", "127.0.0.1:17837", false},
		{"https://127.0.0.1:17837", "127.0.0.1:17837", false},
		{"http://evil.example:17837", "127.0.0.1:17837", false},
		{"http://127.0.0.1:9000", "127.0.0.1:17837", false},
	} {
		t.Run(tc.origin+"_host_"+tc.host, func(t *testing.T) {
			r := httptest.NewRequest("GET", "http://"+tc.host+"/ws", nil)
			r.Host = tc.host
			r.Header.Set("Origin", tc.origin)
			if got := portableOriginAllowed(r, 17837); got != tc.want {
				t.Fatalf("portableOriginAllowed(%q) = %t, want %t", tc.origin, got, tc.want)
			}
		})
	}
}

func TestPortableHandlerServesEmbeddedSPAAndRejectsForeignHost(t *testing.T) {
	handler, err := portableHandler(17837)
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		path string
		code int
	}{
		{"/favicon.svg", 200},
		{"/assets/missing.js", 404},
	} {
		r := httptest.NewRequest("GET", "http://127.0.0.1:17837"+tc.path, nil)
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		if w.Code != tc.code || strings.Contains(w.Body.String(), "<html") {
			t.Errorf("GET %s returned %d (%s); want %d and no SPA fallback", tc.path, w.Code, w.Header().Get("Content-Type"), tc.code)
		}
	}
	for _, path := range []string{"/", "/client/route"} {
		r := httptest.NewRequest("GET", "http://127.0.0.1:17837"+path, nil)
		r.Host = "127.0.0.1:17837"
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		if w.Code != 200 || !strings.Contains(w.Body.String(), "<html") {
			t.Errorf("GET %s status/body = %d / %q, want embedded HTML", path, w.Code, w.Body.String())
		}
	}
	r := httptest.NewRequest("GET", "http://evil.example:17837/", nil)
	r.Host = "evil.example:17837"
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, r)
	if w.Code != 400 {
		t.Fatalf("foreign Host status = %d, want 400", w.Code)
	}
}
