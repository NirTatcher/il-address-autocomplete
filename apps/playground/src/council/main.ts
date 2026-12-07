import councilStats from "@il-address/site-data/regional-council-stats.json";
import { initAnalytics } from "../shared/analytics";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { formatNumber } from "../shared/dataset-insights";
import { cityPageUrl } from "../shared/data-urls";
import { catalogCouncilUrl, councilPageUrl } from "../shared/council-urls";
import { renderBreadcrumb } from "../shared/breadcrumb";
import {
  formatCouncilRegionsListLabel,
  renderCouncilRegionsChipList,
  summarizeCouncilRegions,
} from "../shared/council-regions";
import {
  geoCityTableRowSortAttrs,
  renderLamasPopulationGapNotice,
  renderLamasPopulationTableCell,
} from "../shared/city-lamas-population";
import { renderCouncilInsightChips } from "../shared/insight-chips";
import { cityStreetBarItems, renderHorizontalBarChart } from "../shared/simple-bar-chart";
import { getDataManifest } from "@il-address/core";
import { mountGeoTableSortControl, mountTableListControls } from "../shared/paginated-table";
import { injectJsonLd, setPageSeo, SITE_NAME, SITE_ORIGIN } from "../shared/page-seo";
import { absoluteUrl, DATA_OVERVIEW_PATH } from "../shared/site-meta";
import { focusDataPageContent } from "../shared/page-focus";
import { cbsPopulationRollupTooltip } from "../shared/cbs-population-copy";
import {
  buildCouncilDetailSummary,
  buildCouncilsListSummary,
  pageSummaryFaqEntity,
  renderPageSectionSummary,
} from "../shared/page-section-summary";
import { displayHebrew, escapeHtml, hebrewLabelHtml } from "../shared/hebrew-display";
import "../styles.css";

initAnalytics();

const manifest = getDataManifest();

type CouncilStatsFile = typeof councilStats;
type CouncilEntry = CouncilStatsFile["councils"][number];
type CouncilWithStreetLeaders = CouncilEntry & {
  topStreetNames?: { nameHe: string; localityCount: number }[];
};

const params = new URLSearchParams(location.search);
const councilParam = params.get("council")?.trim() ?? "";
const councilCodeQuery = councilParam ? Number(councilParam) : NaN;

const app = document.querySelector<HTMLElement>("#app")!;

function renderCouncilList(file: CouncilStatsFile): string {
  const rows = file.councils
    .map((c) => {
      const pop =
        c.cbsPopulationSum > 0
          ? `<span title="${escapeHtml(cbsPopulationRollupTooltip())}">${formatNumber(c.cbsPopulationSum)}</span>`
          : "—";
      const regionLabel = formatCouncilRegionsListLabel(summarizeCouncilRegions(c.cities));
      const regionCell = regionLabel.title
        ? `<span title="${escapeHtml(regionLabel.title)}">${regionLabel.html}</span>`
        : regionLabel.html;
      return `<tr>
        <td><a href="${councilPageUrl(c.councilCode)}">${hebrewLabelHtml(c.councilName)}</a></td>
        <td dir="ltr">${c.councilCode}</td>
        <td>${regionCell}</td>
        <td>${formatNumber(c.cityCount)}</td>
        <td>${formatNumber(c.citiesWithStreets)}</td>
        <td>${formatNumber(c.streetCount)}</td>
        <td>${pop}</td>
        <td><a class="btn btn--small" href="${catalogCouncilUrl(c.councilCode)}">ליישובים</a></td>
      </tr>`;
    })
    .join("\n");

  const listSummary = renderPageSectionSummary(buildCouncilsListSummary());
  return `${renderBreadcrumb([
    { href: DATA_OVERVIEW_PATH, label: "מאגר" },
    { label: "מועצות אזוריות" },
  ])}
  <section class="card">
    <h1>מועצות אזוריות במאגר</h1>
    <p class="section-lead">שיוך יישובים למועצה אזורית לפי רשימת הישובים ב-data.gov.il. לעירייה, קיבוץ ומושב: <a href="/settlement-types.html">סוגי יישוב</a>.</p>
    ${listSummary}
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>מועצה אזורית</th>
            <th>קוד</th>
            <th>מחוזות</th>
            <th>יישובים</th>
            <th>עם רחובות</th>
            <th>רחובות</th>
            <th>אוכלוסייה משוערת (הלמ״ס)</th>
            <th></th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </section>`;
}

function renderCouncilDetail(council: CouncilWithStreetLeaders): string {
  const cityRows = [...council.cities]
    .sort((a, b) => b.streetCount - a.streetCount || a.nameHe.localeCompare(b.nameHe, "he"))
    .map(
      (c) => `<tr ${geoCityTableRowSortAttrs(c.code, c.nameHe, c.streetCount)}>
        <td><a href="/city.html?code=${c.code}">${hebrewLabelHtml(c.nameHe)}</a></td>
        <td dir="ltr">${c.code}</td>
        <td><a href="/regions.html?region=${encodeURIComponent(displayHebrew(c.regionName))}">${hebrewLabelHtml(c.regionName)}</a></td>
        <td>${formatNumber(c.streetCount)}</td>
        <td>${renderLamasPopulationTableCell(c.code)}</td>
        <td><a class="btn btn--small" href="${cityPageUrl(c.code, { focusStreets: true })}">רחובות</a></td>
      </tr>`,
    )
    .join("\n");

  const label = displayHebrew(council.councilName);

  const regions = summarizeCouncilRegions(council.cities);
  const detailSummary = renderPageSectionSummary(
    buildCouncilDetailSummary(council, manifest.built.generatedAtDate),
  );
  const chips = renderCouncilInsightChips({
    councilName: council.councilName,
    cities: council.cities,
    topStreetNames: council.topStreetNames ?? [],
    cbsPopulationSum: council.cbsPopulationSum,
    cbsPopulationCityCount: council.cbsPopulationCityCount,
  });
  const regionChips = renderCouncilRegionsChipList(regions);
  const topCitiesChart = renderHorizontalBarChart(cityStreetBarItems(council.cities, 10), {
    id: "council-top-cities-chart",
    title: "יישובים עם הכי הרבה רחובות במועצה",
    hint: "מספר רחובות רשומים במאגר ליישוב · לחצו לעמוד היישוב",
  });
  return `${renderBreadcrumb([
    { href: DATA_OVERVIEW_PATH, label: "מאגר" },
    { href: "/councils.html", label: "מועצות אזוריות" },
    { label },
  ])}
  <section class="card">
    <h1>מועצה אזורית ${hebrewLabelHtml(council.councilName)}</h1>
    ${detailSummary}
    ${renderLamasPopulationGapNotice(council.cities)}
    ${topCitiesChart}
    ${chips}
    ${regionChips}
    <p class="btn-row"><a class="btn btn--small" href="${catalogCouncilUrl(council.councilCode)}">ליישובים במועצה</a></p>
  </section>
  <section class="card">
    <h2>יישובים במועצה</h2>
    <div class="table-toolbar table-toolbar--wrap">
      <label class="field field--grow">
        <span class="label">חיפוש בטבלה</span>
        <input type="search" id="council-cities-search" class="input" placeholder="שם ישוב או קוד…" autocomplete="off" />
      </label>
      <label class="field field--inline">
        <span class="label">מיון</span>
        <select id="council-cities-sort" class="input">
          <option value="streets-desc" selected>רחובות (גבוה ← נמוך)</option>
          <option value="population-desc">תושבים (גבוה ← נמוך)</option>
          <option value="population-asc">תושבים (נמוך ← גבוה)</option>
          <option value="name">שם ישוב</option>
        </select>
      </label>
    </div>
    <p class="hint" id="council-cities-status"></p>
    <div class="table-wrap">
      <table class="data-table" id="council-cities-table">
        <thead><tr><th>ישוב</th><th>קוד</th><th>מחוז</th><th>רחובות</th><th>תושבים (הלמ״ס)</th><th></th></tr></thead>
        <tbody>${cityRows}</tbody>
      </table>
    </div>
    <div class="btn-row catalog-pager">
      <button type="button" class="btn" id="council-cities-prev">הקודם</button>
      <button type="button" class="btn" id="council-cities-next">הבא</button>
    </div>
  </section>`;
}

const selected =
  Number.isFinite(councilCodeQuery) &&
  councilStats.councils.find((c) => c.councilCode === councilCodeQuery);

app.innerHTML = `${renderDemoNav("councils", { compact: Boolean(selected) })}
<article class="page-stack">
  ${selected ? renderCouncilDetail(selected) : renderCouncilList(councilStats)}
</article>
${renderSiteFooter()}`;

if (selected) {
  const label = displayHebrew(selected.councilName);
  const canonicalPath = councilPageUrl(selected.councilCode);
  const description = buildCouncilDetailSummary(selected, manifest.built.generatedAtDate).quote;

  setPageSeo({
    title: `מועצה אזורית ${label} — יישובים ורחובות | ${SITE_NAME}`,
    description,
    canonicalPath,
  });

  injectJsonLd([
    {
      "@type": "WebPage",
      name: `מועצה אזורית ${label}`,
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
          name: `כמה יישובים יש במועצה האזורית ${label}?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: `${formatNumber(selected.cityCount)} יישובים ברשימת הישובים הרשמית (קוד מועצה ${selected.councilCode}), מתוכם ${formatNumber(selected.citiesWithStreets)} עם רשימת רחובות במאגר.`,
          },
        },
        {
          "@type": "Question",
          name: `כמה רחובות יש במועצה האזורית ${label}?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: `${formatNumber(selected.streetCount)} רחובות ייחודיים במאגר, מסוכמים לכל היישובים תחת מועצה אזורית ${label}.`,
          },
        },
      ],
    },
  ]);

  const cityTable = app.querySelector<HTMLTableElement>("#council-cities-table");
  const prev = app.querySelector<HTMLButtonElement>("#council-cities-prev");
  const next = app.querySelector<HTMLButtonElement>("#council-cities-next");
  const status = app.querySelector<HTMLElement>("#council-cities-status");
  const citySearch = app.querySelector<HTMLInputElement>("#council-cities-search");
  const citySort = app.querySelector<HTMLSelectElement>("#council-cities-sort");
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
  const listBuilt = buildCouncilsListSummary();
  const description = listBuilt.quote;
  setPageSeo({
    title: `מועצות אזוריות — ${SITE_NAME}`,
    description,
    canonicalPath: "/councils.html",
  });
  injectJsonLd([
    {
      "@type": "WebPage",
      name: "מועצות אזוריות במאגר",
      description,
      url: absoluteUrl("/councils.html"),
      inLanguage: "he",
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_ORIGIN },
    },
    {
      "@type": "FAQPage",
      mainEntity: [pageSummaryFaqEntity("כמה מועצות אזוריות יש וכמה יישובים תחת מועצה?", listBuilt.quote)],
    },
  ]);
}