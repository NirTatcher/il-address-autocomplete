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

### Automated weekly sync

The `data-sync` GitHub Action runs twice a week (~03:17 UTC on Sunday and Wednesday). The second slot is a backup if GitHub drops a scheduled run. It:

1. Fetches fresh data from data.gov.il
2. Rebuilds generated JSON
3. Runs validation and tests
4. Opens a PR **only if city/street JSON changed** (not for `lastModified` / `generatedAt`-only updates)

Review and merge the PR — nothing is auto-published to npm.

### Demo deploy (Netlify)

Git pushes do **not** auto-deploy the playground. To update the live demo:

1. **Netlify UI:** Site → Deploys → **Trigger deploy**, or
2. **GitHub:** Actions → **Deploy Demo** → Run workflow (needs repo secret `NETLIFY_BUILD_HOOK`)

Create the hook under Netlify → Site configuration → Build & deploy → Build hooks.

**Live site:** [https://il-address.netlify.app](https://il-address.netlify.app) (canonical). If the old `il-address-autocomplete.netlify.app` hostname remains attached to the same Netlify site, configure it to **redirect to the primary domain** in Domain management.

**Google Search Console:** ownership uses the static file `apps/playground/public/google8d47fa8d1039ee70.html` (served at site root after deploy). Verify with the **HTML file** method, then submit `https://il-address.netlify.app/sitemap.xml`. You can remove `VITE_GOOGLE_SITE_VERIFICATION` from Netlify if it was set for the old meta-tag flow.

**GoatCounter (optional):** set `VITE_GOATCOUNTER_COUNT_URL` (e.g. `https://il-address.goatcounter.com/count`). The client loads `count.js` at runtime — no script in HTML. Optional: `VITE_GOATCOUNTER_SCRIPT` (default `https://gc.zgo.at/count.js`), `VITE_ANALYTICS_DEV=true` to send hits from `pnpm dev`.

**Explore stats JSON:** after data changes, `pnpm --filter @il-address/data stats:streets` rebuilds `generated/street-name-index.json` and `region-stats.json` (also written on full `data:build`).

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
