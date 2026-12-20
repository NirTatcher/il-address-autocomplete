import councilStats from "@il-address/site-data/regional-council-stats.json";
import settlementStats from "@il-address/site-data/settlement-type-stats.json";
import type { City, DataManifest } from "@il-address/core";
import {
  UI_LAMAS,
  UI_LAMAS_LOCALITIES_FILE,
  UI_LAMAS_MATCH_SHORT,
} from "./data-source-copy";
import { cityPageUrl } from "./data-urls";
import { formatBuildDate, formatGovDate } from "./dates";
import type { DatasetInsights } from "./dataset-insights";
import { formatNumber } from "./dataset-insights";
import { hebrewLabelHtml } from "./hebrew-display";
import { renderOrphanStreetCitiesHint, streetCoverageStats } from "./orphan-street-cities";

function renderHomeStatusKpiRow(manifest: DataManifest, insights: DatasetInsights): string {
  const { summary } = councilStats;
  const topCity = insights.topCity;
  const topCityHtml = topCity
    ? `<a href="${cityPageUrl(topCity.code)}">${hebrewLabelHtml(topCity.nameHe)}</a> · ${formatNumber(topCity.streetCount)} רחובות`
    : "—";

  return `<ul class="home-kpi__list" role="list" aria-label="מספרים עיקריים">
      <li class="home-kpi__item">
        <span class="home-kpi__value">${formatNumber(insights.officialCityCount)}</span>
        <span class="home-kpi__label">יישובים ברשימה הרשמית</span>
      </li>
      <li class="home-kpi__item">
        <span class="home-kpi__value">${formatNumber(insights.uniqueStreetCount)}</span>
        <span class="home-kpi__label">שמות רחוב ייחודיים</span>
      </li>
      <li class="home-kpi__item">
        <span class="home-kpi__value">${formatNumber(insights.districtCount)}</span>
        <span class="home-kpi__label">מחוזות</span>
      </li>
      <li class="home-kpi__item">
        <span class="home-kpi__value">${formatNumber(summary.regionalCouncilCount)}</span>
        <span class="home-kpi__label">מועצות אזוריות</span>
      </li>
      <li class="home-kpi__item home-kpi__item--wide">
        <span class="home-kpi__value home-kpi__value--text">${topCityHtml}</span>
        <span class="home-kpi__label">הכי הרבה רחובות במאגר</span>
      </li>
      <li class="home-kpi__item">
        <span class="home-kpi__value home-kpi__value--date">${manifest.built.generatedAtDate}</span>
        <span class="home-kpi__label">נכון לתאריך</span>
      </li>
    </ul>`;
}

export function renderHomeDatabaseStatusSection(
  manifest: DataManifest,
  insights: DatasetInsights,
  cities: City[],
): string {
  return `<section class="card home-status-details" aria-labelledby="home-status-heading">
    <h2 id="home-status-heading">מצב המאגר — data.gov.il והלמ״ס</h2>
    ${renderOverviewCurrentStatusHtml(manifest, insights.districtCount, cities, {
      home: true,
      insights,
    })}
  </section>`;
}

export function renderOverviewCurrentStatusHtml(
  manifest: DataManifest,
  districtCount: number,
  cities: City[],
  options?: { embedded?: boolean; hideTitle?: boolean; home?: boolean; insights?: DatasetInsights },
): string {
  const home = options?.home === true;
  const embedded = options?.embedded === true || home;
  const hideTitle = options?.hideTitle === true || home;
  const insights = options?.insights;
  const citiesWithStreets = Object.keys(manifest.built.streetCountByCity).length;
  const { match, source } = settlementStats;
  const nafaCount = settlementStats.subDistricts?.length ?? 0;
  const cbsYearLabel = source.cbsYear != null ? String(source.cbsYear) : "—";
  const cbsUpdated = source.lastModified ? formatGovDate(source.lastModified) : "—";
  const siteStatsBuilt = settlementStats.generatedAt
    ? formatBuildDate(settlementStats.generatedAt)
    : null;

  const labelledBy = hideTitle ? "" : ` aria-labelledby="stats-heading"`;
  const wrapOpen = embedded
    ? `<div class="overview-status overview-status--embedded"${labelledBy}>`
    : `<section class="card card--stats" aria-labelledby="stats-heading">`;
  const wrapClose = embedded ? `</div>` : `</section>`;
  const heading =
    hideTitle && embedded
      ? ""
      : embedded
        ? `<h3 id="stats-heading" class="overview-status__embedded-title">מצב נוכחי</h3>`
        : `<h2 id="stats-heading">מצב נוכחי</h2>`;

  const cov = streetCoverageStats(manifest);
  const govStatsGrid = home
    ? `<dl class="stats-grid stats-grid--compact" aria-labelledby="stats-package-heading">
      <div><dt>קודים עם רחובות בקובץ</dt><dd>${citiesWithStreets.toLocaleString("he-IL")}</dd></div>
      <div><dt>יישובים ברשימה עם רחובות</dt><dd>${cov.officialWithStreets.toLocaleString("he-IL")}</dd></div>
    </dl>`
    : `<dl class="stats-grid" aria-labelledby="stats-package-heading">
      <div><dt>יישובים</dt><dd>${manifest.built.cityCount.toLocaleString("he-IL")}</dd></div>
      <div><dt>מחוזות</dt><dd>${districtCount.toLocaleString("he-IL")}</dd></div>
      <div><dt>רחובות ייחודיים</dt><dd>${manifest.built.uniqueStreetCount.toLocaleString("he-IL")}</dd></div>
      <div><dt>יישובים עם רחובות</dt><dd>${citiesWithStreets.toLocaleString("he-IL")}</dd></div>
      <div><dt>שינוי תוכן אחרון</dt><dd>${manifest.built.generatedAtDate}</dd></div>
    </dl>`;

  const kpiRow = home && insights ? renderHomeStatusKpiRow(manifest, insights) : "";

  return `${wrapOpen}
    ${heading}
    <p class="section-lead">שני מסלולים: יישובים ורחובות מ־data.gov.il (מסונכרנים אוטומטית), והעשרת האתר מקובץ הלמ״ס — לא תמיד באותו תאריך.</p>
    ${kpiRow}

    <h3 class="overview-status__subtitle" id="stats-package-heading">יישובים ורחובות (data.gov.il)</h3>
    ${govStatsGrid}
    <p class="hint">
      עודכן ב־<a href="https://data.gov.il" target="_blank" rel="noreferrer">data.gov.il</a>:
      ישובים ${formatGovDate(manifest.sources.cities.lastModified)},
      רחובות ${formatGovDate(manifest.sources.streets.lastModified)}.
    </p>
    <p class="meta__built">עודכן במאגר: ${formatGovDate(manifest.built.generatedAt)}</p>
    ${renderOrphanStreetCitiesHint(manifest, cities)}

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
  ${wrapClose}`;
}