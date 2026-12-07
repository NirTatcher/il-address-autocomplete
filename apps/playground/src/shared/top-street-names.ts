import { formatNumber } from "./dataset-insights";
import { streetPageUrl } from "./data-urls";

export type StreetNameByLocality = { nameHe: string; localityCount: number };

/** Rows sorted by localityCount desc (and name tie-break). */
export function topTierStreetNames(rows: StreetNameByLocality[]): StreetNameByLocality[] {
  if (!rows.length) return [];
  const max = rows[0]!.localityCount;
  return rows.filter((r) => r.localityCount === max);
}

/** ISO-style dense ranks: 1,1,1,4… for equal localityCount. */
export function denseRankedStreetRows(
  rows: StreetNameByLocality[],
): { rank: number; row: StreetNameByLocality }[] {
  const out: { rank: number; row: StreetNameByLocality }[] = [];
  let rank = 0;
  let prevCount = -1;
  for (const row of rows) {
    if (row.localityCount !== prevCount) {
      rank = out.length + 1;
      prevCount = row.localityCount;
    }
    out.push({ rank, row });
  }
  return out;
}

export function denseRankForStreetName(rows: StreetNameByLocality[], nameHe: string): number | null {
  const trimmed = nameHe.trim();
  const hit = denseRankedStreetRows(rows).find((r) => r.row.nameHe === trimmed);
  return hit?.rank ?? null;
}

/** Group consecutive rows with the same localityCount (expects sorted input). */
export function streetNameCountTiers(rows: StreetNameByLocality[]): StreetNameByLocality[][] {
  const tiers: StreetNameByLocality[][] = [];
  let i = 0;
  while (i < rows.length) {
    const count = rows[i]!.localityCount;
    const tier: StreetNameByLocality[] = [];
    while (i < rows.length && rows[i]!.localityCount === count) {
      tier.push(rows[i]!);
      i += 1;
    }
    tiers.push(tier);
  }
  return tiers;
}

/** Hebrew list: א, ב ו-ג */
export function formatHebrewNameList(names: string[], max = 5): string {
  const slice = names.slice(0, max);
  if (slice.length === 0) return "";
  if (slice.length === 1) return `«${slice[0]}»`;
  if (slice.length === 2) return `«${slice[0]}» ו־«${slice[1]}»`;
  const head = slice.slice(0, -1).map((n) => `«${n}»`).join(", ");
  const last = slice[slice.length - 1];
  const suffix = names.length > max ? ` ועוד ${formatNumber(names.length - max)}` : "";
  return `${head} ו־«${last}»${suffix}`;
}

const MIN_MEANINGFUL_LOCALITY_COUNT = 2;

export function tierWorthShowingAsLeader(tier: StreetNameByLocality[]): boolean {
  return tier.length > 0 && tier[0]!.localityCount >= MIN_MEANINGFUL_LOCALITY_COUNT;
}

export function formatTopStreetLeadersSentence(
  rows: StreetNameByLocality[],
  options?: { context?: string; prefix?: string },
): string {
  const tier = topTierStreetNames(rows);
  if (!tier.length || !tierWorthShowingAsLeader(tier)) return "";
  const count = tier[0]!.localityCount;
  const ctx = options?.context?.trim() || "בארץ";
  const lead = options?.prefix?.trim() || "מובילים";
  if (tier.length === 1) {
    return `${lead}: «${tier[0]!.nameHe}» — ${formatNumber(count)} יישובים ${ctx}.`;
  }
  return `${lead} (תיקו): ${formatHebrewNameList(tier.map((t) => t.nameHe))} — ${formatNumber(count)} יישובים כל אחד ${ctx}.`;
}

export function formatTopStreetNamesList(
  rows: StreetNameByLocality[],
  limit = 10,
): string {
  const ranked = denseRankedStreetRows(rows).slice(0, limit);
  return ranked
    .map(({ rank, row }) => {
      const tie =
        ranked.filter((r) => r.rank === rank && r.row.localityCount === row.localityCount).length > 1;
      const rankLabel = tie ? `${rank}=` : String(rank);
      return `${rankLabel}. ${row.nameHe} — ${formatNumber(row.localityCount)} יישובים`;
    })
  .join("; ");
}

/** Short copy for on-page FAQ (table below holds the ranked list). */
export function buildTopStreetNamesFaqAnswer(rows: StreetNameByLocality[]): string {
  if (!rows.length) return "";
  const leaders = formatTopStreetLeadersSentence(rows, {
    prefix: "לפי מספר יישובים (nameHe אחד לכל יישוב)",
    context: "במאגר",
  });
  return `${leaders} פירוט לפי שם — בעמוד «שמות רחוב»; לפי מחוז — בעמודי המחוזות.`.trim();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");
}

export function leaderChipHtml(row: StreetNameByLocality, rank: number, tie: boolean): string {
  const rankLabel = tie ? `#${rank}=` : `#${rank}`;
  const name = escapeHtml(row.nameHe);
  return `<a class="leader-chip" href="${streetPageUrl(row.nameHe)}"><span class="leader-chip__rank" aria-hidden="true">${rankLabel}</span> ${name} <span class="leader-chip__meta">${formatNumber(row.localityCount)}</span></a>`;
}