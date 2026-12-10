package main

import (
	"context"
	"fmt"
	"os"
	"time"
)

// A fixed river bluff-catcher. Only the observed opponent history varies.
func comparisonSpot() (GameState, turnLimits, []fact) {
	s := GameState{
		HandsPlayed: 19, Stage: "River", CurrentBlinds: "50/100", TotalPot: 1200, Positions: &TablePositions{Dealer: 1, SmallBlind: 1, BigBlind: 0},
		Board: []Card{{Suit: "♣", Rank: 13}, {Suit: "♦", Rank: 8}, {Suit: "♣", Rank: 6}, {Suit: "♠", Rank: 2}, {Suit: "♥", Rank: 3}},
		Players: []Player{
			{Name: "Hero", Stack: 4000, IsActive: true, Cards: []Card{{Suit: "♥", Rank: 8}, {Suit: "♦", Rank: 9}}},
			{Name: "Gemini Lite", Model: "villain", Stack: 3800, CurrentBet: 400, IsActive: true},
		},
	}
	for _, m := range []struct{ street, hero, villain string }{
		{"Pre-flop", "POST BB 100", "POST SB 50"},
		{"Pre-flop", "", "RAISE TO 200"}, {"Pre-flop", "CALL 100", ""},
		{"Flop", "CHECK", "BET 200"}, {"Flop", "CALL 200", ""},
		{"Turn", "CHECK", "CHECK"}, {"River", "CHECK", "BET 400"},
	} {
		if m.hero != "" {
			s.timeline = append(s.timeline, tableMove{Street: m.street, Player: "Hero", Text: m.hero})
		}
		if m.villain != "" {
			s.timeline = append(s.timeline, tableMove{Street: m.street, Player: "Gemini Lite", Text: m.villain})
		}
	}
	// Both histories use exactly the same public fact format as a live showdown.
	var variants []fact
	for _, cards := range []string{"9♠ 4♠", "K♠ K♦"} {
		s.profiles = map[string]profile{"villain": {showdown: showdownNote(1, 14, "River", "BET 400", cards, "K♥ 8♠ 6♠ 2♦ 3♣")}}
		variants = append(variants, factsForTurn(&s, 0)[0])
	}
	s.profiles = nil
	return s, legalLimits(s.Players[0], 400, 400, true), variants
}

func compareMemory(model string) error {
	if os.Getenv("OPENROUTER_API_KEY") == "" {
		return fmt.Errorf("live comparison requires OPENROUTER_API_KEY")
	}
	s, l, facts := comparisonSpot()
	answers := make([]reply, 0, 2)
	for i, f := range facts {
		ctx, cancel := context.WithTimeout(context.Background(), maxTurnTime*time.Second)
		answer := providerOptions()[0].askModel(ctx, model, buildPrompt(&s, 0, l, 0, []fact{f}), l)
		cancel()
		if answer.Source != "ai" {
			return fmt.Errorf("variant %d: no model decision (%s)", i+1, answer.Source)
		}
		action := answer.Kind
		if answer.Total > 0 {
			action = fmt.Sprintf("%s %d", answer.Kind, answer.Total)
		}
		fmt.Printf("%c | %s | %s | %s | read=%t | %s\n", 'A'+i, model, f.Text, action, answer.ReadID == f.ID, answer.Reason)
		answers = append(answers, answer)
	}
	fmt.Printf("Changed action: %t; changed explanation: %t\n", answers[0].Kind != answers[1].Kind || answers[0].Total != answers[1].Total, answers[0].Reason != answers[1].Reason)
	return nil
}
