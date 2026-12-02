import { formatNumber } from "./dataset-insights";
import { streetPageUrl } from "./data-urls";

export function streetInsightLink(nameHe: string, localityCount: number, context?: string): string {
  const title = context
    ? `מופיע ב־${formatNumber(localityCount)} יישובים ${context}`
    : `מופיע ב־${formatNumber(localityCount)} יישובים בארץ`;
  return `<a href="${streetPageUrl(nameHe)}" title="${title}">${nameHe}</a>`;
}

type RegionCity = { code: number; nameHe: string; streetCount: number };
type RegionStreetName = { nameHe: string; localityCount: number };

export function renderRegionInsightChips(
  regionName: string,
  cities: RegionCity[],
  topStreetNames: RegionStreetName[],
): string {
  const topCity = [...cities].sort((a, b) => b.streetCount - a.streetCount)[0];
  const items: string[] = [];

  if (topCity && topCity.streetCount > 0) {
    items.push(
      `<li><span class="insight-chips__label">הכי הרבה רחובות</span> <a href="/city.html?code=${topCity.code}">${topCity.nameHe}</a> <span class="insight-chips__meta">(${formatNumber(topCity.streetCount)})</span></li>`,
    );
  }

  for (const row of topStreetNames.slice(0, 3)) {
    items.push(
      `<li><span class="insight-chips__label">שם נפוץ במחוז</span> ${streetInsightLink(row.nameHe, row.localityCount, `במחוז ${regionName}`)} <span class="insight-chips__meta">(${formatNumber(row.localityCount)} יישובים)</span></li>`,
    );
  }

  if (!items.length) return "";

  return `<ul class="insight-chips" role="list">${items.join("")}</ul>`;
}

export function renderCityInsightChips(options: {
  streetCount: number;
  aliasTotal: number;
  streetsWithAliases: number;
  maxAliasStreet: { nameHe: string; count: number } | null;
  regionName: string;
  regionStreetLeader?: { nameHe: string; localityCount: number } | null;
}): string {
  const items: string[] = [
    `<li><span class="insight-chips__label">רחובות רשומים</span> <span class="insight-chips__meta">${formatNumber(options.streetCount)}</span></li>`,
  ];

  if (options.aliasTotal > 0) {
    items.push(
      `<li><span class="insight-chips__label">כינויים</span> <span class="insight-chips__meta" title="ב־${formatNumber(options.streetsWithAliases)} רחובות">${formatNumber(options.aliasTotal)} סה״כ</span></li>`,
    );
  }

  if (options.maxAliasStreet && options.maxAliasStreet.count > 0) {
    items.push(
      `<li><span class="insight-chips__label">הכי הרבה כינויים</span> <span title="${options.maxAliasStreet.count} כינויים">${options.maxAliasStreet.nameHe}</span></li>`,
    );
  }

  if (options.regionStreetLeader) {
    const r = options.regionStreetLeader;
    items.push(
      `<li><span class="insight-chips__label">נפוץ במחוז ${options.regionName}</span> ${streetInsightLink(r.nameHe, r.localityCount, `במחוז ${options.regionName}`)}</li>`,
    );
  }

  return `<ul class="insight-chips" role="list">${items.join("")}</ul>`;
}