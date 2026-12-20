import { getCities, getDataManifest } from "@il-address/core";
import councilStats from "@il-address/site-data/regional-council-stats.json";
import { initAnalytics } from "../shared/analytics";
import { renderBreadcrumb } from "../shared/breadcrumb";
import {
  cityCouncilMeta,
  formatRegionalCouncilLabel,
} from "../shared/council-urls";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import {
  EXPORT_PAGE_DESCRIPTION,
  EXPORT_PAGE_H1,
  EXPORT_PAGE_TITLE,
} from "../shared/export-page-copy";
import { PUBLISHED_CITIES_JSON_URL } from "../shared/links";
import { injectJsonLd, plainTextForJsonLd, setPageSeo, SITE_NAME, SITE_ORIGIN } from "../shared/page-seo";
import { absoluteUrl, DATA_OVERVIEW_PATH } from "../shared/site-meta";
import { displayHebrew } from "../shared/hebrew-display";
import { mountExportPanel } from "../data/data-tools";
import type { ExportGeoFilter } from "../shared/export-formats";
import {
  buildExportPageSummary,
  pageSummaryFaqEntity,
  renderPageSectionSummary,
} from "../shared/page-section-summary";
import "../styles.css";

const manifest = getDataManifest();
const cities = getCities();

const urlParams = new URLSearchParams(location.search);
const initialRegion = urlParams.get("region") ?? "";
const initialCouncil = Number(urlParams.get("council")) || 0;

const regionCityCounts = new Map<string, number>();
for (const city of cities) {
  regionCityCounts.set(city.regionName, (regionCityCounts.get(city.regionName) ?? 0) + 1);
}
const exportRegionOptions = [...regionCityCounts.entries()]
  .sort((a, b) => a[0].localeCompare(b[0], "he"))
  .map(
    ([name, count]) =>
      `<option value="${name}"${name === initialRegion ? " selected" : ""}>${name} (${count.toLocaleString("he-IL")} יישובים)</option>`,
  )
  .join("\n");

const councilCityCounts = new Map<number, number>();
for (const city of cities) {
  const meta = cityCouncilMeta(city.code);
  if (meta?.councilCode) {
    councilCityCounts.set(meta.councilCode, (councilCityCounts.get(meta.councilCode) ?? 0) + 1);
  }
}
const exportCouncilOptions = [...councilStats.councils]
  .sort((a, b) => a.councilName.localeCompare(b.councilName, "he"))
  .map((c) => {
    const count = councilCityCounts.get(c.councilCode) ?? c.cityCount;
    return `<option value="${c.councilCode}"${c.councilCode === initialCouncil ? " selected" : ""}>${formatRegionalCouncilLabel(displayHebrew(c.councilName), c.councilCode)} (${count.toLocaleString("he-IL")} יישובים)</option>`;
  })
  .join("\n");

const exportSummary = buildExportPageSummary(cities.length, manifest);
const exportSummaryHtml = renderPageSectionSummary(exportSummary);

function syncExportUrl(filter: ExportGeoFilter) {
  const p = new URLSearchParams(location.search);
  const city = p.get("city");
  const next = new URLSearchParams();
  if (city) next.set("city", city);
  if (filter.region) next.set("region", filter.region);
  if (filter.councilCode > 0) next.set("council", String(filter.councilCode));
  const q = next.toString();
  history.replaceState(null, "", q ? `${location.pathname}?${q}` : location.pathname);
}

const app = document.querySelector<HTMLElement>("#app")!;
app.innerHTML = `${renderDemoNav("export")}
<article class="page-stack">
  ${renderBreadcrumb([
    { href: DATA_OVERVIEW_PATH, label: "מאגר" },
    { label: "ייצוא" },
  ])}
  <section class="card export-panel">
    <h1>${EXPORT_PAGE_H1}</h1>
    <p class="section-lead">בחרו מה להוריד, אפשרות סינון ופורמט — ואז «הורדת קובץ». ברירת המחדל: <strong>כל היישובים</strong> בארץ; אפשר לצמצם ל<strong>מחוז</strong> או <strong>מועצה אזורית</strong> (כמו <a href="/catalog.html">בקטלוג</a>).</p>
    ${exportSummaryHtml}
    <div class="help-box">
      <h2 class="help-box__title">מה אפשר להוריד כאן?</h2>
      <ul class="help-box__list">
        <li><strong>רק יישובים</strong> — שם, קוד יישוב ומחוז.</li>
        <li><strong>יישובים ורחובות</strong> — שורה לכל רחוב (כל הארץ, או אחרי סינון מחוז/מועצה).</li>
        <li><strong>רחובות ביישוב אחד</strong> — כמו בעמוד היישוב באתר; עם מיקום: lat/lon ב־JSON על היישוב, וב־CSV בעמודות כמו בייצוא «יישובים + רחובות».</li>
      </ul>
      <p class="hint">פורמטים: Excel (CSV), JSON או רשימת שורות בטקסט. אופציונלי: מיקום משוער (lat/lon מהלמ״ס) ב־CSV/JSON — נקודת יישוב, לא כתובת מדויקת.</p>
    </div>
    <fieldset class="export-fieldset">
      <legend>בחרו סוג ייצוא</legend>
      <label class="export-radio"><input type="radio" name="export-scope" value="cities" checked /> כל הישובים</label>
      <label class="export-radio"><input type="radio" name="export-scope" value="cities-with-streets" /> יישובים + רחובות (כ־${manifest.built.uniqueStreetCount.toLocaleString("he-IL")} רחובות)</label>
      <label class="export-radio"><input type="radio" name="export-scope" value="city-streets" /> רחובות בישוב אחד בלבד</label>
    </fieldset>
    <label class="field">
      <span class="label">מחוז</span>
      <select id="export-region" class="input">
        <option value="">כל הארץ</option>
        ${exportRegionOptions}
      </select>
    </label>
    <label class="field">
      <span class="label">מועצה אזורית</span>
      <select id="export-council" class="input">
        <option value="">כל המועצות</option>
        ${exportCouncilOptions}
      </select>
    </label>
    <div id="export-city-field" class="export-city-field hidden">
      <label class="field">
        <span class="label">ישוב</span>
        <input id="export-city-input" class="input" autocomplete="off" />
        <ul id="export-city-suggestions" class="suggestions hidden" role="listbox"></ul>
      </label>
    </div>
    <label class="field">
      <span class="label">פורמט</span>
      <select id="export-format" class="input">
        <option value="csv">CSV (Excel)</option>
        <option value="json">JSON</option>
        <option value="text">טקסט — שורה לכל רשומה</option>
      </select>
    </label>
    <label id="export-location-field" class="field export-location-field">
      <span class="label">מיקום (הלמ״ס)</span>
      <label class="export-checkbox">
        <input type="checkbox" id="export-include-location" />
        הוספת lat/lon משוער ליישוב (CSV ו־JSON)
      </label>
    </label>
    <p id="export-status" class="hint" role="status"></p>
    <label class="field">
      <span class="label">תצוגה מקדימה</span>
      <textarea id="export-preview" class="export-preview" rows="12" readonly dir="ltr"></textarea>
    </label>
    <div class="action-bar">
      <button type="button" class="btn" id="export-copy">העתק הכל</button>
      <button type="button" class="btn btn--primary" id="export-download">הורדת קובץ</button>
    </div>
  </section>
</article>
${renderSiteFooter()}`;

const exportApi = mountExportPanel(app.querySelector(".export-panel")!, {
  cities,
  manifest,
  onGeoFilterChange: syncExportUrl,
});

setPageSeo({
  title: EXPORT_PAGE_TITLE,
  description: EXPORT_PAGE_DESCRIPTION,
  canonicalPath: "/export.html",
});

const faqHowTo = `${exportSummary.quote} ניתן לסנן לפי מחוז ומועצה אזורית לפני ההורדה.`;

injectJsonLd([
  {
    "@type": "WebPage",
    name: EXPORT_PAGE_H1,
    description: EXPORT_PAGE_DESCRIPTION,
    url: absoluteUrl("/export.html"),
    inLanguage: "he",
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_ORIGIN },
    dateModified: manifest.built.generatedAt,
  },
  {
    "@type": "Dataset",
    name: "Israeli cities and streets (IL Address export)",
    description: plainTextForJsonLd(exportSummary.quote),
    inLanguage: ["he", "en"],
    license: "https://creativecommons.org/licenses/by/4.0/",
    isBasedOn: "https://data.gov.il",
    temporalCoverage: manifest.built.generatedAtDate,
    distribution: [
      {
        "@type": "DataDownload",
        encodingFormat: "application/json",
        contentUrl: PUBLISHED_CITIES_JSON_URL,
      },
      {
        "@type": "DataDownload",
        encodingFormat: "text/csv",
        contentUrl: absoluteUrl("/export.html"),
      },
    ],
  },
  {
    "@type": "FAQPage",
    mainEntity: [
      pageSummaryFaqEntity("איך מורידים רשימת יישובים ורחובות בישראל?", faqHowTo),
      pageSummaryFaqEntity(
        "באילו פורמטים אפשר לייצא?",
        "CSV ל-Excel או JSON עם קודי מחוז וישוב; אופציונלי lat/lon משוער מהלמ״ס. או קובץ טקסט — שורה לכל רשומה. ב-JSON של יישובים ורחובות — מבנה מקונן לפי קוד יישוב.",
      ),
      pageSummaryFaqEntity(
        "אפשר לייצא רק מחוז או מועצה אזורית?",
        "כן — בחרו מחוז, מועצה אזורית, או שניהם יחד, ואז «יישובים» או «יישובים + רחובות».",
      ),
      pageSummaryFaqEntity(
        "How do I download Israeli cities and streets as CSV or JSON?",
        "Choose scope and format on this page, then download. Default settings export all cities as JSON or CSV. A stable cities-only JSON URL is in the GitHub README (@il-address/data).",
      ),
    ],
  },
]);

const deepCode = Number(urlParams.get("city"));
if (!Number.isNaN(deepCode) && deepCode > 0) {
  const city = cities.find((c) => c.code === deepCode);
  if (city) exportApi.openCityStreets(city);
}

initAnalytics();