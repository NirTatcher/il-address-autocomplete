import { UI_POPULATION_AUTHORITY } from "./data-source-copy";
import { formatNumber } from "./dataset-insights";
import { escapeHtml } from "./hebrew-display";

/** Hover / title — full caveat (main UI copy stays confident). */
export const CBS_POPULATION_TOOLTIP =
  "נתון אוכלוסייה מקובץ היישובים של הלמ״ס — אומדן ארעי שעשוי להתעדכן בפרסום מאוחר יותר. לא מגיע מרשימת הישובים של רשות האוכלוסין וההגירה.";

const CBS_POPULATION_CAVEAT_INLINE =
  "אומדן ארעי מקובץ היישובים של הלמ״ס, עשוי להתעדכן בפרסום מאוחר יותר";

export function cbsPopulationCityPageHint(): string {
  return `${CBS_POPULATION_CAVEAT_INLINE} — לא מסונכרן עם רשימת הרחובות מ${UI_POPULATION_AUTHORITY}.`;
}

export function cbsPopulationRegionRollupPageHint(regionNameHe: string): string {
  return `${CBS_POPULATION_CAVEAT_INLINE}. סכום ליישובי מחוז ${regionNameHe} שבמאגר — לא סך תושבי המחוז הרשמי.`;
}

export function cbsPopulationRegionsListPageHint(): string {
  return `${CBS_POPULATION_CAVEAT_INLINE}. סכום ליישובים במאגר לפי מחוזות הרשימה הרשמית — לא סך האוכלוסייה במדינה.`;
}

export function cbsPopulationCouncilRollupPageHint(councilNameHe: string): string {
  return `${CBS_POPULATION_CAVEAT_INLINE}. סכום ליישובי המועצה שבמאגר — לא פרסום רשמי של המועצה (${councilNameHe}).`;
}

export function cbsPopulationCouncilsListPageHint(): string {
  return `${CBS_POPULATION_CAVEAT_INLINE}. סכום ליישובים תחת מועצות אזוריות במאגר בלבד.`;
}

export function cbsPopulationRollupTooltip(): string {
  return `${CBS_POPULATION_TOOLTIP} סכום מצטבר ליישובים במאגר — לא פרסום רשמי של מחוז, נפה או מועצה.`;
}

export function defaultCbsPopulationYear(
  year: number | null | undefined,
  fallback: number | null | undefined,
): number | null {
  if (typeof year === "number") return year;
  if (typeof fallback === "number") return fallback;
  return null;
}

/** Inline source label with native tooltip. */
export function renderCbsPopulationSourceLabel(year: number | null): string {
  const tip = escapeHtml(CBS_POPULATION_TOOLTIP);
  const parts = year ? `עדכון הלמ״ס ${year}` : "עדכון הלמ״ס";
  return `<span class="cbs-pop-meta" title="${tip}">${parts}</span>`;
}

/** Legacy inline phrase; prefer {@link formatCbsCityPopulationSummarySentence} in summaries. */
export function formatCbsPopulationPlain(count: number, year: number | null): string {
  const base = `כ־${formatNumber(count)} תושבים (אומדן ארעי`;
  return year ? `${base}, הלמ״ס ${year})` : `${base})`;
}

/** Confident lead sentence for a city page סיכום (caveats belong in hint/tooltip). */
export function formatCbsCityPopulationSummarySentence(
  cityNameHe: string,
  count: number,
  year: number | null,
): string {
  const population = formatNumber(count);
  if (year) {
    return `לפי העדכון האחרון של הלמ״ס לשנת ${year} מספר התושבים ביישוב ${cityNameHe} עומד על ${population}.`;
  }
  return `לפי העדכון האחרון של הלמ״ס מספר התושבים ביישוב ${cityNameHe} עומד על ${population}.`;
}

export type CbsPopulationRollupScope =
  | { kind: "region"; regionNameHe: string }
  | { kind: "council"; councilNameHe: string }
  | { kind: "regions-list" }
  | { kind: "councils-list" };

function lamasUpdatePhrase(year: number | null): string {
  return year ? `לפי העדכון האחרון של הלמ״ס לשנת ${year}` : "לפי העדכון האחרון של הלמ״ס";
}

/** Confident rollup sentence for סיכום blocks (region / council / lists). */
export function formatCbsPopulationRollupSummarySentence(
  sum: number,
  matchedCities: number,
  totalCities: number,
  year: number | null,
  scope: CbsPopulationRollupScope,
): string | null {
  if (sum <= 0 || matchedCities <= 0) return null;
  const pop = formatNumber(sum);
  const coverage = `(${formatNumber(matchedCities)} מתוך ${formatNumber(totalCities)} יישובים במאגר)`;
  const lead = lamasUpdatePhrase(year);

  switch (scope.kind) {
    case "region":
      return `${lead} מספר התושבים ביישובי מחוז ${scope.regionNameHe} במאגר מסתכם ב־${pop} ${coverage}.`;
    case "council":
      return `${lead} מספר התושבים ביישובי מועצה ${scope.councilNameHe} במאגר מסתכם ב־${pop} ${coverage}.`;
    case "regions-list":
      return `${lead} מספר התושבים ביישובי המאגר (לפי מחוזות הרשימה הרשמית) מסתכם ב־${pop} ${coverage}.`;
    case "councils-list":
      return `${lead} מספר התושבים ביישובים תחת מועצות אזוריות במאגר מסתכם ב־${pop} ${coverage}.`;
  }
}

/** @deprecated use {@link formatCbsPopulationRollupSummarySentence} */
export function formatCbsPopulationRollupSentence(
  sum: number,
  matchedCities: number,
  totalCities: number,
  year: number | null,
): string | null {
  return formatCbsPopulationRollupSummarySentence(sum, matchedCities, totalCities, year, {
    kind: "regions-list",
  });
}

export function renderInsightPopulationSumChip(sum: number, detailHtml?: string): string {
  const tip = escapeHtml(cbsPopulationRollupTooltip());
  return `<li class="insight-chips__item--stat"><span class="insight-chips__label">סך תושבים</span><span class="insight-chips__value" dir="ltr" title="${tip}">${formatNumber(sum)}</span>${detailHtml ?? ""}</li>`;
}

/** One-line rollup disclaimer for below chip rows (נפה / מחוז). */
export function renderCbsPopulationRollupHint(): string {
  const tip = escapeHtml(cbsPopulationRollupTooltip());
  return `<p class="hint cbs-pop-rollup-hint" title="${tip}">${CBS_POPULATION_CAVEAT_INLINE}. סכום ליישובים במאגר — לא פרסום רשמי של הנפה או המחוז.</p>`;
}

export function cbsPopulationRollupFact(
  sum: number,
  matched: number,
  total: number,
  year: number | null,
): { term: string; value: string } | null {
  if (sum <= 0 || matched <= 0) return null;
  const yearBit = year ? ` · ${year}` : "";
  return {
    term: "סך תושבים (הלמ״ס)",
    value: `${formatNumber(sum)} · ${formatNumber(matched)}/${formatNumber(total)} יישובים${yearBit}`,
  };
}