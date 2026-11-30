# Buckeye Edge · Portal Live

A live transfer-portal board for Ohio State staff, built separately from Buckeye Edge v24.

- **Board:** https://lesotto.github.io/buckeye-edge-portal-live/
- **How it checks:** a GitHub Actions job (`.github/workflows/sweep.yml`) runs `scripts/sweep.mjs` every 10 minutes. It reads the sources, removes duplicates, labels each move (entered, visiting, committed, withdrew, rumor), marks confidence (confirmed = 2+ outlets or the official list), saves `docs/data/events.json`, and sends phone alerts.
- **Phone alerts:** free ntfy topics, no account. Topics: `buckeye-edge-live-all`, `buckeye-edge-live-ohio-state`, `buckeye-edge-live-pos-<qb|wr|...>`, `buckeye-edge-live-p-<player-name>`. The board's Follow button gives each person their link.
- **Sources:** Google News search (on, free), Bluesky public search (on, free, retries if blocked), Perplexity Search API (turns on when `PERPLEXITY_API_KEY` secret is added), CollegeFootballData official portal list (turns on when `CFBD_API_KEY` secret is added). X API is not wired yet; it needs paid credits.

## Turn on the paid sources (optional, 2 minutes)
Repo → Settings → Secrets and variables → Actions → New repository secret:
1. `PERPLEXITY_API_KEY` = your Perplexity API key
2. `CFBD_API_KEY` = your CollegeFootballData key

The next 10-minute check picks them up. Nothing else to do.

## Notes
GitHub runs scheduled jobs on a best-effort basis; a check can start a few minutes late at busy times. Every card is a lead to verify, not a fact. Seeing a name is not permission to contact a player.
