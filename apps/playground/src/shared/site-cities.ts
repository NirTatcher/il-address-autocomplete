import {
  fixGovHebrewParens,
  getCities,
  getDataManifest,
  searchCities,
  searchItems,
  type City,
  type DataManifest,
  type SearchOptions,
} from "@il-address/core";
import { orphanStreetCitiesFromManifest } from "./orphan-street-cities";

/** Orphan codes as City rows — browse/search on the data site only (not in npm city list). */
export function orphanCitiesFromManifest(manifest: DataManifest): City[] {
  return orphanStreetCitiesFromManifest(manifest).map((orphan) => ({
    code: orphan.code,
    nameHe: fixGovHebrewParens(orphan.nameHe),
    nameEn: null,
    regionCode: 0,
    regionName: "",
  }));
}

export function getSiteCities(manifest: DataManifest = getDataManifest()): City[] {
  return [...getCities(), ...orphanCitiesFromManifest(manifest)];
}

export function getSiteCityByCode(code: number, manifest: DataManifest = getDataManifest()): City | undefined {
  return getCities().find((c) => c.code === code) ?? orphanCitiesFromManifest(manifest).find((c) => c.code === code);
}

export function searchSiteCities(query: string, options?: SearchOptions): City[] {
  return searchItems(getSiteCities(), query, options);
}

/** Package autocomplete: official יישובים only. */
export function searchPackageCities(query: string, options?: SearchOptions): City[] {
  return searchCities(query, options);
}