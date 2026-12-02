import type { City } from "@il-address/core";

export interface CityDelta {
  code: number;
  nameHe: string;
  regionName: string;
  streetDelta: number;
}

export interface RegionRollup {
  regionName: string;
  streetDelta: number;
  cityCount: number;
}

export interface SyncStatsAnalysis {
  regions: RegionRollup[];
  topCities: CityDelta[];
  citiesAdded: CityDelta[];
}

function cityByCode(cities: City[]): Map<number, City> {
  return new Map(cities.map((city) => [city.code, city]));
}

/** Parse one changelog entry body into per-city street deltas. */
export function analyzeChangelogEntry(
  body: string,
  cities: City[],
): SyncStatsAnalysis | null {
  const byCode = cityByCode(cities);
  const deltas: CityDelta[] = [];
  const citiesAdded: CityDelta[] = [];

  let section: "none" | "added" | "gained" | "count" = "none";

  for (const rawLine of body.split("\n")) {
    const line = rawLine.trim();
    if (line.startsWith("### ערים שנוספו")) {
      section = "added";
      continue;
    }
    if (line.startsWith("### יישובים שקיבלו")) {
      section = "gained";
      continue;
    }
    if (
      line.startsWith("### שינוי במספר") ||
      line.startsWith("### Street count changes")
    ) {
      section = "count";
      continue;
    }
    if (line.startsWith("### ")) {
      section = "none";
      continue;
    }
    if (!line.startsWith("- ")) continue;

    const heCount = line.match(
      /^- (.+?) \(קוד (\d+)\): \d+ ← \d+ \(([+-]?\d+) רחובות\)$/,
    );
    if (heCount) {
      const code = Number(heCount[2]);
      const city = byCode.get(code);
      deltas.push({
        code,
        nameHe: heCount[1]!.trim(),
        regionName: city?.regionName ?? "לא ידוע",
        streetDelta: Number(heCount[3]),
      });
      continue;
    }

    const heGained = line.match(/^- (.+?) \(קוד (\d+)\) — (\d+) רחובות חדשות$/);
    if (heGained) {
      const code = Number(heGained[2]);
      const city = byCode.get(code);
      deltas.push({
        code,
        nameHe: heGained[1]!.trim(),
        regionName: city?.regionName ?? "לא ידוע",
        streetDelta: Number(heGained[3]),
      });
      continue;
    }

    const heAdded = line.match(/^- (.+?) \(קוד (\d+)\)$/);
    if (section === "added" && heAdded) {
      const code = Number(heAdded[2]);
      const city = byCode.get(code);
      citiesAdded.push({
        code,
        nameHe: heAdded[1]!.trim(),
        regionName: city?.regionName ?? "לא ידוע",
        streetDelta: 0,
      });
      continue;
    }

    // Legacy English / mixed
    const legacy = line.match(
      /^- (?:(\d+) )?(.+?)(?:\s*\/[^:]+)?: \d+ → \d+ \(([+-]?\d+)\)$/,
    );
    if (legacy) {
      const code = Number(legacy[1]);
      const city = byCode.get(code);
      if (!Number.isNaN(code) && city) {
        deltas.push({
          code,
          nameHe: city.nameHe,
          regionName: city.regionName,
          streetDelta: Number(legacy[3]),
        });
      }
    }
  }

  if (deltas.length === 0 && citiesAdded.length === 0) return null;

  const regionMap = new Map<string, { streetDelta: number; codes: Set<number> }>();
  for (const row of deltas) {
    const bucket = regionMap.get(row.regionName) ?? {
      streetDelta: 0,
      codes: new Set<number>(),
    };
    bucket.streetDelta += row.streetDelta;
    bucket.codes.add(row.code);
    regionMap.set(row.regionName, bucket);
  }

  const regions = [...regionMap.entries()]
    .map(([regionName, value]) => ({
      regionName,
      streetDelta: value.streetDelta,
      cityCount: value.codes.size,
    }))
    .sort((a, b) => b.streetDelta - a.streetDelta);

  const topCities = [...deltas]
    .filter((row) => row.streetDelta > 0)
    .sort((a, b) => b.streetDelta - a.streetDelta);

  return { regions, topCities, citiesAdded };
}

export function renderSyncStatsHtml(stats: SyncStatsAnalysis): string {
  if (stats.regions.length === 0 && stats.topCities.length === 0) return "";

  const regionRows = stats.regions
    .map(
      (row) => `<tr>
        <td>${row.regionName}</td>
        <td>${row.cityCount.toLocaleString("he-IL")}</td>
        <td><strong>+${row.streetDelta.toLocaleString("he-IL")}</strong></td>
      </tr>`,
    )
    .join("");

  const cityRows = stats.topCities
    .slice(0, 8)
    .map(
      (row) => `<tr>
        <td>${row.nameHe}</td>
        <td>${row.regionName}</td>
        <td><strong>+${row.streetDelta.toLocaleString("he-IL")}</strong></td>
      </tr>`,
    )
    .join("");

  const addedBlock =
    stats.citiesAdded.length > 0
      ? `<p class="sync-stats__added">ערים חדשות במאגר: ${stats.citiesAdded
          .map((c) => `${c.nameHe} (מחוז ${c.regionName})`)
          .join(" · ")}</p>`
      : "";

  return `<div class="sync-stats">
    <h3 class="sync-stats__title">איפה נוספו הרחובות?</h3>
    <div class="sync-stats__grid">
      <div>
        <h4>לפי מחוז</h4>
        <div class="table-wrap">
          <table class="data-table data-table--compact">
            <thead><tr><th>מחוז</th><th>יישובים</th><th>רחובות חדשים</th></tr></thead>
            <tbody>${regionRows || "<tr><td colspan=\"3\">—</td></tr>"}</tbody>
          </table>
        </div>
      </div>
      <div>
        <h4>יישובים מובילים</h4>
        <div class="table-wrap">
          <table class="data-table data-table--compact">
            <thead><tr><th>יישוב</th><th>מחוז</th><th>רחובות חדשים</th></tr></thead>
            <tbody>${cityRows || "<tr><td colspan=\"3\">—</td></tr>"}</tbody>
          </table>
        </div>
      </div>
    </div>
    ${addedBlock}
  </div>`;
}