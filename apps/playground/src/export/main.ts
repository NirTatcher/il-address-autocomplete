import { getCities, getDataManifest } from "@il-address/core";
import { initAnalytics } from "../shared/analytics";
import { renderBreadcrumb } from "../shared/breadcrumb";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { injectJsonLd, setPageSeo, SITE_NAME, SITE_ORIGIN } from "../shared/page-seo";
import { absoluteUrl, DATA_OVERVIEW_PATH } from "../shared/site-meta";
import { mountExportPanel } from "../data/data-tools";
import {
  buildExportPageSummary,
  pageSummaryFaqEntity,
  renderPageSectionSummary,
} from "../shared/page-section-summary";
import "../styles.css";

initAnalytics();

const manifest = getDataManifest();
const cities = getCities();
const regionCityCounts = new Map<string, number>();
for (const city of cities) {
  regionCityCounts.set(city.regionName, (regionCityCounts.get(city.regionName) ?? 0) + 1);
}
const exportRegionOptions = [...regionCityCounts.entries()]
  .sort((a, b) => a[0].localeCompare(b[0], "he"))
  .map(
    ([name, count]) =>
      `<option value="${name}">${name} (${count.toLocaleString("he-IL")} יישובים)</option>`,
  )
  .join("\n");

const exportSummary = buildExportPageSummary(cities.length, manifest);
const exportSummaryHtml = renderPageSectionSummary(exportSummary);

const app = document.querySelector<HTMLElement>("#app")!;
app.innerHTML = `${renderDemoNav("export")}
<article class="page-stack">
  ${renderBreadcrumb([
    { href: DATA_OVERVIEW_PATH, label: "מאגר" },
    { label: "ייצוא" },
  ])}
  <section class="card export-panel">
    <h1>ייצוא נתונים</h1>
    <p class="section-lead">הורדת רשימת יישובים ורחובות בישראל מהמאגר המסונכרן — לפי האפשרויות למטה.</p>
    ${exportSummaryHtml}
    <div class="help-box">
      <h2 class="help-box__title">איזה קובץ להוריד?</h2>
      <ul class="help-box__list">
        <li><strong>רשימת יישובים בישראל</strong> — שם, קוד ישוב ומחוז. קובץ קל ל-Excel ורשימות.</li>
        <li><strong>יישובים ורחובות</strong> — שורה לכל רחוב (כל הארץ או מחוז אחד). מתאים ל-BI ולמיפוי.</li>
        <li><strong>רחובות בישוב אחד</strong> — כמו בעמוד היישוב, כולל כינויים.</li>
      </ul>
      <p class="hint">CSV ו־JSON כוללים <strong>קוד מחוז</strong>. פורמט טקסט — שורות פשוטות ללא כותרות עמודות מלאות.</p>
    </div>
    <fieldset class="export-fieldset">
      <legend>בחרו סוג ייצוא</legend>
      <label class="export-radio"><input type="radio" name="export-scope" value="cities" checked /> כל הישובים</label>
      <label class="export-radio"><input type="radio" name="export-scope" value="cities-with-streets" /> ישובים + רחובות (כ־${manifest.built.uniqueStreetCount.toLocaleString("he-IL")} רחובות)</label>
      <label class="export-radio"><input type="radio" name="export-scope" value="city-streets" /> רחובות בישוב אחד בלבד</label>
    </fieldset>
    <label class="field">
      <span class="label">מחוז</span>
      <select id="export-region" class="input">
        <option value="">כל הארץ</option>
        ${exportRegionOptions}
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
});

setPageSeo({
  title: `ייצוא נתונים — ${SITE_NAME}`,
  description: exportSummary.quote,
  canonicalPath: "/export.html",
});

injectJsonLd([
  {
    "@type": "WebPage",
    name: "ייצוא מהמאגר",
    description: exportSummary.quote,
    url: absoluteUrl("/export.html"),
    inLanguage: "he",
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_ORIGIN },
  },
  {
    "@type": "FAQPage",
    mainEntity: [
      pageSummaryFaqEntity("איך מורידים רשימת יישובים ורחובות בישראל?", exportSummary.quote),
      pageSummaryFaqEntity(
        "באילו פורמטים אפשר לייצא?",
        "CSV ל-Excel, JSON עם קודי מחוז וישוב, או קובץ טקסט — שורה לכל רשומה.",
      ),
    ],
  },
]);

const deepCode = Number(new URLSearchParams(location.search).get("city"));
if (!Number.isNaN(deepCode) && deepCode > 0) {
  const city = cities.find((c) => c.code === deepCode);
  if (city) exportApi.openCityStreets(city);
}