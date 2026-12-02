import type { City, DataManifest } from "@il-address/core";
import { buildTopCitiesByStreets } from "./top-cities";

export interface RegionStreetStat {
  regionCode: number;
  regionName: string;
  cityCount: number;
  streetCount: number;
}

export interface DatasetInsights {
  cityCount: number;
  uniqueStreetCount: number;
  districtCount: number;
  citiesWithStreetFiles: number;
  citiesWithoutStreets: number;
  avgStreetsPerCityWithFiles: number;
  rawStreetRows: number;
  topCity: { nameHe: string; code: number; streetCount: number } | null;
  topRegions: RegionStreetStat[];
  regionsByStreets: RegionStreetStat[];
  anchors: { label: string; code: number; streetCount: number }[];
  singleStreetLocalities: number;
  generatedAtDate: string;
  topStreetNamesByLocality: { nameHe: string; localityCount: number }[];
}

const ANCHOR_CITIES: { code: number; label: string }[] = [
  { code: 5000, label: "תל אביב–יפו" },
  { code: 3000, label: "ירושלים" },
  { code: 4000, label: "חיפה" },
  { code: 9000, label: "באר שבע" },
  { code: 7900, label: "פתח תקווה" },
];

export function computeDatasetInsights(
  cities: City[],
  manifest: DataManifest,
): DatasetInsights {
  const streetCountByCity = manifest.built.streetCountByCity;
  const citiesWithStreetFiles = Object.keys(streetCountByCity).length;
  const citiesWithoutStreets = cities.filter(
    (city) => !(streetCountByCity[String(city.code)] ?? 0),
  ).length;

  const avgStreetsPerCityWithFiles =
    citiesWithStreetFiles > 0
      ? manifest.built.uniqueStreetCount / citiesWithStreetFiles
      : 0;

  const top = buildTopCitiesByStreets(cities, manifest, 1)[0] ?? null;

  const regionMap = new Map<string, RegionStreetStat>();
  for (const city of cities) {
    const count = streetCountByCity[String(city.code)] ?? 0;
    if (count === 0) continue;
    const existing = regionMap.get(city.regionName) ?? {
      regionCode: city.regionCode,
      regionName: city.regionName,
      cityCount: 0,
      streetCount: 0,
    };
    existing.cityCount += 1;
    existing.streetCount += count;
    regionMap.set(city.regionName, existing);
  }

  const regionsByStreets = [...regionMap.values()].sort((a, b) => b.streetCount - a.streetCount);
  const topRegions = regionsByStreets.slice(0, 6);
  const districtCount = new Set(cities.map((c) => c.regionCode)).size;

  const anchors = ANCHOR_CITIES.map((anchor) => ({
    ...anchor,
    streetCount: streetCountByCity[String(anchor.code)] ?? 0,
  }));

  let singleStreetLocalities = 0;
  for (const count of Object.values(streetCountByCity)) {
    if (count === 1) singleStreetLocalities += 1;
  }

  return {
    cityCount: manifest.built.cityCount,
    uniqueStreetCount: manifest.built.uniqueStreetCount,
    citiesWithStreetFiles,
    citiesWithoutStreets,
    avgStreetsPerCityWithFiles,
    rawStreetRows: manifest.built.rawStreetRecordCount,
    topCity: top
      ? {
          nameHe: top.city.nameHe,
          code: top.city.code,
          streetCount: top.streetCount,
        }
      : null,
    districtCount,
    topRegions,
    regionsByStreets,
    anchors,
    singleStreetLocalities,
    generatedAtDate: manifest.built.generatedAtDate,
    topStreetNamesByLocality: manifest.built.topStreetNamesByLocality ?? [],
  };
}

export function formatNumber(n: number): string {
  return n.toLocaleString("he-IL", { maximumFractionDigits: n % 1 === 0 ? 0 : 1 });
}