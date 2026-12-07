import type { DataManifest, OrphanStreetCity } from "@il-address/core";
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

export function formatOrphanStreetCitiesShortList(orphans: OrphanStreetCity[]): string {
  if (orphans.length === 0) return "";
  if (orphans.length === 1) {
    const o = orphans[0]!;
    return `<a href="${cityPageUrl(o.code)}">${escapeHtml(o.nameHe)}</a>`;
  }
  const last = orphans[orphans.length - 1]!;
  const rest = orphans
    .slice(0, -1)
    .map((o) => `<a href="${cityPageUrl(o.code)}">${escapeHtml(o.nameHe)}</a>`)
    .join(", ");
  return `${rest} ו<a href="${cityPageUrl(last.code)}">${escapeHtml(last.nameHe)}</a>`;
}

export function renderOrphanStreetCitiesHint(manifest: DataManifest): string {
  const orphans = orphanStreetCitiesFromManifest(manifest);
  if (orphans.length === 0) return "";
  const withStreets = Object.keys(manifest.built.streetCountByCity).length;
  const official = officialSettlementCount(manifest);
  const names = formatOrphanStreetCitiesShortList(orphans);
  return `<p class="hint overview-status__orphan-hint">${formatNumber(withStreets)} קודים עם רחובות במאגר, ${formatNumber(official)} מהם ברשימת הישובים הרשמית. בלי שורה ברשימה: ${names}. <a href="/#geo-q-streets-coverage">למה?</a></p>`;
}

export function buildStreetsCoverageFaqAnswer(
  officialCityCount: number,
  citiesWithStreetFiles: number,
  citiesWithoutStreets: number,
  manifest: DataManifest,
): string {
  const orphans = orphanStreetCitiesFromManifest(manifest);
  const official = formatNumber(officialCityCount);
  const withStreets = formatNumber(citiesWithStreetFiles);

  if (orphans.length === 0) {
    return `${withStreets} יישובים עם רחובות במאגר — לפי קובץ הרחובות ב־data.gov.il. ברשימה הרשמית ${official} יישובים; ל־${formatNumber(citiesWithoutStreets)} אין רחובות בקובץ כרגע.`;
  }

  const names = formatOrphanStreetCitiesShortList(orphans);
  return [
    `${withStreets} קודי יישוב עם רחובות במאגר (ממוצע לפי קובץ הרחובות ב־data.gov.il).`,
    `${official} מהם מופיעים ברשימת הישובים הרשמית — לכולם יש רחובות בקובץ כרגע.`,
    `${names} — לא ברשימת הישובים הרשמית, רק בקובץ הרחובות. בקטלוג האתר אפשר לחפש אותם.`,
  ].join(" ");
}
