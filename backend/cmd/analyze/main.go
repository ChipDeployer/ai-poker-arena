package main

import (
	"backend/analytics"
	"database/sql"
	"fmt"
	"log"
	"os"

	_ "modernc.org/sqlite"
)

func main() {
	path := os.Getenv("DB_PATH")
	if path == "" {
		path = "poker.db"
	}
	db, err := sql.Open("sqlite", path)
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	fmt.Println("🃏 AI Poker Analytics & Log Analysis 🃏")
	fmt.Println("=========================================")

	// Overall Stats
	var totalHands int
	db.QueryRow("SELECT COUNT(*) FROM hands").Scan(&totalHands)
	var totalActions int
	db.QueryRow("SELECT COUNT(*) FROM actions WHERE source='ai'").Scan(&totalActions)
	fmt.Printf("Total Hands Logged: %d\n", totalHands)
	fmt.Printf("Total AI Decisions: %d\n", totalActions)

	// Advanced Poker Metrics per Model
	fmt.Println("\n--- Advanced Poker Metrics (By Model) ---")

	stats, err := analytics.Query(db, "", 0, false)
	if err != nil {
		log.Fatal("AI decision statistics (start the updated server to migrate an existing database): ", err)
	}
	for _, s := range stats {
		fmt.Printf("%s | VPIP %s | PFR %s | 3-bet %s | Flop c-bet %s | Fold to bet/raise %s | Aggression %s\n", s.Model, rate(s.VPIP), rate(s.PFR), rate(s.ThreeBet), rate(s.CBet), rate(s.Fold), rate(s.Aggression))
	}

	// Performance Stats
	fmt.Println("\n--- Tournament Results (all sources, including archived tournaments) ---")
	rowsStats, err := db.Query("SELECT model_id, games_played, games_won, hands_played, hands_won, total_chips_won FROM model_stats ORDER BY total_chips_won DESC")
	if err == nil {
		defer rowsStats.Close()
		for rowsStats.Next() {
			var m string
			var gp, gw, hp, hw, tc int
			rowsStats.Scan(&m, &gp, &gw, &hp, &hw, &tc)

			winRate := 0.0
			if hp > 0 {
				winRate = float64(hw) / float64(hp) * 100
			}

			tournWinRate := 0.0
			if gp > 0 {
				tournWinRate = float64(gw) / float64(gp) * 100
			}

			fmt.Printf("Model: %-30s | Chips Won: %-6d | Hand Win Rate: %5.1f%% | Tourn Win Rate: %5.1f%%\n",
				m, tc, winRate, tournWinRate)
		}
	} else {
		fmt.Println("Error fetching performance stats:", err)
	}

	// Recent Actions
	fmt.Println("\n--- Last 5 AI Decisions ---")
	rowsAct, err := db.Query("SELECT player_name, action, amount, thoughts FROM actions WHERE source='ai' ORDER BY id DESC LIMIT 5")
	if err == nil {
		defer rowsAct.Close()
		for rowsAct.Next() {
			var p, a, t string
			var amt int
			rowsAct.Scan(&p, &a, &amt, &t)
			if runes := []rune(t); len(runes) > 75 {
				t = string(runes[:72]) + "..."
			}
			fmt.Printf("[%s] %s (%d) -> %s\n", p, a, amt, t)
		}
	}
}
func rate(r analytics.Rate) string {
	if r.Chances == 0 {
		return "— (0/0)"
	}
	return fmt.Sprintf("%.1f%% (%d/%d)", 100*float64(r.Hits)/float64(r.Chances), r.Hits, r.Chances)
}
