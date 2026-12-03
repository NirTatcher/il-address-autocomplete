import changelogRaw from "@il-address/site-data/CHANGELOG.md?raw";
import { getCities, getDataManifest } from "@il-address/core";
import { parseChangelog, renderChangelogBody } from "../shared/changelog";
import { formatBuildDate } from "../shared/dates";
import { initAnalytics, trackChangelogCopy } from "../shared/analytics";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { copyToClipboard } from "../shared/export";
import { GITHUB_URL, NPM_PACKAGES } from "../shared/links";
import { absoluteUrl, SITE_NAME, SITE_ORIGIN } from "../shared/site-meta";
import {
  analyzeChangelogEntry,
  renderSyncStatsHtml,
} from "../shared/changelog-stats";
import { changelogStreetsOptionsForDate } from "../shared/sync-delta";
import "../styles.css";

initAnalytics();

const manifest = getDataManifest();
const cities = getCities();
const entries = parseChangelog(changelogRaw);
const latest = entries[0];
const older = entries.slice(1);

const app = document.querySelector("#app")!;

function entryArticle(entry: (typeof entries)[number], highlight: boolean): string {
  const id = `sync-${entry.date.replaceAll("/", "-")}`;
  const stats = analyzeChangelogEntry(entry.body, cities);
  const statsHtml = stats ? renderSyncStatsHtml(stats) : "";
  return `<article class="changelog-entry${highlight ? " changelog-entry--latest" : ""}" id="${id}">
    <header class="changelog-entry__head">
      <h2>${entry.date}</h2>
      ${highlight ? '<span class="badge">הכי חדש</span>' : ""}
      <button type="button" class="btn btn--small btn-copy-entry" data-date="${entry.date}">העתק טקסט</button>
    </header>
    ${statsHtml}
    <div class="changelog-body">${renderChangelogBody(entry.body, changelogStreetsOptionsForDate(entry.date))}</div>
  </article>`;
}

const historyBlock =
  older.length > 0
    ? `<section class="changelog-history" aria-labelledby="history-heading">
    <h2 id="history-heading" class="section-title">היסטוריה</h2>
    ${older.map((e) => entryArticle(e, false)).join("")}
  </section>`
    : "";

app.innerHTML = `
  ${renderDemoNav("changes")}

  <header class="hero">
    <p class="eyebrow">יומן סנכרון</p>
    <h1>שינויים אחרונים</h1>
    <p class="subtitle">
      רשומות אוטומטיות מכל סנכרון שבו <strong>תוכן</strong> הערים/רחובות השתנה (לא עדכוני מטא־דאטה בלבד).
    </p>
    <p class="demo-links">
      <a href="${GITHUB_URL}" target="_blank" rel="noreferrer">GitHub</a>
      <span class="demo-links__sep" aria-hidden="true">·</span>
      <a href="${NPM_PACKAGES.core}" target="_blank" rel="noreferrer">npm</a>
    </p>
  </header>

  <section class="card card--stats" aria-labelledby="snapshot-heading">
    <h2 id="snapshot-heading">תמונת מצב נוכחית</h2>
    <p>נכון ל־<strong>${manifest.built.generatedAtDate}</strong> — ${manifest.built.cityCount.toLocaleString("he-IL")} ערים, ${manifest.built.uniqueStreetCount.toLocaleString("he-IL")} רחובות ייחודיים.</p>
    <p class="meta__built">נבנה: ${formatBuildDate(manifest.built.generatedAt)}</p>
  </section>

  ${
    latest
      ? `<section class="card card--highlight" aria-labelledby="latest-sync-heading">
    <h2 id="latest-sync-heading">סנכרון אחרון</h2>
    ${entryArticle(latest, true)}
  </section>`
      : `<section class="card"><p>אין עדיין רשומות ביומן — ייווצרו אחרי הסנכרון הבא עם שינוי תוכן.</p></section>`
  }

  ${historyBlock}

  ${renderSiteFooter()}
`;

const changelogJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      name: "שינויים אחרונים במאגר מחוזות, ערים ורחובות",
      url: absoluteUrl("/changes.html"),
      inLanguage: "he",
      dateModified: manifest.built.generatedAt,
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_ORIGIN },
      description:
        "יומן סנכרון אוטומטי לשינויי תוכן בערים ורחובות מול data.gov.il עבור @il-address/data.",
    },
    {
      "@type": "ItemList",
      name: "יומן סנכרון @il-address/data",
      itemListOrder: "https://schema.org/ItemListOrderDescending",
      numberOfItems: entries.length,
      itemListElement: entries.map((entry, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: entry.date,
        url: `${absoluteUrl("/changes.html")}#sync-${entry.date.replaceAll("/", "-")}`,
      })),
    },
  ],
};

const ldScript = document.createElement("script");
ldScript.type = "application/ld+json";
ldScript.textContent = JSON.stringify(changelogJsonLd);
document.head.append(ldScript);

for (const button of app.querySelectorAll<HTMLButtonElement>(".btn-copy-entry")) {
  button.addEventListener("click", async () => {
    const date = button.dataset.date;
    const entry = entries.find((e) => e.date === date);
    if (!entry) return;
    const text = `## ${entry.date}\n\n${entry.body}`;
    const ok = await copyToClipboard(text);
    if (ok) {
      trackChangelogCopy(entry.date);
      const prev = button.textContent;
      button.textContent = "הועתק!";
      window.setTimeout(() => {
        button.textContent = prev;
      }, 1600);
    }
  });
}