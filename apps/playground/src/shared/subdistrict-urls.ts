export function settlementTypesSubDistrictUrl(subDistrictCode: number): string {
  return `/settlement-types.html?nafa=${subDistrictCode}`;
}

/** «נפת עכו» — לא «נפה עכו». */
export function subDistrictNameHe(name: string): string {
  const trimmed = name.trim();
  return trimmed ? `נפת ${trimmed}` : "נפה";
}