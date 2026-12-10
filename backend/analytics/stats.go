// Package analytics reports observed decisions with explicit opportunity counts.
package analytics

import "database/sql"

type Rate struct{ Hits, Chances int }
type Stats struct {
	Model                                       string
	VPIP, PFR, ThreeBet, CBet, Fold, Aggression Rate
}

// Recent limits each opponent to 40 finished hands, giving the current
// tournament priority. The CLI can use the same denominators over all history.
func Query(db *sql.DB, model string, tournament int64, recent bool) ([]Stats, error) {
	selection := `SELECT a.model_id, a.hand_id FROM actions a JOIN hands h ON h.id=a.hand_id
 WHERE a.source='ai' AND h.winner IS NOT NULL`
	var args []any
	if recent {
		selection += ` AND a.model_id=? GROUP BY a.model_id,a.hand_id
   ORDER BY (h.tournament_id=?) DESC,a.hand_id DESC LIMIT 40`
		args = []any{model, tournament}
	} else {
		selection += " GROUP BY a.model_id,a.hand_id"
	}
	query := `WITH sample AS (` + selection + `), per_hand AS (
 SELECT a.model_id, a.hand_id,
 MAX(a.stage='Pre-flop') pre,
 MAX(a.stage='Pre-flop' AND a.kind IN ('CALL','RAISE','BET')) vpip,
 MAX(a.stage='Pre-flop' AND a.kind IN ('RAISE','BET')) pfr,
 SUM(a.threebet_opp AND a.kind='RAISE') tb, SUM(a.threebet_opp) tbo,
 SUM(a.cbet_opp AND a.kind='BET') cb, SUM(a.cbet_opp) cbo,
 SUM(a.against<>'' AND a.kind='FOLD') folds, SUM(a.against<>'') faced,
 SUM(a.kind IN ('BET','RAISE')) aggressive, COUNT(*) decisions
 FROM actions a JOIN sample s ON s.hand_id=a.hand_id AND s.model_id=a.model_id
 WHERE a.source='ai' GROUP BY a.model_id,a.hand_id)
 SELECT model_id,SUM(vpip),SUM(pre),SUM(pfr),SUM(tb),SUM(tbo),SUM(cb),SUM(cbo),
 SUM(folds),SUM(faced),SUM(aggressive),SUM(decisions) FROM per_hand GROUP BY model_id ORDER BY model_id`
	rows, err := db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var result []Stats
	for rows.Next() {
		var s Stats
		if err := rows.Scan(&s.Model, &s.VPIP.Hits, &s.VPIP.Chances, &s.PFR.Hits, &s.ThreeBet.Hits, &s.ThreeBet.Chances, &s.CBet.Hits, &s.CBet.Chances, &s.Fold.Hits, &s.Fold.Chances, &s.Aggression.Hits, &s.Aggression.Chances); err != nil {
			return nil, err
		}
		s.PFR.Chances = s.VPIP.Chances
		result = append(result, s)
	}
	return result, rows.Err()
}
