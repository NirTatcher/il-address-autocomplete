import changelogRaw from "@il-address/site-data/CHANGELOG.md?raw";
import { getCities, getDataManifest } from "@il-address/core";
import { parseChangelog } from "../shared/changelog";
import { initSyncGrowthPanels } from "../shared/sync-growth-interactive";
import { parseSyncDemoParam } from "../shared/sync-chart-demo";
import { initAnalytics, trackCatalogSearch } from "../shared/analytics";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { GITHUB_URL } from "../shared/links";
import { absoluteUrl, SITE_NAME, SITE_ORIGIN, SITE_TITLE_HE } from "../shared/site-meta";
import { CKAN_CATALOG } from "../shared/sources";
import { computeDatasetInsights } from "../shared/dataset-insights";
import { renderHomeDatabaseStatusSection } from "../shared/data-overview-status";
import { buildGeoAnswers, renderGeoAnswersHtml } from "../shared/geo-answers";
import { renderDataLayersTeaserHtml } from "../shared/locality-layers";
import { renderHomeInsightsGrid, renderHomeSyncHistorySection } from "../shared/home-dashboard";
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

const manifest = getDataManifest();
const cities = getCities();
const insights = computeDatasetInsights(cities, manifest);
const geoAnswers = buildGeoAnswers(insights, manifest, cities);
const changelogEntries = parseChangelog(changelogRaw);
const latest = changelogEntries[0];
const syncDemoCount = parseSyncDemoParam(params.get("syncDemo"));

const app = document.querySelector<HTMLElement>("#app")!;
app.innerHTML = `
  ${renderDemoNav("data")}

  ${renderHomeHero()}

  <article class="page-stack">

  ${renderExploreHub()}

  ${renderHomeInsightsGrid(cities, manifest, insights)}

  ${renderHomeSyncHistorySection(changelogEntries, latest, syncDemoCount || undefined)}

  ${renderHomeDatabaseStatusSection(manifest, insights, cities)}

  ${renderDataLayersTeaserHtml()}

  <section class="card card--geo" aria-labelledby="geo-heading">
    <h2 id="geo-heading">שאלות נפוצות</h2>
    <p class="section-lead">יישובים, רחובות ומחוזות בישראל — לפי המאגר המסונכרן מ־data.gov.il, נכון ל־${manifest.built.generatedAtDate}.</p>
    <div class="geo-answers">${renderGeoAnswersHtml(geoAnswers)}</div>
  </section>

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
      name: SITE_TITLE_HE,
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