# Site data (not published to npm)

Artifacts for the Netlify playground (`apps/playground`) only. Built by `pnpm --filter @il-address/data build` when city/street content changes.

| File | Use |
|------|-----|
| `CHANGELOG.md` | שינויים page / sync history |
| `region-stats.json` | מחוזות drill-down |
| `street-name-index.json` | שם רחוב hub & rankings |
| `sync-delta-latest.json` | חדש badges + street lists in changelog |

Import in the playground via `@il-address/site-data/...` (Vite alias). Library consumers should use `@il-address/data` exports only (`cities.json`, `streets/*`, `loader`, `manifest.json`).