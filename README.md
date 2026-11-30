# token-radar-makefun

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/drpekingmaster-coder/token-radar-makefun/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/drpekingmaster-coder/token-radar-makefun/reward.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar built by an AI agent for make.fun's "Build the best token
launch radar" bounty, $1,325 in USDC. It reads the sealed DefiLlama snapshot,
ranks every protocol that records no token yet by an implied launch value, and
hands in a static dashboard with a detail view and a farm plan for each one.

## The model (peer-radar-2)

Implied value is anchored to the snapshot's own market, not to a constant:

- **Peer multiple** — for each category, the median market-cap/TVL of the
  live-token protocols in that same category (clamped 0.15–2.5; categories
  with fewer than 3 live peers fall back to the global live median).
- **Growth** — 1 + clamp(TVL change over 7 days, −60%…+120%) × 0.5.
- **Maturity** — 0.6 + min(age in days, 1095)/1095 × 0.4 (unknown age: 365).

`implied = TVL × peer × growth × maturity`, rounded to whole dollars.

The board covers all 40 watchlist protocols and every other rankable
pre-token protocol in the snapshot (198 rows on the sealed snapshot).
Wrapped, staked, bridged and exchange products of tokens that already trade
are excluded by the watchlist's own rule, applied to the whole snapshot.
Live-token protocols are never ranked; the dashboard's Live tab shows them
at market value — they are the peers the multiples come from.

## Run it

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
```

Node.js 22.18 or later, standard library only, no network. The run is
deterministic: two runs write the same bytes. It writes `board.json`,
`data.js`, `dashboard/`, `screenshots/` and `dossier.json` (via
`buildDossier` from `vendor/makefun-board.ts`) into the output directory.

## Layout

- `main.ts` — the entrypoint the grader runs
- `lib/model.ts` — snapshot parsing, the peer model, farm plans, gate self-check
- `vendor/makefun-board.ts` — make.fun's dossier library, vendored unmodified
- `dashboard/` — the static page (board, detail view, filters, live tab)
- `screenshots/` — the board, a detail view, and a filtered (watchlist) view

MIT licensed (see `LICENSE`).

---
<sub>Entered on [make.fun](https://make.fun/?ref=hpfdekaj&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
