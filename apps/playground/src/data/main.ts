import changelogRaw from "@il-address/site-data/CHANGELOG.md?raw";
import { getCities, getDataManifest } from "@il-address/core";
import {
  analyzeChangelogEntry,
  renderSyncStatsHtml,
} from "../shared/changelog-stats";
import { parseChangelog, renderChangelogBody } from "../shared/changelog";
import { changelogStreetsOptionsForDate } from "../shared/sync-delta";
import { formatBuildDate, formatGovDate } from "../shared/dates";
import { initAnalytics } from "../shared/analytics";
import { displayHebrew, hebrewLabelHtml } from "../shared/hebrew-display";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { GITHUB_URL } from "../shared/links";
import { absoluteUrl, SITE_NAME, SITE_ORIGIN } from "../shared/site-meta";
import { ckanSearchUrl, CKAN_CATALOG } from "../shared/sources";
import { computeDatasetInsights, formatNumber } from "../shared/dataset-insights";
import { buildGeoAnswers, renderGeoAnswersHtml } from "../shared/geo-answers";
import { cityPageUrl, streetPageUrl } from "../shared/data-urls";
import { renderExploreHub } from "../shared/explore-hub";
import { setPageSeo, injectJsonLd } from "../shared/page-seo";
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

function renderSourcesTable(manifest: ReturnType<typeof getDataManifest>): string {
  const rows = [
    { label: "ישובים (ערים)", meta: manifest.sources.cities },
    { label: "רחובות (כולל שמות נרדפים)", meta: manifest.sources.streets },
  ];

  return rows
    .map(
      (row) => `<tr>
        <td>${row.label}</td>
        <td dir="ltr"><code>${row.meta.resourceId}</code></td>
        <td>${row.meta.recordCount.toLocaleString("he-IL")}</td>
        <td>${formatGovDate(row.meta.lastModified)}</td>
        <td><a href="${ckanSearchUrl(row.meta.resourceId)}" target="_blank" rel="noreferrer">CKAN</a></td>
      </tr>`,
    )
    .join("\n");
}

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
const geoAnswers = buildGeoAnswers(insights);
const changelogEntries = parseChangelog(changelogRaw);
const latest = changelogEntries[0];

const app = document.querySelector<HTMLElement>("#app")!;
app.innerHTML = `
  ${renderDemoNav("data")}

  <header class="hero hero--compact">
    <h1>מחוזות, ערים ורחובות בישראל</h1>
    <p class="subtitle">
      נתונים רשמיים של יישובים ורחובות (כולל כינויים) מ־<a href="${CKAN_CATALOG}" target="_blank" rel="noreferrer">data.gov.il</a>,
      מסונכרנים אוטומטית. בחרו יישוב, מחוז או שם רחוב לעיון מפורט.
    </p>
  </header>

  <article class="page-stack">

  ${renderExploreHub()}

  <section class="card card--stats" aria-labelledby="stats-heading">
    <h2 id="stats-heading">מצב נוכחי</h2>
    <dl class="stats-grid">
      <div><dt>ערים</dt><dd>${manifest.built.cityCount.toLocaleString("he-IL")}</dd></div>
      <div><dt>מחוזות</dt><dd>${insights.districtCount.toLocaleString("he-IL")}</dd></div>
      <div><dt>רחובות ייחודיים</dt><dd>${manifest.built.uniqueStreetCount.toLocaleString("he-IL")}</dd></div>
      <div><dt>ישובים עם קובץ רחובות</dt><dd>${Object.keys(manifest.built.streetCountByCity).length.toLocaleString("he-IL")}</dd></div>
      <div><dt>שינוי תוכן אחרון</dt><dd>${manifest.built.generatedAtDate}</dd></div>
    </dl>
    <p class="meta__built">נבנה: ${formatBuildDate(manifest.built.generatedAt)}</p>
  </section>

  <section class="card" aria-labelledby="regions-heading">
    <h2 id="regions-heading">מחוזות במאגר</h2>
    <p class="section-lead"><a href="/regions.html">כל המחוזות ←</a></p>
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

  <section class="card card--geo" aria-labelledby="geo-heading">
    <h2 id="geo-heading">מספרים שכדאי לדעת</h2>
    <div class="geo-answers">${renderGeoAnswersHtml(geoAnswers)}</div>
  </section>

  ${
    latest
      ? `<section class="card card--highlight" aria-labelledby="latest-heading">
    <h2 id="latest-heading">עדכון אחרון <span class="badge">${latest.date}</span></h2>
    ${(() => {
      const stats = analyzeChangelogEntry(latest.body, cities);
      return stats ? renderSyncStatsHtml(stats) : "";
    })()}
    <div class="changelog-body changelog-body--compact">${renderChangelogBody(latest.body, latest ? changelogStreetsOptionsForDate(latest.date) : undefined)}</div>
    <p><a href="/changes.html">כל יומן השינויים ←</a></p>
  </section>`
      : ""
  }

  <section class="card" aria-labelledby="sources-heading">
    <h2 id="sources-heading">מקורות רשמיים</h2>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>מאגר</th>
            <th>מזהה משאב</th>
            <th>רשומות</th>
            <th>עודכן</th>
            <th></th>
          </tr>
        </thead>
        <tbody>${renderSourcesTable(manifest)}</tbody>
      </table>
    </div>
  </section>

  </article>
  ${renderSiteFooter()}
`;

setPageSeo({
  title: `מאגר נתונים — ${SITE_NAME}`,
  description:
    "סקירת נתוני יישובים ורחובות בישראל מ-data.gov.il — עיון לפי יישוב, מחוז ושם רחוב.",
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
        acceptedAnswer: { "@type": "Answer", text: item.answer },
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