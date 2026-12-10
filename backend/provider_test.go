package main

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestTournamentProviderIsolation(t *testing.T) {
	t.Setenv("OPENROUTER_API_KEY", "server-only-secret")
	t.Setenv("OPENAI_API_KEY", "")
	t.Setenv("POKER_API_BASE_URL", "http://localhost:9000/v1/")
	t.Setenv("POKER_MODEL_IDS", "alpha,beta")
	t.Setenv("POKER_API_KEY", "")
	options := providerOptions()
	setup := tournamentSetup{Provider: "custom", APIKey: "first-session-secret"}
	first, seats, err := setup.resolve(options)
	if err != nil || first.BaseURL != "http://localhost:9000/v1" || first.key != setup.APIKey || len(seats) != 2 || seats[1].Model != "beta" {
		t.Fatal("custom setup failed", err)
	}
	setup.APIKey = ""
	second, _, err := setup.resolve(options)
	if err != nil || second.key != "" {
		t.Fatal("local keyless table inherited another key", err)
	}
	lobby, err := json.Marshal(GameState{Providers: options, provider: first})
	if err != nil || strings.Contains(string(lobby), "secret") {
		t.Fatal("snapshot exposed credentials", err)
	}
	if _, _, err := (tournamentSetup{Provider: "openai"}).resolve(options); err == nil {
		t.Fatal("OpenAI accepted a missing key")
	}
	for _, ids := range [][]string{{"a"}, {"a", "b", "c", "d", "e", "f"}, {"a", "a"}, {"a", "bad id"}} {
		if _, _, err := (tournamentSetup{Provider: "custom", Models: ids}).resolve(options); err == nil {
			t.Error("accepted invalid roster", ids)
		}
	}
	if _, _, err := (tournamentSetup{Models: []string{"a", "b"}}).resolve(options); err == nil {
		t.Fatal("shared key accepted models outside its roster")
	}
	if _, _, err := (tournamentSetup{}).resolve(options); err != nil {
		t.Fatal("existing server-key start failed", err)
	}
}

func TestCheckRequiresPublicExplanation(t *testing.T) {
	if parseReply("[ACTION]CHECK[/ACTION]", turnLimits{}).Source == "ai" {
		t.Fatal("accepted a model check without an explanation")
	}
}
