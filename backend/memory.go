package main

import (
	"backend/analytics"
	"database/sql"
	"fmt"
	"log"
)

func migrateDecisions(conn *sql.DB) error {
	tx, err := conn.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	rows, err := tx.Query("SELECT name FROM pragma_table_info('actions')")
	if err != nil {
		return err
	}
	exists := map[string]bool{}
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err != nil {
			rows.Close()
			return err
		}
		exists[name] = true
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return err
	}
	// Provenance cannot be reconstructed from the text of old rows.
	for _, col := range []struct{ name, definition string }{
		{"source", "TEXT NOT NULL DEFAULT 'legacy'"}, {"kind", "TEXT NOT NULL DEFAULT ''"}, {"against", "TEXT NOT NULL DEFAULT ''"},
		{"threebet_opp", "INTEGER NOT NULL DEFAULT 0"}, {"cbet_opp", "INTEGER NOT NULL DEFAULT 0"}, {"read_id", "TEXT NOT NULL DEFAULT ''"}, {"read_fact", "TEXT NOT NULL DEFAULT ''"},
	} {
		if !exists[col.name] {
			if _, err := tx.Exec("ALTER TABLE actions ADD COLUMN " + col.name + " " + col.definition); err != nil {
				return err
			}
		}
	}
	for _, q := range []string{
		`CREATE INDEX IF NOT EXISTS actions_ai_profile ON actions(model_id,hand_id,id) WHERE source='ai'`,
		`CREATE TABLE IF NOT EXISTS public_showdowns(hand_id INTEGER NOT NULL,model_id TEXT NOT NULL,cards TEXT NOT NULL,PRIMARY KEY(hand_id,model_id))`,
		`CREATE INDEX IF NOT EXISTS showdowns_model ON public_showdowns(model_id,hand_id)`,
	} {
		if _, err := tx.Exec(q); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func recordAction(handID int64, p Player, m tableMove, e DecisionEvent) {
	if db == nil || handID == 0 {
		return
	}
	readID, readFact := "", ""
	if e.Read != nil {
		readID = e.Read.ID
		readFact = e.Read.Player + " · " + e.Read.Text
	}
	amount := p.CurrentBet
	if m.Kind == "FOLD" {
		amount = p.TotalInvested
	}
	_, err := db.Exec(`INSERT INTO actions(hand_id,player_name,model_id,stage,hole_cards,action,amount,thoughts,source,kind,against,threebet_opp,cbet_opp,read_id,read_fact)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, handID, p.Name, p.Model, m.Street, formatCards(p.Cards), m.Text, amount, e.Reason, m.Source, m.Kind, m.Against, m.ThreeBetOpportunity, m.CBetOpportunity, readID, readFact)
	if err != nil {
		log.Print("record decision: ", err)
	}
}

func finishHand(s *GameState, winner string) {
	if db == nil || s.HandID == 0 {
		return
	}
	tx, err := db.Begin()
	if err == nil {
		defer tx.Rollback()
		_, err = tx.Exec("UPDATE hands SET board=?,pot=?,winner=? WHERE id=?", formatCards(s.Board), s.TotalPot, winner, s.HandID)
		if err == nil && countHandActivePlayers(s.Players) > 1 && len(s.Board) == 5 {
			for _, p := range s.Players {
				if !p.IsActive || len(p.Cards) != 2 {
					continue
				}
				_, err = tx.Exec("INSERT OR REPLACE INTO public_showdowns(hand_id,model_id,cards) VALUES(?,?,?)", s.HandID, p.Model, formatCards(p.Cards))
				if err != nil {
					break
				}
			}
		}
		if err == nil {
			err = tx.Commit()
		}
	}
	if err != nil {
		log.Print("finish hand: ", err)
	}
}

type publicNote func(*tableLanguage) string

type profile struct {
	stats    analytics.Stats
	showdown publicNote
	clashes  map[string]publicNote
}

func showdownNote(tour int64, number int, street, action, cards, board string) publicNote {
	return func(lang *tableLanguage) string { return fmt.Sprintf(lang.text("Турнір %d, роздача №%d. %s — %s. Відкриті карти %s. Борд %s.", "Tournament %d, hand #%d. %s — %s. Revealed cards: %s. Board: %s."), tour, number, street, action, cards, board) }
}

func loadProfiles(s *GameState, tournament int64) map[string]profile {
	profiles := map[string]profile{}
	if db == nil || s.HandID == 0 {
		return profiles
	}
	for _, p := range s.Players {
		if p.IsBusted {
			continue
		}
		prof := profile{clashes: map[string]publicNote{}}
		stats, err := analytics.Query(db, p.Model, tournament, true)
		if err != nil {
			log.Print("load statistics: ", err)
		} else if len(stats) > 0 {
			prof.stats = stats[0]
		}
		// The only source of opponents' cards is the explicit public reveal table.
		var number int
		var cards, board, street, action string
		var tour int64
		err = db.QueryRow(`SELECT h.tournament_id,h.hand_number,r.cards,h.board,a.stage,a.action FROM public_showdowns r
   JOIN hands h ON h.id=r.hand_id JOIN actions a ON a.hand_id=r.hand_id AND a.model_id=r.model_id
   WHERE r.model_id=? AND h.winner IS NOT NULL AND a.source='ai'
   ORDER BY r.hand_id DESC,a.id DESC LIMIT 1`, p.Model).Scan(&tour, &number, &cards, &board, &street, &action)
		if err == nil {
			prof.showdown = showdownNote(tour, number, street, action, cards, board)
		} else if err != sql.ErrNoRows {
			log.Print("load showdown: ", err)
		}
		profiles[p.Model] = prof
	}
	// One recent direct confrontation per pair, bounded to this tournament.
	rows, err := db.Query(`WITH encounters AS (
 SELECT a.model_id,a.against,h.hand_number,a.player_name,a.stage,a.action,
 ROW_NUMBER() OVER(PARTITION BY min(a.model_id,a.against),max(a.model_id,a.against) ORDER BY a.id DESC) AS recency
 FROM actions a JOIN hands h ON h.id=a.hand_id WHERE h.tournament_id=? AND h.winner IS NOT NULL
 AND a.source='ai' AND a.against<>'')
 SELECT model_id,against,hand_number,player_name,stage,action FROM encounters WHERE recency=1`, tournament)
	if err != nil {
		log.Print("load encounters: ", err)
		return profiles
	}
	defer rows.Close()
	for rows.Next() {
		var actor, against, name, street, action string
		var hand int
		if err := rows.Scan(&actor, &against, &hand, &name, &street, &action); err != nil {
			log.Print(err)
			break
		}
		a, okA := profiles[actor]
		b, okB := profiles[against]
		if !okA || !okB {
			continue
		}
		note := func(lang *tableLanguage) string {return fmt.Sprintf(lang.text("У вашій роздачі №%d на %s у відповідь на ставку суперника %s зіграв %s.", "In your hand #%d on the %s, %s responded to a bet with %s."), hand, street, name, action) }
		a.clashes[against] = note
		b.clashes[actor] = note
	}
	if err := rows.Err(); err != nil {
		log.Print(err)
	}
	return profiles
}

func factsForTurn(s *GameState, hero int) []fact {
	var result []fact
	for seat, p := range s.Players {
		if seat == hero || !p.IsActive || p.IsBusted {
			continue
		}
		prof := s.profiles[p.Model]
		add := func(key, body string) {
			result = append(result, fact{fmt.Sprintf("S%d-%s", seat+1, key), p.Name, body})
		}
		stats := prof.stats
		type metric struct {
			id, text string
			rate     analytics.Rate
		}
		metrics := []metric{{"pfr", s.provider.language.text("Підвищував на префлопі", "Raised preflop"), stats.PFR}, {"vpip", s.provider.language.text("Добровільно вкладав фішки на префлопі", "Voluntarily put money in preflop"), stats.VPIP}}
		switch s.Stage {
		case "Pre-flop":
			for _, m := range s.timeline {
				if m.Kind == "RAISE" {
					metrics = append([]metric{{"threebet", s.provider.language.text("Робив 3-бет проти відкриття", "Three-bet an opening raise"), stats.ThreeBet}}, metrics...)
					break
				}
			}
		case "Flop":
			metrics = append([]metric{{"cbet", s.provider.language.text("Ставив контбет на флопі", "Made a flop continuation bet"), stats.CBet}, {"fold", s.provider.language.text("Скидав у відповідь на ставку чи рейз", "Folded to a bet or raise"), stats.Fold}}, metrics...)
		default:
			metrics = append([]metric{{"fold", s.provider.language.text("Скидав у відповідь на ставку чи рейз", "Folded to a bet or raise"), stats.Fold}}, metrics...)
		}
		var count int
		for _, metric := range metrics {
			if metric.rate.Chances == 0 {
				continue
			}
			add(metric.id, fmt.Sprintf(s.provider.language.text("%s у %d з %d можливостей.", "%s in %d of %d opportunities."), metric.text, metric.rate.Hits, metric.rate.Chances))
			count++
			if count == 2 || prof.showdown != nil || prof.clashes[s.Players[hero].Model] != nil {
				break
			}
		}
		clash := prof.clashes[s.Players[hero].Model]
		if prof.showdown != nil && (s.Stage != "Pre-flop" || clash == nil) {
			add("show", prof.showdown(s.provider.language))
		} else if clash != nil {
			add("duel", clash(s.provider.language))
		}
	}
	return result
}
