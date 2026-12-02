import changelogRaw from "@il-address/data/CHANGELOG.md?raw";
import { getCities, getDataManifest, type City } from "@il-address/core";
import {
  analyzeChangelogEntry,
  renderSyncStatsHtml,
} from "../shared/changelog-stats";
import { parseChangelog, renderChangelogBody } from "../shared/changelog";
import { formatBuildDate, formatGovDate } from "../shared/dates";
import { initAnalytics, trackDataTab } from "../shared/analytics";
import { renderDemoNav } from "../shared/demo-nav";
import { GITHUB_URL, NPM_PACKAGES } from "../shared/links";
import { absoluteUrl, SITE_NAME, SITE_ORIGIN } from "../shared/site-meta";
import { mountBrowsePanel, mountDataTabs, mountExportPanel, type DataPanel } from "./data-tools";
import { ckanSearchUrl, CKAN_CATALOG } from "../shared/sources";
import { buildTopCitiesByStreets } from "../shared/top-cities";
import { computeDatasetInsights, formatNumber } from "../shared/dataset-insights";
import {
  buildGeoAnswers,
  renderGeoAnswersHtml,
  renderTopStreetNamesTable,
} from "../shared/geo-answers";
import "../styles.css";

initAnalytics();

function renderSourcesTable(manifest: ReturnType<typeof getDataManifest>): string {
  const rows = [
    {
      label: "ישובים (ערים)",
      meta: manifest.sources.cities,
    },
    {
      label: "רחובות (כולל שמות נרדפים)",
      meta: manifest.sources.streets,
    },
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

function renderTopCitiesTable(rows: ReturnType<typeof buildTopCitiesByStreets>): string {
  return rows
    .map(
      (row) => `<tr data-city-code="${row.city.code}">
        <td><strong>${row.city.nameHe}</strong><span class="data-table__meta" dir="ltr">קוד ${row.city.code}</span></td>
        <td>${row.city.regionName} <span class="data-table__meta" dir="ltr">קוד ${row.city.regionCode}</span></td>
        <td>${row.streetCount.toLocaleString("he-IL")}</td>
        <td class="data-table__actions">
          <button type="button" class="btn btn--small btn-explore-city" data-city="${row.city.code}">עיון</button>
        </td>
      </tr>`,
    )
    .join("\n");
}

function renderRegionTable(insights: ReturnType<typeof computeDatasetInsights>): string {
  return insights.regionsByStreets
    .map(
      (row) => `<tr>
        <td>${row.regionName}</td>
        <td dir="ltr">${row.regionCode}</td>
        <td>${formatNumber(row.cityCount)}</td>
        <td>${formatNumber(row.streetCount)}</td>
      </tr>`,
    )
    .join("\n");
}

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
const topCities = buildTopCitiesByStreets(cities, manifest, 25);
const insights = computeDatasetInsights(cities, manifest);
const geoAnswers = buildGeoAnswers(insights);
const changelogEntries = parseChangelog(changelogRaw);
const latest = changelogEntries[0];

const app = document.querySelector<HTMLElement>("#app")!;
app.innerHTML = `
  ${renderDemoNav("data")}

  <header class="hero">
    <p class="eyebrow">@il-address/data</p>
    <h1>נתוני כתובות בישראל</h1>
    <p class="subtitle">
      סיכום הנתונים המסונכרנים מ־<a href="${CKAN_CATALOG}" target="_blank" rel="noreferrer">data.gov.il</a>
      (רשות האוכלוסין וההגירה) — עבור מפתחים ולבדיקת עדכונים רשמיים לכתובות בישראל.
    </p>
    <p class="demo-links">
      <a href="${GITHUB_URL}" target="_blank" rel="noreferrer">GitHub</a>
      <span class="demo-links__sep" aria-hidden="true">·</span>
      <a href="${NPM_PACKAGES.core}" target="_blank" rel="noreferrer">npm</a>
    </p>
  </header>

  <nav class="data-tabs" role="tablist" aria-label="חלקי עמוד הנתונים">
    <button type="button" class="data-tabs__tab data-tabs__tab--active" role="tab" data-data-tab="overview" aria-selected="true">סקירה</button>
    <button type="button" class="data-tabs__tab" role="tab" data-data-tab="browse" aria-selected="false">עיון ברשימות</button>
    <button type="button" class="data-tabs__tab" role="tab" data-data-tab="export" aria-selected="false">ייצוא</button>
  </nav>

  <div id="panel-overview" class="data-panel" data-data-panel="overview">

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
    <p class="insight-lead">ממוצע ${formatNumber(insights.avgStreetsPerCityWithFiles)} רחובות ליישוב שיש לו רחובות · ${formatNumber(insights.citiesWithoutStreets)} יישובים בלי רחובות בנתון הנוכחי.</p>
  </section>

  <section class="card" aria-labelledby="regions-heading">
    <h2 id="regions-heading">מחוזות (קוד וסיכום רחובות)</h2>
    <p class="section-lead">לכל ישוב בנתונים יש <strong>קוד מחוז</strong> ושם מחוז כפי שמופיעים ב־data.gov.il — שימושיים בייצוא ובסינון בעמוד הייצוא.</p>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>מחוז</th>
            <th>קוד מחוז</th>
            <th>יישובים עם רחובות</th>
            <th>סה״כ רחובות</th>
          </tr>
        </thead>
        <tbody>${renderRegionTable(insights)}</tbody>
      </table>
    </div>
  </section>

  <section class="card card--geo" aria-labelledby="geo-heading">
    <h2 id="geo-heading">מספרים שכדאי לדעת</h2>
    <p class="section-lead">תשובות תמציתיות על סמך הסנכרון האחרון — לעיון מפתחים, לקוחות ממשל ומנועי חיפוש.</p>
    <div class="geo-answers">${renderGeoAnswersHtml(geoAnswers)}</div>
    ${renderTopStreetNamesTable(insights.topStreetNamesByLocality)}
  </section>

  ${
    latest
      ? `<section class="card card--highlight" aria-labelledby="latest-heading">
    <h2 id="latest-heading">עדכון אחרון <span class="badge">${latest.date}</span></h2>
    ${(() => {
      const stats = analyzeChangelogEntry(latest.body, cities);
      return stats ? renderSyncStatsHtml(stats) : "";
    })()}
    <div class="changelog-body">${renderChangelogBody(latest.body)}</div>
    <p><a href="/changes.html">כל יומן השינויים ←</a></p>
  </section>`
      : ""
  }

  <section class="card card--cta" aria-labelledby="tools-cta">
    <h2 id="tools-cta">כלים לשימוש יומיומי</h2>
    <p class="section-lead">עיון ברשימות לפי ישוב (כולל סינון בכינויים), וייצוא ל־Excel או JSON — בלי צורך ב־npm.</p>
    <div class="btn-row">
      <button type="button" class="btn" data-goto-panel="browse">עיון ברחובות בישוב</button>
      <button type="button" class="btn" data-goto-panel="export">מסך ייצוא</button>
    </div>
  </section>

  <section class="card" aria-labelledby="sources-heading">
    <h2 id="sources-heading">מקורות רשמיים</h2>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>מאגר</th>
            <th>מזהה משאב</th>
            <th>רשומות ב־CKAN</th>
            <th>עודכן ב־gov.il</th>
            <th></th>
          </tr>
        </thead>
        <tbody>${renderSourcesTable(manifest)}</tbody>
      </table>
    </div>
  </section>

  <section class="card" aria-labelledby="top-cities-heading">
    <h2 id="top-cities-heading">ישובים עם הכי הרבה רחובות (25 ראשונים)</h2>
    <div class="table-wrap">
      <table class="data-table data-table--cities">
        <thead>
          <tr>
            <th>יישוב</th>
            <th>מחוז</th>
            <th>רחובות</th>
            <th></th>
          </tr>
        </thead>
        <tbody>${renderTopCitiesTable(topCities)}</tbody>
      </table>
    </div>
  </section>

  <section class="card faq" aria-labelledby="faq-heading">
    <h2 id="faq-heading">שאלות נפוצות</h2>
    <dl>
      <dt>למה מספר הערים שונה ממספר קבצי הרחובות?</dt>
      <dd>חלק מהיישובים מופיעים ברשימת הערים בלי רחובות בנתון הממשלתי; לפעמים יש קוד רחובות בלי רשומת עיר תואמת (יתומים). פרטים ב־README של החבילה.</dd>
      <dt>באיזו תדירות מתעדכן המאגר?</dt>
      <dd>סנכרון אוטומטי פעמיים בשבוע מ־GitHub Actions; פריסה ל־npm ולדמו ידנית אחרי מיזוג.</dd>
      <dt>איך מצטטים?</dt>
      <dd>נתונים מ־data.gov.il; שכבת העיבוד והסנכרון: חבילת <code>@il-address/data</code> ב־npm.</dd>
    </dl>
  </section>

  </div>

  <div id="panel-browse" class="data-panel hidden" data-data-panel="browse">
    <section class="card">
      <h2>עיון ברשימות</h2>
      <p class="section-lead">סננו לפי <strong>מחוז</strong>, בחרו ישוב (הקלדה או רשימה עד 30 יישובים), ואז סננו רחובות לפי שם.</p>
      <div class="quick-cities">
        <span class="quick-cities__label">ישובים מרכזיים:</span>
        <button type="button" class="btn btn--small" data-quick-city="5000">תל אביב–יפו</button>
        <button type="button" class="btn btn--small" data-quick-city="3000">ירושלים</button>
        <button type="button" class="btn btn--small" data-quick-city="4000">חיפה</button>
        <button type="button" class="btn btn--small" data-quick-city="9000">באר שבע</button>
        <button type="button" class="btn btn--small" data-quick-city="7900">פתח תקווה</button>
      </div>
      <label class="field">
        <span class="label">מחוז (לסינון ישובים)</span>
        <select id="browse-region" class="input">
          <option value="">כל הארץ</option>
          ${exportRegionOptions}
        </select>
      </label>
      <label class="field">
        <span class="label">עיר / ישוב</span>
        <input id="browse-city-input" class="input" autocomplete="off" />
        <ul id="browse-city-suggestions" class="suggestions hidden" role="listbox"></ul>
      </label>
      <div class="browse-toolbar hidden" id="browse-toolbar">
        <label class="field browse-toolbar__filter">
          <span class="label">סינון לפי שם או כינוי</span>
          <input id="browse-street-filter" class="input" placeholder="למשל: ז׳בוטינסקי, דיזינגוף…" autocomplete="off" />
        </label>
        <label class="field browse-toolbar__sort">
          <span class="label">מיון</span>
          <select id="browse-street-sort" class="input">
            <option value="name">א׳–ב׳ (שם בעברית)</option>
            <option value="code">קוד רחוב</option>
            <option value="aliases">מספר כינויים (גבוה → נמוך)</option>
          </select>
        </label>
        <button type="button" class="btn btn--small browse-toolbar__export" id="browse-export-streets" disabled>ייצוא ישוב</button>
      </div>
      <p id="browse-status" class="hint" role="status">בחרו ישוב כדי להציג רחובות.</p>
      <div id="browse-street-list" class="street-list street-list--browse"></div>
      <button type="button" class="btn btn--ghost hidden" id="browse-load-more">הצג עוד</button>
    </section>
  </div>

  <div id="panel-export" class="data-panel hidden" data-data-panel="export">
    <section class="card export-panel">
      <h2>ייצוא נתונים</h2>
      <p class="section-lead">
        <strong>CSV / JSON</strong> כוללים <strong>קוד מחוז</strong> (מ־gov.il). JSON של רחובות מקובץ לפי
        <strong>קוד ישוב</strong> → פרטי ישוב + מערך <code dir="ltr">streets</code>.
        <strong>טקסט</strong>: ישובים ברשימת פסיקים; ישוב+רחוב — «ישוב, רחוב» בכל שורה (ל־Excel מלא השתמשו ב־CSV).
        עדכון ${manifest.built.generatedAtDate}.
      </p>
      <fieldset class="export-fieldset">
        <legend>מה לייצא?</legend>
        <label class="export-radio"><input type="radio" name="export-scope" value="cities" checked /> כל הישובים</label>
        <label class="export-radio"><input type="radio" name="export-scope" value="cities-with-streets" /> ישובים ורחובות (כ־${manifest.built.uniqueStreetCount.toLocaleString("he-IL")} רחובות)</label>
        <label class="export-radio"><input type="radio" name="export-scope" value="city-streets" /> רחובות בישוב אחד</label>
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
      <div class="btn-row">
        <button type="button" class="btn" id="export-copy">העתק הכל</button>
        <button type="button" class="btn btn--primary" id="export-download">הורדה</button>
      </div>
    </section>
  </div>
`;

const onNavigate = (panel: DataPanel) => {
  app.querySelectorAll<HTMLButtonElement>("[data-data-tab]").forEach((tab) => {
    if (tab.dataset.dataTab === panel) tab.click();
  });
};

let openCityStreetsExport: (city: City) => void = () => {};

const toolCtx = {
  cities,
  manifest,
  onNavigate,
  onExportStreets: (city: City) => openCityStreetsExport(city),
};

mountDataTabs(app);
const exportApi = mountExportPanel(app.querySelector("#panel-export")!, toolCtx);
openCityStreetsExport = exportApi.openCityStreets;
const browse = mountBrowsePanel(app.querySelector("#panel-browse")!, toolCtx);

app.querySelectorAll<HTMLButtonElement>("[data-goto-panel]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const panel = btn.dataset.gotoPanel as DataPanel;
    toolCtx.onNavigate(panel);
    trackDataTab(panel);
  });
});

app.querySelectorAll<HTMLButtonElement>(".btn-explore-city").forEach((btn) => {
  btn.addEventListener("click", () => {
    const code = Number(btn.dataset.city);
    const city = cities.find((c) => c.code === code);
    if (city) browse.openCity(city);
  });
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
      name: "נתוני כתובות בישראל",
      url: absoluteUrl("/data.html"),
      inLanguage: "he",
      isPartOf: { "@type": "WebSite", url: SITE_ORIGIN },
      dateModified: manifest.built.generatedAt,
    },
    {
      "@type": "Dataset",
      name: "Israeli cities and streets (data.gov.il snapshot)",
      description:
        "Official Population and Immigration Authority locality and street names, normalized for @il-address/data.",
      url: absoluteUrl("/data.html"),
      keywords: ["Israel", "addresses", "streets", "cities", "Hebrew", "data.gov.il"],
      inLanguage: ["he", "en"],
      license: "https://opensource.org/licenses/MIT",
      temporalCoverage: `..${manifest.built.generatedAtDate}`,
      dateModified: manifest.built.generatedAt,
      creator: {
        "@type": "Organization",
        name: "il-address-autocomplete",
        url: GITHUB_URL,
      },
      distribution: [
        {
          "@type": "DataDownload",
          encodingFormat: "application/json",
          contentUrl: NPM_PACKAGES.data,
        },
        {
          "@type": "DataDownload",
          encodingFormat: "text/html",
          contentUrl: absoluteUrl("/data.html"),
        },
      ],
      variableMeasured: [
        { "@type": "PropertyValue", name: "cityCount", value: insights.cityCount },
        {
          "@type": "PropertyValue",
          name: "uniqueStreetCount",
          value: insights.uniqueStreetCount,
        },
        {
          "@type": "PropertyValue",
          name: "districtCount",
          value: insights.districtCount,
        },
      ],
      isBasedOn: {
        "@type": "DataCatalog",
        name: "data.gov.il",
        url: CKAN_CATALOG,
      },
    },
    {
      "@type": "FAQPage",
      mainEntity: geoAnswers.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    },
  ],
};

const ldScript = document.createElement("script");
ldScript.type = "application/ld+json";
ldScript.textContent = JSON.stringify(jsonLd);
document.head.append(ldScript);