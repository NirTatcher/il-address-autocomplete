import { getCities, getDataManifest, searchCities } from "@il-address/core";
import { initAnalytics } from "../shared/analytics";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { formatNumber } from "../shared/dataset-insights";
import { cityPageUrl } from "../shared/data-urls";
import {
  cityHadStreetAddsInLatestSync,
  isCityNewInLatestSync,
  renderNewBadge,
  streetsAddedInCity,
} from "../shared/sync-delta";
import { displayHebrew, hebrewLabelHtml } from "../shared/hebrew-display";
import { absoluteUrl } from "../shared/site-meta";
import { injectJsonLd, setPageSeo, SITE_NAME, SITE_ORIGIN as SEO_SITE_ORIGIN } from "../shared/page-seo";
import "../styles.css";

initAnalytics();

const PAGE_SIZE = 60;
const manifest = getDataManifest();
const cities = getCities();
const counts = manifest.built.streetCountByCity;

const params = new URLSearchParams(location.search);
let regionFilter = displayHebrew(params.get("region")?.trim() ?? "");
let sort: "name" | "streets" = params.get("sort") === "streets" ? "streets" : "name";
let searchQuery = params.get("q")?.trim() ?? "";
let page = Math.max(1, Number(params.get("page") ?? "1") || 1);

const regionNames = [...new Set(cities.map((c) => c.regionName))].sort((a, b) =>
  a.localeCompare(b, "he"),
);

function filteredCities() {
  let list = regionFilter
    ? cities.filter((c) => c.regionName === regionFilter)
    : [...cities];
  const q = searchQuery.trim();
  if (q) {
    if (/^\d+$/.test(q)) {
      list = list.filter((c) => String(c.code).includes(q));
    } else {
      const matchedCodes = new Set(searchCities(q, { limit: cities.length }).map((c) => c.code));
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
  } else {
    list.sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"));
  }
  return list;
}

const app = document.querySelector<HTMLElement>("#app")!;

function syncUrl() {
  const p = new URLSearchParams();
  if (regionFilter) p.set("region", regionFilter);
  if (sort !== "name") p.set("sort", sort);
  if (searchQuery.trim()) p.set("q", searchQuery.trim());
  if (page > 1) p.set("page", String(page));
  const qs = p.toString();
  history.replaceState(null, "", qs ? `?${qs}` : "/catalog.html");
}

function cityRowHtml(city: (typeof cities)[number]): string {
  const sc = counts[String(city.code)] ?? 0;
  const newCity = isCityNewInLatestSync(city.code);
  const addedStreets = streetsAddedInCity(city.code).length;
  const badge = newCity
    ? ` ${renderNewBadge("יישוב חדש בסנכרון האחרון")}`
    : addedStreets > 0
      ? ` <span class="badge-new badge-new--muted" title="רחובות שנוספו בסנכרון האחרון">+${addedStreets}</span>`
      : "";
  return `<tr${newCity || cityHadStreetAddsInLatestSync(city.code) ? ' class="data-table__row--fresh"' : ""}>
        <td><a href="/city.html?code=${city.code}">${hebrewLabelHtml(city.nameHe)}</a>${badge}</td>
        <td dir="ltr">${city.code}</td>
        <td><a href="/regions.html?region=${encodeURIComponent(displayHebrew(city.regionName))}">${hebrewLabelHtml(city.regionName)}</a></td>
        <td>${formatNumber(sc)}</td>
        <td><a class="btn btn--small" href="${cityPageUrl(city.code, { focusStreets: true })}">רחובות</a></td>
      </tr>`;
}

/** Update table + pager only — keep toolbar inputs mounted so search keeps focus. */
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
  status.textContent = `${formatNumber(list.length)} יישובים ברשימה · עמוד ${page} מתוך ${totalPages}`;
  prev.disabled = page <= 1;
  next.disabled = page >= totalPages;
  syncUrl();
}

function mount() {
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
      <p class="section-lead">חיפוש לפי שם או קוד, סינון מחוז, מיון לפי שם או מספר רחובות. «רחובות» פותח את עמוד היישוב עם טבלה ו־CSV. לייצוא כל המאגר — <a href="/export.html">ייצוא</a>.</p>
      <div class="table-toolbar">
        <label class="field field--grow">
          <span class="label">חיפוש</span>
          <input type="search" id="catalog-search" class="input" placeholder="שם ישוב, קוד, או מחוז…" value="${searchQuery.replace(/"/g, "&quot;")}" autocomplete="off" />
        </label>
        <label class="field field--inline">
          <span class="label">מחוז</span>
          <select id="catalog-region" class="input">
            <option value="">כל הארץ</option>
            ${regionOptions}
          </select>
        </label>
        <label class="field field--inline">
          <span class="label">מיון</span>
          <select id="catalog-sort" class="input">
            <option value="name"${sort === "name" ? " selected" : ""}>שם ישוב</option>
            <option value="streets"${sort === "streets" ? " selected" : ""}>רחובות (גבוה → נמוך)</option>
          </select>
        </label>
      </div>
      <p class="hint" id="catalog-status"></p>
      <div class="table-wrap">
        <table class="data-table" id="catalog-table">
          <thead>
            <tr><th>ישוב</th><th>קוד</th><th>מחוז</th><th>רחובות</th><th></th></tr>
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
  app.querySelector<HTMLInputElement>("#catalog-search")!.addEventListener("input", (e) => {
    searchQuery = (e.target as HTMLInputElement).value;
    page = 1;
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(updateList, 220);
  });
  app.querySelector<HTMLSelectElement>("#catalog-region")!.addEventListener("change", (e) => {
    regionFilter = (e.target as HTMLSelectElement).value;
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

setPageSeo({
  title: `כל היישובים — ${SITE_NAME}`,
  description: "רשימת יישובים במאגר — חיפוש, מחוז, מספר רחובות וקישור לעמוד היישוב.",
  canonicalPath: "/catalog.html",
});

injectJsonLd({
  "@type": "WebPage",
  name: "כל היישובים במאגר",
  url: absoluteUrl("/catalog.html"),
  inLanguage: "he",
  isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SEO_SITE_ORIGIN },
});