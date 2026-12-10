package main

import (
	"fmt"
	"errors"
	"log"
	"net/url"
	"os"
	"slices"
	"strings"
	"sync/atomic"
	"unicode"
)

type providerOption struct {
	ID      string   `json:"id"`
	Name    string   `json:"name"`
	BaseURL string   `json:"base_url"`
	Models  []string `json:"models"`
	HasKey  bool     `json:"has_key"`
	key     string
	language *tableLanguage
}

var routerModels = []string{"deepseek/deepseek-chat", "google/gemini-2.5-flash-lite", "openai/gpt-4o-mini-2024-07-18", "qwen/qwen-2.5-72b-instruct", "meta-llama/llama-3.1-8b-instruct"}
var routerNames = []string{"DeepSeek V3", "Gemini Lite", "GPT-4o Mini", "Qwen 2.5 72B", "Llama 3.1 8B"}

func providerOptions() []providerOption {
	options := []providerOption{
		{ID: "openrouter", Name: "OpenRouter", BaseURL: "https://openrouter.ai/api/v1", Models: routerModels, key: os.Getenv("OPENROUTER_API_KEY")},
		{ID: "openai", Name: "OpenAI", BaseURL: "https://api.openai.com/v1", Models: []string{"gpt-4o-mini", "gpt-4.1-mini"}, key: os.Getenv("OPENAI_API_KEY")},
	}
	if base := strings.TrimRight(strings.TrimSpace(os.Getenv("POKER_API_BASE_URL")), "/"); base != "" {
		u, err := url.Parse(base)
		if err != nil || u.Hostname() == "" || (u.Scheme != "http" && u.Scheme != "https") || u.User != nil || u.RawQuery != "" || u.Fragment != "" {
			log.Print("Invalid POKER_API_BASE_URL; custom provider disabled")
		} else {
			options = append(options, providerOption{ID: "custom", Name: "Сумісний API", BaseURL: base, Models: strings.FieldsFunc(os.Getenv("POKER_MODEL_IDS"), func(r rune) bool { return r == ',' || unicode.IsSpace(r) }), key: os.Getenv("POKER_API_KEY")})
		}
	}
	for i := range options {
		options[i].HasKey = strings.TrimSpace(options[i].key) != ""
	}
	return options
}

// Language belongs to one connection. A change applies to the next provider request.
type tableLanguage struct { english atomic.Bool }

func (l *tableLanguage) set(code string) {
	if code == "en" || code == "uk" { l.english.Store(code == "en") }
}
func (l *tableLanguage) text(uk, en string) string {
	if l != nil && l.english.Load() {return en}
	return uk
}

type tournamentSetup struct {
	Language string `json:"language"`
	Provider string   `json:"provider"`
	APIKey   string   `json:"api_key"`
	Models   []string `json:"models"`
}

func (s tournamentSetup) resolve(options []providerOption) (providerOption, []Player, error) {
	var language tableLanguage
	language.set(s.Language)
	if s.Provider == "" {
		s.Provider = "openrouter"
	}
	for _, p := range options {
		if p.ID != s.Provider {
			continue
		}
		if key := strings.TrimSpace(s.APIKey); key != "" {
			p.key = key
		}
		if p.key == "" && p.ID != "custom" {
			return p, nil, fmt.Errorf(language.text("Введіть API-ключ для %s.", "Enter an API key for %s."), p.Name)
		}
		models := s.Models
		if models == nil {
			models = p.Models
		}
		if len(models) < 2 || len(models) > 5 {
			return p, nil, errors.New(language.text("Для турніру потрібні від 2 до 5 моделей.", "Choose between 2 and 5 models."))
		}
		seen := make(map[string]bool)
		players := make([]Player, 0, len(models))
		for _, model := range models {
			model = strings.TrimSpace(model)
			if model == "" || len(model) > 160 || strings.IndexFunc(model, func(r rune) bool { return unicode.IsControl(r) || unicode.IsSpace(r) }) >= 0 || seen[model] {
				return p, nil, errors.New(language.text("Кожне місце потребує окремого коректного ID моделі.", "Each seat needs a distinct, valid model ID."))
			}
			if strings.TrimSpace(s.APIKey) == "" && p.HasKey && !slices.Contains(p.Models, model) {
				return p, nil, errors.New(language.text("Для цієї моделі введіть власний API-ключ або виберіть модель зі складу сервера.", "Enter your own API key for this model or choose one from the server roster."))
			}
			seen[model] = true
			name := model
			if p.ID == "openrouter" {
				for i, id := range routerModels {
					if id == model {
						name = routerNames[i]
					}
				}
			}
			players = append(players, Player{Name: name, Model: model, Stack: startingStack})
		}
		return p, players, nil
	}
	return providerOption{}, nil, errors.New(language.text("Провайдер недоступний на цьому сервері.", "This provider is unavailable on this server."))
}
