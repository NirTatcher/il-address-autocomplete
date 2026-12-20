import councilStats from "@il-address/site-data/regional-council-stats.json";
import regionStats from "@il-address/site-data/region-stats.json";
import settlementStats from "@il-address/site-data/settlement-type-stats.json";
import type { City, DataManifest } from "@il-address/core";
import {
  cbsPopulationCityPageHint,
  cbsPopulationCouncilRollupPageHint,
  cbsPopulationCouncilsListPageHint,
  cbsPopulationRegionRollupPageHint,
  cbsPopulationRegionsListPageHint,
  cbsPopulationRollupFact,
  defaultCbsPopulationYear,
  formatCbsCityPopulationSummarySentence,
  formatCbsPopulationRollupSummarySentence,
} from "./cbs-population-copy";
import {
  UI_LAMAS,
  UI_REGIONS_PAGE_LINK,
  UI_SETTLEMENTS_REGISTRY,
} from "./data-source-copy";
import { catalogCouncilUrl, cityCouncilMeta, councilPageUrl } from "./council-urls";
import { formatNumber, officialDistrictCount } from "./dataset-insights";
import {
  officialSettlementCount,
  orphanStreetCitiesFromManifest,
  streetCoverageStats,
} from "./orphan-street-cities";
import { displayHebrew, hebrewLabelHtml } from "./hebrew-display";
import type { CitySettlementTypeMeta } from "./settlement-type-urls";
import { settlementTypesSubDistrictUrl, subDistrictNameHe } from "./subdistrict-urls";
import {
  councilRegionsFact,
  formatCouncilRegionsSummarySentence,
  summarizeCouncilRegions,
} from "./council-regions";
import { cityLamasPopulation } from "./city-lamas-population";
import { plainTextForJsonLd } from "./page-seo";
import { formatTopStreetLeadersSentence } from "./top-street-names";
import {
  formatRegionMunicipalBreakdownSentence,
  type RegionMunicipalBreakdown,
} from "./region-municipal-breakdown";
import { catalogRegionScopedTypeUrl } from "./catalog-type-filters";

export interface CatalogSummaryStats {
  localityCount: number;
  withStreets: number;
  streetCount: number;
  topLocality: { nameHe: string; code: number; streetCount: number } | null;
  lamasPopulationSum: number;
  lamasPopulationCityCount: number;
  topPopulationLocality: { nameHe: string; code: number; population: number } | null;
}

export function summarizeCityList(
  list: City[],
  streetCountByCity: Record<string, number>,
): CatalogSummaryStats {
  let withStreets = 0;
  let streetCount = 0;
  let topLocality: CatalogSummaryStats["topLocality"] = null;
  let lamasPopulationSum = 0;
  let lamasPopulationCityCount = 0;
  let topPopulationLocality: CatalogSummaryStats["topPopulationLocality"] = null;

  for (const city of list) {
    const sc = streetCountByCity[String(city.code)] ?? 0;
    if (sc > 0) {
      withStreets += 1;
      streetCount += sc;
    }
    if (!topLocality || sc > topLocality.streetCount) {
      topLocality = sc > 0 ? { nameHe: city.nameHe, code: city.code, streetCount: sc } : topLocality;
    }
    const pop = cityLamasPopulation(city.code);
    if (pop != null) {
      lamasPopulationSum += pop;
      lamasPopulationCityCount += 1;
      if (!topPopulationLocality || pop > topPopulationLocality.population) {
        topPopulationLocality = { nameHe: city.nameHe, code: city.code, population: pop };
      }
    }
  }

  return {
    localityCount: list.length,
    withStreets,
    streetCount,
    topLocality,
    lamasPopulationSum,
    lamasPopulationCityCount,
    topPopulationLocality,
  };
}

export type PageSummaryFact = { term: string; value: string };

export type PageSectionSummaryInput = {
  id: string;
  title: string;
  quote: string;
  facts: PageSummaryFact[];
  hint?: string;
};

export function renderPageSectionSummary(input: PageSectionSummaryInput): string {
  const factsHtml = input.facts
    .map(
      (f) => `<div><dt>${f.term}</dt><dd>${f.value}</dd></div>`,
    )
    .join("");
  return `<aside class="page-summary" id="${input.id}" aria-labelledby="${input.id}-heading">
    <h2 class="page-summary__title" id="${input.id}-heading">${input.title}</h2>
    <p class="page-summary__quote" data-citable="true">${input.quote}</p>
    <dl class="page-summary__facts">${factsHtml}</dl>
    ${input.hint ? `<p class="hint page-summary__hint">${input.hint}</p>` : ""}
  </aside>`;
}

export function pageSummaryFaqEntity(question: string, answer: string): object {
  return {
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: plainTextForJsonLd(answer) },
  };
}

export function buildCatalogHubSummary(
  officialCities: City[],
  siteCatalogCities: City[],
  manifest: DataManifest,
): PageSectionSummaryInput {
  const stats = summarizeCityList(officialCities, manifest.built.streetCountByCity);
  const orphans = orphanStreetCitiesFromManifest(manifest);
  const official = officialSettlementCount(manifest);
  const date = manifest.built.generatedAtDate;
  const siteExtra =
    orphans.length > 0
      ? ` · בקטלוג האתר ${formatNumber(siteCatalogCities.length)} שורות (כולל ${formatNumber(orphans.length)} קודים מקובץ הרחובות בלבד)`
      : "";
  const quote = `בישראל ברשימת הישובים הרשמית (data.gov.il) יש ${formatNumber(stats.localityCount)} יישובים; ל־${formatNumber(stats.withStreets)} מהם יש רשימת רחובות במאגר — ${formatNumber(stats.streetCount)} רחובות בסך הכל${siteExtra}. נכון ל־${date}.`;
  const facts: PageSummaryFact[] = [
    { term: "יישובים (רשימה רשמית)", value: formatNumber(official) },
    ...(orphans.length > 0
      ? [{ term: "שורות בקטלוג האתר", value: formatNumber(siteCatalogCities.length) }]
      : []),
    { term: "עם רחובות", value: formatNumber(stats.withStreets) },
    { term: "רחובות (סכום ליישובים)", value: formatNumber(stats.streetCount) },
    { term: "מחוזות", value: formatNumber(officialDistrictCount()) },
    { term: "תאריך סנכרון", value: date },
  ];
  return {
    id: "catalog-hub-summary",
    title: "סיכום — יישובים בישראל",
    quote,
    facts,
    hint:
      'סינון לפי מחוז או מועצה אזורית מרשימת הישובים · סוג יישוב מ<a href="/settlement-types.html">הלמ״ס</a> · <a href="/">סקירת מאגר</a>',
  };
}

export function buildRegionsListSummary(generatedAtDate: string): PageSectionSummaryInput {
  const regions = regionStats.regions as (RegionEntry & {
    cbsPopulationSum?: number;
    cbsPopulationCityCount?: number;
  })[];
  const cbsYear = settlementStats.source.cbsYear ?? null;
  let cityCount = 0;
  let withStreets = 0;
  let streetCount = 0;
  let cbsPopSum = 0;
  let cbsPopCities = 0;
  for (const r of regions) {
    cityCount += r.cityCount;
    withStreets += r.citiesWithStreets;
    streetCount += r.streetCount;
    cbsPopSum += r.cbsPopulationSum ?? 0;
    cbsPopCities += r.cbsPopulationCityCount ?? 0;
  }
  let quote = `יש ${formatNumber(regions.length)} מחוזות ב${UI_SETTLEMENTS_REGISTRY}: ${formatNumber(cityCount)} יישובים, ${formatNumber(withStreets)} עם רחובות במאגר, ${formatNumber(streetCount)} רחובות בסך הכל.`;
  const popLine = formatCbsPopulationRollupSummarySentence(
    cbsPopSum,
    cbsPopCities,
    cityCount,
    cbsYear,
    { kind: "regions-list" },
  );
  if (popLine) quote += ` ${popLine}`;
  quote += ` נכון ל־${generatedAtDate}.`;
  const facts: PageSummaryFact[] = [
    { term: "מחוזות", value: formatNumber(regions.length) },
    { term: "יישובים (סה״כ)", value: formatNumber(cityCount) },
    { term: "עם רחובות", value: formatNumber(withStreets) },
    { term: "רחובות במאגר", value: formatNumber(streetCount) },
    { term: "תאריך סנכרון", value: generatedAtDate },
  ];
  const popFact = cbsPopulationRollupFact(cbsPopSum, cbsPopCities, cityCount, cbsYear);
  if (popFact) facts.splice(4, 0, popFact);
  return {
    id: "regions-list-summary",
    title: "סיכום — מחוזות",
    quote,
    facts,
    hint: `${cbsPopulationRegionsListPageHint()} · <a href="/councils.html">מועצות</a> · <a href="/catalog.html">קטלוג</a>`,
  };
}

type RegionEntry = (typeof regionStats.regions)[number];

export function buildRegionDetailSummary(
  region: RegionEntry,
  generatedAtDate: string,
  municipalBreakdown?: RegionMunicipalBreakdown | null,
): PageSectionSummaryInput {
  const label = displayHebrew(region.regionName);
  const r = region as RegionEntry & { cbsPopulationSum?: number; cbsPopulationCityCount?: number };
  const cbsYear = settlementStats.source.cbsYear ?? null;
  const topCity = [...region.cities].sort((a, b) => b.streetCount - a.streetCount)[0];
  const topStreetLine = formatTopStreetLeadersSentence(region.topStreetNames, {
    prefix: "שמות רחוב בולטים במחוז",
    context: `במחוז ${label}`,
  });
  let quote = `מחוז ${label} — ${formatNumber(region.cityCount)} יישובים ב${UI_SETTLEMENTS_REGISTRY}, מתוכם ${formatNumber(region.citiesWithStreets)} עם רחובות במאגר (${formatNumber(region.streetCount)} רחובות).`;
  const municipalLine =
    municipalBreakdown != null
      ? formatRegionMunicipalBreakdownSentence(label, municipalBreakdown)
      : "";
  if (municipalLine) quote += ` ${municipalLine}`;
  const popLine = formatCbsPopulationRollupSummarySentence(
    r.cbsPopulationSum ?? 0,
    r.cbsPopulationCityCount ?? 0,
    region.cityCount,
    cbsYear,
    { kind: "region", regionNameHe: label },
  );
  if (popLine) quote += ` ${popLine}`;
  if (topCity && topCity.streetCount > 0) {
    quote += ` היישוב עם הכי הרבה רחובות: ${topCity.nameHe} (${formatNumber(topCity.streetCount)}).`;
  }
  if (topStreetLine) quote += ` ${topStreetLine}`;
  quote += ` נכון ל־${generatedAtDate}.`;

  const facts: PageSummaryFact[] = [
    { term: "יישובים במחוז", value: formatNumber(region.cityCount) },
    { term: "עם רחובות", value: formatNumber(region.citiesWithStreets) },
    { term: "רחובות במאגר", value: formatNumber(region.streetCount) },
  ];
  const popFact = cbsPopulationRollupFact(
    r.cbsPopulationSum ?? 0,
    r.cbsPopulationCityCount ?? 0,
    region.cityCount,
    cbsYear,
  );
  if (popFact) facts.push(popFact);
  if (municipalBreakdown?.buckets.length) {
    for (const row of municipalBreakdown.buckets) {
      if (row.count <= 0) continue;
      const typeIds: Record<string, "iriya" | "moam" | "rc-member" | "municipal-missing"> = {
        עירייה: "iriya",
        "מועצה מקומית": "moam",
        "יישוב חבר במועצה אזורית": "rc-member",
        "חסר מעמד מוניציפלי": "municipal-missing",
      };
      const typeId = typeIds[row.bucket];
      facts.push({
        term: row.bucket,
        value: typeId
          ? `<a href="${catalogRegionScopedTypeUrl(label, typeId)}">${formatNumber(row.count)} יישובים</a>`
          : `${formatNumber(row.count)} יישובים`,
      });
    }
    if (municipalBreakdown.distinctRegionalCouncils > 0) {
      facts.push({
        term: "מועצות אזוריות (רשימה)",
        value: `${formatNumber(municipalBreakdown.distinctRegionalCouncils)} <span class="hint">· לפי רשימת הישובים</span>`,
      });
    }
  }
  facts.push(
    { term: "קוד מחוז", value: String(region.regionCode) },
    { term: "תאריך סנכרון", value: generatedAtDate },
  );

  return {
    id: "region-detail-summary",
    title: `סיכום — מחוז ${label}`,
    quote,
    facts,
    hint: `${cbsPopulationRegionRollupPageHint(label)} · <a href="/catalog.html?region=${encodeURIComponent(label)}">קטלוג</a> · <a href="/regions.html">כל המחוזות</a>`,
  };
}

export function buildSettlementTypesPageSummary(): PageSectionSummaryInput {
  const { highlights, match, source } = settlementStats;
  const subDistricts = settlementStats.subDistricts as { subDistrictCode: number }[] | undefined;
  const nafaCount = subDistricts?.length ?? 0;
  const year = source.cbsYear ?? "שנת הקובץ";
  const quote = `לפי הלמ״ס (${year}), ממוזג לסמל יישוב: ${formatNumber(highlights.citiesMunicipal)} עיריות, ${formatNumber(highlights.localCouncilsMunicipal)} מועצות מקומיות, ${formatNumber(highlights.kibbutzForm)} קיבוצים ו־${formatNumber(highlights.moshavForm)} מושבים. ${formatNumber(match.matchedCount)} מתוך ${formatNumber(match.packageCityCount)} יישובים במאגר עם התאמה בקובץ${nafaCount > 0 ? ` · ${formatNumber(nafaCount)} נפות` : ""}.`;
  return {
    id: "settlement-types-summary",
    title: "סיכום — עיריות, קיבוצים ומושבים",
    quote,
    facts: [
      { term: "עיריות", value: formatNumber(highlights.citiesMunicipal) },
      { term: "מועצות מקומיות", value: formatNumber(highlights.localCouncilsMunicipal) },
      { term: "קיבוצים (330)", value: formatNumber(highlights.kibbutzForm) },
      { term: "מושבים (310)", value: formatNumber(highlights.moshavForm) },
      { term: "התאמה לקובץ יישובים", value: `${formatNumber(match.matchedCount)} / ${formatNumber(match.packageCityCount)}` },
      ...(nafaCount > 0 ? [{ term: "נפות (הלמ״ס)", value: formatNumber(nafaCount) }] : []),
    ],
    hint: `נפה ומחוז (${UI_LAMAS}) הם שכבה סטטיסטית — לא אותו דבר כמו מחוז ב${UI_SETTLEMENTS_REGISTRY} · <a href="/regions.html">${UI_REGIONS_PAGE_LINK}</a> · <a href="/councils.html">מועצות</a> · <a href="/catalog.html">קטלוג</a>`,
  };
}

export function buildCouncilsListSummary(): PageSectionSummaryInput {
  const { summary } = councilStats;
  const cbsYear = settlementStats.source.cbsYear ?? null;
  let cbsPopSum = 0;
  let cbsPopCities = 0;
  for (const c of councilStats.councils as CouncilEntry[]) {
    cbsPopSum += c.cbsPopulationSum ?? 0;
    cbsPopCities += c.cbsPopulationCityCount ?? 0;
  }
  let quote = `לפי שיוך למועצה אזורית ברשימת הישובים: ${formatNumber(summary.regionalCouncilCount)} מועצות, ${formatNumber(summary.settlementsUnderCouncils)} יישובים תחת מועצה, ו־${formatNumber(summary.unaffiliatedCount)} יישובים ללא מועצה ברשימה (לרבות עיריות ומועצות מקומיות).`;
  const popLine = formatCbsPopulationRollupSummarySentence(
    cbsPopSum,
    cbsPopCities,
    summary.settlementsUnderCouncils,
    cbsYear,
    { kind: "councils-list" },
  );
  if (popLine) quote += ` ${popLine}`;
  const facts: PageSummaryFact[] = [
    { term: "מועצות אזוריות", value: formatNumber(summary.regionalCouncilCount) },
    { term: "יישובים תחת מועצה", value: formatNumber(summary.settlementsUnderCouncils) },
    { term: "קוד מועצה 0", value: formatNumber(summary.unaffiliatedCount) },
    { term: "תאריך נתונים", value: councilStats.generatedAt.slice(0, 10) },
  ];
  const popFact = cbsPopulationRollupFact(
    cbsPopSum,
    cbsPopCities,
    summary.settlementsUnderCouncils,
    cbsYear,
  );
  if (popFact) facts.splice(3, 0, popFact);
  return {
    id: "councils-list-summary",
    title: "סיכום — מועצות אזוריות",
    quote,
    facts,
    hint: `${cbsPopulationCouncilsListPageHint()} · <a href="/settlement-types.html">סוגי יישוב</a> · <a href="/catalog.html">קטלוג</a>`,
  };
}

export type CouncilEntry = (typeof councilStats.councils)[number];

export function buildCouncilDetailSummary(
  council: CouncilEntry,
  generatedAtDate?: string,
): PageSectionSummaryInput {
  const label = displayHebrew(council.councilName);
  const c = council as CouncilEntry & {
    cbsPopulationSum?: number;
    cbsPopulationCityCount?: number;
    topStreetNames?: { nameHe: string; localityCount: number }[];
  };
  const cbsYear = settlementStats.source.cbsYear ?? null;
  const topCity = [...council.cities].sort((a, b) => b.streetCount - a.streetCount)[0];
  const topStreetLine = formatTopStreetLeadersSentence(c.topStreetNames ?? [], {
    prefix: "שמות רחוב בולטים במועצה",
    context: `במועצה ${label}`,
  });
  let quote = `מועצה אזורית ${label} (קוד ${council.councilCode}): ${formatNumber(council.cityCount)} יישובים במאגר, ${formatNumber(council.citiesWithStreets)} עם רחובות, ${formatNumber(council.streetCount)} רחובות — לפי רשימת הישובים ב-data.gov.il.`;
  const popLine = formatCbsPopulationRollupSummarySentence(
    c.cbsPopulationSum ?? 0,
    c.cbsPopulationCityCount ?? 0,
    council.cityCount,
    cbsYear,
    { kind: "council", councilNameHe: label },
  );
  if (popLine) quote += ` ${popLine}`;
  const regions = summarizeCouncilRegions(council.cities);
  const regionSentence = formatCouncilRegionsSummarySentence(regions);
  if (regionSentence) quote += ` ${regionSentence}`;
  if (topCity && topCity.streetCount > 0 && council.cityCount >= 2) {
    quote += ` היישוב עם הכי הרבה רחובות: ${topCity.nameHe} (${formatNumber(topCity.streetCount)}).`;
  }
  if (topStreetLine) quote += ` ${topStreetLine}`;
  if (generatedAtDate) quote += ` נכון ל־${generatedAtDate}.`;
  const facts: PageSummaryFact[] = [
    { term: "קוד מועצה", value: String(council.councilCode) },
    { term: "יישובים", value: formatNumber(council.cityCount) },
    { term: "עם רחובות", value: formatNumber(council.citiesWithStreets) },
    { term: "רחובות", value: formatNumber(council.streetCount) },
  ];
  const popFact = cbsPopulationRollupFact(
    c.cbsPopulationSum ?? 0,
    c.cbsPopulationCityCount ?? 0,
    council.cityCount,
    cbsYear,
  );
  if (popFact) facts.push(popFact);
  facts.push(councilRegionsFact(regions));
  return {
    id: "council-detail-summary",
    title: `סיכום — ${label}`,
    quote,
    facts,
    hint: `${cbsPopulationCouncilRollupPageHint(label)} · <a href="/catalog.html?council=${council.councilCode}">כל היישובים במועצה</a> · <a href="/councils.html">רשימת מועצות</a>`,
  };
}

export function buildStreetNamesHubSummary(
  manifest: DataManifest,
  indexEntryCount?: number,
): PageSectionSummaryInput {
  const top = manifest.built.topStreetNamesByLocality ?? [];
  const citiesWithStreets = Object.keys(manifest.built.streetCountByCity).length;
  const leaderLine = formatTopStreetLeadersSentence(top, {
    prefix: "מובילים בדירוג",
    context: "במאגר",
  });
  let quote = `דירוג שמות רחוב בישראל לפי מספר יישובים — כל יישוב נספר פעם אחת לכל שם רשמי. ${formatNumber(citiesWithStreets)} יישובים עם רחובות, ${formatNumber(manifest.built.uniqueStreetCount)} שמות ייחודיים`;
  if (indexEntryCount != null) {
    quote += `, ${formatNumber(indexEntryCount)} שמות בדירוג הארצי`;
  }
  quote += ".";
  if (leaderLine) quote += ` ${leaderLine}`;
  quote += ` נכון ל־${manifest.built.generatedAtDate}.`;

  return {
    id: "street-hub-summary",
    title: "סיכום — שמות רחוב בישראל",
    quote,
    facts: [
      { term: "יישובים עם רחובות", value: formatNumber(citiesWithStreets) },
      { term: "שמות רחוב ייחודיים", value: formatNumber(manifest.built.uniqueStreetCount) },
      {
        term: "שמות בדירוג",
        value: indexEntryCount != null ? formatNumber(indexEntryCount) : "—",
      },
      { term: "תאריך סנכרון", value: manifest.built.generatedAtDate },
    ],
    hint: 'חיפוש למעלה → עמוד פירוט לכל שם · <a href="/regions.html">לפי מחוז</a> · <a href="/catalog.html">יישובים</a>',
  };
}

const CITY_MAHUZ_TOOLTIP = `מחוז ברשימת הישובים (${UI_SETTLEMENTS_REGISTRY}) — לא אותו דבר כמו מועצה אזורית`;

export function buildCityPageSummary(
  city: City,
  streetCount: number,
  cbs: CitySettlementTypeMeta | undefined,
  cbsYearFallback: number | null,
  options?: { orphanFromSettlementsList?: boolean },
): PageSectionSummaryInput {
  const orphan = options?.orphanFromSettlementsList === true;
  const name = displayHebrew(city.nameHe);
  const region = displayHebrew(city.regionName);
  const regionHref = `/regions.html?region=${encodeURIComponent(region)}`;
  const council = cityCouncilMeta(city.code);
  const councilLabel =
    council?.councilCode && council.councilCode > 0 && council.councilName
      ? displayHebrew(council.councilName)
      : null;

  let quote: string;
  if (orphan) {
    quote = `${name} — קוד יישוב ${city.code} בקובץ הרחובות של הרשות. במאגר מופיעים ${formatNumber(streetCount)} רחובות. אין שורה מתאימה ב${UI_SETTLEMENTS_REGISTRY} (מחוז, מועצה ואוכלוסייה לא זמינים).`;
  } else {
    quote = `${name} — יישוב במחוז ${region} (קוד ${city.code})`;
    if (councilLabel) {
      quote += `, חבר במועצה האזורית ${councilLabel}`;
    } else if (
      cbs?.municipalBucket === "עירייה" ||
      cbs?.municipalBucket === "מועצה מקומית"
    ) {
      quote += ` (${cbs.municipalBucket} — לא תחת מועצה אזורית ברשימת הישובים)`;
    }
    quote += `. במאגר מופיעים ${formatNumber(streetCount)} רחובות מ${UI_SETTLEMENTS_REGISTRY}.`;
  }

  const facts: PageSummaryFact[] = [
    { term: "רחובות במאגר", value: formatNumber(streetCount) },
    { term: "קוד יישוב", value: String(city.code) },
  ];

  if (orphan) {
    facts.push({
      term: "רשימת יישובים",
      value: `לא ברשימה הרשמית — קוד קיים בקובץ הרחובות בלבד`,
    });
  } else {
    facts.push({
      term: "מחוז",
      value: `<a href="${regionHref}" title="${CITY_MAHUZ_TOOLTIP}">${hebrewLabelHtml(region)}</a>`,
    });
  }

  if (council?.councilCode && council.councilCode > 0 && council.councilName) {
    facts.push({
      term: "מועצה אזורית",
      value: `<a href="${councilPageUrl(council.councilCode)}" title="שיוך למועצה אזורית ברשימת הישובים">${hebrewLabelHtml(council.councilName)}</a> <span class="hint">קוד ${council.councilCode}</span> · <a href="${catalogCouncilUrl(council.councilCode)}">קטלוג</a>`,
    });
  }

  if (cbs?.population != null && cbs.population > 0) {
    const year = defaultCbsPopulationYear(cbs.populationYear, cbsYearFallback);
    quote += ` ${formatCbsCityPopulationSummarySentence(name, cbs.population, year)}`;
    facts.push({
      term: "תושבים (הלמ״ס)",
      value: year ? `${formatNumber(cbs.population)} · ${year}` : formatNumber(cbs.population),
    });
    if (cbs.settlementFormShort) {
      facts.push({ term: "צורת יישוב", value: cbs.settlementFormShort });
    }
    if (cbs.subDistrictName && cbs.subDistrictCode != null) {
      facts.push({
        term: "נפה (הלמ״ס)",
        value: `<a href="${settlementTypesSubDistrictUrl(cbs.subDistrictCode)}">${subDistrictNameHe(cbs.subDistrictName)}</a>${
          cbs.districtNameCbs ? ` · מחוז ${cbs.districtNameCbs}` : ""
        }`,
      });
    }
  } else if (cbs?.settlementFormShort) {
    facts.push({ term: "צורת יישוב (הלמ״ס)", value: cbs.settlementFormShort });
  }

  const hintParts = [
    `מחוז ומועצה אזורית הם שני שיוכים נפרדים ברשימת הישובים — יישוב יכול להיות במחוז חיפה ועדיין תחת מועצה אזורית אחרת.`,
  ];
  if (cbs?.population != null && cbs.population > 0) {
    hintParts.push(cbsPopulationCityPageHint());
  }

  return {
    id: "city-page-summary",
    title: `סיכום — ${name}`,
    quote,
    facts,
    hint: hintParts.join(" · "),
  };
}

export function buildExportPageSummary(cityCount: number, manifest: DataManifest): PageSectionSummaryInput {
  const cov = streetCoverageStats(manifest);
  const quote = `הורדת נתונים לפי הבחירה למטה — עד ${formatNumber(cityCount)} יישובים ברשימה הרשמית, עד ${formatNumber(cov.officialWithStreets)} עם רחובות במאגר, ו־${formatNumber(manifest.built.uniqueStreetCount)} שמות רחוב ייחודיים בסך הכל. פורמטים: CSV, JSON, טקסט · data.gov.il · ${manifest.built.generatedAtDate}.`;
  const facts: PageSummaryFact[] = [
    { term: "יישובים (מקס׳ ברשימה)", value: formatNumber(cityCount) },
    { term: "יישובים עם רחובות במאגר", value: formatNumber(cov.officialWithStreets) },
    { term: "שמות רחוב ייחודיים", value: formatNumber(manifest.built.uniqueStreetCount) },
    { term: "פורמטים", value: "CSV · JSON · טקסט" },
    { term: "תאריך סנכרון", value: manifest.built.generatedAtDate },
  ];
  const hintParts = [
    '<a href="/catalog.html">יישובים</a>',
    '<a href="/street.html">שמות רחוב</a>',
    'סינון <a href="/catalog.html">מחוז / מועצה</a>',
    '<a href="/">סקירת מאגר</a>',
  ];
  if (cov.officialWithoutStreets > 0 || cov.orphans.length > 0) {
    hintParts.push(
      '<a href="/#geo-q-streets-coverage" title="למה מספר היישובים שונה מקובץ הרחובות?">פערים בין רשימות</a>',
    );
  }
  return {
    id: "export-summary",
    title: "סיכום — הורדת נתונים",
    quote,
    facts,
    hint: `לעיון בדפדפן: ${hintParts.join(" · ")}`,
  };
}