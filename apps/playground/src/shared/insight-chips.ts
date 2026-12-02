import { formatNumber } from "./dataset-insights";
import { streetPageUrl } from "./data-urls";
import type { CityChangelogHit } from "./changelog-city";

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

  for (const [i, row] of topStreetNames.slice(0, 3).entries()) {
    const rank = i + 1;
    items.push(
      `<li><span class="insight-chips__rank" dir="ltr" aria-hidden="true">#${rank}</span><span class="insight-chips__label">שם נפוץ במחוז</span> ${streetInsightLink(row.nameHe, row.localityCount, `במחוז ${regionName}`)} <span class="insight-chips__meta">(${formatNumber(row.localityCount)} יישובים)</span></li>`,
    );
  }

  if (!items.length) return "";

  return `<ul class="insight-chips" role="list">${items.join("")}</ul>`;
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
  maxAliasStreet: { nameHe: string; count: number } | null;
  regionName: string;
  regionStreetLeader?: { nameHe: string; localityCount: number } | null;
  lastChangelogHit?: CityChangelogHit | null;
  latestChangelogDate?: string;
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

  if (options.lastChangelogHit) {
    items.push(renderCitySyncChip(options.lastChangelogHit, options.latestChangelogDate));
  }

  return `<ul class="insight-chips" role="list">${items.join("")}</ul>`;
}