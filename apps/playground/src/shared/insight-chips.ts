import { cityLamasPopulation } from "./city-lamas-population";
import { councilPageUrl } from "./council-urls";
import { formatNumber } from "./dataset-insights";
import { streetPageUrl, cityPageUrl } from "./data-urls";
import { displayHebrew } from "./hebrew-display";
import { hebrewLabelHtml } from "./hebrew-display";
import { settlementTypesSubDistrictUrl, subDistrictNameHe } from "./subdistrict-urls";
import type { CityChangelogHit } from "./changelog-city";
import settlementStats from "@il-address/site-data/settlement-type-stats.json";
import {
  pushRegionMunicipalInsightChips,
  type RegionMunicipalBreakdown,
} from "./region-municipal-breakdown";
import {
  CBS_POPULATION_TOOLTIP,
  defaultCbsPopulationYear,
  renderCbsPopulationSourceLabel,
  renderInsightPopulationSumChip,
} from "./cbs-population-copy";
import { escapeHtml } from "./hebrew-display";
import {
  formatHebrewNameList,
  streetNameCountTiers,
  tierWorthShowingAsLeader,
  topTierStreetNames,
  type StreetNameByLocality,
} from "./top-street-names";

export function pushStreetNameLeaderChips(
  items: string[],
  topStreetNames: StreetNameByLocality[],
  options: { scopeLabel: string; contextIn: string },
): void {
  const tiers = streetNameCountTiers(topStreetNames);
  let tiersShown = 0;
  for (const tier of tiers) {
    if (!tierWorthShowingAsLeader(tier)) break;
    if (tiersShown >= 3) break;
    const rank = tiersShown + 1;
    const count = tier[0]!.localityCount;
    const scope = options.scopeLabel;
    const label =
      tier.length > 1
        ? rank === 1
          ? `תיקו בראש ה${scope}`
          : `תיקו למקום ${rank}`
        : rank === 1
          ? `שם נפוץ ב${scope}`
          : `מקום ${rank} ב${scope}`;
    const links =
      tier.length > 1
        ? tier
            .map((row) => streetInsightLink(row.nameHe, row.localityCount, options.contextIn))
            .join(", ")
        : streetInsightLink(tier[0]!.nameHe, count, options.contextIn);
    items.push(
      `<li>${
        rank <= 3 && tier.length === 1
          ? `<span class="insight-chips__rank" dir="ltr" aria-hidden="true">#${rank}</span>`
          : ""
      }<span class="insight-chips__label">${label}</span> ${links} <span class="insight-chips__meta">(${formatNumber(count)} יישובים)</span></li>`,
    );
    tiersShown += 1;
  }
}

/** One leading tier of street names in a geographic/admin scope (מועצה, צורת יישוב, …). */
export function pushScopedStreetLeaderChip(
  items: string[],
  rows: StreetNameByLocality[] | null | undefined,
  options: { label: string; contextIn: string },
): void {
  if (!rows?.length) return;
  const leaders = topTierStreetNames(rows);
  if (!tierWorthShowingAsLeader(leaders)) return;
  const count = leaders[0]!.localityCount;
  if (leaders.length === 1) {
    items.push(
      `<li><span class="insight-chips__label">${options.label}</span> ${streetInsightLink(leaders[0]!.nameHe, count, options.contextIn)} <span class="insight-chips__meta">(${formatNumber(count)} יישובים)</span></li>`,
    );
    return;
  }
  const links = leaders.map((r) => streetInsightLink(r.nameHe, r.localityCount, options.contextIn)).join(", ");
  items.push(
    `<li><span class="insight-chips__label">תיקו — ${options.label}</span> ${links} <span class="insight-chips__meta">(${formatNumber(count)} יישובים לכל שם)</span></li>`,
  );
}

export function streetInsightLink(nameHe: string, localityCount: number, context?: string): string {
  const title = context
    ? `מופיע ב־${formatNumber(localityCount)} יישובים ${context}`
    : `מופיע ב־${formatNumber(localityCount)} יישובים בארץ`;
  return `<a href="${streetPageUrl(nameHe)}" title="${title}">${nameHe}</a>`;
}

type RegionCity = { code: number; nameHe: string; streetCount: number };
type RegionStreetName = StreetNameByLocality;

export function renderRegionInsightChips(options: {
  regionName: string;
  cities: RegionCity[];
  topStreetNames: RegionStreetName[];
  municipalBreakdown?: RegionMunicipalBreakdown | null;
  cbsPopulationSum?: number;
  cbsPopulationCityCount?: number;
  cityCount?: number;
}): string {
  const { regionName, cities, topStreetNames } = options;
  const topCity = [...cities].sort((a, b) => b.streetCount - a.streetCount)[0];
  const items: string[] = [];

  if (
    options.cbsPopulationSum != null &&
    options.cbsPopulationSum > 0 &&
    options.cbsPopulationCityCount != null &&
    options.cbsPopulationCityCount > 0
  ) {
    const total = options.cityCount ?? cities.length;
    const year = settlementStats.source.cbsYear ?? "";
    const detail = `<span class="insight-chips__detail">הלמ״ס ${year} · ${formatNumber(options.cbsPopulationCityCount)}/${formatNumber(total)} יישובים</span>`;
    items.push(renderInsightPopulationSumChip(options.cbsPopulationSum, detail));
  }

  if (topCity && topCity.streetCount > 0) {
    items.push(
      `<li><span class="insight-chips__label">הכי הרבה רחובות</span> <a href="/city.html?code=${topCity.code}">${topCity.nameHe}</a> <span class="insight-chips__meta">(${formatNumber(topCity.streetCount)})</span></li>`,
    );
  }

  pushStreetNameLeaderChips(items, topStreetNames, {
    scopeLabel: "מחוז",
    contextIn: `במחוז ${regionName}`,
  });

  if (options.municipalBreakdown) {
    pushRegionMunicipalInsightChips(items, regionName, options.municipalBreakdown);
  }

  if (!items.length) return "";

  return `<ul class="insight-chips insight-chips--wrap" role="list">${items.join("")}</ul>`;
}

type CouncilCityRow = { code: number; nameHe: string; streetCount: number };

export function renderCouncilInsightChips(options: {
  councilName: string;
  cities: CouncilCityRow[];
  topStreetNames?: StreetNameByLocality[];
  cbsPopulationSum?: number;
  cbsPopulationCityCount?: number;
}): string {
  const items: string[] = [];
  const cityCount = options.cities.length;
  const councilLabel = displayHebrew(options.councilName);
  const topStreet = [...options.cities].sort((a, b) => b.streetCount - a.streetCount)[0];

  if (
    options.cbsPopulationSum != null &&
    options.cbsPopulationSum > 0 &&
    options.cbsPopulationCityCount != null &&
    options.cbsPopulationCityCount > 0
  ) {
    const year = settlementStats.source.cbsYear ?? "";
    const detail = `<span class="insight-chips__detail">הלמ״ס ${year} · ${formatNumber(options.cbsPopulationCityCount)}/${formatNumber(cityCount)} יישובים</span>`;
    items.push(renderInsightPopulationSumChip(options.cbsPopulationSum, detail));
  }

  if (topStreet && topStreet.streetCount > 0 && cityCount >= 2) {
    items.push(
      `<li><span class="insight-chips__label">הכי הרבה רחובות</span> <a href="${cityPageUrl(topStreet.code)}">${topStreet.nameHe}</a> <span class="insight-chips__meta">(${formatNumber(topStreet.streetCount)})</span></li>`,
    );
  }

  let topPop: { code: number; nameHe: string; population: number } | null = null;
  for (const c of options.cities) {
    const pop = cityLamasPopulation(c.code);
    if (pop != null && (!topPop || pop > topPop.population)) {
      topPop = { code: c.code, nameHe: c.nameHe, population: pop };
    }
  }
  if (topPop && cityCount >= 2) {
    items.push(
      `<li><span class="insight-chips__label">הכי הרבה תושבים</span> <a href="${cityPageUrl(topPop.code)}">${topPop.nameHe}</a> <span class="insight-chips__meta" dir="ltr">(${formatNumber(topPop.population)})</span></li>`,
    );
  }

  if (options.topStreetNames?.length) {
    pushStreetNameLeaderChips(items, options.topStreetNames, {
      scopeLabel: "מועצה",
      contextIn: `במועצה ${councilLabel}`,
    });
  }

  if (!items.length) return "";
  return `<ul class="insight-chips insight-chips--wrap" role="list">${items.join("")}</ul>`;
}

function renderCitySyncChip(hit: CityChangelogHit, latestSyncDate?: string): string {
  const isLatest = latestSyncDate === hit.syncDate;
  const when = isLatest ? "בסנכרון האחרון" : `בסנכרון ${hit.syncDate}`;
  const href = `/changes.html#${hit.anchorId}`;

  if (hit.kind === "city_added") {
    return `<li><span class="insight-chips__label">יישוב במאגר</span> <a class="insight-sync-link" href="${href}">${when} <span class="delta-badge">חדש</span></a></li>`;
  }

  if (hit.kind === "first_streets") {
    return `<li><span class="insight-chips__label">רחובות ראשונים</span> <a class="insight-sync-link" href="${href}">${when} <span class="delta-badge delta-badge--up" dir="ltr">+${formatNumber(hit.streetDelta)}</span></a></li>`;
  }

  const delta = hit.streetDelta;
  const badgeClass =
    delta > 0 ? "delta-badge delta-badge--up" : delta < 0 ? "delta-badge delta-badge--down" : "delta-badge";
  const sign = delta > 0 ? `+${formatNumber(delta)}` : formatNumber(delta);
  const detail =
    hit.before !== undefined && hit.after !== undefined
      ? ` <span class="insight-sync-link__counts">מ־${formatNumber(hit.before)} ל־${formatNumber(hit.after)}</span>`
      : "";

  return `<li><span class="insight-chips__label">עדכון יומן</span> <a class="insight-sync-link" href="${href}">${when} <span class="${badgeClass}" dir="ltr">${sign}</span>${detail}</a></li>`;
}

export function renderCityInsightChips(options: {
  streetCount: number;
  aliasTotal: number;
  streetsWithAliases: number;
  maxAliasStreets: { nameHe: string; count: number }[];
  regionName: string;
  regionStreetLeaders?: StreetNameByLocality[] | null;
  lastChangelogHit?: CityChangelogHit | null;
  latestChangelogDate?: string;
  cbsPopulation?: number | null;
  cbsPopulationYear?: number | null;
  cbsSubDistrictCode?: number | null;
  cbsSubDistrictName?: string | null;
  councilCode?: number | null;
  councilName?: string | null;
  peerStreetScopes?: { leaders: StreetNameByLocality[]; label: string; contextIn: string }[];
  orphanFromSettlementsList?: boolean;
}): string {
  const items: string[] = [
    `<li><span class="insight-chips__label">רחובות רשומים</span> <span class="insight-chips__meta">${formatNumber(options.streetCount)}</span></li>`,
  ];

  if (options.orphanFromSettlementsList) {
    items.push(
      `<li><span class="insight-chips__label">רשימת יישובים</span> <span class="insight-chips__meta" title="קוד מופיע בקובץ הרחובות של הרשות בלי שורה בקובץ הישובים">לא ברשימה הרשמית</span></li>`,
    );
  }

  if (options.cbsPopulation != null && options.cbsPopulation > 0) {
    const year = defaultCbsPopulationYear(options.cbsPopulationYear, null);
    items.push(
      `<li class="insight-chips__item--population"><span class="insight-chips__label">תושבים</span><span class="insight-chips__population-line"><span class="insight-chips__meta" title="${escapeHtml(CBS_POPULATION_TOOLTIP)}">${formatNumber(options.cbsPopulation)}</span><span class="hint insight-chips__source">${renderCbsPopulationSourceLabel(year)}</span></span></li>`,
    );
  }

  if (options.cbsSubDistrictName && options.cbsSubDistrictCode != null) {
    const href = settlementTypesSubDistrictUrl(options.cbsSubDistrictCode);
    items.push(
      `<li><span class="insight-chips__label">הלמ״ס</span> <a href="${href}">${hebrewLabelHtml(subDistrictNameHe(options.cbsSubDistrictName))}</a> <span class="insight-chips__meta" dir="ltr">${options.cbsSubDistrictCode}</span></li>`,
    );
  }

  if (options.councilCode != null && options.councilCode > 0 && options.councilName) {
    items.push(
      `<li><span class="insight-chips__label">מועצה אזורית</span> <a href="${councilPageUrl(options.councilCode)}" title="שיוך למועצה אזורית ברשימת הישובים">${hebrewLabelHtml(displayHebrew(options.councilName))}</a> <span class="insight-chips__meta">קוד ${options.councilCode}</span></li>`,
    );
  }

  if (options.aliasTotal > 0) {
    items.push(
      `<li><span class="insight-chips__label">כינויים</span> <span class="insight-chips__meta" title="ב־${formatNumber(options.streetsWithAliases)} רחובות">${formatNumber(options.aliasTotal)} סה״כ</span></li>`,
    );
  }

  const aliasLeaders = options.maxAliasStreets.filter((s) => s.count > 0);
  if (aliasLeaders.length === 1) {
    items.push(
      `<li><span class="insight-chips__label">הכי הרבה כינויים</span> <span title="${aliasLeaders[0]!.count} כינויים">${aliasLeaders[0]!.nameHe}</span></li>`,
    );
  } else if (aliasLeaders.length > 1) {
    items.push(
      `<li><span class="insight-chips__label">תיקו בכינויים</span> <span title="${aliasLeaders[0]!.count} כינויים לכל אחד">${formatHebrewNameList(aliasLeaders.map((s) => s.nameHe), 4)}</span></li>`,
    );
  }

  if (options.regionName.trim()) {
    const ctx = `במחוז ${options.regionName}`;
    pushScopedStreetLeaderChip(items, options.regionStreetLeaders, {
      label: `שם נפוץ ${ctx}`,
      contextIn: ctx,
    });
  }

  for (const scope of options.peerStreetScopes ?? []) {
    pushScopedStreetLeaderChip(items, scope.leaders, {
      label: scope.label,
      contextIn: scope.contextIn,
    });
  }

  if (options.lastChangelogHit) {
    items.push(renderCitySyncChip(options.lastChangelogHit, options.latestChangelogDate));
  }

  return `<ul class="insight-chips" role="list">${items.join("")}</ul>`;
}