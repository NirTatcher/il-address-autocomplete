import { getCities, getDataManifest } from "@il-address/core";
import { initAnalytics, trackStreetJumpSearch, trackStreetLocalitiesCsv } from "../shared/analytics";
import { renderBreadcrumb } from "../shared/breadcrumb";
import { renderDemoNav } from "../shared/demo-nav";
import { focusDataPageContent } from "../shared/page-focus";
import { renderSiteFooter } from "../shared/site-footer";
import { formatNumber } from "../shared/dataset-insights";
import { cityPageUrl, regionPageUrl, streetPageUrl } from "../shared/data-urls";
import { displayHebrew, hebrewLabelHtml } from "../shared/hebrew-display";
import { mountTableListControls } from "../shared/paginated-table";
import { downloadText } from "../shared/export";
import { injectJsonLd, setPageSeo, SITE_NAME, SITE_ORIGIN } from "../shared/page-seo";
import {
  findStreetNameExact,
  loadStreetNameIndex,
  searchStreetNames,
  type StreetNameIndexEntry,
  type StreetNameIndexFile,
} from "../shared/street-name-index";
import { mountStreetNamePicker } from "../shared/street-name-picker";
import {
  buildTopStreetNamesJsonLd,
  mountStreetNameRankings,
  renderStreetRankingsSection,
} from "../shared/street-rankings";
import { absoluteUrl, DATA_OVERVIEW_PATH } from "../shared/site-meta";
import "../styles.css";

initAnalytics();

const params = new URLSearchParams(location.search);
const streetQuery = params.get("street")?.trim() ?? "";

const manifest = getDataManifest();
const cities = getCities();
const cityByCode = new Map(cities.map((c) => [c.code, c]));
const topNational = manifest.built.topStreetNamesByLocality ?? [];
const localitiesWithStreets = Object.keys(manifest.built.streetCountByCity).length;

const app = document.querySelector<HTMLElement>("#app")!;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

function localitiesCsv(entry: StreetNameIndexEntry): string {
  const header = "city_code,city_name,region_name";
  const lines = entry.cityCodes.map((code) => {
    const city = cityByCode.get(code);
    const name = city?.nameHe ?? String(code);
    const region = city?.regionName ?? "";
    const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
    return `${code},${esc(name)},${esc(region)}`;
  });
  return [header, ...lines].join("\n");
}

function nationalRank(index: StreetNameIndexFile | null, nameHe: string): number | null {
  if (index) {
    const idx = index.lookup[nameHe];
    if (idx !== undefined) return idx + 1;
  }
  const idx = topNational.findIndex((r) => r.nameHe === nameHe);
  return idx >= 0 ? idx + 1 : null;
}

function renderLandingShell(): string {
  return `${renderDemoNav("streets")}
  <article class="page-stack">
    ${renderBreadcrumb([
      { href: DATA_OVERVIEW_PATH, label: "מאגר" },
      { label: "שם רחוב" },
    ])}
    <section class="card card--streets-hub">
      <h1>שם רחוב</h1>
      <p class="section-lead">כמה יישובים משתמשים באותו שם רחוב רשמי? פירוט לפי מחוז ורשימת יישובים — ללא כפילויות בתוך אותו ישוב.</p>
      <form class="street-jump" id="street-search-form">
        <p class="street-jump__title">חיפוש שם במאגר</p>
        <div class="street-jump__row">
          <div class="street-jump__combo">
            <input
              type="search"
              name="street"
              id="street-search-input"
              class="input input--search input--rtl street-jump__input"
              placeholder="הקלידו שם רחוב — רק שמות מהמאגר"
              autocomplete="off"
              aria-label="שם רחוב"
            />
            <ul id="street-search-suggestions" class="suggestions hidden" role="listbox" aria-label="הצעות שמות רחוב"></ul>
          </div>
          <button type="submit" class="btn btn--primary street-jump__submit" id="street-search-submit">לעמוד השם</button>
        </div>
        <p class="hint street-jump__hint hidden" id="street-jump-hint" role="status"></p>
      </form>
    </section>
    <div class="street-rankings-placeholder card" id="street-rankings-loading" role="status">
      <p class="street-rankings-placeholder__text">טוען דירוג שמות רחוב…</p>
    </div>
  </article>
  ${renderSiteFooter()}`;
}

function mountLanding(index: StreetNameIndexFile): void {
  const stack = app.querySelector<HTMLElement>(".page-stack");
  const loading = app.querySelector<HTMLElement>("#street-rankings-loading");
  loading?.remove();
  if (!stack) return;

  stack.insertAdjacentHTML("beforeend", renderStreetRankingsSection(index));
  mountStreetNameRankings(stack, index);
  wireLanding(index);
}

function renderLocalityRows(entry: StreetNameIndexEntry): string {
  return [...entry.cityCodes]
    .map((code) => cityByCode.get(code))
    .filter((city): city is NonNullable<typeof city> => Boolean(city))
    .sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"))
    .map((city) => {
      const region = displayHebrew(city.regionName);
      return `<tr>
        <td class="data-table__hebrew"><a href="${cityPageUrl(city.code)}">${hebrewLabelHtml(city.nameHe)}</a></td>
        <td class="data-table__code-col" dir="ltr">${city.code}</td>
        <td class="data-table__hebrew"><a href="${regionPageUrl(region)}">${hebrewLabelHtml(city.regionName)}</a></td>
      </tr>`;
    })
    .join("\n");
}

function renderStreetDetail(entry: StreetNameIndexEntry, index: StreetNameIndexFile): string {
  const nameSafe = escapeHtml(entry.nameHe);
  const rank = nationalRank(index, entry.nameHe);
  const sharePct = localitiesWithStreets
    ? ((entry.localityCount / localitiesWithStreets) * 100).toFixed(1)
    : "0";

  const sortedRegions = [...entry.regions].sort((a, b) => b[1] - a[1]);
  const topRegion = sortedRegions[0];
  const regionRows = sortedRegions
    .map(([name, count]) => {
      const pct = entry.localityCount ? Math.round((count / entry.localityCount) * 100) : 0;
      const region = displayHebrew(name);
      return `<tr>
        <td><a href="${regionPageUrl(region)}">${hebrewLabelHtml(name)}</a></td>
        <td>${formatNumber(count)}</td>
        <td>${pct}%</td>
      </tr>`;
    })
    .join("\n");

  const leader = topNational[0];
  const vsLeader =
    leader && leader.nameHe !== entry.nameHe
      ? `המוביל בארץ «${leader.nameHe}» ב־${formatNumber(leader.localityCount)} יישובים.`
      : entry.nameHe === leader?.nameHe
        ? "זהו השם הנפוץ ביותר במאגר (לפי מספר יישובים)."
        : "";

  return `${renderDemoNav("streets", { compact: true })}
  <article class="page-stack">
    ${renderBreadcrumb([
      { href: DATA_OVERVIEW_PATH, label: "מאגר" },
      { href: "/street.html", label: "שמות רחוב" },
      { label: entry.nameHe },
    ])}
    <section class="card">
      <h1>רחוב «${nameSafe}»</h1>
      <p class="insight-lead">שם רשמי שמופיע ב־<strong>${formatNumber(entry.localityCount)}</strong> יישובים (פעם אחת לכל יישוב במניין) — כ־${sharePct}% מכל הישובים שיש להם רחובות במאגר.</p>
      <ul class="insight-chips" role="list">
        ${
          rank
            ? `<li><span class="insight-chips__label">דירוג ארצי</span> <span class="insight-chips__meta">#${rank}</span></li>`
            : ""
        }
        <li><span class="insight-chips__label">יישובים עם השם</span> <a class="insight-chips__meta insight-chips__jump" href="#street-localities">${formatNumber(entry.localityCount)}</a></li>
        <li><span class="insight-chips__label">מחוזות עם השם</span> <span class="insight-chips__meta">${formatNumber(sortedRegions.length)}</span></li>
        ${
          topRegion
            ? `<li><span class="insight-chips__label">הכי נפוץ במחוז</span> <a href="${regionPageUrl(displayHebrew(topRegion[0]))}">${hebrewLabelHtml(topRegion[0])}</a> <span class="insight-chips__meta">(${formatNumber(topRegion[1])} יישובים)</span></li>`
            : ""
        }
      </ul>
      ${vsLeader ? `<p class="hint street-context">${vsLeader}</p>` : ""}
    </section>

    <section class="card">
      <h2>התפלגות לפי מחוז</h2>
      <p class="section-lead">כמה <em>יישובים</em> במחוז (לא מספר רחובות באותו יישוב) נושאים את השם «${nameSafe}», ואחוז מתוך סך היישובים עם השם בארץ.</p>
      <div class="table-wrap table-wrap--compact">
        <table class="data-table">
          <thead><tr><th>מחוז</th><th>יישובים</th><th>מסך השם בארץ</th></tr></thead>
          <tbody>${regionRows}</tbody>
        </table>
      </div>
    </section>

    <section class="card" id="street-localities">
      <h2 class="street-localities__title">יישובים עם רחוב בשם ${hebrewLabelHtml(entry.nameHe)}</h2>
      <p class="section-lead">כל היישובים במאגר שבהם רשום שם רחוב זה (פעם אחת ליישוב במניין; פירוט מלא בעמוד היישוב).</p>
      <div class="table-toolbar">
        <label class="field field--grow street-localities__search">
          <span class="label">חיפוש בטבלה</span>
          <input type="search" id="street-localities-search" class="input input--search input--rtl" placeholder="שם יישוב, קוד או מחוז…" autocomplete="off" />
        </label>
      </div>
      <div class="table-wrap table-wrap--compact">
        <table class="data-table data-table--localities" id="street-localities-table">
          <thead><tr><th scope="col">יישוב</th><th scope="col" class="data-table__code-col">קוד</th><th scope="col">מחוז</th></tr></thead>
          <tbody>${renderLocalityRows(entry)}</tbody>
        </table>
      </div>
      <p class="hint" id="street-localities-status"></p>
      <div class="btn-row catalog-pager">
        <button type="button" class="btn" id="street-localities-prev">הקודם</button>
        <button type="button" class="btn" id="street-localities-next">הבא</button>
      </div>
    </section>

    <section class="card card--export-aside">
      <h2>ייצוא רשימת יישובים</h2>
      <p class="section-lead">הורדת CSV (קוד ישוב, שם, מחוז) לכל ${formatNumber(entry.localityCount)} היישובים מהטבלה למעלה.</p>
      <div class="action-bar action-bar--single">
        <button type="button" class="btn btn--primary" id="street-cities-download">הורד CSV — ${formatNumber(entry.localityCount)} יישובים</button>
      </div>
      <p class="hint"><a href="/street.html">חיפוש שם רחוב אחר</a></p>
    </section>
  </article>
  ${renderSiteFooter()}`;
}

function wireLanding(index: StreetNameIndexFile): void {
  const input = app.querySelector<HTMLInputElement>("#street-search-input");
  const list = app.querySelector<HTMLUListElement>("#street-search-suggestions");
  const hint = app.querySelector<HTMLElement>("#street-jump-hint");
  const form = app.querySelector<HTMLFormElement>("#street-search-form");
  if (!input || !list || !form) return;

  const picker = mountStreetNamePicker({
    input,
    list,
    index,
    onSelect: (entry) => {
      if (hint) {
        hint.classList.add("hidden");
        hint.textContent = "";
      }
      if (entry) {
        trackStreetJumpSearch();
        location.href = streetPageUrl(entry.nameHe);
      }
    },
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;

    const picked = picker.getSelected();
    const entry = picked ?? findStreetNameExact(index, q);
    if (entry) {
      trackStreetJumpSearch();
      location.href = streetPageUrl(entry.nameHe);
      return;
    }

    picker.refreshSuggestions();
    if (hint) {
      hint.textContent =
        "לא נמצא שם רשום במאגר. בחרו שורה מהרשימה (עם מספר היישובים) או התאימו את החיפוש.";
      hint.classList.remove("hidden");
    }
    input.focus();
  });
}

function wireDetail(entry: StreetNameIndexEntry): void {
  const csv = localitiesCsv(entry);
  app.querySelector<HTMLButtonElement>("#street-cities-download")?.addEventListener("click", () => {
    trackStreetLocalitiesCsv(entry.nameHe);
    downloadText(`street-${entry.nameHe}-localities.csv`, csv, "text/csv;charset=utf-8");
  });

  const table = app.querySelector<HTMLTableElement>("#street-localities-table");
  const prev = app.querySelector<HTMLButtonElement>("#street-localities-prev");
  const next = app.querySelector<HTMLButtonElement>("#street-localities-next");
  const status = app.querySelector<HTMLElement>("#street-localities-status");
  const search = app.querySelector<HTMLInputElement>("#street-localities-search");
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
}

function landingJsonLd(index: StreetNameIndexFile): object[] {
  const top = index.entries.slice(0, 10);
  const leader = top[0];
  const description = leader
    ? `דירוג שמות רחוב בארץ — «${leader.nameHe}» מוביל ב־${formatNumber(leader.localityCount)} יישובים. טבלה עם חיפוש ועמודי פירוט לכל שם.`
  : "דירוג שמות רחוב בארץ לפי מספר יישובים, עם חיפוש ופירוט לפי מחוז.";

  return [
    {
      "@type": "WebPage",
      name: "שמות רחוב בישראל",
      description,
      url: absoluteUrl("/street.html"),
      inLanguage: "he",
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_ORIGIN },
      dateModified: index.generatedAt,
    },
    buildTopStreetNamesJsonLd(index.entries, 10),
    ...(leader
      ? [
          {
            "@type": "FAQPage",
            mainEntity: [
              {
                "@type": "Question",
                name: "מהו שם הרחוב הנפוץ ביותר בישראל במאגר?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text: `«${leader.nameHe}» מופיע ב־${formatNumber(leader.localityCount)} יישובים (שם רשמי ייחודי, ללא כפילויות באותו יישוב).`,
                },
              },
              {
                "@type": "Question",
                name: "מהו שם הרחוב בעשייה המובילה?",
                acceptedAnswer: {
                  "@type": "Answer",
                  text:
                    top[9] != null
                      ? `במקום ה־10: «${top[9].nameHe}» ב־${formatNumber(top[9].localityCount)} יישובים.`
                      : "ראו את הטבלה המלאה בעמוד.",
                },
              },
            ],
          },
        ]
      : []),
  ];
}

async function main() {
  if (!streetQuery) {
    app.innerHTML = renderLandingShell();
    const seoDescription =
      "דירוג שמות רחוב בארץ — חיפוש, טבלה לפי מספר יישובים, ופירוט לפי מחוז לכל שם.";
    setPageSeo({
      title: `שמות רחוב בישראל — ${SITE_NAME}`,
      description: seoDescription,
      canonicalPath: "/street.html",
    });
    try {
      const index = await loadStreetNameIndex();
      mountLanding(index);
      injectJsonLd(landingJsonLd(index));
    } catch {
      const loading = app.querySelector<HTMLElement>("#street-rankings-loading");
      if (loading) {
        loading.classList.add("street-rankings-placeholder--error");
        loading.innerHTML =
          '<p class="street-rankings-placeholder__text">לא ניתן לטעון את דירוג שמות הרחוב.</p>';
      }
      try {
        const index = await loadStreetNameIndex();
        wireLanding(index);
      } catch {
        /* index unavailable */
      }
    }
    return;
  }

  app.innerHTML = `${renderDemoNav("streets")}
  <article class="page-stack"><p class="hint" role="status">טוען…</p></article>
  ${renderSiteFooter()}`;

  try {
    const index = await loadStreetNameIndex();
    const entry = findStreetNameExact(index, streetQuery);
    if (!entry) {
      const suggestions = searchStreetNames(index, streetQuery, 12);
      app.innerHTML = `${renderDemoNav("streets", { compact: true })}
      <article class="page-stack">
        ${renderBreadcrumb([
          { href: DATA_OVERVIEW_PATH, label: "מאגר" },
          { href: "/street.html", label: "שמות רחוב" },
          { label: streetQuery },
        ])}
        <section class="card">
          <h1>לא נמצא: ${escapeHtml(streetQuery)}</h1>
          <p class="section-lead">אין התאמה מדויקת לשם הרשום במאגר.</p>
          <div class="chip-row">${suggestions
            .map(
              (s) =>
                `<a class="chip chip--action" href="${streetPageUrl(s.nameHe)}">${s.nameHe} (${formatNumber(s.localityCount)})</a>`,
            )
            .join("")}</div>
          <p class="hint"><a href="/street.html">← חיפוש חדש</a></p>
        </section>
      </article>
      ${renderSiteFooter()}`;
      focusDataPageContent(app);
      return;
    }

    app.innerHTML = renderStreetDetail(entry, index);
    wireDetail(entry);
    focusDataPageContent(app);

    const canonicalPath = `/street.html?street=${encodeURIComponent(entry.nameHe)}`;
    const description = `שם הרחוב «${entry.nameHe}» מופיע ב־${entry.localityCount} יישובים בישראל — לפי מחוז ורשימת יישובים, נתוני data.gov.il.`;

    setPageSeo({
      title: `רחוב ${entry.nameHe} — ${entry.localityCount} יישובים | ${SITE_NAME}`,
      description,
      canonicalPath,
    });

    const rank = nationalRank(index, entry.nameHe);
    injectJsonLd([
      {
        "@type": "WebPage",
        name: `רחוב ${entry.nameHe} בישראל`,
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
            name: `בכמה יישובים יש רחוב בשם ${entry.nameHe}?`,
            acceptedAnswer: {
              "@type": "Answer",
              text: `${formatNumber(entry.localityCount)} יישובים במאגר הרשמי משתמשים בשם «${entry.nameHe}».`,
            },
          },
          ...(rank
            ? [
                {
                  "@type": "Question",
                  name: `מהו הדירוג הארצי של שם הרחוב ${entry.nameHe}?`,
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: `מקום ${rank} ברשימה לפי מספר יישובים (מבין כל השמות הרשמיים הייחודיים במאגר).`,
                  },
                },
              ]
            : []),
        ],
      },
    ]);
  } catch {
    app.innerHTML = `${renderDemoNav("streets")}
    <section class="card"><h1>שגיאה בטעינה</h1>
    <p>לא ניתן לטעון את אינדקס שמות הרחוב. <a href="/street.html">נסו שוב</a></p></section>
    ${renderSiteFooter()}`;
  }
}

void main();