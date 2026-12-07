import settlementStats from "@il-address/site-data/settlement-type-stats.json";
import { getCities } from "@il-address/core";
import { initAnalytics } from "../shared/analytics";
import { renderDemoNav } from "../shared/demo-nav";
import { renderSiteFooter } from "../shared/site-footer";
import { formatNumber } from "../shared/dataset-insights";
import { cityPageUrl } from "../shared/data-urls";
import { renderBreadcrumb } from "../shared/breadcrumb";
import { hebrewLabelHtml } from "../shared/hebrew-display";
import { injectJsonLd, setPageSeo, SITE_NAME, SITE_ORIGIN } from "../shared/page-seo";
import { absoluteUrl, DATA_OVERVIEW_PATH } from "../shared/site-meta";
import {
  catalogCbsFormFilterUrl,
  catalogMunicipalBucketUrl,
  catalogTypeFilterUrl,
} from "../shared/catalog-type-filters";
import { CBS_LOCALITIES_DATASET_URL } from "../shared/sources";
import {
  buildSettlementTypesPageSummary,
  pageSummaryFaqEntity,
  renderPageSectionSummary,
} from "../shared/page-section-summary";
import {
  renderCbsPopulationRollupHint,
  renderInsightPopulationSumChip,
} from "../shared/cbs-population-copy";
import {
  UI_LAMAS,
  UI_LAMAS_LOCALITIES_FILE,
  UI_LAMAS_MATCH_SHORT,
  UI_POPULATION_AUTHORITY,
  UI_REGIONS_PAGE_LINK,
  UI_SETTLEMENTS_REGISTRY,
} from "../shared/data-source-copy";
import { settlementTypesSubDistrictUrl, subDistrictNameHe } from "../shared/subdistrict-urls";
import { citySettlementTypeMeta } from "../shared/settlement-type-urls";
import { renderHorizontalBarChart } from "../shared/simple-bar-chart";
import "../styles.css";

initAnalytics();

type SubDistrictRow = {
  subDistrictCode: number;
  subDistrictName: string;
  districtNameCbs: string | null;
  cityCount: number;
  streetCount: number;
  populationSum: number;
};

const { highlights, match, source, municipalBuckets, settlementForms } = settlementStats;
const subDistricts = (settlementStats.subDistricts ?? []) as SubDistrictRow[];
const consistency = settlementStats.govCbsConsistency as
  | {
      aligned: number;
      mismatchGovRcButCbsStandalone: number;
      mismatchGovNoneButCbsUnderRc: number;
      samples: { code: number; nameHe: string; issue: string }[];
    }
  | undefined;

const params = new URLSearchParams(location.search);
const nafaQuery = params.get("nafa")?.trim() ?? "";
const nafaCode = nafaQuery && !Number.isNaN(Number(nafaQuery)) ? Number(nafaQuery) : null;
const nafaRow = nafaCode != null ? subDistricts.find((r) => r.subDistrictCode === nafaCode) : undefined;

const pageSummary = buildSettlementTypesPageSummary();
const summaryHtml = renderPageSectionSummary(pageSummary);
const municipalChartHtml = renderHorizontalBarChart(
  municipalBuckets.map((b) => ({
    label: b.bucket,
    value: b.count,
    href: catalogMunicipalBucketUrl(b.bucket) ?? undefined,
  })),
  {
    id: "settlement-municipal-chart",
    title: "יישובים לפי סוג רשות מקומית (הלמ״ס)",
    hint: "אורך הפס = יחס לקבוצה הגדולה · לחצו לרשימה מסוננת בקטלוג",
  },
);

const nafaChartHtml =
  subDistricts.length > 0
    ? renderHorizontalBarChart(
        subDistricts.slice(0, 12).map((r) => ({
          label: r.subDistrictName,
          value: r.cityCount,
          href: settlementTypesSubDistrictUrl(r.subDistrictCode),
        })),
        {
          id: "settlement-nafa-chart",
          title: "יישובים במאגר לפי נפה (הלמ״ס)",
          hint: "אורך הפס = יחס לנפה עם הכי הרבה יישובים · לחצו לפירוט",
        },
      )
    : "";

const app = document.querySelector<HTMLElement>("#app")!;

const bucketRows = municipalBuckets
  .map((r) => {
    const href = catalogMunicipalBucketUrl(r.bucket);
    const label = href ? `<a href="${href}">${r.bucket}</a>` : r.bucket;
    const countCell = href ? `<a href="${href}">${formatNumber(r.count)}</a>` : formatNumber(r.count);
    return `<tr>
      <td>${label}</td>
      <td>${countCell}</td>
      <td>${formatNumber(r.streetCount)}</td>
    </tr>`;
  })
  .join("\n");

const formRows = settlementForms
  .map((r) => {
    const href = catalogCbsFormFilterUrl(r.formCode);
    return `<tr>
      <td dir="ltr">${r.formCode}</td>
      <td><a href="${href}">${r.shortLabelHe}</a></td>
      <td class="hint">${r.labelHe}</td>
      <td><a href="${href}">${formatNumber(r.countInPackage)}</a></td>
      <td>${formatNumber(r.streetCount)}</td>
    </tr>`;
  })
  .join("\n");

const nafaRows = subDistricts
  .map((r) => {
    const href = settlementTypesSubDistrictUrl(r.subDistrictCode);
    return `<tr>
      <td><a href="${href}">${hebrewLabelHtml(r.subDistrictName)}</a></td>
      <td dir="ltr">${r.subDistrictCode}</td>
      <td>${r.districtNameCbs ? hebrewLabelHtml(r.districtNameCbs) : "—"}</td>
      <td><a href="${href}">${formatNumber(r.cityCount)}</a></td>
      <td>${formatNumber(r.streetCount)}</td>
      <td>${r.populationSum > 0 ? formatNumber(r.populationSum) : "—"}</td>
    </tr>`;
  })
  .join("\n");

function renderNafaDetailSection(row: SubDistrictRow): string {
  const cityTableRows = getCities()
    .filter((c) => citySettlementTypeMeta(c.code)?.subDistrictCode === row.subDistrictCode)
    .sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"))
    .map((c) => {
      const meta = citySettlementTypeMeta(c.code)!;
      const pop =
        meta.population != null && meta.population > 0 ? formatNumber(meta.population) : "—";
      return `<tr>
        <td><a href="${cityPageUrl(c.code)}">${hebrewLabelHtml(c.nameHe)}</a></td>
        <td dir="ltr">${c.code}</td>
        <td>${pop}</td>
      </tr>`;
    })
    .join("\n");

  return `<section class="card card--highlight" aria-labelledby="nafa-detail-heading">
    <h1 id="nafa-detail-heading">${hebrewLabelHtml(subDistrictNameHe(row.subDistrictName))} <span class="hint" dir="ltr">(קוד ${row.subDistrictCode})</span></h1>
    <p class="section-lead">יישובים במאגר שממופים ל${hebrewLabelHtml(subDistrictNameHe(row.subDistrictName))} בקובץ היישובים של הלמ״ס${
      row.districtNameCbs ? ` · מחוז סטטיסטי ${hebrewLabelHtml(row.districtNameCbs)}` : ""
    }. זה <strong>לא</strong> אותו חלוקה כמו <a href="/regions.html">${UI_REGIONS_PAGE_LINK}</a>.</p>
    <ul class="insight-chips insight-chips--wrap">
      <li class="insight-chips__item--stat"><span class="insight-chips__label">יישובים במאגר</span><span class="insight-chips__value">${formatNumber(row.cityCount)}</span></li>
      <li class="insight-chips__item--stat"><span class="insight-chips__label">רחובות</span><span class="insight-chips__value">${formatNumber(row.streetCount)}</span></li>
      ${row.populationSum > 0 ? renderInsightPopulationSumChip(row.populationSum) : ""}
    </ul>
    ${row.populationSum > 0 ? renderCbsPopulationRollupHint() : ""}
    <p class="hint"><a href="/settlement-types.html#nafot-heading">כל הנפות</a> · <a href="/settlement-types.html">סוגי יישוב</a></p>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>יישוב</th><th>קוד</th><th>אוכלוסייה משוערת</th></tr></thead>
        <tbody>${cityTableRows || "<tr><td colspan=\"3\">—</td></tr>"}</tbody>
      </table>
    </div>
  </section>`;
}

const nafaDetailHtml = nafaRow ? renderNafaDetailSection(nafaRow) : "";

const hubSections =
  nafaCode != null && !nafaRow
    ? `<section class="card"><p>לא נמצאה נפה עם קוד ${nafaCode}. <a href="/settlement-types.html#nafot-heading">רשימת נפות</a></p></section>`
    : nafaRow
      ? ""
      : "";

app.innerHTML = `${renderDemoNav("settlement-types")}
<article class="page-stack">
  ${renderBreadcrumb([
    { href: DATA_OVERVIEW_PATH, label: "מאגר" },
    { href: "/settlement-types.html", label: "סוגי יישוב" },
    ...(nafaRow ? [{ label: subDistrictNameHe(nafaRow.subDistrictName) }] : []),
  ])}
  ${nafaDetailHtml}
  ${hubSections}
  ${
    nafaRow
      ? ""
      : `<section class="card">
    <h1>סוגי יישוב במאגר</h1>
    <p class="section-lead">סוג רשות מקומית, צורת יישוב ונפה מקובץ הלמ״ס — ממוזג לפי קוד יישוב, רק לעיון באתר. הסיכום למעלה עונה על שאלות נפוצות; הטבלאות למטה מפרטות.</p>
    ${summaryHtml}
    ${municipalChartHtml}
    <p class="hint"><a href="${CBS_LOCALITIES_DATASET_URL}" rel="noopener">מקור: קובץ יישובים ${source.cbsYear ?? ""}</a> · ${source.note}</p>
    <ul class="insight-chips insight-chips--wrap">
      <li><span class="insight-chips__label">עיריות במאגר</span> <strong><a href="${catalogTypeFilterUrl("iriya")}">${formatNumber(highlights.citiesMunicipal)}</a></strong></li>
      <li><span class="insight-chips__label">מועצות מקומיות</span> <strong><a href="${catalogTypeFilterUrl("moam")}">${formatNumber(highlights.localCouncilsMunicipal)}</a></strong></li>
      <li><span class="insight-chips__label">קיבוצים (330)</span> <strong><a href="${catalogTypeFilterUrl("kibbutz")}">${formatNumber(highlights.kibbutzForm)}</a></strong></li>
      <li><span class="insight-chips__label">מושבים (310)</span> <strong><a href="${catalogTypeFilterUrl("moshav")}">${formatNumber(highlights.moshavForm)}</a></strong></li>
      <li><span class="insight-chips__label">${UI_LAMAS_MATCH_SHORT}</span> <strong>${formatNumber(match.matchedCount)}</strong> / ${formatNumber(match.packageCityCount)}</li>
      ${
        subDistricts.length > 0
          ? `<li><span class="insight-chips__label">נפות (הלמ״ס)</span> <strong><a href="#nafot-heading">${formatNumber(subDistricts.length)}</a></strong></li>`
          : ""
      }
    </ul>
  </section>
  ${
    consistency && consistency.samples.length > 0
      ? `<section class="card">
    <h2>השוואה: מועצה אזורית ב${UI_SETTLEMENTS_REGISTRY} מול מעמד ב${UI_LAMAS}</h2>
    <p class="section-lead">אותו סמל יישוב — שני ארגונים. רוב השורות עקביות; חריגים לדוגמה:</p>
    <p class="hint">${formatNumber(consistency.aligned)} תואמים · ${formatNumber(consistency.mismatchGovRcButCbsStandalone + consistency.mismatchGovNoneButCbsUnderRc)} חריגים</p>
    <ul class="changelog-fallback-list">
      ${consistency.samples
        .map(
          (s) =>
            `<li><a href="/city.html?code=${s.code}">${s.nameHe}</a> (קוד ${s.code}): <span class="hint">${s.issue}</span></li>`,
        )
        .join("")}
    </ul>
  </section>`
      : ""
  }
  ${
    subDistricts.length > 0
      ? `<section class="card" id="nafot-heading">
    <h2>נפות (הלמ״ס)</h2>
    <p class="section-lead">חלוקה סטטיסטית מ${UI_LAMAS_LOCALITIES_FILE} — שונה ממחוז ב<a href="/regions.html">${UI_REGIONS_PAGE_LINK}</a> (${UI_POPULATION_AUTHORITY}). סכום האוכלוסייה הוא צבירה של אומדנים ארעיים ליישובים במאגר, לא פרסום רשמי של הנפה.</p>
    ${nafaChartHtml}
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>נפה</th><th>קוד</th><th>מחוז (${UI_LAMAS})</th><th>יישובים</th><th>רחובות</th><th>סכום אוכלוסייה (ארעי)</th></tr></thead>
        <tbody>${nafaRows}</tbody>
      </table>
    </div>
  </section>`
      : ""
  }
  <section class="card">
    <h2>סוג רשות מקומית (${UI_LAMAS_LOCALITIES_FILE})</h2>
    <p class="section-lead">«עירייה» ו«מועצה מקומית» הן רשות עצמאית. «יישוב חבר במועצה אזורית» — היישוב עצמו, לא שם המועצה.</p>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>קבוצה</th><th>יישובים במאגר</th><th>רחובות</th></tr></thead>
        <tbody>${bucketRows}</tbody>
      </table>
    </div>
  </section>
  <section class="card">
    <h2>צורת יישוב שוטפת (${UI_LAMAS})</h2>
    <p class="section-lead">קוד ${UI_LAMAS} לפי גודל (ערים) או סוג כפרי (למשל 330 = קיבוץ, 310 = מושב). לחצו על סוג או מניין לרשימת יישובים מסוננת. לא זהה ל«עירייה» בטבלה למעלה.</p>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>קוד</th><th>סוג (תמצית)</th><th>הגדרה</th><th>יישובים</th><th>רחובות</th></tr></thead>
        <tbody>${formRows}</tbody>
      </table>
    </div>
  </section>`
  }
</article>
${renderSiteFooter()}`;

const description = nafaRow
  ? `${subDistrictNameHe(nafaRow.subDistrictName)} (הלמ״ס): ${formatNumber(nafaRow.cityCount)} יישובים במאגר, ${formatNumber(nafaRow.streetCount)} רחובות.`
  : pageSummary.quote;

setPageSeo({
  title: nafaRow
    ? `${subDistrictNameHe(nafaRow.subDistrictName)} — סוגי יישוב | ${SITE_NAME}`
    : `סוגי יישוב — ${SITE_NAME}`,
  description,
  canonicalPath: nafaRow
    ? `/settlement-types.html?nafa=${nafaRow.subDistrictCode}`
    : "/settlement-types.html",
});

injectJsonLd([
  {
    "@type": "WebPage",
    name: nafaRow ? subDistrictNameHe(nafaRow.subDistrictName) : "סוגי יישוב במאגר",
    description,
    url: absoluteUrl(
      nafaRow
        ? `/settlement-types.html?nafa=${nafaRow.subDistrictCode}`
        : "/settlement-types.html",
    ),
    inLanguage: "he",
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_ORIGIN },
  },
  {
    "@type": "FAQPage",
    mainEntity: [
      pageSummaryFaqEntity("כמה עיריות, מועצות מקומיות, קיבוצים ומושבים בישראל?", pageSummary.quote),
      pageSummaryFaqEntity(
        "מה ההבדל בין עירייה, מועצה מקומית וצורת יישוב (קיבוץ/מושב)?",
        "סוג הרשות המקומית (עירייה, מועצה מקומית, חבר במועצה אזורית) שונה מצורת היישוב (עיר גדולה, קיבוץ, מושב). השיוך למועצה ב-data.gov.il הוא רק מועצה אזורית — לא תחליף לסיווג הלמ״ס.",
      ),
      ...(nafaRow
        ? [
            pageSummaryFaqEntity(
              `מה יש ב${subDistrictNameHe(nafaRow.subDistrictName)}?`,
              description,
            ),
          ]
        : []),
    ],
  },
]);