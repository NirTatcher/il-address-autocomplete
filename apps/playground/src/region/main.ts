import regionStats from "@il-address/site-data/region-stats.json";
import { getDataManifest } from "@il-address/core";
import {
  buildRegionDetailSummary,
  buildRegionsListSummary,
  pageSummaryFaqEntity,
  renderPageSectionSummary,
} from "../shared/page-section-summary";
import { cityStreetBarItems, renderHorizontalBarChart } from "../shared/simple-bar-chart";
import { initAnalytics } from "../shared/analytics";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { formatNumber } from "../shared/dataset-insights";
import { cityPageUrl } from "../shared/data-urls";
import { renderBreadcrumb } from "../shared/breadcrumb";
import { cbsPopulationRollupTooltip } from "../shared/cbs-population-copy";
import { escapeHtml } from "../shared/hebrew-display";
import { renderRegionInsightChips } from "../shared/insight-chips";
import {
  geoCityTableRowSortAttrs,
  renderLamasPopulationGapNotice,
  renderLamasPopulationTableCell,
} from "../shared/city-lamas-population";
import { mountGeoTableSortControl, mountTableListControls } from "../shared/paginated-table";
import { injectJsonLd, setPageSeo, SITE_NAME, SITE_ORIGIN } from "../shared/page-seo";
import { absoluteUrl, DATA_OVERVIEW_PATH } from "../shared/site-meta";
import { focusDataPageContent } from "../shared/page-focus";
import {
  displayHebrew,
  hebrewLabelHtml,
  regionQueryMatches,
} from "../shared/hebrew-display";
import { summarizeRegionMunicipalBreakdown } from "../shared/region-municipal-breakdown";
import "../styles.css";

initAnalytics();

type RegionStatsFile = typeof regionStats;
type RegionEntry = RegionStatsFile["regions"][number];

const params = new URLSearchParams(location.search);
const regionQuery = params.get("region")?.trim() ?? "";

const manifest = getDataManifest();
const app = document.querySelector<HTMLElement>("#app")!;

function regionUrl(name: string): string {
  return `/regions.html?region=${encodeURIComponent(displayHebrew(name))}`;
}

function renderRegionList(regions: RegionEntry[]): string {
  const rows = regions
    .map((r) => {
      const pop =
        r.cbsPopulationSum > 0
          ? `<span title="${escapeHtml(cbsPopulationRollupTooltip())}">${formatNumber(r.cbsPopulationSum)}</span>`
          : "—";
      return `<tr>
        <td><a href="${regionUrl(r.regionName)}">${hebrewLabelHtml(r.regionName)}</a></td>
        <td dir="ltr">${r.regionCode}</td>
        <td>${formatNumber(r.cityCount)}</td>
        <td>${formatNumber(r.citiesWithStreets)}</td>
        <td>${formatNumber(r.streetCount)}</td>
        <td>${pop}</td>
      </tr>`;
    })
    .join("\n");

  const summary = renderPageSectionSummary(
    buildRegionsListSummary(manifest.built.generatedAtDate),
  );
  return `${renderBreadcrumb([
    { href: DATA_OVERVIEW_PATH, label: "מאגר" },
    { label: "מחוזות" },
  ])}
  <section class="card">
    <h1>מחוזות בישראל במאגר</h1>
  <p class="section-lead">לחצו על מחוז לפירוט יישובים. הסיכום למטה מתאר את כל המחוזות יחד.</p>
    ${summary}
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>מחוז</th>
            <th>קוד</th>
            <th>יישובים</th>
            <th>עם רחובות</th>
            <th>רחובות</th>
            <th>אוכלוסייה משוערת (הלמ״ס)</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="hint">או <a href="/catalog.html">חיפוש ישוב</a> · <a href="/councils.html">מועצות אזוריות</a> · <a href="/street.html">שמות רחוב</a></p>
  </section>`;
}

function renderRegionDetail(region: RegionEntry): string {
  const cityRows = [...region.cities]
    .sort((a, b) => b.streetCount - a.streetCount || a.nameHe.localeCompare(b.nameHe, "he"))
    .map(
      (c) => `<tr ${geoCityTableRowSortAttrs(c.code, c.nameHe, c.streetCount)}>
        <td><a href="/city.html?code=${c.code}">${hebrewLabelHtml(c.nameHe)}</a></td>
        <td dir="ltr">${c.code}</td>
        <td>${formatNumber(c.streetCount)}</td>
        <td>${renderLamasPopulationTableCell(c.code)}</td>
        <td><a class="btn btn--small" href="${cityPageUrl(c.code, { focusStreets: true })}">רחובות</a></td>
      </tr>`,
    )
    .join("\n");

  const municipalBreakdown = summarizeRegionMunicipalBreakdown(region.cities.map((c) => c.code));
  const chips = renderRegionInsightChips({
    regionName: region.regionName,
    cities: region.cities,
    topStreetNames: region.topStreetNames,
    municipalBreakdown,
    cbsPopulationSum: region.cbsPopulationSum,
    cbsPopulationCityCount: region.cbsPopulationCityCount,
    cityCount: region.cityCount,
  });
  const summary = renderPageSectionSummary(
    buildRegionDetailSummary(region, manifest.built.generatedAtDate, municipalBreakdown),
  );
  const topCitiesChart = renderHorizontalBarChart(cityStreetBarItems(region.cities, 10), {
    id: "region-top-cities-chart",
    title: "יישובים עם הכי הרבה רחובות במחוז",
    hint: "מספר רחובות רשומים במאגר ליישוב · לחצו לעמוד היישוב",
  });

  return `${renderBreadcrumb([
    { href: DATA_OVERVIEW_PATH, label: "מאגר" },
    { href: "/regions.html", label: "מחוזות" },
    { label: displayHebrew(region.regionName) },
  ])}
  <section class="card">
    <h1>מחוז ${hebrewLabelHtml(region.regionName)}</h1>
    ${summary}
    ${renderLamasPopulationGapNotice(region.cities)}
    ${topCitiesChart}
    ${chips}
  </section>
  <section class="card">
    <h2>יישובים במחוז</h2>
    <div class="table-toolbar table-toolbar--wrap">
      <label class="field field--grow">
        <span class="label">חיפוש בטבלה</span>
        <input type="search" id="region-cities-search" class="input" placeholder="שם ישוב או קוד…" autocomplete="off" />
      </label>
      <label class="field field--inline">
        <span class="label">מיון</span>
        <select id="region-cities-sort" class="input">
          <option value="streets-desc" selected>רחובות (גבוה ← נמוך)</option>
          <option value="population-desc">תושבים (גבוה ← נמוך)</option>
          <option value="population-asc">תושבים (נמוך ← גבוה)</option>
          <option value="name">שם ישוב</option>
        </select>
      </label>
    </div>
    <p class="hint" id="region-cities-status"></p>
    <div class="table-wrap">
      <table class="data-table" id="region-cities-table">
        <thead><tr><th>ישוב</th><th>קוד</th><th>רחובות</th><th>תושבים (הלמ״ס)</th><th></th></tr></thead>
        <tbody>${cityRows}</tbody>
      </table>
    </div>
    <div class="btn-row catalog-pager">
      <button type="button" class="btn" id="region-cities-prev">הקודם</button>
      <button type="button" class="btn" id="region-cities-next">הבא</button>
    </div>
  </section>`;
}

const selected =
  regionQuery &&
  regionStats.regions.find((r) => regionQueryMatches(r.regionName, regionQuery));

app.innerHTML = `${renderDemoNav("regions", { compact: Boolean(selected) })}
<article class="page-stack">
  ${selected ? renderRegionDetail(selected) : renderRegionList(regionStats.regions)}
</article>
${renderSiteFooter()}`;

if (selected) {
  const regionLabel = displayHebrew(selected.regionName);
  const canonicalPath = `/regions.html?region=${encodeURIComponent(regionLabel)}`;
  const detailSummary = buildRegionDetailSummary(
    selected,
    manifest.built.generatedAtDate,
    summarizeRegionMunicipalBreakdown(selected.cities.map((c) => c.code)),
  );
  const topCity = [...selected.cities].sort((a, b) => b.streetCount - a.streetCount)[0];
  const topCityAnswer = topCity
    ? `${displayHebrew(topCity.nameHe)} (קוד ${topCity.code}) — ${formatNumber(topCity.streetCount)} רחובות רשומים במאגר, לפי הסנכרון האחרון מול data.gov.il.`
    : `אין נתון יישוב מוביל במחוז ${regionLabel} במאגר הנוכחי.`;
  const description = detailSummary.quote;

  setPageSeo({
    title: `מחוז ${regionLabel} — יישובים ורחובות | ${SITE_NAME}`,
    description,
    canonicalPath,
  });

  injectJsonLd([
    {
      "@type": "WebPage",
      name: `מחוז ${regionLabel}`,
      description,
      url: absoluteUrl(canonicalPath),
      inLanguage: "he",
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_ORIGIN },
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: `כמה רחובות יש במחוז ${regionLabel}?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: `${formatNumber(selected.streetCount)} רחובות במאגר, ב־${formatNumber(selected.citiesWithStreets)} יישובים עם רשימת רחובות (מחוז ${regionLabel}).`,
          },
        },
        {
          "@type": "Question",
          name: `באיזה יישוב יש הכי הרבה רחובות במחוז ${regionLabel}?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: topCityAnswer,
          },
        },
      ],
    },
  ]);

  const cityTable = app.querySelector<HTMLTableElement>("#region-cities-table");
  const prev = app.querySelector<HTMLButtonElement>("#region-cities-prev");
  const next = app.querySelector<HTMLButtonElement>("#region-cities-next");
  const status = app.querySelector<HTMLElement>("#region-cities-status");
  const citySearch = app.querySelector<HTMLInputElement>("#region-cities-search");
  const citySort = app.querySelector<HTMLSelectElement>("#region-cities-sort");
  if (cityTable && prev && next) {
    const { refreshRowList } = mountTableListControls({
      table: cityTable,
      pageSize: 40,
      searchInput: citySearch ?? undefined,
      prevBtn: prev,
      nextBtn: next,
      statusEl: status ?? undefined,
    });
    if (citySort) {
      mountGeoTableSortControl(cityTable, citySort, refreshRowList);
    }
  }
  focusDataPageContent(app);
} else {
  const listSummary = buildRegionsListSummary(manifest.built.generatedAtDate);
  const description = listSummary.quote;
  setPageSeo({
    title: `מחוזות בישראל — ${SITE_NAME}`,
    description,
    canonicalPath: "/regions.html",
  });
  injectJsonLd([
    {
      "@type": "WebPage",
      name: "מחוזות בישראל",
      description,
      url: absoluteUrl("/regions.html"),
      inLanguage: "he",
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_ORIGIN },
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        pageSummaryFaqEntity("כמה מחוזות בישראל וכמה יישובים בכל מחוז?", listSummary.quote),
      ],
    },
    {
      "@type": "ItemList",
      name: "מחוזות במאגר",
      numberOfItems: regionStats.regions.length,
      itemListElement: regionStats.regions.map((r, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: r.regionName,
        url: absoluteUrl(`/regions.html?region=${encodeURIComponent(r.regionName)}`),
      })),
    },
  ]);
}