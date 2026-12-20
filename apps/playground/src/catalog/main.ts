import councilStats from "@il-address/site-data/regional-council-stats.json";
import { getCities, getDataManifest } from "@il-address/core";
import { getSiteCities, searchSiteCities } from "../shared/site-cities";
import {
  isOrphanSettlementCode,
  ORPHAN_SETTLEMENTS_LIST_LABEL,
  officialSettlementCount,
  orphanStreetCitiesFromManifest,
} from "../shared/orphan-street-cities";
import {
  cityCouncilMeta,
  councilPageUrl,
  formatRegionalCouncilLabel,
} from "../shared/council-urls";
import {
  CATALOG_TYPE_FILTERS,
  catalogFormScopeTitle,
  catalogTypeScopeTitle,
  catalogTypeFilterUrl,
  catalogTypeSortKey,
  cityMatchesCatalogFormFilter,
  cityMatchesCatalogTypeFilter,
  cityTypeShortLabel,
  countCitiesPerCatalogTypeFilter,
  catalogSettlementFormSelectOptions,
  parseCatalogFormFilter,
  parseCatalogTypeFilter,
} from "../shared/catalog-type-filters";
import {
  buildCatalogQuotableParagraph,
  catalogSummaryJsonLd,
  hasCatalogScopeFilter,
  renderCatalogFilterSummaryHtml,
  summarizeCityList,
} from "../shared/catalog-filter-summary";
import {
  buildCatalogHubSummary,
  pageSummaryFaqEntity,
  renderPageSectionSummary,
} from "../shared/page-section-summary";
import { initAnalytics, trackCatalogSearch } from "../shared/analytics";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { formatNumber } from "../shared/dataset-insights";
import { cityPageUrl } from "../shared/data-urls";
import {
  cityChangedInBadgeYear,
  renderCatalogChangeBadges,
} from "../shared/catalog-change-badges";
import {
  lamasPopulationSortKey,
  renderLamasPopulationTableCell,
} from "../shared/city-lamas-population";
import { displayHebrew, hebrewLabelHtml } from "../shared/hebrew-display";
import { cityStreetBarItems, renderHorizontalBarChart } from "../shared/simple-bar-chart";
import { absoluteUrl } from "../shared/site-meta";
import { injectJsonLd, setPageSeo, SITE_NAME, SITE_ORIGIN as SEO_SITE_ORIGIN } from "../shared/page-seo";
import "../styles.css";

initAnalytics();

const PAGE_SIZE = 60;
const manifest = getDataManifest();
const officialCities = getCities();
const cities = getSiteCities(manifest);
const counts = manifest.built.streetCountByCity;
const allCityCodes = cities.map((c) => c.code);
const typeFilterCounts = countCitiesPerCatalogTypeFilter(allCityCodes);

const params = new URLSearchParams(location.search);
let regionFilter = displayHebrew(params.get("region")?.trim() ?? "");
const councilParam = params.get("council")?.trim() ?? "";
let councilFilter = councilParam ? Number(councilParam) : 0;
if (!Number.isFinite(councilFilter)) councilFilter = 0;
let typeFilter = parseCatalogTypeFilter(params.get("type"));
let formFilter = parseCatalogFormFilter(params.get("form"));
let sort: "name" | "streets" | "type" | "population" = [
  "name",
  "streets",
  "type",
  "population",
].includes(params.get("sort") ?? "")
  ? (params.get("sort") as "name" | "streets" | "type" | "population")
  : formFilter
    ? "type"
    : "name";
let searchQuery = params.get("q")?.trim() ?? "";
let page = Math.max(1, Number(params.get("page") ?? "1") || 1);

const regionNames = [...new Set(cities.map((c) => c.regionName).filter(Boolean))].sort((a, b) =>
  a.localeCompare(b, "he"),
);

function filteredCities() {
  let list = regionFilter
    ? cities.filter((c) => c.regionName === regionFilter)
    : [...cities];
  if (councilFilter > 0) {
    list = list.filter((c) => cityCouncilMeta(c.code)?.councilCode === councilFilter);
  }
  if (typeFilter) {
    list = list.filter((c) => cityMatchesCatalogTypeFilter(c.code, typeFilter));
  }
  if (formFilter) {
    list = list.filter((c) => cityMatchesCatalogFormFilter(c.code, formFilter));
  }
  const q = searchQuery.trim();
  if (q) {
    if (/^\d+$/.test(q)) {
      list = list.filter((c) => String(c.code).includes(q));
    } else {
      const matchedCodes = new Set(searchSiteCities(q, { limit: cities.length }).map((c) => c.code));
      list = list.filter(
        (c) =>
          matchedCodes.has(c.code) ||
          c.regionName.includes(q) ||
          c.nameHe.includes(q),
      );
    }
  }
  if (sort === "streets") {
    list.sort(
      (a, b) =>
        (counts[String(b.code)] ?? 0) - (counts[String(a.code)] ?? 0) ||
        a.nameHe.localeCompare(b.nameHe, "he"),
    );
  } else if (sort === "population") {
    list.sort(
      (a, b) =>
        lamasPopulationSortKey(b.code) - lamasPopulationSortKey(a.code) ||
        a.nameHe.localeCompare(b.nameHe, "he"),
    );
  } else if (sort === "type") {
    list.sort(
      (a, b) =>
        catalogTypeSortKey(a.code).localeCompare(catalogTypeSortKey(b.code), "he") ||
        a.nameHe.localeCompare(b.nameHe, "he"),
    );
  } else {
    list.sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"));
  }
  return list;
}

const app = document.querySelector<HTMLElement>("#app")!;

function syncUrl() {
  const p = new URLSearchParams();
  if (regionFilter) p.set("region", regionFilter);
  if (councilFilter > 0) p.set("council", String(councilFilter));
  if (typeFilter) p.set("type", typeFilter);
  if (formFilter) p.set("form", String(formFilter));
  if (sort !== "name") p.set("sort", sort);
  if (searchQuery.trim()) p.set("q", searchQuery.trim());
  if (page > 1) p.set("page", String(page));
  const qs = p.toString();
  history.replaceState(null, "", qs ? `?${qs}` : "/catalog.html");
}

function cityRowHtml(city: (typeof cities)[number]): string {
  const sc = counts[String(city.code)] ?? 0;
  const orphan = isOrphanSettlementCode(city.code, manifest);
  const orphanBadge = orphan
    ? ` <span class="badge-new badge-new--muted badge-new--orphan" title="${ORPHAN_SETTLEMENTS_LIST_LABEL} — קוד בקובץ הרחובות בלי שורה ברשימת הישובים">יישוב־רחובות</span>`
    : "";
  const changeBadge = renderCatalogChangeBadges(city.code, sc);
  const regionCell = orphan
    ? "—"
  : `<a href="/regions.html?region=${encodeURIComponent(displayHebrew(city.regionName))}">${hebrewLabelHtml(city.regionName)}</a>`;
  const typeCell = orphan ? ORPHAN_SETTLEMENTS_LIST_LABEL : cityTypeShortLabel(city.code);
  return `<tr${cityChangedInBadgeYear(city.code) ? ' class="data-table__row--fresh"' : ""}>
        <td><a href="/city.html?code=${city.code}">${hebrewLabelHtml(city.nameHe)}</a>${orphanBadge}${changeBadge}</td>
        <td dir="ltr">${city.code}</td>
        <td class="hint data-table__hebrew">${typeCell}</td>
        <td>${regionCell}</td>
        <td>${formatNumber(sc)}</td>
        <td>${renderLamasPopulationTableCell(city.code)}</td>
        <td><a class="btn btn--small" href="${cityPageUrl(city.code, { focusStreets: true })}">רחובות</a></td>
      </tr>`;
}

function updateList() {
  const list = filteredCities();
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  if (page > totalPages) page = totalPages;
  const slice = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const tbody = app.querySelector<HTMLTableSectionElement>("#catalog-table tbody");
  const status = app.querySelector<HTMLElement>("#catalog-status");
  const prev = app.querySelector<HTMLButtonElement>("#catalog-prev");
  const next = app.querySelector<HTMLButtonElement>("#catalog-next");
  if (!tbody || !status || !prev || !next) return;

  tbody.innerHTML = slice.map(cityRowHtml).join("\n");
  const orphanN = orphanStreetCitiesFromManifest(manifest).length;
  const listLabel =
    orphanN > 0
      ? `${formatNumber(list.length)} שורות בקטלוג`
      : `${formatNumber(list.length)} יישובים ברשימה`;
  status.textContent = `${listLabel} · עמוד ${page} מתוך ${totalPages}`;
  prev.disabled = page <= 1;
  next.disabled = page >= totalPages;
  syncUrl();
  refreshCatalogSummary(list);
}

function summaryContextForList(list: ReturnType<typeof filteredCities>) {
  return {
    generatedAtDate: manifest.built.generatedAtDate,
    packageCityCount: officialSettlementCount(manifest),
    typeFilter,
    formFilter,
    councilFilter,
    regionFilter,
    searchQuery,
    stats: summarizeCityList(list, counts),
    cities: list.map((c) => ({ code: c.code, nameHe: c.nameHe })),
  };
}

const catalogHubSummaryHtml = renderPageSectionSummary(
  buildCatalogHubSummary(officialCities, cities, manifest),
);

function catalogScopeBarChart(list: ReturnType<typeof filteredCities>, scoped: boolean): string {
  const rows = list
    .map((c) => ({
      nameHe: c.nameHe,
      code: c.code,
      streetCount: counts[String(c.code)] ?? 0,
    }))
    .filter((c) => c.streetCount > 0);
  if (rows.length < 2) return "";
  const title = scoped ? "יישובים עם הכי הרבה רחובות ברשימה" : "מובילי רחובות במאגר";
  return renderHorizontalBarChart(cityStreetBarItems(rows, 8), {
    id: scoped ? "catalog-scope-chart" : "catalog-hub-chart",
    title,
    hint: "מספר רחובות רשומים במאגר · לחצו לעמוד היישוב",
  });
}

function refreshCatalogSummary(list: ReturnType<typeof filteredCities>) {
  const host = app.querySelector<HTMLElement>("#catalog-summary-slot");
  if (!host) return;
  const ctx = summaryContextForList(list);
  const chart = catalogScopeBarChart(list, hasCatalogScopeFilter(ctx));
  if (hasCatalogScopeFilter(ctx)) {
    host.hidden = false;
    host.innerHTML = `${renderCatalogFilterSummaryHtml(ctx)}${chart}`;
  } else {
    host.hidden = false;
    host.innerHTML = `${catalogHubSummaryHtml}${chart}`;
  }
}

function mount() {
  const councilOptions = [...councilStats.councils]
    .sort((a, b) => a.councilName.localeCompare(b.councilName, "he"))
    .map(
      (c) =>
        `<option value="${c.councilCode}"${councilFilter === c.councilCode ? " selected" : ""}>${formatRegionalCouncilLabel(displayHebrew(c.councilName), c.councilCode)}</option>`,
    )
    .join("\n");
  const selectedCouncil = councilStats.councils.find((c) => c.councilCode === councilFilter);
  const councilLead =
    councilFilter > 0 && selectedCouncil
      ? `<p class="hint">סינון: מועצה אזורית <a href="${councilPageUrl(councilFilter)}">${displayHebrew(selectedCouncil.councilName)}</a> · <a href="/catalog.html">בטל סינון</a></p>`
      : "";

  const typeOptions = CATALOG_TYPE_FILTERS.map((f) => {
    const n = typeFilterCounts.get(f.id) ?? 0;
    return `<option value="${f.id}"${typeFilter === f.id ? " selected" : ""}>${f.label} (${n.toLocaleString("he-IL")})</option>`;
  }).join("\n");
  const formOptions = catalogSettlementFormSelectOptions(formFilter);

  const regionOptions = regionNames
    .map(
      (name) =>
        `<option value="${name}"${name === regionFilter ? " selected" : ""}>${name}</option>`,
    )
    .join("");

  app.innerHTML = `${renderDemoNav("catalog")}
  <article class="page-stack">
    <section class="card">
      <h1>כל היישובים במאגר</h1>
      <p class="section-lead">חיפוש וסינון: מחוז, מועצה אזורית, סוג יישוב (<a href="/settlement-types.html">קובץ הלמ״ס</a>). הסיכום למעלה עונה על שאלות נפוצות על הרשימה. <a href="/councils.html">מועצות</a> · <a href="/export.html">ייצוא CSV/JSON</a>.</p>
      <div id="catalog-summary-slot">${catalogHubSummaryHtml}</div>
      ${councilLead}
      <p class="hint" id="catalog-type-lead"${typeFilter ? "" : " hidden"}>${typeFilter ? `סינון סוג: ${catalogTypeScopeTitle(typeFilter)} · <a href="/settlement-types.html">סוגי יישוב</a> · <a href="/catalog.html">בטל סינון</a>` : ""}</p>
      <div class="table-toolbar">
        <label class="field field--grow">
          <span class="label">חיפוש</span>
          <input type="search" id="catalog-search" class="input" placeholder="שם ישוב, קוד, או מחוז…" value="${searchQuery.replace(/"/g, "&quot;")}" autocomplete="off" />
        </label>
        <label class="field field--inline">
          <span class="label">מעמד / סינון מהיר</span>
          <select id="catalog-type" class="input" title="עירייה, מו״מ, קיבוץ, מושב וכו׳ — לא אותו דבר כמו «צורת יישוב»">
            <option value=""${!typeFilter ? " selected" : ""}>הכל</option>
            ${typeOptions}
          </select>
        </label>
        <label class="field field--inline">
          <span class="label">צורת יישוב</span>
          <select id="catalog-form" class="input" title="סמל צורת יישוב מקובץ הלמ״ס — מוצג אחרי «· קוד» (לא טווח אוכלוסייה)">
            <option value=""${!formFilter ? " selected" : ""}>הכל</option>
            ${formOptions}
          </select>
        </label>
        <label class="field field--inline">
          <span class="label">מחוז</span>
          <select id="catalog-region" class="input">
            <option value="">כל הארץ</option>
            ${regionOptions}
          </select>
        </label>
        <label class="field field--inline">
          <span class="label">מועצה אזורית</span>
          <select id="catalog-council" class="input">
            <option value="">הכל</option>
            ${councilOptions}
          </select>
        </label>
        <label class="field field--inline">
          <span class="label">מיון</span>
          <select id="catalog-sort" class="input" title="מיון הטבלה בלבד — לא מסנן את הרשימה">
            <option value="name"${sort === "name" ? " selected" : ""}>שם ישוב</option>
            <option value="type"${sort === "type" ? " selected" : ""}>סוג · שם</option>
            <option value="streets"${sort === "streets" ? " selected" : ""}>רחובות (גבוה ← נמוך)</option>
            <option value="population"${sort === "population" ? " selected" : ""}>תושבים (גבוה ← נמוך)</option>
          </select>
        </label>
      </div>
      <p class="hint" id="catalog-status"></p>
      <div class="table-wrap">
        <table class="data-table" id="catalog-table">
          <thead>
            <tr><th>ישוב</th><th>קוד</th><th>סוג</th><th>מחוז</th><th>רחובות</th><th>תושבים (הלמ״ס)</th><th></th></tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
      <div class="btn-row catalog-pager">
        <button type="button" class="btn" id="catalog-prev">הקודם</button>
        <button type="button" class="btn" id="catalog-next">הבא</button>
      </div>
    </section>
  </article>
  ${renderSiteFooter()}`;

  let searchTimer = 0;
  const trackedSearchQueries = new Set<string>();
  app.querySelector<HTMLInputElement>("#catalog-search")!.addEventListener("input", (e) => {
    searchQuery = (e.target as HTMLInputElement).value;
    page = 1;
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      updateList();
      const q = searchQuery.trim();
      if (q.length >= 2 && !trackedSearchQueries.has(q)) {
        trackedSearchQueries.add(q);
        trackCatalogSearch("catalog", q);
      }
    }, 220);
  });
  if (searchQuery.trim().length >= 2) {
    trackedSearchQueries.add(searchQuery.trim());
  }
  app.querySelector<HTMLSelectElement>("#catalog-type")!.addEventListener("change", (e) => {
    typeFilter = parseCatalogTypeFilter((e.target as HTMLSelectElement).value);
    if (typeFilter) formFilter = 0;
    page = 1;
    const formSelect = app.querySelector<HTMLSelectElement>("#catalog-form");
    if (formSelect && formFilter === 0) formSelect.value = "";
    const lead = app.querySelector<HTMLElement>("#catalog-type-lead");
    if (lead) {
      lead.innerHTML = typeFilter
        ? `סינון: ${catalogTypeScopeTitle(typeFilter)} · <a href="/settlement-types.html">סוגי יישוב</a> · <a href="/catalog.html">בטל סינון</a>`
        : "";
      lead.hidden = !typeFilter;
    }
    updateList();
  });
  app.querySelector<HTMLSelectElement>("#catalog-form")!.addEventListener("change", (e) => {
    formFilter = parseCatalogFormFilter((e.target as HTMLSelectElement).value);
    if (formFilter) typeFilter = "";
    page = 1;
    const typeSelect = app.querySelector<HTMLSelectElement>("#catalog-type");
    if (typeSelect && !typeFilter) typeSelect.value = "";
    const typeLead = app.querySelector<HTMLElement>("#catalog-type-lead");
    if (typeLead) {
      typeLead.innerHTML = "";
      typeLead.hidden = true;
    }
    updateList();
  });
  app.querySelector<HTMLSelectElement>("#catalog-region")!.addEventListener("change", (e) => {
    regionFilter = (e.target as HTMLSelectElement).value;
    page = 1;
    updateList();
  });
  app.querySelector<HTMLSelectElement>("#catalog-council")!.addEventListener("change", (e) => {
    councilFilter = Number((e.target as HTMLSelectElement).value) || 0;
    page = 1;
    updateList();
  });
  app.querySelector<HTMLSelectElement>("#catalog-sort")!.addEventListener("change", (e) => {
    sort = (e.target as HTMLSelectElement).value as typeof sort;
    page = 1;
    updateList();
  });
  app.querySelector<HTMLButtonElement>("#catalog-prev")!.addEventListener("click", () => {
    page -= 1;
    updateList();
  });
  app.querySelector<HTMLButtonElement>("#catalog-next")!.addEventListener("click", () => {
    page += 1;
    updateList();
  });

  updateList();
}

mount();

const seoSuffix = typeFilter
  ? ` — ${catalogTypeScopeTitle(typeFilter)}`
  : formFilter
    ? ` — ${catalogFormScopeTitle(formFilter)}`
    : "";
const catalogCanonical =
  typeFilter
    ? catalogTypeFilterUrl(typeFilter, { sortByType: sort === "type" })
    : formFilter
      ? `/catalog.html?form=${formFilter}${sort === "type" ? "&sort=type" : ""}`
      : "/catalog.html";
const initialList = filteredCities();
const initialSummaryCtx = summaryContextForList(initialList);
const hubSummary = buildCatalogHubSummary(officialCities, cities, manifest);
const summaryQuote = hasCatalogScopeFilter(initialSummaryCtx)
  ? buildCatalogQuotableParagraph(initialSummaryCtx)
  : hubSummary.quote;

setPageSeo({
  title: `כל היישובים${seoSuffix} — ${SITE_NAME}`,
  description: summaryQuote,
  canonicalPath: catalogCanonical,
});

const summaryLd =
  catalogSummaryJsonLd(initialSummaryCtx) ?? {
    "@type": "FAQPage",
    mainEntity: [pageSummaryFaqEntity("כמה יישובים יש בישראל במאגר וכמה רחובות?", hubSummary.quote)],
  };
injectJsonLd([
  {
    "@type": "WebPage",
    name: `כל היישובים במאגר${seoSuffix}`,
    description: summaryQuote,
    url: absoluteUrl(catalogCanonical),
    inLanguage: "he",
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SEO_SITE_ORIGIN },
  },
  summaryLd,
]);