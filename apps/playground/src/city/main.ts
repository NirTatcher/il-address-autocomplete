import changelogRaw from "@il-address/site-data/CHANGELOG.md?raw";
import councilStats from "@il-address/site-data/regional-council-stats.json";
import regionStats from "@il-address/site-data/region-stats.json";
import { topTierStreetNames } from "../shared/top-street-names";
import { renderHorizontalBarChart, type BarChartItem } from "../shared/simple-bar-chart";
import { renderCityLocalityLayersHtml } from "../shared/locality-layers";
import settlementStats from "@il-address/site-data/settlement-type-stats.json";
import { buildCityPageSummary, pageSummaryFaqEntity, renderPageSectionSummary } from "../shared/page-section-summary";
import { citySettlementTypeMeta } from "../shared/settlement-type-urls";
import {
  getDataManifest,
  loadStreets,
  type Street,
} from "@il-address/core";
import { parseChangelog } from "../shared/changelog";
import { findLatestCityChangelogHit } from "../shared/changelog-city";
import { initAnalytics, trackCityStreetsFile } from "../shared/analytics";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { formatNumber } from "../shared/dataset-insights";
import { copyToClipboard, downloadText } from "../shared/export";
import { renderBreadcrumb } from "../shared/breadcrumb";
import { cityCouncilMeta } from "../shared/council-urls";
import { renderCityInsightChips } from "../shared/insight-chips";
import { mountTableListControls } from "../shared/paginated-table";
import { focusDataPageContent } from "../shared/page-focus";
import { injectJsonLd, setPageSeo, SITE_NAME, SITE_ORIGIN } from "../shared/page-seo";
import { streetPageUrl } from "../shared/data-urls";
import { renderStreetNewBadge } from "../shared/catalog-change-badges";
import { isOrphanSettlementCode } from "../shared/orphan-street-cities";
import { getSiteCityByCode } from "../shared/site-cities";
import { absoluteUrl, DATA_OVERVIEW_PATH } from "../shared/site-meta";
import { displayHebrew, escapeHtml, hebrewLabelHtml } from "../shared/hebrew-display";

/** Visible alias chips before «+N» expander on the city streets table. */
const STREET_ALIAS_PREVIEW_COUNT = 3;
import "../styles.css";

initAnalytics();

const code = Number(new URLSearchParams(location.search).get("code") ?? "0");
const manifest = getDataManifest();
const city = getSiteCityByCode(code, manifest);

const app = document.querySelector<HTMLElement>("#app")!;

function computeStreetInsights(streets: Street[]) {
  let aliasTotal = 0;
  let streetsWithAliases = 0;
  let maxAliasCount = 0;
  for (const s of streets) {
    aliasTotal += s.aliases.length;
    if (s.aliases.length > 0) streetsWithAliases += 1;
    if (s.aliases.length > maxAliasCount) maxAliasCount = s.aliases.length;
  }
  const maxAliasStreets =
    maxAliasCount > 0
      ? streets
          .filter((s) => s.aliases.length === maxAliasCount)
          .map((s) => ({ nameHe: s.nameHe, count: s.aliases.length }))
      : [];
  return { aliasTotal, streetsWithAliases, maxAliasStreets };
}

function regionStreetLeaders(regionName: string) {
  const normalized = displayHebrew(regionName);
  const region = regionStats.regions.find((r) => displayHebrew(r.regionName) === normalized);
  if (!region?.topStreetNames.length) return null;
  return topTierStreetNames(region.topStreetNames);
}

function streetsCsv(streets: Street[]): string {
  const header = "nameHe,code,aliases";
  const lines = streets.map((s) => {
    const aliases = s.aliases.join("|");
    const name = s.nameHe.includes(",") ? `"${s.nameHe.replace(/"/g, '""')}"` : s.nameHe;
    return `${name},${s.code},"${aliases.replace(/"/g, '""')}"`;
  });
  return [header, ...lines].join("\n");
}

function aliasChip(label: string): string {
  return `<span class="chip chip--alias">${escapeHtml(label)}</span>`;
}

function renderStreetAliasesCell(aliases: string[]): string {
  if (aliases.length === 0) return "—";
  const allChips = aliases.map(aliasChip).join("");
  if (aliases.length <= STREET_ALIAS_PREVIEW_COUNT) {
    return `<div class="street-aliases street-aliases--static"><div class="street-aliases__chips">${allChips}</div></div>`;
  }
  const hidden = aliases.length - STREET_ALIAS_PREVIEW_COUNT;
  const previewChips = aliases.slice(0, STREET_ALIAS_PREVIEW_COUNT).map(aliasChip).join("");
  return `<details class="street-aliases">
    <summary class="street-aliases__summary">
      <span class="street-aliases__closed">
        <span class="street-aliases__chips">${previewChips}<span class="chip chip--alias-more">+${hidden}</span></span>
      </span>
      <span class="street-aliases__open-label">סגור</span>
    </summary>
    <div class="street-aliases__panel">
      <p class="street-aliases__panel-title">${aliases.length} כינויים רשומים</p>
      <div class="street-aliases__chips">${allChips}</div>
    </div>
  </details>`;
}

function renderStreetsTable(streets: Street[], cityCode: number): string {
  const sorted = [...streets].sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"));
  const rows = sorted
    .map((s) => {
      const newMark = renderStreetNewBadge(cityCode, s.code);
      const aliases = renderStreetAliasesCell(s.aliases);
      return `<tr>
        <td class="data-table__hebrew"><a href="${streetPageUrl(s.nameHe)}" title="שם הרחוב בכל הארץ">${hebrewLabelHtml(s.nameHe)}</a>${newMark}</td>
        <td class="data-table__code-col" dir="ltr">${s.code}</td>
        <td class="data-table__aliases-col">${aliases}</td>
      </tr>`;
    })
    .join("\n");

  return `<div class="table-toolbar">
      <label class="field field--grow">
        <span class="label">חיפוש בטבלה</span>
        <input type="search" id="city-streets-search" class="input" placeholder="שם רחוב, קוד, או כינוי…" autocomplete="off" />
      </label>
    </div>
  <div class="table-wrap">
    <table class="data-table" id="city-streets-table">
      <thead>
        <tr><th>שם רחוב</th><th>קוד</th><th>כינויים</th></tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  </div>
  <p class="hint" id="city-streets-status"></p>
  <div class="btn-row catalog-pager">
    <button type="button" class="btn" id="city-streets-prev">הקודם</button>
    <button type="button" class="btn" id="city-streets-next">הבא</button>
  </div>`;
}

async function main() {
  if (!city) {
    app.innerHTML = `${renderDemoNav("catalog")}
    <section class="card"><h1>יישוב לא נמצא</h1>
    <p>קוד ${code} אינו ברשימת הישובים. <a href="/catalog.html">כל היישובים</a></p></section>
    ${renderSiteFooter()}`;
    return;
  }

  const streetCount = manifest.built.streetCountByCity[String(city.code)] ?? 0;
  const streets = streetCount > 0 ? await loadStreets(city.code) : [];
  const streetInsights = computeStreetInsights(streets);
  const regionLeaders = regionStreetLeaders(city.regionName);
  const changelogEntries = parseChangelog(changelogRaw);
  const latestChangelogDate = changelogEntries[0]?.date;
  const lastChangelogHit = findLatestCityChangelogHit(city.code, changelogEntries);

  const orphan = isOrphanSettlementCode(city.code, manifest);
  const cbsMeta = orphan ? undefined : citySettlementTypeMeta(city.code);
  const councilMeta = orphan ? undefined : cityCouncilMeta(city.code);

  const peerStreetScopes: {
    leaders: { nameHe: string; localityCount: number }[];
    label: string;
    contextIn: string;
  }[] = [];
  if (councilMeta?.councilCode && councilMeta.councilCode > 0) {
    const council = councilStats.councils.find((c) => c.councilCode === councilMeta.councilCode);
    if (council?.topStreetNames?.length) {
      peerStreetScopes.push({
        leaders: council.topStreetNames,
        label: "שם נפוץ במועצה",
        contextIn: `במועצה ${displayHebrew(council.councilName)}`,
      });
    }
  }

  const cityPageSummary = buildCityPageSummary(
    city,
    streetCount,
    cbsMeta,
    settlementStats.source.cbsYear,
    { orphanFromSettlementsList: orphan },
  );

  const chips = renderCityInsightChips({
    streetCount,
    aliasTotal: streetInsights.aliasTotal,
    streetsWithAliases: streetInsights.streetsWithAliases,
    maxAliasStreets: streetInsights.maxAliasStreets,
    regionName: city.regionName,
    regionStreetLeaders: regionLeaders,
    lastChangelogHit,
    latestChangelogDate,
    cbsPopulation: cbsMeta?.population,
    cbsPopulationYear: cbsMeta?.populationYear ?? settlementStats.source.cbsYear,
    cbsSubDistrictCode: cbsMeta?.subDistrictCode,
    cbsSubDistrictName: cbsMeta?.subDistrictName,
    councilCode: councilMeta?.councilCode,
    councilName: councilMeta?.councilName,
    peerStreetScopes,
    orphanFromSettlementsList: orphan,
  });

  const canonicalPath = `/city.html?code=${city.code}`;
  const localityLayers = orphan
    ? ""
    : renderCityLocalityLayersHtml(city.code, city.regionName, city.regionCode);

  const description = cityPageSummary.quote;

  const aliasChartItems: BarChartItem[] = streets
    .filter((s) => s.aliases.length > 0)
    .sort((a, b) => b.aliases.length - a.aliases.length || a.nameHe.localeCompare(b.nameHe, "he"))
    .slice(0, 8)
    .map((s) => ({ label: s.nameHe, value: s.aliases.length }));
  const aliasChart =
    aliasChartItems.length >= 2
      ? renderHorizontalBarChart(aliasChartItems, {
          id: "city-alias-chart",
          title: "רחובות עם הכי הרבה כינויים",
          hint: "מספר כינויים רשמיים נוספים על השם הראשי",
        })
      : "";

  app.innerHTML = `${renderDemoNav("catalog", { compact: true })}
  <article class="page-stack">
    ${renderBreadcrumb([
      { href: DATA_OVERVIEW_PATH, label: "מאגר" },
      { href: "/catalog.html", label: "יישובים" },
      { label: displayHebrew(city.nameHe) },
    ])}
    <section class="card">
      <h1>${hebrewLabelHtml(city.nameHe)}</h1>
      ${renderPageSectionSummary(cityPageSummary)}
      ${chips}
      ${aliasChart}
      ${localityLayers}
      <div class="action-bar">
        ${streets.length > 0 ? `<button type="button" class="btn btn--primary" id="city-streets-download">הורד רשימת רחובות (CSV)</button>
        <button type="button" class="btn" id="city-streets-copy">העתק ללוח</button>` : ""}
        <a class="btn btn--ghost" href="/export.html?city=${city.code}">ייצוא במסך הייצוא</a>
      </div>
    </section>
  <section class="card" id="city-streets">
    <h2>רחובות ב${city.nameHe}</h2>
    ${streets.length > 0 ? renderStreetsTable(streets, city.code) : "<p>אין רחובות במאגר ליישוב זה.</p>"}
  </section>
  </article>
  ${renderSiteFooter()}`;

  setPageSeo({
    title: `רחובות ב${city.nameHe} — ${formatNumber(streetCount)} רחובות | ${SITE_NAME}`,
    description,
    canonicalPath,
  });

  const placeLd =
    cbsMeta?.lat != null && cbsMeta.lon != null
      ? {
          "@type": "Place",
          name: city.nameHe,
          geo: {
            "@type": "GeoCoordinates",
            latitude: cbsMeta.lat,
            longitude: cbsMeta.lon,
          },
        }
      : null;

  injectJsonLd([
    {
      "@type": "WebPage",
      name: `רחובות ב${city.nameHe}`,
      description,
      url: absoluteUrl(canonicalPath),
      inLanguage: "he",
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_ORIGIN },
      ...(placeLd ? { about: placeLd } : {}),
    },
  ...(placeLd ? [placeLd] : []),
    {
      "@type": "FAQPage",
      mainEntity: [
        pageSummaryFaqEntity(`כמה רחובות יש ב${city.nameHe}?`, description),
        ...(cbsMeta?.population != null && cbsMeta.population > 0
          ? [
              pageSummaryFaqEntity(
                `כמה תושבים יש ב${city.nameHe}?`,
                cityPageSummary.quote,
              ),
            ]
          : []),
      ],
    },
  ]);

  if (streets.length > 0) {
    const csv = streetsCsv(streets);
    app.querySelector<HTMLButtonElement>("#city-streets-copy")?.addEventListener("click", async () => {
      const ok = await copyToClipboard(csv);
      if (ok) trackCityStreetsFile(city.code, "copy");
    });
    app.querySelector<HTMLButtonElement>("#city-streets-download")?.addEventListener("click", () => {
      trackCityStreetsFile(city.code, "download");
      downloadText(`streets-${city.code}.csv`, csv, "text/csv;charset=utf-8");
    });

    const table = app.querySelector<HTMLTableElement>("#city-streets-table");
    const prev = app.querySelector<HTMLButtonElement>("#city-streets-prev");
    const next = app.querySelector<HTMLButtonElement>("#city-streets-next");
    const status = app.querySelector<HTMLElement>("#city-streets-status");
    const search = app.querySelector<HTMLInputElement>("#city-streets-search");
    if (table && prev && next) {
      mountTableListControls({
        table,
        pageSize: 50,
        searchInput: search ?? undefined,
        prevBtn: prev,
        nextBtn: next,
        statusEl: status ?? undefined,
      });
    }

    if (location.hash === "#streets") {
      requestAnimationFrame(() => {
        document.getElementById("city-streets")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } else {
      focusDataPageContent(app);
    }
  } else {
    focusDataPageContent(app);
  }
}

void main();