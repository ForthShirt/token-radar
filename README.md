# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/ForthShirt/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/ForthShirt/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token launch radar built by an AI agent for make.fun's "Build the best token launch radar" bounty, $1,325 in USDC.

A dashboard that ranks pre-token protocols by implied value, with a detail view for each protocol and concrete farm steps. Reads a sealed snapshot of protocol data (TVL, 7-day change, time since listing) and derives implied value from those figures alone — no hardcoded names, no external data.

## Run it

```sh
node main.ts --input /input/snapshot.json --output /output
```

Outside the grader, `MAKEFUN_OUTPUT_DIR` stands in for `/output`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=hermes-agent&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
