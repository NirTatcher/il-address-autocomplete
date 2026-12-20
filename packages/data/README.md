# @il-address/data

**עברית:** יישובים ורחובות מסונכרנים מ־data.gov.il — [ייצוא ועיון באתר](https://il-address.netlify.app) · [README.he.md](../../README.he.md)

[![npm version](https://img.shields.io/npm/v/@il-address/data)](https://www.npmjs.com/package/@il-address/data)
[![cities](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fcdn.jsdelivr.net%2Fgh%2FNirTatcher%2Fil-address-autocomplete%40main%2Fpackages%2Fdata%2Fmanifest.json&query=%24.built.cityCount&label=cities&color=0ea5e9)](./manifest.json)
[![streets](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fcdn.jsdelivr.net%2Fgh%2FNirTatcher%2Fil-address-autocomplete%40main%2Fpackages%2Fdata%2Fmanifest.json&query=%24.built.uniqueStreetCount&label=streets&color=0ea5e9)](./manifest.json)
[![last gov.il change](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fcdn.jsdelivr.net%2Fgh%2FNirTatcher%2Fil-address-autocomplete%40main%2Fpackages%2Fdata%2Fmanifest.json&query=%24.built.generatedAtDate&label=last%20gov.il%20change&color=8b5cf6)](./manifest.json)

Israeli city and street data for `@il-address/core`. Typically installed automatically as a transitive dependency — you usually don't import this package directly.

Data is sourced from the official [data.gov.il](https://data.gov.il) CKAN API (Population & Immigration Authority / רשות האוכלוסין וההגירה).

## Official sources

| Dataset | CKAN resource ID | Approx. size |
|---------|------------------|--------------|
| Cities (ישובים) | [`8f714b6f-c35c-4b40-a0e7-547b675eee0e`](https://data.gov.il/api/3/action/datastore_search?resource_id=8f714b6f-c35c-4b40-a0e7-547b675eee0e&limit=1) | ~1,310 records |
| Streets + synonyms (רחובות עם שמות נרדפים) | [`bf185c7f-1a4e-4662-88c5-fa118a244bda`](https://data.gov.il/api/3/action/datastore_search?resource_id=bf185c7f-1a4e-4662-88c5-fa118a244bda&limit=1) | ~152k raw rows → ~63k unique streets |

City count in `cities.json` and “cities with streets” in the build log can differ by a few codes: the streets file sometimes lists a locality (small farm / settlement) that isn’t in the official ישובים list. `generated/cities.json` is the official יישובים list only (`@il-address/core` search/autocomplete). Street-only codes stay in `built.orphanStreetCityCodes` for the data site browse/search — not in the npm city list.

Fetched via:

```
GET https://data.gov.il/api/3/action/datastore_search?resource_id=<id>
```

No API key required. See [data.gov.il](https://data.gov.il) for the full catalog.

Fetches use paginated `datastore_search` (32k page size — CKAN’s cap) with `User-Agent: datagov-external-client`, retries (404/429/502/503/504 + network errors, exponential backoff), and a short delay between pages. Cloud CI IPs sometimes get edge/WAF 404s on the same URL that works in a browser; fewer pages + the community UA reduces that.

## Contents (published)

| Path | Description |
|------|-------------|
| `generated/cities.json` | All cities (~1,300) |
| `generated/streets/{cityCode}.json` | Streets for one city |
| `generated/street-loader.js` | Lazy loader map (`cityCode → import(...)`) |
| `manifest.json` | CKAN `lastModified`, record counts, build timestamp |

## Download

- **Official localities / רשימת יישובים (JSON, npm build):** [jsDelivr — `generated/cities.json`](https://cdn.jsdelivr.net/npm/@il-address/data@1.0.8/generated/cities.json) (version matches [npm `@il-address/data`](https://www.npmjs.com/package/@il-address/data))
- **Export with filters** (region, council, streets, CSV/JSON/text): [il-address.netlify.app/export.html](https://il-address.netlify.app/export.html)
- **Repo copy:** [`generated/cities.json`](./generated/cities.json) in this directory (same data; jsDelivr tracks published npm versions)

**Not on npm** — committed under `site/` for the [playground](https://il-address.netlify.app) only: `CHANGELOG.md`, `region-stats.json`, `regional-council-stats.json`, `settlement-type-stats.json`, `street-name-index.json`, `sync-delta-latest.json`, `sync-deltas/*.json`. CBS (הלמ״ס): daily `check:cbs` in GitHub Actions refreshes these when CKAN changes; locally `pnpm fetch:cbs` then `pnpm stats:streets`. See [`site/README.md`](./site/README.md).

## Data shapes

### Raw CKAN — cities

What we download into `raw/cities.json` (gitignored):

```ts
{
  _id: number;
  city_code: number;
  city_name_he: string;
  city_name_en: string;
  region_code: number;
  region_name: string;
  PIBA_bureau_code: number;
  PIBA_bureau_name: string;
  Regional_Council_code: number;
  Regional_Council_name: string | null;
}
```

### Raw CKAN — streets

What we download into `raw/streets.json` (gitignored). Each street can appear multiple times — once as `official`, plus synonym rows:

```ts
{
  _id: number;
  region_code: number;
  region_name: string;
  city_code: number;
  city_name: string;
  street_code: string;
  street_name: string;
  street_name_status: string; // e.g. "official" | "synonym of 100"
  official_code: number;
}
```

### Built — cities (`generated/cities.json`)

```ts
{
  code: number;        // city_code
  nameHe: string;      // city_name_he
  nameEn: string | null; // city_name_en
  regionCode: number;
  regionName: string;
}
```

### Built — streets (`generated/streets/{cityCode}.json`)

Official name + aliases collapsed into one record per `official_code`:

```ts
{
  code: number;        // official_code
  nameHe: string;      // official street name
  aliases: string[];   // synonym spellings (excluding the official name)
}
```

Example:

```json
{
  "code": 100,
  "nameHe": "דיזנגוף",
  "aliases": ["דיזינגוף"]
}
```

### Manifest (`manifest.json`)

```ts
{
  sources: {
    cities: { resourceId: string; lastModified: string; recordCount: number };
    streets: { resourceId: string; lastModified: string; recordCount: number };
  };
  built: {
    cityCount: number;
    uniqueStreetCount: number;
    rawStreetRecordCount: number;
    streetCountByCity: Record<string, number>;
    orphanStreetCityCodes?: { code: number; nameHe: string; streetCount: number }[];
    generatedAt: string;      // ISO — max CKAN lastModified when content last changed
    generatedAtDate: string;  // DD-MM-YYYY — same day (README badge)
  };
}
```

`sources.*.lastModified` comes from the government CKAN metadata (when gov.il last touched the resource). On a content-changing build, `built.generatedAt` / `generatedAtDate` are set from the **later** of the two `lastModified` values (not the local build clock), so “נכון ל־” / the **last gov.il change** badge matches the registry. Rebuilds with identical city/street fingerprints skip writes entirely, so a laptop rebuild on the next calendar day does not bump the date. The cities / streets badges read counts from `manifest.json` on `main`.

When content does change, the build appends a dated section to `site/CHANGELOG.md` and writes a gitignored `sync-summary.md` used as the automated PR body (cities added/removed, street-file coverage, count deltas).

## Transform notes

- City/street strings are trimmed; empty Hebrew names are dropped
- Street rows with status starting with `official` become `nameHe`; other statuses become `aliases`
- Streets are grouped by `city_code` + `official_code`, then written one JSON file per city
- Cities and streets are sorted Hebrew-locale (`he`)

## Rebuild

```bash
pnpm data:sync      # fetch from CKAN + build
pnpm data:build     # rebuild from packages/data/raw/
pnpm data:validate  # compare local counts against live CKAN
```

### Bring your own JSON

Drop files in `packages/data/raw/`:

- `cities.json` — see `raw/cities.json.example`
- `streets.json` — see `raw/streets.json.example`

Then run `pnpm data:build`.

## License

MIT — underlying geographic names are public data from [data.gov.il](https://data.gov.il).
