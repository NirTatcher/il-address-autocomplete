import { formatNumber } from "./dataset-insights";

export function formatTopStreetNamesList(
  rows: { nameHe: string; localityCount: number }[],
  limit = 10,
): string {
  return rows
    .slice(0, limit)
    .map((row, index) => `${index + 1}. ${row.nameHe} — ${formatNumber(row.localityCount)} יישובים`)
    .join("; ");
}

/** Short copy for on-page FAQ (table below holds the ranked list). */
export function buildTopStreetNamesFaqAnswer(
  rows: { nameHe: string; localityCount: number }[],
): string {
  if (!rows.length) return "";
  const leader = rows[0];
  return `נספר לכל יישוב פעם אחת לכל שם רשמי (nameHe) מ־data.gov.il. כרגע מוביל «${leader.nameHe}» עם ${formatNumber(leader.localityCount)} יישובים. פירוט לפי שם — בעמוד «שמות רחוב»; לפי מחוז — בעמודי המחוזות.`;
}