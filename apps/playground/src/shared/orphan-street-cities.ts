import type { City, DataManifest, OrphanStreetCity } from "@il-address/core";
import { cityPageUrl } from "./data-urls";
import { escapeHtml } from "./hebrew-display";
import { formatNumber } from "./dataset-insights";

export function orphanStreetCitiesFromManifest(manifest: DataManifest): OrphanStreetCity[] {
  return manifest.built.orphanStreetCityCodes ?? [];
}

export function orphanSettlementCodeSet(manifest: DataManifest): Set<number> {
  return new Set(orphanStreetCitiesFromManifest(manifest).map((o) => o.code));
}

export function isOrphanSettlementCode(code: number, manifest: DataManifest): boolean {
  return orphanSettlementCodeSet(manifest).has(code);
}

export const ORPHAN_SETTLEMENTS_LIST_LABEL = "לא ברשימת הישובים הרשמית";

export function officialSettlementCount(manifest: DataManifest): number {
  return manifest.built.cityCount;
}

/** Counts from manifest — official יישובים vs קובץ הרחובות vs orphans. */
export type StreetCoverageStats = {
  streetFileCodeCount: number;
  officialCount: number;
  officialWithStreets: number;
  officialWithoutStreets: number;
  orphans: OrphanStreetCity[];
};

export function streetCoverageStats(manifest: DataManifest): StreetCoverageStats {
  const orphans = orphanStreetCitiesFromManifest(manifest);
  const streetFileCodeCount = Object.keys(manifest.built.streetCountByCity).length;
  const officialCount = officialSettlementCount(manifest);
  const officialWithStreets = streetFileCodeCount - orphans.length;
  const officialWithoutStreets = Math.max(0, officialCount - officialWithStreets);
  return {
    streetFileCodeCount,
    officialCount,
    officialWithStreets,
    officialWithoutStreets,
    orphans,
  };
}

/** Short explainer for overview hints (link to FAQ for detail). */
export function orphanSettlementsSourceNote(): string {
  return "ב־data.gov.il יש שני קבצים נפרדים — יישובים ורחובות — ולפעמים קוד מופיע באחד בלי השני.";
}

/** Inline list for hints / FAQ: name (code). */
export function formatOrphanStreetCitiesList(orphans: OrphanStreetCity[]): string {
  return orphans
    .map(
      (o) =>
        `<a href="${cityPageUrl(o.code)}">${escapeHtml(o.nameHe)}</a> <span dir="ltr">(קוד ${o.code}, ${formatNumber(o.streetCount)} רחובות)</span>`,
    )
    .join(", ");
}

export function formatSettlementLinkShortList(
  items: ReadonlyArray<{ code: number; nameHe: string }>,
): string {
  if (items.length === 0) return "";
  if (items.length === 1) {
    const o = items[0]!;
    return `<a href="${cityPageUrl(o.code)}">${escapeHtml(o.nameHe)}</a>`;
  }
  const last = items[items.length - 1]!;
  const rest = items
    .slice(0, -1)
    .map((o) => `<a href="${cityPageUrl(o.code)}">${escapeHtml(o.nameHe)}</a>`)
    .join(", ");
  return `${rest} ו<a href="${cityPageUrl(last.code)}">${escapeHtml(last.nameHe)}</a>`;
}

export function formatOrphanStreetCitiesShortList(orphans: OrphanStreetCity[]): string {
  return formatSettlementLinkShortList(orphans);
}

/** Official יישובים in cities.json with no rows in the streets file yet. */
export function officialCitiesWithoutStreetFiles(cities: City[], manifest: DataManifest): City[] {
  const streetCountByCity = manifest.built.streetCountByCity;
  return cities
    .filter((city) => !(streetCountByCity[String(city.code)] ?? 0))
    .sort((a, b) => a.code - b.code);
}

export function renderOrphanStreetCitiesHint(manifest: DataManifest, cities: City[]): string {
  const cov = streetCoverageStats(manifest);
  const withoutStreetFiles = officialCitiesWithoutStreetFiles(cities, manifest);
  if (cov.orphans.length === 0 && withoutStreetFiles.length === 0) return "";
  const parts: string[] = [
    `${formatNumber(cov.streetFileCodeCount)} קודים עם רחובות במאגר`,
    `${formatNumber(cov.officialWithStreets)} ברשימת הישובים הרשמית`,
  ];
  if (cov.orphans.length > 0) {
    parts.push(`בלי שורה ברשימה: ${formatOrphanStreetCitiesShortList(cov.orphans)}`);
  }
  if (withoutStreetFiles.length > 0) {
    parts.push(`בלי רחובות בקובץ: ${formatSettlementLinkShortList(withoutStreetFiles)}`);
  }
  return `<p class="hint overview-status__orphan-hint">${parts.join(" · ")}. <a href="/#geo-q-streets-coverage">למה?</a></p>`;
}

export function buildStreetsCoverageFaqAnswer(manifest: DataManifest, cities: City[]): string {
  const cov = streetCoverageStats(manifest);
  const withoutStreetFiles = officialCitiesWithoutStreetFiles(cities, manifest);
  const parts = [
    `בקובץ הרחובות ב־data.gov.il יש ${formatNumber(cov.streetFileCodeCount)} קודי יישוב עם רחובות.`,
    `מבין ${formatNumber(cov.officialCount)} יישובים ברשימה הרשמית — ל־${formatNumber(cov.officialWithStreets)} יש רחובות בקובץ.`,
  ];
  if (withoutStreetFiles.length > 0) {
    parts.push(
      `${formatSettlementLinkShortList(withoutStreetFiles)} — ברשימת הישובים הרשמית, עדיין בלי רחובות בקובץ הרחובות.`,
    );
  }
  if (cov.orphans.length > 0) {
    parts.push(
      `${formatOrphanStreetCitiesShortList(cov.orphans)} — מופיעים בקובץ הרחובות בלי שורה ברשימת הישובים; אפשר למצוא אותם ב<a href="/catalog.html">קטלוג</a> האתר.`,
    );
  }
  return parts.join(" ");
}
