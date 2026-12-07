import councilStats from "@il-address/site-data/regional-council-stats.json";
import regionStats from "@il-address/site-data/region-stats.json";
import settlementStats from "@il-address/site-data/settlement-type-stats.json";
import {
  cbsPopulationCouncilRollupPageHint,
  cbsPopulationRegionRollupPageHint,
  renderInsightPopulationSumChip,
} from "./cbs-population-copy";
import { renderLamasPopulationGapNotice } from "./city-lamas-population";
import { cityPageUrl } from "./data-urls";
import { formatNumber } from "./dataset-insights";
import {
  renderPageSectionSummary,
  pageSummaryFaqEntity,
  summarizeCityList,
  type CatalogSummaryStats,
} from "./page-section-summary";

export { summarizeCityList, type CatalogSummaryStats };
import {
  catalogFormScopeTitle,
  catalogTypeFilterFormCode,
  catalogTypeFilterMunicipalBucket,
  catalogTypeScopeTitle,
  municipalBucketTopStreetNames,
  settlementFormTopStreetNames,
  type CatalogTypeFilterId,
} from "./catalog-type-filters";
import { pushStreetNameLeaderChips } from "./insight-chips";
import {
  formatRegionMunicipalBreakdownSentence,
  pushRegionMunicipalInsightChips,
  summarizeRegionMunicipalBreakdown,
  type RegionMunicipalBreakdown,
} from "./region-municipal-breakdown";
import { displayHebrew } from "./hebrew-display";
import { formatTopStreetLeadersSentence, type StreetNameByLocality } from "./top-street-names";

export interface CatalogSummaryCityRef {
  code: number;
  nameHe: string;
}

export interface CatalogSummaryContext {
  generatedAtDate: string;
  packageCityCount: number;
  typeFilter: CatalogTypeFilterId;
  formFilter: number;
  councilFilter: number;
  regionFilter: string;
  searchQuery: string;
  stats: CatalogSummaryStats;
  cities: CatalogSummaryCityRef[];
}

const TOP_LOCALITY_MIN_LIST = 6;

function catalogRegionOnlyMunicipalBreakdown(ctx: CatalogSummaryContext): RegionMunicipalBreakdown | null {
  if (!ctx.regionFilter.trim()) return null;
  if (ctx.typeFilter || ctx.formFilter || ctx.councilFilter > 0) return null;
  if (!ctx.cities.length) return null;
  return summarizeRegionMunicipalBreakdown(ctx.cities.map((c) => c.code));
}

function lamasLocalitiesSourceLine(): string {
  const year = settlementStats.source.cbsYear;
  return year
    ? `קובץ יישובים ${year} (הלשכה המרכזית לסטטיסטיקה), לפי סמל יישוב`
    : "קובץ יישובים של הלשכה המרכזית לסטטיסטיקה, לפי סמל יישוב";
}

function catalogScopeTopStreetNames(ctx: CatalogSummaryContext): StreetNameByLocality[] {
  if (ctx.formFilter) return settlementFormTopStreetNames(ctx.formFilter);
  if (ctx.typeFilter) {
    const formCode = catalogTypeFilterFormCode(ctx.typeFilter);
    if (formCode != null) return settlementFormTopStreetNames(formCode);
    const bucket = catalogTypeFilterMunicipalBucket(ctx.typeFilter);
    if (bucket) return municipalBucketTopStreetNames(bucket);
  }
  if (ctx.councilFilter > 0) {
    const council = councilStats.councils.find((c) => c.councilCode === ctx.councilFilter);
    return council?.topStreetNames ?? [];
  }
  if (ctx.regionFilter.trim()) {
    const region = regionStats.regions.find((r) => r.regionName === ctx.regionFilter);
    return region?.topStreetNames ?? [];
  }
  return [];
}

function catalogScopeStreetNameContext(scopeTitle: string): string {
  return scopeTitle ? `ב${scopeTitle}` : "ברשימה המסוננת";
}

function filterScopeTitle(ctx: CatalogSummaryContext): string {
  if (ctx.typeFilter) return catalogTypeScopeTitle(ctx.typeFilter);
  if (ctx.formFilter) return catalogFormScopeTitle(ctx.formFilter);
  if (ctx.councilFilter > 0) {
    const c = councilStats.councils.find((x) => x.councilCode === ctx.councilFilter);
    return c ? `מועצה אזורית ${displayHebrew(c.councilName)}` : `מועצה אזורית (קוד ${ctx.councilFilter})`;
  }
  if (ctx.regionFilter) return `מחוז ${ctx.regionFilter}`;
  return "";
}

export function buildCatalogQuotableParagraph(ctx: CatalogSummaryContext): string {
  const scope = filterScopeTitle(ctx);
  const { stats, generatedAtDate } = ctx;
  if (!scope) return `נכון ל־${generatedAtDate}.`;

  let text = `ב${scope}: ${formatNumber(stats.localityCount)} יישובים`;
  if (stats.localityCount > 0) {
    text += `; ${formatNumber(stats.withStreets)} עם רחובות ברשימה (${formatNumber(stats.streetCount)} רחובות)`;
  }
  if (ctx.searchQuery.trim()) {
    text += `. חיפוש «${ctx.searchQuery.trim()}» — ${formatNumber(stats.localityCount)} תוצאות`;
  }
  if (stats.topLocality && stats.localityCount >= TOP_LOCALITY_MIN_LIST) {
    text += `. הכי הרבה רחובות: ${stats.topLocality.nameHe} (${formatNumber(stats.topLocality.streetCount)})`;
  }
  if (stats.lamasPopulationCityCount > 0) {
    const year = settlementStats.source.cbsYear ?? null;
    const yearBit = year ? ` לשנת ${year}` : "";
    text += `. לפי העדכון האחרון של הלמ״ס${yearBit} סך התושבים ביישובים ברשימה מסתכם ב־${formatNumber(stats.lamasPopulationSum)} (${formatNumber(stats.lamasPopulationCityCount)} מתוך ${formatNumber(stats.localityCount)} עם נתון)`;
  }
  if (stats.topPopulationLocality && stats.lamasPopulationCityCount >= TOP_LOCALITY_MIN_LIST) {
    text += `. הכי הרבה תושבים: ${stats.topPopulationLocality.nameHe} (${formatNumber(stats.topPopulationLocality.population)})`;
  }
  const topStreetRows = catalogScopeTopStreetNames(ctx);
  const topStreetLine = formatTopStreetLeadersSentence(topStreetRows, {
    prefix: "שמות רחוב בולטים",
    context: catalogScopeStreetNameContext(scope),
  });
  if (topStreetLine) text += `. ${topStreetLine}`;
  const municipalBreakdown = catalogRegionOnlyMunicipalBreakdown(ctx);
  if (municipalBreakdown) {
    const municipalLine = formatRegionMunicipalBreakdownSentence(ctx.regionFilter.trim(), municipalBreakdown);
    if (municipalLine) text += ` ${municipalLine}`;
  }
  text += `. נכון ל־${generatedAtDate}.`;
  return text;
}

function catalogScopePopulationHint(ctx: CatalogSummaryContext): string | undefined {
  if (ctx.stats.lamasPopulationCityCount <= 0) return undefined;
  if (ctx.councilFilter > 0) {
    const c = councilStats.councils.find((x) => x.councilCode === ctx.councilFilter);
    if (c) return cbsPopulationCouncilRollupPageHint(displayHebrew(c.councilName));
  }
  if (ctx.regionFilter.trim()) {
    return cbsPopulationRegionRollupPageHint(ctx.regionFilter);
  }
  return "אומדן ארעי מקובץ היישובים של הלמ״ס — רק ליישובים ברשימה המסוננת.";
}

function renderCatalogScopeInsightChips(ctx: CatalogSummaryContext): string {
  const { stats } = ctx;
  const items: string[] = [];
  const minList = 2;
  const scopeTitle = filterScopeTitle(ctx);
  const streetContext = catalogScopeStreetNameContext(scopeTitle);
  let streetScopeLabel = "רשימה";
  if (ctx.formFilter) streetScopeLabel = "צורה זו";
  else if (ctx.typeFilter && catalogTypeFilterMunicipalBucket(ctx.typeFilter)) streetScopeLabel = "מעמד זה";
  else if (ctx.typeFilter && catalogTypeFilterFormCode(ctx.typeFilter)) streetScopeLabel = "צורה זו";
  else if (ctx.councilFilter) streetScopeLabel = "מועצה";
  else if (ctx.regionFilter) streetScopeLabel = "מחוז";

  if (stats.lamasPopulationSum > 0 && stats.lamasPopulationCityCount > 0) {
    const year = settlementStats.source.cbsYear ?? "";
    const detail = `<span class="insight-chips__detail">הלמ״ס ${year} · ${formatNumber(stats.lamasPopulationCityCount)}/${formatNumber(stats.localityCount)} יישובים</span>`;
    items.push(renderInsightPopulationSumChip(stats.lamasPopulationSum, detail));
  }

  if (stats.topLocality && stats.topLocality.streetCount > 0 && stats.localityCount >= minList) {
    items.push(
      `<li><span class="insight-chips__label">הכי הרבה רחובות</span> <a href="${cityPageUrl(stats.topLocality.code)}">${stats.topLocality.nameHe}</a> <span class="insight-chips__meta">(${formatNumber(stats.topLocality.streetCount)})</span></li>`,
    );
  }

  if (
    stats.topPopulationLocality &&
    stats.topPopulationLocality.population > 0 &&
    stats.lamasPopulationCityCount >= minList
  ) {
    items.push(
      `<li><span class="insight-chips__label">הכי הרבה תושבים</span> <a href="${cityPageUrl(stats.topPopulationLocality.code)}">${stats.topPopulationLocality.nameHe}</a> <span class="insight-chips__meta" dir="ltr">(${formatNumber(stats.topPopulationLocality.population)})</span></li>`,
    );
  }

  const topStreetRows = catalogScopeTopStreetNames(ctx);
  if (topStreetRows.length) {
    pushStreetNameLeaderChips(items, topStreetRows, {
      scopeLabel: streetScopeLabel,
      contextIn: streetContext,
    });
  }

  const municipalBreakdown = catalogRegionOnlyMunicipalBreakdown(ctx);
  if (municipalBreakdown) {
    pushRegionMunicipalInsightChips(items, ctx.regionFilter, municipalBreakdown);
  }

  if (!items.length) return "";
  return `<ul class="insight-chips catalog-scope-chips" role="list">${items.join("")}</ul>`;
}

export function hasCatalogScopeFilter(ctx: Pick<
  CatalogSummaryContext,
  "typeFilter" | "formFilter" | "councilFilter" | "regionFilter"
>): boolean {
  return Boolean(
    ctx.typeFilter ||
      ctx.formFilter ||
      ctx.councilFilter > 0 ||
      ctx.regionFilter.trim(),
  );
}

export function renderCatalogFilterSummaryHtml(ctx: CatalogSummaryContext): string {
  if (!hasCatalogScopeFilter(ctx)) return "";

  const title = filterScopeTitle(ctx) || "סיכום סינון";
  const quote = buildCatalogQuotableParagraph(ctx);
  const { stats } = ctx;

  const facts = [
    { term: "יישובים ברשימה", value: formatNumber(stats.localityCount) },
    { term: "עם רחובות במאגר", value: formatNumber(stats.withStreets) },
    { term: "רחובות (סכום)", value: formatNumber(stats.streetCount) },
    { term: "תאריך סנכרון מאגר", value: ctx.generatedAtDate },
  ];
  if (stats.lamasPopulationCityCount > 0) {
    const year = settlementStats.source.cbsYear;
    const yearBit = year ? ` · ${year}` : "";
    facts.splice(3, 0, {
      term: "סך תושבים (הלמ״ס)",
      value: `${formatNumber(stats.lamasPopulationSum)} · ${formatNumber(stats.lamasPopulationCityCount)}/${formatNumber(stats.localityCount)} יישובים${yearBit}`,
    });
  }
  if (ctx.typeFilter || ctx.formFilter) {
    facts.push({ term: "מקור סוג", value: lamasLocalitiesSourceLine() });
  }
  if (ctx.councilFilter > 0) {
    facts.push({ term: "מקור מועצה", value: "שדה Regional_Council ב־data.gov.il" });
  }
  const populationHint = catalogScopePopulationHint(ctx);
  const chips = renderCatalogScopeInsightChips(ctx);
  const gaps = renderLamasPopulationGapNotice(ctx.cities);
  const hintBase =
    'ניסוח זה מתאר את המאגר באתר זה בלבד · <a href="/settlement-types.html">סוגי יישוב</a> · <a href="/">שכבות מידע</a>';
  const hint = populationHint ? `${populationHint} · ${hintBase}` : hintBase;

  return `${renderPageSectionSummary({
    id: "catalog-data-summary",
    title: `סיכום נתונים — ${title}`,
    quote,
    facts,
    hint,
  })}${chips}${gaps}`;
}

export function catalogSummaryJsonLd(ctx: CatalogSummaryContext): object | null {
  if (!hasCatalogScopeFilter(ctx)) return null;
  const scope = filterScopeTitle(ctx);
  const quote = buildCatalogQuotableParagraph(ctx);
  return {
    "@type": "FAQPage",
    mainEntity: [
      pageSummaryFaqEntity(
        scope === "קיבוץ" ? "כמה קיבוצים במאגר?" : `כמה יישובים ב${scope}?`,
        quote,
      ),
    ],
  };
}