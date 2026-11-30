# Freezium

**Cold on purpose.** A frost-bound token on Elysium, with a live pool board and a contract gate.

[![Live site](https://img.shields.io/badge/live-freezium.cash-0072e9)](https://freezium.cash)

## Chain

| | |
|---|---|
| Network | Elysium |
| Chain ID | 99901 (`0x1863d`) |
| Currency | HYPE |
| RPC | https://rpc.elysium.kinetiq.xyz |
| Explorer | https://explorer.elysium.kinetiq.xyz |

## Contract address

`CA: not announced yet` (placeholder)

When the address exists, set it in one place: the `ca` record in `src/js/register.js`.

## Overview

A static site. Plain HTML, CSS and ES modules, no framework. `npm run build` copies `src/` to `dist/`, and `dist/` is the folder you deploy.

## Features

- Live board of the ten busiest Elysium pools, polled every 60 seconds, paused while the tab is hidden
- Pinned first row for the Freezium token once its contract is announced, brand placeholder before that
- Contract strip at the top of the page with click-to-copy
- Ticker, count-up values, scroll reveals, spotlight hovers, reduced-motion support
- Every external fact lives in one register record (`stated`, `absent` or `unconfirmed`)

## Links

- Site: https://freezium.cash
- X: not announced yet
- GitHub: not announced yet

## Develop

```
npm run build     # src/ -> dist/
npm test          # gate, parsing and backoff checks
npm run preview   # serve dist/ locally
```

## License

MIT, see [LICENSE](LICENSE).
