import councilStats from "@il-address/site-data/regional-council-stats.json";
import regionStats from "@il-address/site-data/region-stats.json";
import settlementStats from "@il-address/site-data/settlement-type-stats.json";
import type { City, DataManifest } from "@il-address/core";
import type { ChangelogEntry } from "./changelog";
import { renderSyncDatasetTimeline } from "./sync-timeline-chart";
import { catalogMunicipalBucketUrl } from "./catalog-type-filters";
import type { DatasetInsights } from "./dataset-insights";
import { buildTopCitiesByStreets } from "./top-cities";
import {
  cityStreetBarItems,
  councilCityBarItems,
  councilStreetBarItems,
  regionCityBarItems,
  regionStreetBarItems,
  renderHorizontalBarChart,
  streetNameLocalityBarItems,
  type BarChartItem,
} from "./simple-bar-chart";

function insightCell(
  title: string,
  lead: string,
  chartHtml: string,
  moreHref: string,
  moreLabel: string,
): string {
  return `<article class="home-insights__cell">
    <h3 class="home-insights__cell-title">${title}</h3>
    <p class="home-insights__cell-lead">${lead}</p>
    <div class="home-insights__chart-wrap">${chartHtml}</div>
    <p class="home-insights__more"><a href="${moreHref}">${moreLabel}</a></p>
  </article>`;
}

export function renderHomeInsightsGrid(
  cities: City[],
  manifest: DataManifest,
  insights: DatasetInsights,
): string {
  const topCities = buildTopCitiesByStreets(cities, manifest, 10).map((row) => ({
    nameHe: row.city.nameHe,
    code: row.city.code,
    streetCount: row.streetCount,
  }));

  const homeChartRows = 8;

  const regionsStreetsChart = renderHorizontalBarChart(regionStreetBarItems(insights.regionsByStreets, homeChartRows), {
    id: "home-regions-streets-chart",
    title: "רחובות לפי מחוז",
    hint: "לחצו על שם למחוז",
  });

  const regionsCitiesChart = renderHorizontalBarChart(regionCityBarItems(regionStats.regions, homeChartRows), {
    id: "home-regions-cities-chart",
    title: "יישובים לפי מחוז",
    hint: "ברשימת הישובים הרשמית",
  });

  const citiesChart = renderHorizontalBarChart(cityStreetBarItems(topCities, 8), {
    id: "home-cities-chart",
    title: "יישובים עם הכי הרבה רחובות",
    hint: "לחצו על שם לדף היישוב",
  });

  const councilsCitiesChart = renderHorizontalBarChart(councilCityBarItems(councilStats.councils, 8), {
    id: "home-councils-cities-chart",
    title: "מועצות — הכי הרבה יישובים",
    hint: "יישובים רשומים תחת המועצה",
  });

  const councilsStreetsChart = renderHorizontalBarChart(councilStreetBarItems(councilStats.councils, 8), {
    id: "home-councils-streets-chart",
    title: "מועצות — סך רחובות",
    hint: "לחצו על שם למועצה",
  });

  const municipalItems: BarChartItem[] = [...settlementStats.municipalBuckets]
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((b) => ({
      label: b.bucket,
      value: b.count,
      href: catalogMunicipalBucketUrl(b.bucket) ?? undefined,
    }));
  const municipalChart = renderHorizontalBarChart(municipalItems, {
    id: "home-municipal-chart",
    title: "סוג רשות מקומית (הלמ״ס)",
    hint: "יישובים במאגר עם התאמה להלמ״ס · לחצו לקטלוג מסונן",
  });

  const streetsChart =
    insights.topStreetNamesByLocality.length > 0
      ? renderHorizontalBarChart(
          streetNameLocalityBarItems(insights.topStreetNamesByLocality, 8),
          {
            id: "home-street-names-chart",
            title: "שמות רחוב נפוצים",
            hint: "כמה יישובים משתמשים באותו שם רשמי",
          },
        )
      : "";

  return `<section class="card home-insights" aria-labelledby="home-insights-heading">
    <h2 id="home-insights-heading">תמונת מאגר</h2>
    <p class="section-lead">סיכום חזותי לפי מחוזות, יישובים, מועצות, סוגי יישוב (הלמ״ס) ושמות רחוב — לפירוט בדפי העיון.</p>
    <div class="home-insights__grid" style="--home-insights-chart-rows: ${homeChartRows}">
      ${insightCell(
        "מחוזות · רחובות",
        "איפה מרוכזים רוב הרחובות במאגר.",
        regionsStreetsChart,
        "/regions.html",
        "כל המחוזות ←",
      )}
      ${insightCell(
        "מחוזות · יישובים",
        "מספר יישובים ברשימה הרשמית בכל מחוז.",
        regionsCitiesChart,
        "/regions.html",
        "כל המחוזות ←",
      )}
      ${insightCell(
        "יישובים · רחובות",
        "עיירות גדולות ויישובים עם הרשימות הארוכות.",
        citiesChart,
        "/catalog.html",
        "קטלוג יישובים ←",
      )}
      ${insightCell(
        "מועצות · יישובים",
        "מועצות אזוריות עם הכי הרבה יישובים תחתיהן ברשימה.",
        councilsCitiesChart,
        "/councils.html",
        "כל המועצות ←",
      )}
      ${insightCell(
        "מועצות · רחובות",
        "מועצות עם הכי הרבה רחובות מצטברים ביישובי המועצה.",
        councilsStreetsChart,
        "/councils.html",
        "כל המועצות ←",
      )}
      ${
        streetsChart
          ? insightCell(
              "שמות רחוב",
              "שמות שמופיעים בהכי הרבה יישובים שונים.",
              streetsChart,
              "/street.html",
              "דירוג שמות רחוב ←",
            )
          : ""
      }
      ${insightCell(
        "סוגי יישוב",
        "חלוקה לפי מעמד מוניציפלי מקובץ הלמ״ס (לא מרשימת הרחובות).",
        municipalChart,
        "/settlement-types.html",
        "סוגי יישוב ונפות ←",
      )}
    </div>
  </section>`;
}

export function renderHomeSyncHistorySection(
  changelogEntries: ChangelogEntry[],
  latest: ChangelogEntry | undefined,
  syncDemoCount?: number,
): string {
  if (changelogEntries.length === 0) return "";
  const changesHash = latest ? `#sync-${latest.date.replaceAll("/", "-")}` : "";
  return `<section class="card card--highlight home-sync-history" aria-labelledby="sync-history-heading">
    <h2 id="sync-history-heading">עדכוני מאגר לאורך זמן</h2>
    <p class="section-lead">מגמת יישובים ורחובות במאגר — לפני פירוט מקורות ומצב נוכחי.</p>
    ${renderSyncDatasetTimeline(changelogEntries, {
      id: "overview-sync-history",
      title: "סנכרונים — מגמה ופרוט",
      demoPointCount: syncDemoCount || undefined,
      compactFooterHint: true,
    })}
    <div class="btn-row home-sync-history__actions">
      <a class="btn btn--primary" href="/changes.html${changesHash}">כל יומן השינויים</a>
    </div>
  </section>`;
}