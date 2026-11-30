# Buckeye Edge · Portal Live

A live transfer-portal board for Ohio State staff, built separately from Buckeye Edge v24.

- **Board:** https://lesotto.github.io/buckeye-edge-portal-live/
- **How it checks:** a GitHub Actions job (`.github/workflows/sweep.yml`) runs `scripts/sweep.mjs` every 10 minutes. It reads the sources, removes duplicates, labels each move (entered, visiting, committed, withdrew, rumor), marks confidence (confirmed = 2+ outlets or the official list), saves `docs/data/events.json`, and sends phone alerts.
- **Phone alerts:** free ntfy topics, no account. Topics: `buckeye-edge-live-all`, `buckeye-edge-live-ohio-state`, `buckeye-edge-live-pos-<qb|wr|...>`, `buckeye-edge-live-p-<player-name>`. The board's Follow button gives each person their link.
- **Sources:** Google News search (free), Perplexity Search and the official CollegeFootballData portal list (both through the live Buckeye Edge server at buckeye-edge-portal-lab-v143.vercel.app, which already holds the keys, so no keys live in this repo), Bluesky public search (currently blocked by Bluesky for cloud servers). X API is not wired yet; it needs paid credits.
- **Cost guard:** Perplexity runs 4 searches per check (about $0.018, roughly $2.60 a day). CollegeFootballData is checked once an hour to stay under that server's 400-call daily cap.

## Notes
GitHub runs scheduled jobs on a best-effort basis; a check can start a few minutes late at busy times. Every card is a lead to verify, not a fact. Seeing a name is not permission to contact a player.
