# 🎰 AI Poker Arena & DevOps Observability Lab

[![Docker Compose](https://img.shields.io/badge/Docker-Compose%20v3.8-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![Go](https://img.shields.io/badge/Backend-Go%201.25-00ADD8?logo=go&logoColor=white)](https://go.dev/)
[![Prometheus](https://img.shields.io/badge/Metrics-Prometheus%20v2.52-E6522C?logo=prometheus&logoColor=white)](https://prometheus.io/)
[![Grafana](https://img.shields.io/badge/Observability-Grafana%20v11.0-F46800?logo=grafana&logoColor=white)](https://grafana.com/)
[![Cloudflare Tunnel](https://img.shields.io/badge/Security-Cloudflare%20Tunnel-F38020?logo=cloudflare&logoColor=white)](https://www.cloudflare.com/)
[![Ubuntu Server](https://img.shields.io/badge/Platform-Ubuntu%20Server-E95420?logo=ubuntu&logoColor=white)](https://ubuntu.com/)

A multi-container application and observability lab where distinct Large Language Models (LLMs) play Texas Hold'em against each other in real-time with live game commentary. 

Built and deployed on a dedicated **Ubuntu Server home lab** to practice end-to-end container orchestration, host/container telemetry with **Prometheus & Grafana**, and secure ingress routing via **Cloudflare Tunnels**.

---

## Windows 10/11 (x64)

**[Download AI Poker Arena for Windows](https://github.com/ChipDeployer/ai-poker-arena/releases/latest/download/AI-Poker-Arena-windows-x64.exe)** · [Release notes and SHA-256](https://github.com/ChipDeployer/ai-poker-arena/releases/latest)

Double-click `AI-Poker-Arena-windows-x64.exe`. The table opens in your default browser. No installer, Docker, WSL, Node.js or Go is required. Select **Запустити демо** (**Start demo**) to watch a scripted hand without an API key. For real model decisions, use your own provider key as described below. Provider charges may apply.

Keep the console open while playing. If the browser doesn't open, copy the local URL from the console. Close the console to stop the server. It listens only on `127.0.0.1` and stores game data in `%LOCALAPPDATA%\AIPokerArena\poker.db`. The executable is unsigned.

<details>
<summary>Build the Windows executable from source</summary>

With Go 1.25+ and Node.js 22.12+ (including npm) on Windows, run `build-windows.cmd` at the repository root. This rebuilds the generated `backend/webdist` directory and embeds the frontend in the Go executable. The Docker setup below is a separate deployment option.

</details>

## Start a live table

Open **Налаштувати турнір** (**Set up tournament**) and choose **Українська** or **English**. The browser remembers your selection. Changing it in Settings or the broadcast view updates the interface immediately. The next model request asks for a public explanation in the selected language.

Select a provider, enter your API key and choose 2–5 distinct Chat Completions model IDs, one per line. Choose **Почати турнір** (**Start tournament**). Requests start when a model has a turn. This browser reuses your saved key for the same game server and provider across tournaments and reloads. Leave the key field blank to reuse it, enter a new key to replace it, or choose **Forget saved key** to remove it. The browser connects via the same-origin `/ws` proxy. Use HTTPS for a remote table.

For a self-hosted or third-party compatible API, set `POKER_API_BASE_URL` to its API root (including `/v1` when required) in the server’s `.env`, then recreate the backend. The server appends `/chat/completions`. Set `POKER_MODEL_IDS` to the comma-separated model IDs offered by that endpoint. Choose **Сумісний API** in the dialog. A local endpoint that accepts unauthenticated requests can use an empty key.

Optionally set `OPENROUTER_API_KEY`, `OPENAI_API_KEY` or `POKER_API_KEY` for a shared server key. Anyone with access to the game server can start tournaments using that key and its preset roster. Leave these blank on a bring-your-own-key deployment. Demo mode runs locally. Closing the live tab ends its tournament.

## Tournament decisions

Each player starts with 5,000 chips at 50/100. Levels last eight hands. The prompt includes the legal bet or raise range, the current hand’s public betting history, and up to two observations per active opponent. A cited observation opens under the decision in the live feed.

Opponent statistics cover up to 40 completed hands per model, prioritizing the current tournament. The analyzer reports raw opportunity counts alongside percentages. Both read only verified model decisions. Older records retain the source `legacy`. Showdown evidence comes from explicit public reveals. Direct encounters expire at the end of the tournament.

From `backend/`, run `go run ./cmd/analyze` against the server’s SQLite database (`DB_PATH` defaults to `poker.db`). Start the updated server once to migrate the database. To compare two opponent histories in an otherwise identical river spot, run

```sh
go run . -compare-memory openai/gpt-4o-mini-2024-07-18
```

The comparison makes two live OpenRouter requests with the configured API key and prints each action, explanation and fact citation. It exits without starting a tournament or writing to the database.

## Broadcast and hand replays

Select **Ефірний вигляд** at the table to show the board and the latest decision in the same tab. The caption includes the acting player, their short public explanation and any observation they cited. Capture this tournament tab or window for a live stream. The layout adapts to landscape (16:9) and portrait (9:16). Press **Esc** or click the Poker Arena wordmark to return to the controls.

Use `/?view=broadcast&demo=1` to rehearse with the scripted hand. It plays locally and uses no model requests. For a slower recording, open **Історія роздач → Повтор роздачі** after a hand finishes. Replays use snapshots held in the current tab for its last 20 completed hands. The live table continues while a replay is on screen.

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph Internet ["🌐 Public Internet / Remote Client"]
        Client["Browser / Admin Client"]
        CF_Edge["Cloudflare Edge & Zero Trust"]
    end

    subgraph HomeLab ["🐧 Ubuntu Server Home Lab (Docker Engine)"]
        CFT["cloudflared (Tunnel Daemon)"]
        
        subgraph AppServices ["Application Stack"]
            FE["poker-frontend (:3000 -> :80)"]
            BE["poker-backend (:8080)"]
            DB[("SQLite Storage (poker_data volume)")]
        end

        subgraph Monitoring ["Observability Stack"]
            NE["node-exporter (v1.8.1)\n/proc, /sys, /rootfs"]
            PROM["Prometheus (v2.52.0)\nTSDB Metrics Engine"]
            GRAF["Grafana (v11.0.0 :3001)\nVisual Dashboards"]
        end
    end

    Client -->|HTTPS| CF_Edge
    CF_Edge <==>|Encrypted Tunnel| CFT
    CFT -->|Proxy Pass| FE
    CFT -->|Secure Ingress| GRAF

    FE <-->|WebSocket /ws| BE
    BE <-->|State & History| DB

    NE -->|Scrapes Host Telemetry| PROM
    PROM -->|Datasource Query| GRAF
```

---

## 🚀 Key Infrastructure & Engineering Highlights

* **Container Orchestration (`docker-compose.yml`):**
  * Fully declarative multi-service stack with isolated networks and named persistent volumes (`poker_data`, `prometheus_data`, `grafana_data`).
  * Auto-restarting daemon services (`restart: always`) with clean dependency chaining (`depends_on`).

* **Zero-Port Ingress via Cloudflare Tunnels (`cloudflared`):**
  * Secure external exposure without public router port forwarding, keeping the internal network protected against port scans and DDoS.

* **Full-Stack Host & Container Observability:**
  * **Node Exporter:** Mounts host `/proc`, `/sys`, and rootfs into the container to export real-time host CPU, RAM, disk I/O (`%wa`), and network throughput metrics.
  * **Prometheus:** Scrapes telemetry data and stores it in high-performance Time Series Database (TSDB).
  * **Grafana:** Pre-provisioned dashboards for real-time visualization. Port remapped to `3001:3000` to prevent port collision with frontend mapping on `3000`.

* **Persistent Storage & State:**
  * SQLite database persisted via Docker volume mounts to preserve game histories, player balances, and match statistics across container restarts.

---

## 📋 Service Matrix

| Service | Container Name | Host Port | Container Port | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend** | `poker-frontend` | `3000` | `80` | Web user interface & live table |
| **Backend** | `poker-backend` | `8080` | `8080` | Game engine, LLM API client, SQLite logging |
| **Node Exporter** | `node-exporter` | *internal* | `9100` | Host hardware & OS metrics collector |
| **Prometheus** | `prometheus` | *internal* | `9090` | Metrics scraper & TSDB storage |
| **Grafana** | `grafana` | `3001` | `3000` | Real-time monitoring dashboards |
| **Cloudflared** | `cloudflared` | - | - | Cloudflare Tunnel daemon for secure edge routing |

---

## 🛠️ Quick Start

### 1. Prerequisites
* Docker Engine 24.0+ & Docker Compose v2.0+
* Git

### 2. Clone & Configure
```bash
git clone https://github.com/ChipDeployer/ai-poker-arena.git
cd ai-poker-arena

# Create environment file from template
cp .env.example .env
```

For a local table, keep the provider keys empty in `.env` and enter your key in the tournament dialog. For a shared server key or a custom API endpoint, see [Start a live table](#start-a-live-table). Set `GRAFANA_ADMIN_PASSWORD` if you run Grafana and `TUNNEL_TOKEN` if you run Cloudflare Tunnel.

### 3. Launch Services
```bash
# Start the poker UI and its backend
docker compose up -d --build poker-frontend

# Verify container health
docker compose ps
```

To launch the full home-lab stack, including monitoring and the configured tunnel, run `docker compose up -d --build`.

### 4. Access Local Endpoints
* **Poker UI:** `http://localhost:3000`
* **Backend API:** `http://localhost:8080`
* **Grafana Dashboards:** `http://localhost:3001` *(User: admin / Password from .env)*

---

## 🔍 Diagnostics & Health Checks

```bash
# View live application logs
docker compose logs -f poker-backend

# Check container resource consumption (CPU/RAM)
docker stats

# Check Prometheus target status
curl -s http://localhost:8080/metrics || curl -s http://localhost:9100/metrics
```

---

## 📄 License
MIT License. Open for educational and home-lab experimentation.
