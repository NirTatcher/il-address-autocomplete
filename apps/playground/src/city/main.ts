import changelogRaw from "@il-address/site-data/CHANGELOG.md?raw";
import regionStats from "@il-address/site-data/region-stats.json";
import { getCities, getDataManifest, loadStreets, type Street } from "@il-address/core";
import { parseChangelog } from "../shared/changelog";
import { findLatestCityChangelogHit } from "../shared/changelog-city";
import { initAnalytics, trackCityStreetsFile } from "../shared/analytics";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { formatNumber } from "../shared/dataset-insights";
import { copyToClipboard, downloadText } from "../shared/export";
import { renderBreadcrumb } from "../shared/breadcrumb";
import { renderCityInsightChips } from "../shared/insight-chips";
import { mountTableListControls } from "../shared/paginated-table";
import { focusDataPageContent } from "../shared/page-focus";
import { injectJsonLd, setPageSeo, SITE_NAME, SITE_ORIGIN } from "../shared/page-seo";
import { streetPageUrl } from "../shared/data-urls";
import { newStreetCodesInCity, renderNewBadge } from "../shared/sync-delta";
import { absoluteUrl, DATA_OVERVIEW_PATH } from "../shared/site-meta";
import { displayHebrew, hebrewLabelHtml } from "../shared/hebrew-display";
import "../styles.css";

initAnalytics();

const code = Number(new URLSearchParams(location.search).get("code") ?? "0");
const cities = getCities();
const city = cities.find((c) => c.code === code);
const manifest = getDataManifest();

const app = document.querySelector<HTMLElement>("#app")!;

function computeStreetInsights(streets: Street[]) {
  let aliasTotal = 0;
  let streetsWithAliases = 0;
  let maxAlias: { nameHe: string; count: number } | null = null;
  for (const s of streets) {
    aliasTotal += s.aliases.length;
    if (s.aliases.length > 0) streetsWithAliases += 1;
    if (!maxAlias || s.aliases.length > maxAlias.count) {
      maxAlias = { nameHe: s.nameHe, count: s.aliases.length };
    }
  }
  return { aliasTotal, streetsWithAliases, maxAlias };
}

function regionStreetLeader(regionName: string) {
  const normalized = displayHebrew(regionName);
  const region = regionStats.regions.find((r) => displayHebrew(r.regionName) === normalized);
  return region?.topStreetNames[0] ?? null;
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

function renderStreetsTable(streets: Street[], newStreetCodes: Set<number>): string {
  const sorted = [...streets].sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"));
  const rows = sorted
    .map((s) => {
      const newMark = newStreetCodes.has(s.code) ? ` ${renderNewBadge()}` : "";
      const aliases =
        s.aliases.length > 0
          ? `${s.aliases
              .slice(0, 3)
              .map((a) => `<span class="chip chip--alias">${a}</span>`)
              .join(" ")}${s.aliases.length > 3 ? ` <span class="hint">+${s.aliases.length - 3}</span>` : ""}`
          : "—";
      return `<tr>
        <td class="data-table__hebrew"><a href="${streetPageUrl(s.nameHe)}" title="שם הרחוב בכל הארץ">${hebrewLabelHtml(s.nameHe)}</a>${newMark}</td>
        <td class="data-table__code-col" dir="ltr">${s.code}</td>
        <td>${aliases}</td>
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
  const regionLeader = regionStreetLeader(city.regionName);
  const changelogEntries = parseChangelog(changelogRaw);
  const latestChangelogDate = changelogEntries[0]?.date;
  const lastChangelogHit = findLatestCityChangelogHit(city.code, changelogEntries);

  const chips = renderCityInsightChips({
    streetCount,
    aliasTotal: streetInsights.aliasTotal,
    streetsWithAliases: streetInsights.streetsWithAliases,
    maxAliasStreet: streetInsights.maxAlias,
    regionName: city.regionName,
    regionStreetLeader: regionLeader,
    lastChangelogHit,
    latestChangelogDate,
  });

  const canonicalPath = `/city.html?code=${city.code}`;
  const description = `רשימת ${formatNumber(streetCount)} רחובות רשומים ב${city.nameHe} (קוד ${city.code}), מחוז ${city.regionName} — נתוני data.gov.il.`;

  app.innerHTML = `${renderDemoNav("catalog", { compact: true })}
  <article class="page-stack">
    ${renderBreadcrumb([
      { href: DATA_OVERVIEW_PATH, label: "מאגר" },
      { href: "/catalog.html", label: "יישובים" },
      { label: displayHebrew(city.nameHe) },
    ])}
    <section class="card">
      <h1>${hebrewLabelHtml(city.nameHe)}</h1>
      <p class="insight-lead">קוד ישוב ${city.code} · מחוז <a href="/regions.html?region=${encodeURIComponent(displayHebrew(city.regionName))}">${hebrewLabelHtml(city.regionName)}</a> (קוד ${city.regionCode})</p>
      ${chips}
      <div class="action-bar">
        ${streets.length > 0 ? `<button type="button" class="btn btn--primary" id="city-streets-download">הורד רשימת רחובות (CSV)</button>
        <button type="button" class="btn" id="city-streets-copy">העתק ללוח</button>` : ""}
        <a class="btn btn--ghost" href="/export.html?city=${city.code}">ייצוא במסך הייצוא</a>
      </div>
    </section>
  <section class="card" id="city-streets">
    <h2>רחובות ב${city.nameHe}</h2>
    ${streets.length > 0 ? renderStreetsTable(streets, newStreetCodesInCity(city.code)) : "<p>אין רחובות במאגר ליישוב זה.</p>"}
  </section>
  </article>
  ${renderSiteFooter()}`;

  setPageSeo({
    title: `רחובות ב${city.nameHe} — ${formatNumber(streetCount)} רחובות | ${SITE_NAME}`,
    description,
    canonicalPath,
  });

  injectJsonLd([
    {
      "@type": "WebPage",
      name: `רחובות ב${city.nameHe}`,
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
          name: `כמה רחובות יש ב${city.nameHe}?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: description,
          },
        },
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