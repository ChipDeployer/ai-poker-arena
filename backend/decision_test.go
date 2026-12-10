package main

import (
	"backend/analytics"
	"context"
	"database/sql"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func TestDecisionAndLegalAmounts(t *testing.T) {
	l := legalLimits(Player{Stack: 350, CurrentBet: 50}, 200, 100, true)
	for _, tc := range []struct{ cmd, kind, source string }{
		{"RAISE 300", "RAISE", "ai"}, {"RAISE 400", "RAISE", "ai"}, {"CALL", "CALL", "ai"},
		{"RAISE 299", "FOLD", "error"}, {"RAISE 401", "FOLD", "error"}, {"CHECK", "FOLD", "error"}, {"BET 300", "FOLD", "error"},
	} {
		a := parseReply("[ACTION]"+tc.cmd+"[/ACTION][REASON]Ціна колу визначає мій хід.[/REASON]", l)
		if a.Kind != tc.kind || a.Source != tc.source {
			t.Errorf("%s: %+v", tc.cmd, a)
		}
	}
	for _, bad := range []string{"I could call or fold", "[ACTION]CALL[/ACTION]", "[ACTION]CALL[/ACTION][ACTION]FOLD[/ACTION]"} {
		if a := parseReply(bad, l); a.Source != "error" {
			t.Errorf("accepted %q", bad)
		}
	}
	short := legalLimits(Player{Stack: 175, CurrentBet: 50}, 200, 100, true)
	if !short.CanRaise || short.MinTo != 225 || short.MaxTo != 225 {
		t.Fatal(short)
	}
	allInCall := legalLimits(Player{Stack: 80}, 200, 100, true)
	if allInCall.CanRaise || allInCall.Call != 80 {
		t.Fatal(allInCall)
	}
	if closed := legalLimits(Player{Stack: 500}, 200, 100, false); closed.CanRaise {
		t.Fatal(closed)
	}
	s, l, facts := comparisonSpot()
	s.Stage = "Flop"
	first := legalLimits(s.Players[0], 0, 100, true)
	a := parseReply("[ACTION]BET 140[/ACTION][REASON]"+strings.Repeat("а", 350)+"[/REASON][READ]made-up[/READ]", first)
	m := applyDecision(&s, 0, first, a, facts)
	if m.Text != "BET 140" || s.Decision.Read != nil || len([]rune(s.Decision.Reason)) != 200 || s.TotalPot != 1340 {
		t.Fatal(m, s.Decision)
	}
	clearStreetBets(&s)
	if !strings.Contains(buildPrompt(&s, 0, l, 0, nil), "Flop | Hero | BET 140") {
		t.Fatal("lost previous street")
	}
}

func TestOpportunitiesFollowPublicAction(t *testing.T) {
	s, _, _ := comparisonSpot()
	s.Players[0].Model = "hero"
	s.timeline = nil
	s.Stage = "Pre-flop"
	s.Players[0].CurrentBet = 100
	s.Players[1].CurrentBet = 50
	applyDecision(&s, 1, legalLimits(s.Players[1], 100, 100, true), reply{Kind: "RAISE", Total: 250, Source: "ai"}, nil)
	facing := legalLimits(s.Players[0], 250, 150, true)
	m := applyDecision(&s, 0, facing, reply{Kind: "CALL", Source: "ai"}, nil)
	if !m.ThreeBetOpportunity || m.Against != "villain" {
		t.Fatal(m)
	}
	clearStreetBets(&s)
	s.Stage = "Flop"
	opening := legalLimits(s.Players[0], 0, 100, true)
	m = applyDecision(&s, 0, opening, reply{Kind: "CHECK", Source: "ai"}, nil)
	if m.CBetOpportunity {
		t.Fatal("caller credited with a c-bet opportunity")
	}
	m = applyDecision(&s, 1, opening, reply{Kind: "BET", Total: 200, Source: "ai"}, nil)
	if !m.CBetOpportunity || m.Against != "" {
		t.Fatal(m)
	}
	m = moveContext(&s, s.Players[0], legalLimits(s.Players[0], 200, 200, true))
	if m.Against != "villain" || m.CBetOpportunity {
		t.Fatal(m)
	}
	s.timeline[len(s.timeline)-1].Source = "sim"
	if m := moveContext(&s, s.Players[0], legalLimits(s.Players[0], 200, 200, true)); m.Against != "" {
		t.Fatal("simulated aggressor credited")
	}
}

func TestControlledComparison(t *testing.T) {
	s, l, facts := comparisonSpot()
	a := buildPrompt(&s, 0, l, 0, facts[:1])
	b := buildPrompt(&s, 0, l, 0, facts[1:])
	if a == b || strings.Replace(a, facts[0].Text, facts[1].Text, 1) != b {
		t.Fatal("comparison must differ only in public history")
	}
	response := parseReply("[ACTION]CALL[/ACTION][REASON]Моя пара ловить блефи.[/REASON][READ]S2-show[/READ]", l)
	applyDecision(&s, 0, l, response, facts[:1])
	if s.Decision.Read == nil || *s.Decision.Read != facts[0] {
		t.Fatal(s.Decision)
	}
}

func TestDecisionMemoryAndMigration(t *testing.T) {
	path := filepath.Join(t.TempDir(), "poker.db")
	old, err := sql.Open("sqlite", path)
	if err != nil {
		t.Fatal(err)
	}
	_, err = old.Exec(`CREATE TABLE actions(id INTEGER PRIMARY KEY,hand_id INTEGER,player_name TEXT,model_id TEXT,stage TEXT,hole_cards TEXT,action TEXT,amount INTEGER,thoughts TEXT);
 INSERT INTO actions VALUES(1,1,'V','villain','Pre-flop','LEGACY PRIVATE','FOLD',0,'LEGACY REASON')`)
	old.Close()
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("DB_PATH", path)
	initDB()
	t.Cleanup(func() { db.Close(); db = nil })
	if err := migrateDecisions(db); err != nil {
		t.Fatal(err)
	}
	var source string
	if err := db.QueryRow("SELECT source FROM actions WHERE id=1").Scan(&source); err != nil || source != "legacy" {
		t.Fatal(source, err)
	}
	tour := startTournament()
	s, l, facts := comparisonSpot()
	s.HandID = recordHand(tour, 1, "50/100")
	s.Players[0].Model = "hero"
	s.Players[1].Model = "villain"
	s.Players[1].Cards = []Card{{Suit: "♠", Rank: 9}, {Suit: "♠", Rank: 4}}
	s.Players = append(s.Players, Player{Name: "Folded", Model: "folded", Cards: []Card{{Suit: "♦", Rank: 14}, {Suit: "♦", Rank: 12}}})
	record := func(idx int, stage, kind, src, against string, tb, cb bool) {
		p := s.Players[idx]
		m := tableMove{Street: stage, Player: p.Name, Model: p.Model, Kind: kind, Text: kind, Source: src, Against: against, ThreeBetOpportunity: tb, CBetOpportunity: cb}
		recordAction(s.HandID, p, m, DecisionEvent{Reason: "PRIVATE REASON"})
	}
	record(1, "Pre-flop", "RAISE", "ai", "", false, false)
	record(0, "Pre-flop", "CALL", "ai", "villain", true, false)
	record(1, "Flop", "BET", "ai", "", false, true)
	record(1, "River", "BET", "ai", "", false, false)
	for _, source := range []string{"timeout", "error", "sim", "auto_allin"} {
		record(1, "Flop", "FOLD", source, "hero", false, false)
	}
	finishHand(&s, "hero")
	h2 := recordHand(tour, 2, "50/100")
	s.HandID = h2
	s.Players[1].IsActive = false
	finishHand(&s, "hero")
	var reveals int
	if err := db.QueryRow("SELECT COUNT(*) FROM public_showdowns").Scan(&reveals); err != nil || reveals != 2 {
		t.Fatal("invalid public reveals", reveals, err)
	}
	s.Players[1].IsActive = true
	s.HandID = recordHand(tour, 3, "50/100")
	record(1, "Pre-flop", "FOLD", "ai", "hero", false, false) // current unfinished hand
	stats, err := analytics.Query(db, "villain", tour, true)
	if err != nil || len(stats) != 1 {
		t.Fatal(stats, err)
	}
	v := stats[0]
	if v.PFR != (analytics.Rate{Hits: 1, Chances: 1}) || v.VPIP != v.PFR || v.Aggression.Chances != 3 || v.Fold.Chances != 0 || v.CBet.Hits != 1 {
		t.Fatal(v)
	}
	s.profiles = loadProfiles(&s, tour)
	if s.profiles["villain"].clashes["hero"] == nil {
		t.Fatal("missing direct encounter")
	}
	s.profiles = loadProfiles(&s, startTournament())
	if s.profiles["villain"].clashes["hero"] != nil {
		t.Fatal("duel leaked between tournaments")
	}
	facts = factsForTurn(&s, 0)
	prompt := buildPrompt(&s, 0, l, 0, facts)
	if len(facts) != 2 || !strings.Contains(prompt, "9♠ 4♠") || strings.Contains(prompt, "PRIVATE") || strings.Contains(prompt, "A♦ Q♦") {
		t.Fatal(prompt)
	}
	s.Players[1].IsActive = false
	if facts := factsForTurn(&s, 0); len(facts) != 0 {
		t.Fatal("inactive opponents", facts)
	}
}

func TestTurnBroadcastsOneDecision(t *testing.T) {
	provider := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/v1/chat/completions" || r.Header.Get("Authorization") != "Bearer test" {
			t.Error("incorrect provider request")
		}
		w.Write([]byte(`{"choices":[{"message":{"content":"[ACTION]CALL[/ACTION][REASON]Ціна колу прийнятна.[/REASON]"}}]}`))
	}))
	defer provider.Close()
	s, l, _ := comparisonSpot()
	s.ctx = context.Background()
	s.provider = providerOption{BaseURL: provider.URL + "/v1", key: "test"}
	done := make(chan struct{})
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer close(done)
		ws, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			t.Error(err)
			return
		}
		defer ws.Close()
		simulatePlayerTurn(ws, &s, 0, l, 0, nil)
	}))
	defer srv.Close()
	ws, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(srv.URL, "http"), nil)
	if err != nil {
		t.Fatal(err)
	}
	defer ws.Close()
	ws.SetReadDeadline(time.Now().Add(4 * time.Second))
	var start, end GameState
	if err := ws.ReadJSON(&start); err != nil {
		t.Fatal(err)
	}
	if err := ws.ReadJSON(&end); err != nil {
		t.Fatal(err)
	}
	<-done
	if start.Decision != nil || end.Decision == nil || end.Decision.Player != "Hero" || end.Decision.Source != "ai" || end.Decision.Reason == "" || end.Decision.ID == "" {
		t.Fatal(start.Decision, end.Decision)
	}

	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if a := s.provider.askModel(ctx, "test", "", l); a.Source != "timeout" {
		t.Fatal(a)
	}
}
