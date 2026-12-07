import { formatNumber } from "./dataset-insights";
import { displayHebrew, hebrewLabelHtml } from "./hebrew-display";

export type CouncilRegionRow = { regionName: string; cityCount: number };

export function summarizeCouncilRegions(
  cities: { regionName: string }[],
): CouncilRegionRow[] {
  const tally = new Map<string, number>();
  for (const c of cities) {
    const name = displayHebrew(c.regionName);
    tally.set(name, (tally.get(name) ?? 0) + 1);
  }
  return [...tally.entries()]
    .map(([regionName, cityCount]) => ({ regionName, cityCount }))
    .sort((a, b) => b.cityCount - a.cityCount || a.regionName.localeCompare(b.regionName, "he"));
}

function regionPageUrl(regionName: string): string {
  return `/regions.html?region=${encodeURIComponent(regionName)}`;
}

export function formatCouncilRegionsSummarySentence(regions: CouncilRegionRow[]): string | null {
  if (regions.length === 0) return null;
  if (regions.length === 1) {
    const r = regions[0]!;
    return `כל ${formatNumber(r.cityCount)} היישובים במאגר ממופים למחוז ${r.regionName}.`;
  }
  const parts = regions
    .map((r) => `${r.regionName} (${formatNumber(r.cityCount)})`)
    .join(", ");
  return `יישובי המועצה במאגר מפוזרים ב־${formatNumber(regions.length)} מחוזות: ${parts}.`;
}

export function councilRegionsFact(regions: CouncilRegionRow[]): { term: string; value: string } {
  if (regions.length === 0) {
    return { term: "מחוזות", value: "—" };
  }
  if (regions.length === 1) {
    const r = regions[0]!;
    return {
      term: "מחוז",
      value: `<a href="${regionPageUrl(r.regionName)}">${hebrewLabelHtml(r.regionName)}</a> · ${formatNumber(r.cityCount)} יישובים`,
    };
  }
  const links = regions
    .map(
      (r) =>
        `<a href="${regionPageUrl(r.regionName)}">${hebrewLabelHtml(r.regionName)}</a> (${formatNumber(r.cityCount)})`,
    )
    .join(" · ");
  return {
    term: `${formatNumber(regions.length)} מחוזות`,
    value: links,
  };
}

/** Compact label for councils list table */
export function formatCouncilRegionsListLabel(
  regions: CouncilRegionRow[],
): { html: string; title?: string } {
  if (regions.length === 0) return { html: "—" };
  if (regions.length === 1) {
    const r = regions[0]!;
    return {
      html: `<a href="${regionPageUrl(r.regionName)}">${hebrewLabelHtml(r.regionName)}</a>`,
    };
  }
  const title = regions.map((r) => `${r.regionName} (${r.cityCount})`).join(" · ");
  return {
    html: `${formatNumber(regions.length)} מחוזות`,
    title,
  };
}

export function renderCouncilRegionsChipList(regions: CouncilRegionRow[]): string {
  if (regions.length <= 1) return "";
  const items = regions
    .map(
      (r) =>
        `<li><span class="insight-chips__label">${hebrewLabelHtml(r.regionName)}</span> <span class="insight-chips__meta">${formatNumber(r.cityCount)} יישובים</span> <a class="insight-chips__jump" href="${regionPageUrl(r.regionName)}">למחוז</a></li>`,
    )
    .join("");
  return `<ul class="insight-chips insight-chips--wrap council-regions-chips" role="list">${items}</ul>`;
}