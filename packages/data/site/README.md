# Site data (not published to npm)

Artifacts for the Netlify playground (`apps/playground`) only. Built by `pnpm --filter @il-address/data build` when city/street content changes, or by `pnpm stats:streets` after `pnpm fetch:cbs` when only הלמ״ס changes (also automated via `check:cbs` in GitHub Actions).

| File | Use |
|------|-----|
| `CHANGELOG.md` | שינויים page / sync history |
| `region-stats.json` | מחוזות drill-down |
| `regional-council-stats.json` | מועצות אזוריות (מ־`Regional_Council_*` ב־raw cities) |
| `settlement-type-stats.json` | עירייה / מושב / קיבוץ וכו׳ (מיזוג CBS לפי סמל יישוב) |
| `street-name-index.json` | שם רחוב hub & rankings |
| `sync-delta-latest.json` | Latest sync street deltas (city page «חדש» on streets) |
| `sync-deltas/*.json` | Per-sync city/street change lists (changelog + catalog year badges) |
| `sync-deltas-index.ts` | Generated imports for the playground (do not edit) |

Catalog **חדש** / **+N** and city-page street **חדש** badges use all `sync-deltas` for the calendar year in `apps/playground/src/shared/catalog-change-badges.ts` (`CATALOG_CHANGE_BADGE_YEAR`).

`manifest.built.generatedAtDate` follows the later CKAN `lastModified` on content-changing builds (not the local build date).

Import in the playground via `@il-address/site-data/...` (Vite alias). Library consumers should use `@il-address/data` exports only (`cities.json`, `streets/*`, `loader`, `manifest.json`).

`sync-deltas-index.ts` is regenerated whenever a content sync writes `sync-deltas/{date}.json`. To rebuild archives from git history: `pnpm --filter @il-address/data backfill:sync-deltas`.