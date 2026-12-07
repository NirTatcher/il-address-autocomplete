import { getCities, getDataManifest } from "@il-address/core";
import { initAnalytics, trackStreetJumpSearch, trackStreetLocalitiesCsv } from "../shared/analytics";
import { renderBreadcrumb } from "../shared/breadcrumb";
import { renderDemoNav } from "../shared/demo-nav";
import { focusDataPageContent } from "../shared/page-focus";
import { renderSiteFooter } from "../shared/site-footer";
import { formatNumber } from "../shared/dataset-insights";
import { catalogCbsFormFilterUrl, catalogFormScopeTitle } from "../shared/catalog-type-filters";
import { councilPageUrl } from "../shared/council-urls";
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
import {
  buildTopStreetNamesFaqAnswer,
  denseRankForStreetName,
  denseRankedStreetRows,
  formatHebrewNameList,
  formatTopStreetLeadersSentence,
  tierWorthShowingAsLeader,
  topTierStreetNames,
} from "../shared/top-street-names";
import { absoluteUrl, DATA_OVERVIEW_PATH } from "../shared/site-meta";
import {
  buildStreetNamesHubSummary,
  pageSummaryFaqEntity,
  renderPageSectionSummary,
} from "../shared/page-section-summary";
import "../styles.css";

initAnalytics();

const params = new URLSearchParams(location.search);
const streetQuery = params.get("street")?.trim() ?? "";

const manifest = getDataManifest();
const cities = getCities();
const cityByCode = new Map(cities.map((c) => [c.code, c]));
const topNational = manifest.built.topStreetNamesByLocality ?? [];
const localitiesWithStreets = Object.keys(manifest.built.streetCountByCity).length;
const streetHubSummaryInput = buildStreetNamesHubSummary(manifest);
const streetHubSummaryHtml = renderPageSectionSummary(streetHubSummaryInput);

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

function nationalRankLabel(index: StreetNameIndexFile | null, entry: StreetNameIndexEntry): string | null {
  const rows = index?.entries ?? topNational;
  const rank = denseRankForStreetName(rows, entry.nameHe);
  if (rank == null) return null;
  const tie =
    denseRankedStreetRows(rows).filter(
      (r) => r.rank === rank && r.row.localityCount === entry.localityCount,
    ).length > 1;
  return tie ? `#${rank}=` : `#${rank}`;
}

function topRegionsForStreet(regions: [string, number][]): [string, number][] {
  if (!regions.length) return [];
  const max = regions[0]![1];
  return regions.filter(([, count]) => count === max);
}

function topCouncilsForStreet<T extends { localityCount: number }>(rows: T[]): T[] {
  if (!rows.length) return [];
  const max = rows[0]!.localityCount;
  return rows.filter((r) => r.localityCount === max);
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
      <p class="section-lead">חיפוש שם, דירוג ארצי ופירוט לפי מחוז, מועצה אזורית וצורת יישוב — הסיכום למטה עונה על שאלות נפוצות.</p>
      ${streetHubSummaryHtml}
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

function refreshStreetHubSummary(index: StreetNameIndexFile): void {
  const next = renderPageSectionSummary(buildStreetNamesHubSummary(manifest, index.entryCount));
  const current = app.querySelector("#street-hub-summary");
  if (current) current.outerHTML = next;
}

function mountLanding(index: StreetNameIndexFile): void {
  refreshStreetHubSummary(index);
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
  const rankLabel = nationalRankLabel(index, entry);
  const sharePct = localitiesWithStreets
    ? ((entry.localityCount / localitiesWithStreets) * 100).toFixed(1)
    : "0";

  const sortedRegions = [...entry.regions].sort((a, b) => b[1] - a[1]);
  const sortedCouncils = [...(entry.councils ?? [])].sort((a, b) => b.localityCount - a.localityCount);
  const sortedForms = [...(entry.forms ?? [])].sort((a, b) => b.localityCount - a.localityCount);
  const topRegions = topRegionsForStreet(sortedRegions);
  const topRegionMax = topRegions[0]?.[1] ?? 0;
  const topCouncils = topCouncilsForStreet(sortedCouncils);
  const topCouncilMax = topCouncils[0]?.localityCount ?? 0;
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

  const councilRows = sortedCouncils
    .map((row) => {
      const pct = entry.localityCount ? Math.round((row.localityCount / entry.localityCount) * 100) : 0;
      return `<tr>
        <td><a href="${councilPageUrl(row.councilCode)}">${hebrewLabelHtml(row.councilName)}</a></td>
        <td>${formatNumber(row.localityCount)}</td>
        <td>${pct}%</td>
      </tr>`;
    })
    .join("\n");

  const formRows = sortedForms
    .map((row) => {
      const pct = entry.localityCount ? Math.round((row.localityCount / entry.localityCount) * 100) : 0;
      const label = catalogFormScopeTitle(row.formCode);
      return `<tr>
        <td><a href="${catalogCbsFormFilterUrl(row.formCode)}">${escapeHtml(label)}</a></td>
        <td dir="ltr">קוד ${row.formCode}</td>
        <td>${formatNumber(row.localityCount)}</td>
        <td>${pct}%</td>
      </tr>`;
    })
    .join("\n");

  const nationalTier = topTierStreetNames(topNational);
  const inNationalLead = nationalTier.some((t) => t.nameHe === entry.nameHe);
  let vsLeader = "";
  if (inNationalLead) {
    vsLeader =
      nationalTier.length > 1
        ? `תיקו למקום הראשון בארץ: ${formatHebrewNameList(nationalTier.map((t) => t.nameHe))} (${formatNumber(nationalTier[0]!.localityCount)} יישובים לכל שם).`
        : "שם זה במקום הראשון בארץ (לפי מספר יישובים).";
  } else if (tierWorthShowingAsLeader(nationalTier)) {
    vsLeader = formatTopStreetLeadersSentence(topNational, { prefix: "בארץ מובילים", context: "במאגר" });
  }

  const topRegionChip =
    topRegions.length > 0 && topRegionMax >= 2
      ? topRegions.length > 1
        ? `<li><span class="insight-chips__label">תיקו — הכי הרבה יישובים לשם</span> ${topRegions
            .map(
              ([name, count]) =>
                `<a href="${regionPageUrl(displayHebrew(name))}">${hebrewLabelHtml(name)}</a> <span class="insight-chips__meta">(${formatNumber(count)})</span>`,
            )
            .join(", ")}</li>`
        : `<li><span class="insight-chips__label">מחוז בולט לשם זה</span> <a href="${regionPageUrl(displayHebrew(topRegions[0]![0]))}">${hebrewLabelHtml(topRegions[0]![0])}</a> <span class="insight-chips__meta">(${formatNumber(topRegionMax)} יישובים)</span></li>`
      : "";

  const topCouncilChip =
    topCouncils.length > 0 && topCouncilMax >= 2
      ? topCouncils.length > 1
        ? `<li><span class="insight-chips__label">תיקו — מועצה בולטת</span> ${topCouncils
            .map(
              (row) =>
                `<a href="${councilPageUrl(row.councilCode)}">${hebrewLabelHtml(row.councilName)}</a> <span class="insight-chips__meta">(${formatNumber(row.localityCount)})</span>`,
            )
            .join(", ")}</li>`
        : `<li><span class="insight-chips__label">מועצה בולטת לשם זה</span> <a href="${councilPageUrl(topCouncils[0]!.councilCode)}">${hebrewLabelHtml(topCouncils[0]!.councilName)}</a> <span class="insight-chips__meta">(${formatNumber(topCouncilMax)} יישובים)</span></li>`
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
          rankLabel
            ? `<li><span class="insight-chips__label">דירוג ארצי</span> <span class="insight-chips__meta">${rankLabel}</span></li>`
            : ""
        }
        <li><span class="insight-chips__label">יישובים עם השם</span> <a class="insight-chips__meta insight-chips__jump" href="#street-localities">${formatNumber(entry.localityCount)}</a></li>
        <li><span class="insight-chips__label">מחוזות עם השם</span> <span class="insight-chips__meta">${formatNumber(sortedRegions.length)}</span></li>
        ${
          sortedCouncils.length
            ? `<li><span class="insight-chips__label">מועצות עם השם</span> <span class="insight-chips__meta">${formatNumber(sortedCouncils.length)}</span></li>`
            : ""
        }
        ${topRegionChip}
        ${topCouncilChip}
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

    ${
      sortedCouncils.length
        ? `<section class="card">
      <h2>התפלגות לפי מועצה אזורית</h2>
      <p class="section-lead">כמה <em>יישובים</em> תחת אותה מועצה אזורית (שדה Regional_Council ברשימת הישובים) נושאים את השם «${nameSafe}» — לא כל יישוב במועצה, רק אלו שיש להם את השם במאגר.</p>
      <div class="table-wrap table-wrap--compact">
        <table class="data-table">
          <thead><tr><th>מועצה אזורית</th><th>יישובים</th><th>מסך השם בארץ</th></tr></thead>
          <tbody>${councilRows}</tbody>
        </table>
      </div>
    </section>`
        : ""
    }

    ${
      sortedForms.length
        ? `<section class="card">
      <h2>התפלגות לפי צורת יישוב (הלמ״ס)</h2>
      <p class="section-lead">כמה יישובים מכל <em>צורת יישוב</em> בקובץ הלמ״ס נושאים את השם — ספירה לפי יישוב (לא רחובות כפולים באותו יישוב).</p>
      <div class="table-wrap table-wrap--compact">
        <table class="data-table">
          <thead><tr><th>צורת יישוב</th><th>סמל</th><th>יישובים</th><th>מסך השם בארץ</th></tr></thead>
          <tbody>${formRows}</tbody>
        </table>
      </div>
      <p class="hint"><a href="/settlement-types.html">סוגי יישוב</a> · מעמד מוניציפלי (עירייה, מו״מ) הוא שדה נפרד בקובץ הלמ״ס.</p>
    </section>`
        : ""
    }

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
  const leadersLine = formatTopStreetLeadersSentence(index.entries, {
    prefix: "דירוג שמות רחוב",
    context: "במאגר",
  });
  const description = leadersLine
    ? `${leadersLine} טבלה עם חיפוש ועמודי פירוט לכל שם.`
    : "דירוג שמות רחוב בארץ לפי מספר יישובים, עם חיפוש ופירוט לפי מחוז.";

  const faqLead = buildTopStreetNamesFaqAnswer(index.entries);
  const hubQuote = buildStreetNamesHubSummary(manifest, index.entryCount).quote;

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
    {
      "@type": "FAQPage",
      mainEntity: [
        pageSummaryFaqEntity("איך נמדד «שם רחוב נפוץ» במאגר?", hubQuote),
        ...(faqLead
          ? [
              pageSummaryFaqEntity("מהו שם הרחוב המוביל בדירוג?", faqLead),
              pageSummaryFaqEntity(
                "מהו שם הרחוב בעשירייה במקום?",
                top[9] != null
                  ? `במקום ה־10: «${top[9].nameHe}» ב־${formatNumber(top[9].localityCount)} יישובים.`
                  : "ראו את הטבלה המלאה בעמוד.",
              ),
            ]
          : []),
      ],
    },
  ];
}

async function main() {
  if (!streetQuery) {
    app.innerHTML = renderLandingShell();
    setPageSeo({
      title: `שמות רחוב בישראל — ${SITE_NAME}`,
      description: streetHubSummaryInput.quote,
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

    const rankLabel = nationalRankLabel(index, entry);
    const rankNum = denseRankForStreetName(index.entries, entry.nameHe);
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
          ...(rankNum != null
            ? [
                {
                  "@type": "Question",
                  name: `מהו הדירוג הארצי של שם הרחוב ${entry.nameHe}?`,
                  acceptedAnswer: {
                    "@type": "Answer",
                    text: `מקום ${rankLabel ?? rankNum} ברשימה לפי מספר יישובים (מבין כל השמות הרשמיים הייחודיים במאגר).`,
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