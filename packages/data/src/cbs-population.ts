import type { CbsLocalityRecord } from "./cbs-locality.ts";

/** Read provisional CBS population total for the file's reference year. */
export function cbsProvisionalPopulation(
  row: CbsLocalityRecord,
  referenceYear: number | null,
): number | null {
  const year = referenceYear ?? row["שנה"];
  if (typeof year === "number") {
    const exact = row[`סך הכל אוכלוסייה ${year} - ארעי`];
    if (typeof exact === "number" && exact > 0) return exact;
  }
  for (const [key, value] of Object.entries(row)) {
    if (
      key.startsWith("סך הכל אוכלוסייה ") &&
      key.endsWith(" - ארעי") &&
      typeof value === "number" &&
      value > 0
    ) {
      return value;
    }
  }
  return null;
}