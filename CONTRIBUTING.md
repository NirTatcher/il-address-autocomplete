# Contributing

Thanks for contributing to IL Address Autocomplete!

## Development setup

```bash
pnpm install
pnpm data:sync   # only needed if generated data is missing/outdated
pnpm build
pnpm dev         # playground
```

## Scripts

```bash
pnpm test          # unit + integration tests
pnpm typecheck     # TypeScript across all packages
pnpm data:validate # compare local data against live CKAN
```

## Data updates

City and street data comes from [data.gov.il](https://data.gov.il) (Population & Immigration Authority).

### Manual refresh

```bash
pnpm data:sync
```

This fetches from CKAN into `packages/data/raw/` and rebuilds `packages/data/generated/`.

### Automated sync

- **`data-sync`** (two jobs, daily ~04:17 UTC):
  - **Gov cities/streets** — `check:ckan` vs `manifest.json`; fetch + build when stale; PR when `generated/` content changes.
  - **CBS / הלמ״ס** — `check:cbs` vs `site/settlement-type-stats.json`; `fetch:cbs` + `stats:streets` when stale; PR for `packages/data/site/*` only.

Review and merge PRs — nothing is auto-published to npm.

Manual refresh: `pnpm data:sync` (gov) or `pnpm --filter @il-address/data fetch:cbs` then `stats:streets` (הלמ״ס site stats).

### Demo deploy (Netlify)

Git pushes do **not** auto-deploy the playground. To update the live demo:

1. **Netlify UI:** Site → Deploys → **Trigger deploy**, or
2. **GitHub:** Actions → **Deploy Demo** → Run workflow (needs repo secret `NETLIFY_BUILD_HOOK`)

Create the hook under Netlify → Site configuration → Build & deploy → Build hooks.

**Live site:** [https://il-address.netlify.app](https://il-address.netlify.app) (canonical). If the old `il-address-autocomplete.netlify.app` hostname remains attached to the same Netlify site, configure it to **redirect to the primary domain** in Domain management.

**GoatCounter (optional):** set `VITE_GOATCOUNTER_COUNT_URL` (e.g. `https://il-address.goatcounter.com/count`). The client loads `count.js` at runtime — no script in HTML. Optional: `VITE_GOATCOUNTER_SCRIPT` (default `https://gc.zgo.at/count.js`), `VITE_ANALYTICS_DEV=true` to send hits from `pnpm dev`. Implementations live in `apps/playground/src/shared/analytics.ts`.

Custom **events** (path prefix `event/`, `event: true` in GoatCounter):

| Area | Path pattern | Trigger |
|------|----------------|---------|
| Export | `event/export/{download\|copy}/{scope}/{format}` | Export page bulk actions |
| City | `event/city/{code}/streets-{download\|copy}` | City page street list CSV |
| Street | `event/street/{name}/localities-csv` | Street hub localities CSV |
| Street | `event/street/jump-search` | Street hub jump-to-name search |
| Changelog | `event/changes/copy/{YYYY-MM-DD}` | Copy full markdown entry |
| Demo | `event/demo/{react\|vanilla}/address/{cityCode}/{streetCode}` | Picked city + street in demo |
| Catalog search | `event/catalog/search/{home\|catalog}/…` | Home hero submit or catalog search (≥2 chars, once per distinct query) |

Page views use the real URL (pathname, query, hash), not under `event/`.

**SEO:** `setPageSeo` sets description, Open Graph, and Twitter cards. FAQ JSON-LD uses plain text (`plainTextForJsonLd`); visible FAQ HTML may still include links. React/Vanilla demos use `noindex, follow`.

**Site artifacts (not npm):** after data changes, full `data:build` writes `packages/data/site/` — changelog, region/street explore stats, `sync-delta-latest.json` plus `sync-deltas/{date}.json` per content sync. Backfill history: `pnpm --filter @il-address/data backfill:sync-deltas`. Playground imports via `@il-address/site-data/...`.

### Validation

`pnpm data:validate` checks:

- Record counts match live CKAN
- Anchor cities have expected street counts (Tel Aviv, Jerusalem, Haifa)
- Warns if CKAN has newer data than the committed manifest

## Pull requests

1. Fork and create a branch
2. Make changes
3. Run `pnpm build && pnpm test && pnpm typecheck`
4. Open a PR

## Project structure

- `packages/core` — search API
- `packages/react` — React hooks
- `packages/data` — data pipeline + generated JSON
- `apps/playground` — demo app

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
