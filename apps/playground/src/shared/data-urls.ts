/** City drill-down page (replaces legacy data.html#browse). */
export function cityPageUrl(cityCode: number, options?: { focusStreets?: boolean }): string {
  const base = `/city.html?code=${cityCode}`;
  return options?.focusStreets ? `${base}#streets` : base;
}

/** @deprecated Use cityPageUrl */
export function dataBrowseUrl(cityCode?: number): string {
  if (cityCode) return cityPageUrl(cityCode);
  return "/catalog.html";
}

export function streetPageUrl(nameHe: string): string {
  return `/street.html?street=${encodeURIComponent(nameHe)}`;
}

/** Region detail page — pass logical Hebrew region name (e.g. after displayHebrew). */
export function regionPageUrl(regionName: string): string {
  return `/regions.html?region=${encodeURIComponent(regionName)}`;
}