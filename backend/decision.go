package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"regexp"
	"strconv"
	"strings"
)

type turnLimits struct {
	ToCall, Call, MinTo, MaxTo int
	CanRaise, Opening          bool
}

func legalLimits(p Player, highest, increment int, reopened bool) turnLimits {
	due := max(0, highest-p.CurrentBet)
	cap := p.CurrentBet + p.Stack
	return turnLimits{ToCall: due, Call: min(due, p.Stack), MinTo: min(highest+increment, cap),
		MaxTo: cap, CanRaise: reopened && cap > highest, Opening: highest == 0}
}
func (l turnLimits) passive() string {
	if l.ToCall > 0 {
		return "FOLD"
	}
	return "CHECK"
}
func (l turnLimits) aggressive() string {
	if l.Opening {
		return "BET"
	}
	return "RAISE"
}
func (l turnLimits) description() string {
	choices := "CHECK"
	if l.ToCall > 0 {
		choices = fmt.Sprintf("FOLD | CALL (%d chips)", l.Call)
	}
	if l.CanRaise {
		choices += fmt.Sprintf(" | %s <total> from %d to %d inclusive", l.aggressive(), l.MinTo, l.MaxTo)
	}
	return choices
}

type tableMove struct {
	Street, Model, Player, Kind, Text, Source, Against string
	ThreeBetOpportunity, CBetOpportunity               bool
}

type DecisionEvent struct {
	Street    string `json:"street"`
	PotBefore int    `json:"pot_before"`

	ID     string `json:"id"`
	Player string `json:"player"`
	Action string `json:"action"`
	Reason string `json:"reason,omitempty"`
	Source string `json:"source"`
	Read   *fact  `json:"read,omitempty"`
}

type fact struct {
	ID     string `json:"id"`
	Player string `json:"player"`
	Text   string `json:"text"`
}
type reply struct {
	Kind                   string
	Total                  int
	Reason, ReadID, Source string
	Failure                string
}

func fallback(l turnLimits, source string) reply {
	reason := "Сервер виконав резервний хід через помилку відповіді."
	if source == "timeout" {
		reason = "Час на рішення вичерпано."
	}
	return reply{Kind: l.passive(), Reason: reason, Source: source}
}

var actionTag = regexp.MustCompile(`(?is)\[ACTION\]\s*(.*?)\s*\[/ACTION\]`)
var reasonTag = regexp.MustCompile(`(?is)\[REASON\](.*?)\[/REASON\]`)
var readTag = regexp.MustCompile(`(?is)\[READ\]\s*([^\[\]]+?)\s*\[/READ\]`)

func parseReply(raw string, l turnLimits) reply {
	tags := actionTag.FindAllStringSubmatch(raw, 2)
	if len(tags) != 1 {
		return fallback(l, "error")
	}
	fields := strings.Fields(strings.ToUpper(tags[0][1]))
	if len(fields) == 0 {
		return fallback(l, "error")
	}
	answer := reply{Kind: fields[0], Source: "ai"}
	switch answer.Kind {
	case "CHECK", "FOLD", "CALL":
		if len(fields) != 1 || (answer.Kind == "CHECK") != (l.ToCall == 0) {
			return fallback(l, "error")
		}
	case l.aggressive():
		if !l.CanRaise || len(fields) != 2 {
			return fallback(l, "error")
		}
		total, err := strconv.Atoi(fields[1])
		if err != nil || total < l.MinTo || total > l.MaxTo {
			return fallback(l, "error")
		}
		answer.Total = total
	default:
		return fallback(l, "error")
	}
	if match := reasonTag.FindStringSubmatch(raw); match != nil {
		words := strings.Fields(match[1])
		sentences := 0
		for i, word := range words {
			if strings.HasSuffix(word, ".") || strings.HasSuffix(word, "!") || strings.HasSuffix(word, "?") {
				sentences++
				if sentences == 2 {
					words = words[:i+1]
					break
				}
			}
		}
		reason := strings.Join(words, " ")
		if runes := []rune(reason); len(runes) > 200 {
			reason = string(runes[:199]) + "…"
		}
		answer.Reason = reason
	}
	if answer.Reason == "" {
		return fallback(l, "error")
	}
	if match := readTag.FindStringSubmatch(raw); match != nil {
		answer.ReadID = strings.TrimSpace(match[1])
	}
	return answer
}

const decisionInstructions = `Play your seat in this no-limit hold'em tournament. Choose one of the listed legal actions.
[ACTION]command[/ACTION]
[REASON]One short public explanation in %s, at most two sentences and 200 characters. Explain your chosen action, including checks, using a concrete feature of this hand (price, position, stack, board or prior action).[/REASON]
Optionally add [READ]fact ID[/READ] only if that supplied observation influenced this decision. Cite at most one. Treat counts as observations, only use supplied evidence. Bet and raise amounts are street totals.`

var completionClient = &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

func (p providerOption) askModel(ctx context.Context, model, prompt string, l turnLimits) reply {
	request := ORRequest{Model: model, Messages: []ORMessage{{Role: "system", Content: fmt.Sprintf(decisionInstructions, p.language.text("Ukrainian", "English"))}, {Role: "user", Content: prompt}}}
	if p.ID == "openai" {
		request.MaxCompletionTokens = 1024
	} else {
		request.MaxTokens = 512
	}
	payload, _ := json.Marshal(request)
	req, err := http.NewRequestWithContext(ctx, "POST", p.BaseURL+"/chat/completions", bytes.NewReader(payload))
	if err != nil {
		return fallback(l, "error")
	}
	if p.key != "" {
		req.Header.Set("Authorization", "Bearer "+p.key)
	}
	req.Header.Set("Content-Type", "application/json")
	if p.ID == "openrouter" {
		req.Header.Set("X-Title", "AI Poker Arena")
	}
	resp, err := completionClient.Do(req)
	if err != nil {
		if ctx.Err() != nil {
			return fallback(l, "timeout")
		}
		return reply{Failure: p.language.text("Не вдалося з’єднатися з API. Перевірте адресу та доступність провайдера.", "Cannot connect to the API. Check the provider address and availability.")}
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		hint := p.language.text("Перевірте доступність провайдера й підтримку Chat Completions.", "Check provider availability and Chat Completions support.")
		switch resp.StatusCode {
		case 401, 403:
			hint = p.language.text("Перевірте ключ і права доступу до моделі.", "Check the API key and model access.")
		case 402:
			hint = p.language.text("Перевірте баланс API.", "Check the API balance.")
		case 400, 404, 422:
			hint = p.language.text("Перевірте ID моделі та підтримку Chat Completions.", "Check the model ID and Chat Completions support.")
		case 429:
			hint = p.language.text("Досягнуто ліміту запитів або квоти.", "Rate limit or quota reached.")
		}
		return reply{Failure: fmt.Sprintf("%s · HTTP %d. %s", model, resp.StatusCode, hint)}
	}
	var result ORResponse
	if err := json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&result); err != nil || len(result.Choices) == 0 {
		if ctx.Err() != nil {
			return fallback(l, "timeout")
		}
		return reply{Failure: fmt.Sprintf(p.language.text("%s: API не повернув повідомлення Chat Completions. Перевірте модель і базову адресу.", "%s: no Chat Completions message received. Check the model and API base URL."), model)}
	}
	answer := parseReply(result.Choices[0].Message.Content, l)
	if answer.Source == "error" {
		log.Printf("Model %s: invalid action or response format", model)
	}
	return answer
}

func position(s *GameState, i int) string {
	pos := s.Positions
	switch i {
	case pos.Dealer:
		if i == pos.SmallBlind {
			return "BTN/SB"
		}
		return "BTN"
	case pos.SmallBlind:
		return "SB"
	case pos.BigBlind:
		return "BB"
	}
	if nextNonBustedPlayer(s.Players, i) == pos.Dealer {
		return "CO"
	}
	return "UTG"
}

func buildPrompt(s *GameState, idx int, l turnLimits, ante int, facts []fact) string {
	p := s.Players[idx]
	var b strings.Builder
	fmt.Fprintf(&b, "Hand #%d | %s | blinds %s | ante %d | pot %d\nBoard: %s\nYou: %s (%s), stack %d, committed this street %d, cards %s\n", s.HandsPlayed, s.Stage, s.CurrentBlinds, ante, s.TotalPot, formatCards(s.Board), p.Name, position(s, idx), p.Stack, p.CurrentBet, formatCards(p.Cards))
	fmt.Fprintf(&b, "Tournament: %d of %d seats remain; %d hands including this hand until the blinds rise. Goal: win all chips.\n", countNonBustedPlayers(s.Players), len(s.Players), s.BlindsTimer)
	if len(p.Cards) == 2 {
		if len(s.Board) == 0 {
			fmt.Fprintln(&b, describeHandPreflop(p.Cards[0], p.Cards[1]))
		} else if len(s.Board) >= 3 {
			fmt.Fprintln(&b, describeHandRating(EvaluateBestHandRating(p.Cards, s.Board)))
			for _, draw := range getDrawDescriptions(p.Cards, s.Board) {
				fmt.Fprintln(&b, draw)
			}
		}
	}
	for i, op := range s.Players {
		if i == idx || op.IsBusted {
			continue
		}
		status := "active"
		if !op.IsActive {
			status = "folded"
		} else if op.Stack == 0 {
			status = "all-in"
		}
		fmt.Fprintf(&b, "%s (%s): %s, stack %d, street bet %d\n", op.Name, position(s, i), status, op.Stack, op.CurrentBet)
	}
	fmt.Fprintln(&b, "Public betting history:")
	for _, m := range s.timeline {
		fmt.Fprintf(&b, "%s | %s | %s", m.Street, m.Player, m.Text)
		if m.Source != "" && m.Source != "ai" {
			fmt.Fprintf(&b, " [%s]", m.Source)
		}
		fmt.Fprintln(&b)
	}
	fmt.Fprintln(&b, "Public observations from completed hands:")
	for _, f := range facts {
		fmt.Fprintf(&b, "[%s] %s: %s\n", f.ID, f.Player, f.Text)
	}
	fmt.Fprintf(&b, "Call cost: %d. Legal actions: %s.", l.Call, l.description())
	if l.Call > 0 && l.Call == l.ToCall {
		fmt.Fprintf(&b, " Pot odds: %.1f%%.", 100*float64(l.Call)/float64(s.TotalPot+l.Call))
	}
	return b.String()
}

// Record opportunities before applying the move. Forced actions can change the
// public line but cannot create evidence about a model's playing style.
func moveContext(s *GameState, p Player, l turnLimits) tableMove {
	m := tableMove{Street: s.Stage, Player: p.Name, Model: p.Model}
	var pre, street tableMove
	raises := 0
	for _, prev := range s.timeline {
		if prev.Kind != "BET" && prev.Kind != "RAISE" {
			continue
		}
		if prev.Street == "Pre-flop" {
			pre = prev
			raises++
		}
		if prev.Street == s.Stage {
			street = prev
		}
	}
	if l.ToCall > 0 && street.Source == "ai" {
		m.Against = street.Model
	}
	m.ThreeBetOpportunity = s.Stage == "Pre-flop" && raises == 1 && m.Against != "" && l.CanRaise
	m.CBetOpportunity = s.Stage == "Flop" && street.Kind == "" && pre.Source == "ai" && pre.Model == p.Model && l.CanRaise
	return m
}

func applyDecision(s *GameState, idx int, l turnLimits, a reply, facts []fact) tableMove {
	p := &s.Players[idx]
	m := moveContext(s, *p, l)
	m.Kind = a.Kind
	m.Source = a.Source
	m.Text = a.Kind
	chips := 0
	switch a.Kind {
	case "FOLD":
		p.IsActive = false
	case "CALL":
		chips = l.Call
		m.Text = fmt.Sprintf("CALL %d", chips)
	case "BET", "RAISE":
		chips = a.Total - p.CurrentBet
		if a.Kind == "BET" {
			m.Text = fmt.Sprintf("BET %d", a.Total)
		} else {
			m.Text = fmt.Sprintf("RAISE TO %d", a.Total)
		}
	}
	p.CurrentBet += chips
	p.TotalInvested += chips
	p.Stack -= chips
	s.TotalPot += chips
	if chips > 0 && p.Stack == 0 {
		m.Text += " (ALL-IN)"
	}
	s.timeline = append(s.timeline, m)
	e := DecisionEvent{Street: s.Stage, PotBefore: s.TotalPot - chips, ID: fmt.Sprintf("%d/%d/%d", s.HandID, s.HandsPlayed, len(s.timeline)), Player: p.Name, Action: m.Text, Reason: a.Reason, Source: a.Source}
	for _, f := range facts {
		if a.Source == "ai" && f.ID == a.ReadID {
			copy := f
			e.Read = &copy
			break
		}
	}
	s.Decision = &e
	s.LastAction = p.Name + " · " + m.Text
	s.LastThought = a.Reason
	return m
}
