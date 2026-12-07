import changelogRaw from "@il-address/site-data/CHANGELOG.md?raw";
import { getCities, getDataManifest } from "@il-address/core";
import { parseChangelog } from "../shared/changelog";
import { initSyncGrowthPanels } from "../shared/sync-growth-interactive";
import { parseSyncDemoParam } from "../shared/sync-chart-demo";
import { renderSyncDatasetTimeline } from "../shared/sync-timeline-chart";
import { initAnalytics, trackCatalogSearch } from "../shared/analytics";
import { displayHebrew, hebrewLabelHtml } from "../shared/hebrew-display";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { GITHUB_URL } from "../shared/links";
import { absoluteUrl, SITE_NAME, SITE_ORIGIN } from "../shared/site-meta";
import { CKAN_CATALOG } from "../shared/sources";
import { computeDatasetInsights, formatNumber } from "../shared/dataset-insights";
import { renderOverviewCurrentStatusHtml } from "../shared/data-overview-status";
import { buildGeoAnswers, renderGeoAnswersHtml } from "../shared/geo-answers";
import { renderDataLayersComparisonHtml } from "../shared/locality-layers";
import { regionStreetBarItems, renderHorizontalBarChart } from "../shared/simple-bar-chart";
import { cityPageUrl, streetPageUrl } from "../shared/data-urls";
import { renderExploreHub } from "../shared/explore-hub";
import { renderHomeHero } from "../shared/home-hero";
import { scrollToLocationHash } from "../shared/page-focus";
import { injectJsonLd, plainTextForJsonLd, setPageSeo } from "../shared/page-seo";
import "../styles.css";

initAnalytics();

const params = new URLSearchParams(location.search);
const legacyStreet = params.get("street")?.trim();
if (legacyStreet) location.replace(streetPageUrl(legacyStreet));

const legacyCity = params.get("city")?.trim();
if (legacyCity && !Number.isNaN(Number(legacyCity))) location.replace(cityPageUrl(Number(legacyCity)));

const hash = location.hash.replace("#", "");
if (hash === "browse") location.replace("/catalog.html");
if (hash === "export") location.replace("/export.html");

function renderRegionTable(insights: ReturnType<typeof computeDatasetInsights>): string {
  return insights.regionsByStreets
    .map(
      (row) => `<tr>
        <td><a href="/regions.html?region=${encodeURIComponent(displayHebrew(row.regionName))}">${hebrewLabelHtml(row.regionName)}</a></td>
        <td dir="ltr">${row.regionCode}</td>
        <td>${formatNumber(row.cityCount)}</td>
        <td>${formatNumber(row.streetCount)}</td>
      </tr>`,
    )
    .join("\n");
}

const manifest = getDataManifest();
const cities = getCities();
const insights = computeDatasetInsights(cities, manifest);
const geoAnswers = buildGeoAnswers(insights, manifest);
const changelogEntries = parseChangelog(changelogRaw);
const latest = changelogEntries[0];
const syncDemoCount = parseSyncDemoParam(params.get("syncDemo"));

const app = document.querySelector<HTMLElement>("#app")!;
app.innerHTML = `
  ${renderDemoNav("data")}

  ${renderHomeHero()}

  <article class="page-stack">

  ${renderExploreHub()}

  ${renderOverviewCurrentStatusHtml(manifest, insights.districtCount)}

  <section class="card" aria-labelledby="regions-heading">
    <h2 id="regions-heading">מחוזות במאגר</h2>
    <p class="section-lead"><a href="/regions.html">כל המחוזות ←</a> — טבלה וגרף לפי סך רחובות ביישובים שיש להם רחובות במאגר.</p>
    ${renderHorizontalBarChart(regionStreetBarItems(insights.regionsByStreets), {
      id: "overview-regions-chart",
      title: "רחובות לפי מחוז (סיכום)",
      hint: "אורך הפס = יחס למחוז עם הכי הרבה רחובות · לחצו על שם למחוז",
    })}
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>מחוז</th>
            <th>קוד</th>
            <th>יישובים</th>
            <th>רחובות</th>
          </tr>
        </thead>
        <tbody>${renderRegionTable(insights)}</tbody>
      </table>
    </div>
  </section>

  ${renderDataLayersComparisonHtml(manifest)}

  <section class="card card--geo" aria-labelledby="geo-heading">
    <h2 id="geo-heading">שאלות נפוצות</h2>
    <p class="section-lead">יישובים, רחובות ומחוזות בישראל — לפי המאגר המסונכרן מ־data.gov.il, נכון ל־${manifest.built.generatedAtDate}.</p>
    <div class="geo-answers">${renderGeoAnswersHtml(geoAnswers)}</div>
  </section>

  ${
    changelogEntries.length > 0
      ? `<section class="card card--highlight" aria-labelledby="sync-history-heading">
    <h2 id="sync-history-heading">עדכוני מאגר לאורך זמן</h2>
    ${renderSyncDatasetTimeline(changelogEntries, {
      id: "overview-sync-history",
      title: "סנכרונים — מגמה ופרוט",
      demoPointCount: syncDemoCount || undefined,
    })}
    <div class="btn-row">
      <a class="btn btn--primary" href="/changes.html${latest ? `#sync-${latest.date.replaceAll("/", "-")}` : ""}">כל יומן השינויים</a>
    </div>
  </section>`
      : ""
  }

  </article>
  ${renderSiteFooter()}
`;

setPageSeo({
  title: SITE_NAME,
  description:
    "כמה יישובים ורחובות בישראל, רשימות לפי מחוז ועיר, וייצוא — מאגר מסונכרן מ-data.gov.il. חיפוש יישוב, שמות רחוב ומועצות אזוריות.",
  canonicalPath: "/",
});

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_ORIGIN,
      inLanguage: "he",
    },
    {
      "@type": "WebPage",
      name: "מחוזות, ערים ורחובות בישראל",
      url: absoluteUrl("/"),
      inLanguage: "he",
      isPartOf: { "@type": "WebSite", url: SITE_ORIGIN },
      dateModified: manifest.built.generatedAt,
    },
    {
      "@type": "Dataset",
      name: "Israeli cities and streets (data.gov.il snapshot)",
      description:
        "Official Population and Immigration Authority locality and street names, normalized for @il-address/data.",
      url: absoluteUrl("/"),
      keywords: ["Israel", "addresses", "streets", "cities", "Hebrew", "data.gov.il"],
      inLanguage: ["he", "en"],
      dateModified: manifest.built.generatedAt,
      creator: {
        "@type": "Organization",
        name: "il-address-autocomplete",
        url: GITHUB_URL,
      },
      isBasedOn: { "@type": "DataCatalog", name: "data.gov.il", url: CKAN_CATALOG },
    },
    {
      "@type": "FAQPage",
      mainEntity: geoAnswers.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: plainTextForJsonLd(item.answer) },
      })),
    },
    ...(insights.topStreetNamesByLocality.length > 0
      ? [
          {
            "@type": "ItemList",
            name: "שמות רחוב נפוצים בישראל",
            itemListOrder: "https://schema.org/ItemListOrderDescending",
            numberOfItems: Math.min(10, insights.topStreetNamesByLocality.length),
            itemListElement: insights.topStreetNamesByLocality.slice(0, 10).map((row, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: row.nameHe,
              url: absoluteUrl(streetPageUrl(row.nameHe)),
            })),
          },
        ]
      : []),
  ],
};

injectJsonLd(jsonLd);

document.getElementById("home-search-form")?.addEventListener("submit", () => {
  const q = document.querySelector<HTMLInputElement>("#home-search-input")?.value.trim() ?? "";
  trackCatalogSearch("home", q);
});

initSyncGrowthPanels();

const hashId = location.hash.replace(/^#/, "");
if (hashId && hashId !== "browse" && hashId !== "export") {
  scrollToLocationHash({ behavior: "smooth" });
} else if (syncDemoCount) {
  requestAnimationFrame(() => {
    document.getElementById("overview-sync-history")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}