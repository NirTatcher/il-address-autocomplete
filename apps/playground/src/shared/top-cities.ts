import type { City } from "@il-address/core";
import type { DataManifest } from "@il-address/core";

export interface CityStreetStat {
  city: City;
  streetCount: number;
}

export function buildTopCitiesByStreets(
  cities: City[],
  manifest: DataManifest,
  limit = 25,
): CityStreetStat[] {
  const byCode = new Map(cities.map((city) => [city.code, city]));
  const rows: CityStreetStat[] = [];

  for (const [codeKey, count] of Object.entries(manifest.built.streetCountByCity)) {
    const code = Number(codeKey);
    const city = byCode.get(code);
    if (!city) continue;
    rows.push({ city, streetCount: count });
  }

  rows.sort((a, b) => b.streetCount - a.streetCount);
  return rows.slice(0, limit);
}