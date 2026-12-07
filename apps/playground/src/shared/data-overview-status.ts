import settlementStats from "@il-address/site-data/settlement-type-stats.json";
import type { DataManifest } from "@il-address/core";
import {
  UI_LAMAS,
  UI_LAMAS_LOCALITIES_FILE,
  UI_LAMAS_MATCH_SHORT,
} from "./data-source-copy";
import { formatBuildDate, formatGovDate } from "./dates";
import { formatNumber } from "./dataset-insights";
import { renderOrphanStreetCitiesHint } from "./orphan-street-cities";

export function renderOverviewCurrentStatusHtml(
  manifest: DataManifest,
  districtCount: number,
): string {
  const citiesWithStreets = Object.keys(manifest.built.streetCountByCity).length;
  const { match, source } = settlementStats;
  const nafaCount = settlementStats.subDistricts?.length ?? 0;
  const cbsYearLabel = source.cbsYear != null ? String(source.cbsYear) : "—";
  const cbsUpdated = source.lastModified ? formatGovDate(source.lastModified) : "—";
  const siteStatsBuilt = settlementStats.generatedAt
    ? formatBuildDate(settlementStats.generatedAt)
    : null;

  return `<section class="card card--stats" aria-labelledby="stats-heading">
    <h2 id="stats-heading">מצב נוכחי</h2>
    <p class="section-lead">שני מסלולים: יישובים ורחובות מ־data.gov.il (מסונכרנים אוטומטית), והעשרת האתר מקובץ הלמ״ס — לא תמיד באותו תאריך.</p>

    <h3 class="overview-status__subtitle" id="stats-package-heading">יישובים ורחובות (data.gov.il)</h3>
    <dl class="stats-grid" aria-labelledby="stats-package-heading">
      <div><dt>יישובים</dt><dd>${manifest.built.cityCount.toLocaleString("he-IL")}</dd></div>
      <div><dt>מחוזות</dt><dd>${districtCount.toLocaleString("he-IL")}</dd></div>
      <div><dt>רחובות ייחודיים</dt><dd>${manifest.built.uniqueStreetCount.toLocaleString("he-IL")}</dd></div>
      <div><dt>יישובים עם רחובות</dt><dd>${citiesWithStreets.toLocaleString("he-IL")}</dd></div>
      <div><dt>שינוי תוכן אחרון</dt><dd>${manifest.built.generatedAtDate}</dd></div>
    </dl>
    <p class="hint">
      עודכן ב־<a href="https://data.gov.il" target="_blank" rel="noreferrer">data.gov.il</a>:
      ישובים ${formatGovDate(manifest.sources.cities.lastModified)},
      רחובות ${formatGovDate(manifest.sources.streets.lastModified)}.
    </p>
    <p class="meta__built">עודכן במאגר: ${formatGovDate(manifest.built.generatedAt)}</p>
    ${renderOrphanStreetCitiesHint(manifest)}

    <h3 class="overview-status__subtitle" id="stats-site-heading">העשרת אתר (${UI_LAMAS})</h3>
    <dl class="stats-grid" aria-labelledby="stats-site-heading">
      <div><dt>${UI_LAMAS_MATCH_SHORT}</dt><dd>${formatNumber(match.matchedCount)}<span class="overview-status__ratio"> / ${formatNumber(match.packageCityCount)}</span></dd></div>
      <div><dt>שנת קובץ יישובים</dt><dd>${cbsYearLabel}</dd></div>
      <div><dt>נפות במיפוי</dt><dd>${nafaCount > 0 ? formatNumber(nafaCount) : "—"}</dd></div>
      <div><dt>עודכן במקור</dt><dd class="overview-status__date">${cbsUpdated}</dd></div>
    </dl>
    <p class="hint">
      לא חלק מרשימת הרחובות הרשמית · ממוזג לפי קוד יישוב ·
      <a href="/settlement-types.html">סוגי יישוב ונפות</a>
      ${match.missingCbsCount > 0 ? ` · ${formatNumber(match.missingCbsCount)} יישובים במאגר בלי התאמה ב־${UI_LAMAS_LOCALITIES_FILE}` : ""}.
      ${siteStatsBuilt ? ` סטטיסטיקות אתר נבנו: ${siteStatsBuilt}.` : ""}
    </p>
  </section>`;
}