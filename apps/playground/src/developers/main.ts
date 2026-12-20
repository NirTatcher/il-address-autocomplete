import { getDataManifest } from "@il-address/core";
import { initAnalytics } from "../shared/analytics";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { renderDataLayersComparisonHtml } from "../shared/locality-layers";
import { GITHUB_URL, NPM_PACKAGES, PUBLISHED_CITIES_JSON_URL } from "../shared/links";
import { DEVELOPERS_PATH, REACT_DEMO_PATH, SITE_NAME } from "../shared/site-meta";
import { setPageSeo, injectJsonLd, SITE_ORIGIN } from "../shared/page-seo";
import "../styles.css";

initAnalytics();

const manifest = getDataManifest();
const app = document.querySelector<HTMLElement>("#app")!;

const installSnippet = `npm install @il-address/core`;

const usageSnippet = `import { searchCities, searchStreets } from "@il-address/core";

const cities = searchCities("תל א", { limit: 5 });
const streets = await searchStreets(5000, "דיזנג", { limit: 8 });`;

app.innerHTML = `
  ${renderDemoNav("developers")}

  <header class="hero hero--compact developers-hero">
    <p class="eyebrow">@il-address/core</p>
    <h1>Autocomplete ליישוב ורחוב בישראל</h1>
    <p class="subtitle">
      ספריית headless ל־JavaScript — בלי שרת, בלי מפתח API. הנתונים נטענים מהחבילה בזמן build;
      רשימות רחובות נטענות lazy לפי סמל יישוב.
    </p>
  </header>

  <article class="page-stack">
    <section class="card" aria-labelledby="dev-install-heading">
      <h2 id="dev-install-heading">התקנה</h2>
      <pre class="code-block" dir="ltr"><code>${escapePre(installSnippet)}</code></pre>
      <p class="hint">
        React: <a href="${NPM_PACKAGES.react}" target="_blank" rel="noreferrer">@il-address/react</a>
        · נתונים: <a href="${NPM_PACKAGES.data}" target="_blank" rel="noreferrer">@il-address/data</a>
        · <a href="${PUBLISHED_CITIES_JSON_URL}" target="_blank" rel="noreferrer">רשימת יישובים (קישור קבוע)</a>
      </p>
    </section>

    <section class="card" aria-labelledby="dev-usage-heading">
      <h2 id="dev-usage-heading">שימוש בסיסי</h2>
      <pre class="code-block" dir="ltr"><code>${escapePre(usageSnippet)}</code></pre>
      <p class="hint">מסמך מלא ב־<a href="${GITHUB_URL}" target="_blank" rel="noreferrer">README ב-GitHub</a>.</p>
    </section>

    <section class="card developers-demos" aria-labelledby="dev-demos-heading">
      <h2 id="dev-demos-heading">דוגמאות חיות</h2>
      <p class="section-lead">מקלדת, עברית ואנגלית — כמו בפרויקט אמיתי.</p>
      <div class="developers-demos__grid">
        <a class="explore-hub__card" href="${REACT_DEMO_PATH}">
          <h3>דמו React</h3>
          <p>רכיב מוכן ואירועי בחירה.</p>
        </a>
        <a class="explore-hub__card explore-hub__card--muted" href="/vanilla.html">
          <h3>דמו Vanilla</h3>
          <p>חיווט ידני לשדות טופס.</p>
        </a>
      </div>
    </section>

    <section class="card" aria-labelledby="dev-sync-heading">
      <h2 id="dev-sync-heading">סנכרון וגרסה</h2>
      <p class="section-lead">
        המאגר במקור מתעדכן מול data.gov.il; גרסת החבילה ב-npm עוקבת אחרי ה-build.
        עדכון אחרון במניפסט: <strong>${manifest.built.generatedAtDate}</strong>.
      </p>
      <div class="btn-row">
        <a class="btn" href="/changes.html">יומן שינויים</a>
        <a class="btn btn--primary" href="${NPM_PACKAGES.core}" target="_blank" rel="noreferrer">החבילה ב-npm</a>
      </div>
    </section>

    ${renderDataLayersComparisonHtml(manifest)}

    <section class="card card--highlight" aria-labelledby="dev-explore-heading">
      <h2 id="dev-explore-heading">רוצים לראות את המספרים?</h2>
      <p class="section-lead">עיון לפי יישוב, מחוז ושם רחוב — כולל שכבות הלמ״ס שאינן בחבילה.</p>
      <div class="btn-row">
        <a class="btn btn--primary" href="/catalog.html">קטלוג יישובים</a>
        <a class="btn" href="/export.html">הורדת רשימות (CSV/JSON)</a>
        <a class="btn" href="/">סקירת מאגר</a>
      </div>
    </section>
  </article>

  ${renderSiteFooter()}
`;

setPageSeo({
  title: `למפתחים — ${SITE_NAME}`,
  description:
    "התקנת @il-address/core, דוגמאות searchCities ו-searchStreets, דמו React ו-Vanilla, וגבולות npm מול העשרת האתר.",
  canonicalPath: DEVELOPERS_PATH,
});

injectJsonLd({
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "למפתחים — IL Address",
  url: `${SITE_ORIGIN}${DEVELOPERS_PATH}`,
  inLanguage: "he",
  about: {
    "@type": "SoftwareApplication",
    name: "@il-address/core",
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
  },
});

function escapePre(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}