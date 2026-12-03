import regionStats from "@il-address/site-data/region-stats.json";
import { initAnalytics } from "../shared/analytics";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { formatNumber } from "../shared/dataset-insights";
import { cityPageUrl } from "../shared/data-urls";
import { renderBreadcrumb } from "../shared/breadcrumb";
import { renderRegionInsightChips } from "../shared/insight-chips";
import { mountTableListControls } from "../shared/paginated-table";
import { injectJsonLd, setPageSeo, SITE_NAME, SITE_ORIGIN } from "../shared/page-seo";
import { absoluteUrl, DATA_OVERVIEW_PATH } from "../shared/site-meta";
import { focusDataPageContent } from "../shared/page-focus";
import {
  displayHebrew,
  hebrewLabelHtml,
  regionQueryMatches,
} from "../shared/hebrew-display";
import "../styles.css";

initAnalytics();

type RegionStatsFile = typeof regionStats;
type RegionEntry = RegionStatsFile["regions"][number];

const params = new URLSearchParams(location.search);
const regionQuery = params.get("region")?.trim() ?? "";

const app = document.querySelector<HTMLElement>("#app")!;

function regionUrl(name: string): string {
  return `/regions.html?region=${encodeURIComponent(displayHebrew(name))}`;
}

function renderRegionList(regions: RegionEntry[]): string {
  const rows = regions
    .map(
      (r) => `<tr>
        <td><a href="${regionUrl(r.regionName)}">${hebrewLabelHtml(r.regionName)}</a></td>
        <td dir="ltr">${r.regionCode}</td>
        <td>${formatNumber(r.cityCount)}</td>
        <td>${formatNumber(r.citiesWithStreets)}</td>
        <td>${formatNumber(r.streetCount)}</td>
      </tr>`,
    )
    .join("\n");

  return `${renderBreadcrumb([
    { href: DATA_OVERVIEW_PATH, label: "מאגר" },
    { label: "מחוזות" },
  ])}
  <section class="card">
    <h1>מחוזות בישראל במאגר</h1>
    <p class="section-lead">סיכום לפי שדה המחוז ברשימת הישובים (data.gov.il). לחצו למחוז לפירוט יישובים ותקצירים.</p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>מחוז</th>
            <th>קוד</th>
            <th>יישובים</th>
            <th>עם רחובות</th>
            <th>רחובות</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="hint">או <a href="/catalog.html">חיפוש ישוב</a> בכל הארץ · <a href="/street.html">שמות רחוב</a></p>
  </section>`;
}

function renderRegionDetail(region: RegionEntry): string {
  const cityRows = [...region.cities]
    .sort((a, b) => b.streetCount - a.streetCount || a.nameHe.localeCompare(b.nameHe, "he"))
    .map(
      (c) => `<tr>
        <td><a href="/city.html?code=${c.code}">${hebrewLabelHtml(c.nameHe)}</a></td>
        <td dir="ltr">${c.code}</td>
        <td>${formatNumber(c.streetCount)}</td>
        <td><a class="btn btn--small" href="${cityPageUrl(c.code, { focusStreets: true })}">רחובות</a></td>
      </tr>`,
    )
    .join("\n");

  const chips = renderRegionInsightChips(region.regionName, region.cities, region.topStreetNames);

  return `${renderBreadcrumb([
    { href: DATA_OVERVIEW_PATH, label: "מאגר" },
    { href: "/regions.html", label: "מחוזות" },
    { label: displayHebrew(region.regionName) },
  ])}
  <section class="card">
    <h1>מחוז ${hebrewLabelHtml(region.regionName)}</h1>
    <p class="insight-lead">${formatNumber(region.cityCount)} יישובים · ${formatNumber(region.citiesWithStreets)} עם רחובות · ${formatNumber(region.streetCount)} רחובות במאגר.</p>
    ${chips}
  </section>
  <section class="card">
    <h2>יישובים במחוז</h2>
    <div class="table-toolbar">
      <label class="field field--grow">
        <span class="label">חיפוש בטבלה</span>
        <input type="search" id="region-cities-search" class="input" placeholder="שם ישוב או קוד…" autocomplete="off" />
      </label>
    </div>
    <p class="hint" id="region-cities-status"></p>
    <div class="table-wrap">
      <table class="data-table" id="region-cities-table">
        <thead><tr><th>ישוב</th><th>קוד</th><th>רחובות</th><th></th></tr></thead>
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
  const topCity = [...selected.cities].sort((a, b) => b.streetCount - a.streetCount)[0];
  const topCityAnswer = topCity
    ? `${displayHebrew(topCity.nameHe)} (קוד ${topCity.code}) — ${formatNumber(topCity.streetCount)} רחובות רשומים במאגר, לפי הסנכרון האחרון מול data.gov.il.`
    : `אין נתון יישוב מוביל במחוז ${regionLabel} במאגר הנוכחי.`;
  const description = topCity
    ? `מחוז ${regionLabel}: ${formatNumber(selected.cityCount)} יישובים, ${formatNumber(selected.streetCount)} רחובות. היישוב עם הכי הרבה רחובות: ${displayHebrew(topCity.nameHe)} (${formatNumber(topCity.streetCount)}).`
    : `מחוז ${regionLabel}: ${formatNumber(selected.cityCount)} יישובים, ${formatNumber(selected.streetCount)} רחובות במאגר מ-data.gov.il.`;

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
  if (cityTable && prev && next) {
    mountTableListControls({
      table: cityTable,
      pageSize: 40,
      searchInput: citySearch ?? undefined,
      prevBtn: prev,
      nextBtn: next,
      statusEl: status ?? undefined,
    });
  }
  focusDataPageContent(app);
} else {
  const description =
    "סיכום מחוזות, ערים ורחובות במאגר לפי נתוני data.gov.il.";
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