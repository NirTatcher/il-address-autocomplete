import type { City } from "@il-address/core";
import { cityPageUrl, regionPageUrl } from "./data-urls";
import { displayHebrew, hebrewLabelHtml } from "./hebrew-display";
import { renderHorizontalBarChart } from "./simple-bar-chart";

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

    const heGained = line.match(/^- (.+?) \(קוד (\d+)\) — (\d+) רחובות חדש(?:ות|ים)$/);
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
    .map((row) => {
      const region = displayHebrew(row.regionName);
      return `<tr>
        <td><a class="sync-stats__link" href="${regionPageUrl(region)}">${hebrewLabelHtml(row.regionName)}</a></td>
        <td>${row.cityCount.toLocaleString("he-IL")}</td>
        <td><span class="delta-badge delta-badge--up" dir="ltr">+${row.streetDelta.toLocaleString("he-IL")}</span></td>
      </tr>`;
    })
    .join("");

  const cityRows = stats.topCities
    .slice(0, 8)
    .map((row) => {
      const region = displayHebrew(row.regionName);
      return `<tr>
        <td><a class="sync-stats__link" href="${cityPageUrl(row.code)}">${hebrewLabelHtml(row.nameHe)}</a> <a class="sync-stats__code" href="${cityPageUrl(row.code)}" dir="ltr">${row.code}</a></td>
        <td><a class="sync-stats__link sync-stats__link--muted" href="${regionPageUrl(region)}">${hebrewLabelHtml(row.regionName)}</a></td>
        <td><span class="delta-badge delta-badge--up" dir="ltr">+${row.streetDelta.toLocaleString("he-IL")}</span></td>
      </tr>`;
    })
    .join("");

  const addedBlock =
    stats.citiesAdded.length > 0
      ? `<p class="sync-stats__added">ערים חדשות במאגר: ${stats.citiesAdded
          .map((c) => {
            const region = displayHebrew(c.regionName);
            return `<a class="sync-stats__link" href="${cityPageUrl(c.code)}">${hebrewLabelHtml(c.nameHe)}</a> (מחוז <a class="sync-stats__link" href="${regionPageUrl(region)}">${hebrewLabelHtml(c.regionName)}</a>)`;
          })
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

/** Compact overview teaser: KPIs + regional bar chart + link to full changelog. */
export function renderLatestSyncOverviewHtml(
  stats: SyncStatsAnalysis,
  options: {
    date: string;
    changesUrl: string;
    summaryKpisHtml?: string;
  },
): string {
  const chartItems = stats.regions
    .filter((r) => r.streetDelta > 0)
    .map((r) => ({
      label: r.regionName,
      value: r.streetDelta,
      href: regionPageUrl(displayHebrew(r.regionName)),
    }));

  const chart =
    chartItems.length > 0
      ? renderHorizontalBarChart(chartItems, {
          id: "overview-latest-sync-chart",
          title: "רחובות חדשים בסנכרון — לפי מחוז",
          hint: "אורך הפס = יחס למחוז עם הכי הרבה תוספות · פירוט מלא ביומן",
        })
      : "";

  const totalStreets = stats.regions.reduce((sum, r) => sum + Math.max(0, r.streetDelta), 0);
  const topCity = stats.topCities[0];
  const parts: string[] = [];
  if (totalStreets > 0) {
    parts.push(`+${totalStreets.toLocaleString("he-IL")} רחובות בסנכרון`);
  }
  if (stats.citiesAdded.length > 0) {
    parts.push(
      `${stats.citiesAdded.length.toLocaleString("he-IL")} יישובים חדשים במאגר`,
    );
  }
  if (topCity) {
    parts.push(
      `מוביל: ${topCity.nameHe} (+${topCity.streetDelta.toLocaleString("he-IL")} רחובות)`,
    );
  }
  const lead =
    parts.length > 0
      ? `עדכון ${options.date}: ${parts.join(" · ")}.`
      : `עדכון ${options.date} — ללא שינוי ברחובות לפי ניתוח הסנכרון.`;

  return `${options.summaryKpisHtml ?? ""}
    <p class="section-lead">${lead}</p>
    ${chart}
    <div class="btn-row">
      <a class="btn btn--primary" href="${options.changesUrl}">כל יומן השינויים</a>
    </div>`;
}