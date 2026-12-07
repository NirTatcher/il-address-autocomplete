import { CBS_POPULATION_TOOLTIP } from "./cbs-population-copy";
import { formatNumber } from "./dataset-insights";
import { escapeHtml, hebrewLabelHtml } from "./hebrew-display";
import { citySettlementTypeMeta } from "./settlement-type-urls";
import { cityPageUrl } from "./data-urls";

export type LamasPopulationGapReason = "no-cbs-row" | "no-population";

export function cityLamasPopulation(cityCode: number): number | null {
  const meta = citySettlementTypeMeta(cityCode);
  if (!meta?.population || meta.population <= 0) return null;
  return meta.population;
}

/** For descending table sort — missing population sorts as 0 (end of list). */
export function lamasPopulationSortKey(cityCode: number): number {
  return cityLamasPopulation(cityCode) ?? 0;
}

export function lamasPopulationGapReason(cityCode: number): LamasPopulationGapReason | null {
  if (cityLamasPopulation(cityCode) != null) return null;
  return citySettlementTypeMeta(cityCode) ? "no-population" : "no-cbs-row";
}

export function listLamasPopulationGaps(
  cities: { code: number; nameHe: string }[],
): { code: number; nameHe: string; reason: LamasPopulationGapReason }[] {
  return cities
    .map((c) => {
      const reason = lamasPopulationGapReason(c.code);
      return reason ? { ...c, reason } : null;
    })
    .filter((x): x is { code: number; nameHe: string; reason: LamasPopulationGapReason } => x != null);
}

export function renderLamasPopulationTableCell(cityCode: number): string {
  const pop = cityLamasPopulation(cityCode);
  const tip = escapeHtml(CBS_POPULATION_TOOLTIP);
  if (pop != null) {
    return `<span title="${tip}">${formatNumber(pop)}</span>`;
  }
  const reason = lamasPopulationGapReason(cityCode);
  if (reason === "no-cbs-row") {
    return `<span class="hint" title="אין שורה מתאימה בקובץ היישובים של הלמ״ס">—</span>`;
  }
  if (reason === "no-population") {
    return `<span class="hint" title="קובץ הלמ״ס ללא אומדן אוכלוסייה ליישוב זה">—</span>`;
  }
  return `<span class="hint">—</span>`;
}

const GAP_NOTICE_MAX_NAMES = 6;

function gapReasonShortLabel(reason: LamasPopulationGapReason): string {
  return reason === "no-cbs-row" ? "אין שורה בקובץ הלמ״ס" : "ללא אומדן אוכלוסייה בקובץ";
}

export function renderLamasPopulationGapNotice(cities: { code: number; nameHe: string }[]): string {
  const gaps = listLamasPopulationGaps(cities);
  if (gaps.length === 0) return "";
  const shown = gaps.slice(0, GAP_NOTICE_MAX_NAMES);
  const rest = gaps.length - shown.length;
  const items = shown
    .map((g) => {
      const reason = `<span class="hint">— ${gapReasonShortLabel(g.reason)}</span>`;
      return `<a href="${cityPageUrl(g.code)}">${hebrewLabelHtml(g.nameHe)}</a> <span class="hint" dir="ltr">(${g.code})</span> ${reason}`;
    })
    .join(" · ");
  const tail = rest > 0 ? ` · ועוד ${formatNumber(rest)} יישובים` : "";
  return `<p class="hint lamas-pop-gap-notice">לא נכללו בסיכום סך התושבים (${formatNumber(gaps.length)}): ${items}${tail}.</p>`;
}

export function geoCityTableRowSortAttrs(code: number, nameHe: string, streetCount: number): string {
  const nameKey = escapeHtml(nameHe);
  return `data-sort-name="${nameKey}" data-sort-streets="${streetCount}" data-sort-population="${lamasPopulationSortKey(code)}"`;
}