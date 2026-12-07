import path from "node:path";
import type { BuiltCity, BuiltStreet, RawCityRecord } from "../src/types.ts";
import type { TopStreetNameByLocality } from "./street-name-stats.ts";
import {
  computeTopStreetNamesByLocality,
  computeTopStreetNamesForCityCodes,
} from "./street-name-stats.ts";
import {
  ensureDir,
  fixGovHebrewParens,
  MANIFEST_PATH,
  parseIntField,
  RAW_DIR,
  readJsonFile,
  SITE_DIR,
  trimOrNull,
  writeJsonFile,
} from "./utils.ts";
import {
  buildSettlementTypeStats,
  type SettlementTypeCityMeta,
} from "./settlement-type-stats.ts";
import type { DataManifest } from "../src/types.ts";

export interface StreetNameCouncilSlice {
  councilCode: number;
  councilName: string;
  localityCount: number;
}

export interface StreetNameFormSlice {
  formCode: number;
  localityCount: number;
}

export interface StreetNameIndexEntry {
  nameHe: string;
  localityCount: number;
  /** [regionName, number of localities in that region with this street name] */
  regions: [string, number][];
  /** Regional councils (gov Regional_Council), sorted by localityCount desc */
  councils: StreetNameCouncilSlice[];
  /** CBS settlement form codes, sorted by localityCount desc */
  forms: StreetNameFormSlice[];
  cityCodes: number[];
}

export interface StreetNameIndexFile {
  generatedAt: string;
  entryCount: number;
  entries: StreetNameIndexEntry[];
  /** nameHe → index in entries (for names appearing in 2+ localities only, plus all top 500 by count) */
  lookup: Record<string, number>;
}

export interface RegionCityRow {
  code: number;
  nameHe: string;
  streetCount: number;
}

export interface RegionStatsEntry {
  regionCode: number;
  regionName: string;
  cityCount: number;
  citiesWithStreets: number;
  streetCount: number;
  /** Sum of provisional CBS population for yishuvim in this PIBA region (matched only). */
  cbsPopulationSum: number;
  cbsPopulationCityCount: number;
  topStreetNames: TopStreetNameByLocality[];
  cities: RegionCityRow[];
}

export interface RegionStatsFile {
  generatedAt: string;
  regions: RegionStatsEntry[];
}

type GovCouncilMeta = { councilCode: number; councilName: string | null };

type NameAccumulator = {
  cityCodes: number[];
  regions: Map<string, number>;
  councils: Map<number, { councilName: string; count: number }>;
  forms: Map<number, number>;
};

function accumulateStreetNames(
  citiesByCode: Map<number, BuiltCity>,
  streetsByCity: Map<number, BuiltStreet[]>,
  govCouncilByCode: Record<string, GovCouncilMeta>,
  settlementFormByCity: Record<string, SettlementTypeCityMeta>,
): Map<string, NameAccumulator> {
  const byName = new Map<string, NameAccumulator>();

  for (const [cityCode, streets] of streetsByCity) {
    const city = citiesByCode.get(cityCode);
    const regionName = city?.regionName ?? "לא ידוע";
    const gov = govCouncilByCode[String(cityCode)];
    const formCode = settlementFormByCity[String(cityCode)]?.settlementFormCode ?? null;
    const seenInCity = new Set<string>();

    for (const street of streets) {
      const name = street.nameHe.trim();
      if (!name || seenInCity.has(name)) continue;
      seenInCity.add(name);

      let acc = byName.get(name);
      if (!acc) {
        acc = { cityCodes: [], regions: new Map(), councils: new Map(), forms: new Map() };
        byName.set(name, acc);
      }
      acc.cityCodes.push(cityCode);
      acc.regions.set(regionName, (acc.regions.get(regionName) ?? 0) + 1);

      if (gov && gov.councilCode > 0 && gov.councilName) {
        const prev = acc.councils.get(gov.councilCode);
        if (prev) prev.count += 1;
        else acc.councils.set(gov.councilCode, { councilName: gov.councilName, count: 1 });
      }

      if (formCode != null) {
        acc.forms.set(formCode, (acc.forms.get(formCode) ?? 0) + 1);
      }
    }
  }

  return byName;
}

export function buildStreetNameIndex(
  cities: BuiltCity[],
  streetsByCity: Map<number, BuiltStreet[]>,
  generatedAt: string,
  govCouncilByCode: Record<string, GovCouncilMeta>,
  settlementFormByCity: Record<string, SettlementTypeCityMeta>,
): StreetNameIndexFile {
  const citiesByCode = new Map(cities.map((c) => [c.code, c]));
  const byName = accumulateStreetNames(
    citiesByCode,
    streetsByCity,
    govCouncilByCode,
    settlementFormByCity,
  );

  const entries: StreetNameIndexEntry[] = [...byName.entries()]
    .map(([nameHe, acc]) => ({
      nameHe,
      localityCount: acc.cityCodes.length,
      regions: [...acc.regions.entries()].sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "he"),
      ),
      councils: [...acc.councils.entries()]
        .map(([councilCode, row]) => ({
          councilCode,
          councilName: row.councilName,
          localityCount: row.count,
        }))
        .sort((a, b) => b.localityCount - a.localityCount || a.councilName.localeCompare(b.councilName, "he")),
      forms: [...acc.forms.entries()]
        .map(([formCode, localityCount]) => ({ formCode, localityCount }))
        .sort((a, b) => b.localityCount - a.localityCount || a.formCode - b.formCode),
      cityCodes: acc.cityCodes.sort((a, b) => a - b),
    }))
    .sort((a, b) => {
      const diff = b.localityCount - a.localityCount;
      if (diff !== 0) return diff;
      return a.nameHe.localeCompare(b.nameHe, "he");
    });

  const lookup: Record<string, number> = {};
  entries.forEach((entry, index) => {
    lookup[entry.nameHe] = index;
  });

  return {
    generatedAt,
    entryCount: entries.length,
    entries,
    lookup,
  };
}

export function buildRegionStats(
  cities: BuiltCity[],
  streetsByCity: Map<number, BuiltStreet[]>,
  streetCountByCity: Record<string, number>,
  generatedAt: string,
): RegionStatsFile {
  const byRegion = new Map<string, BuiltCity[]>();
  for (const city of cities) {
    const list = byRegion.get(city.regionName) ?? [];
    list.push(city);
    byRegion.set(city.regionName, list);
  }

  const regions: RegionStatsEntry[] = [...byRegion.entries()]
    .map(([regionName, regionCities]) => {
      const regionCode = regionCities[0]?.regionCode ?? 0;
      let streetCount = 0;
      let citiesWithStreets = 0;
      const cityRows: RegionCityRow[] = [];

      for (const city of regionCities) {
        const sc = streetCountByCity[String(city.code)] ?? 0;
        if (sc > 0) citiesWithStreets += 1;
        streetCount += sc;
        cityRows.push({ code: city.code, nameHe: city.nameHe, streetCount: sc });
      }

      cityRows.sort((a, b) => b.streetCount - a.streetCount || a.nameHe.localeCompare(b.nameHe, "he"));
      const codesWithStreets = cityRows.filter((c) => c.streetCount > 0).map((c) => c.code);

      return {
        regionCode,
        regionName,
        cityCount: regionCities.length,
        citiesWithStreets,
        streetCount,
        cbsPopulationSum: 0,
        cbsPopulationCityCount: 0,
        topStreetNames: computeTopStreetNamesForCityCodes(streetsByCity, codesWithStreets, 10),
        cities: cityRows,
      };
    })
    .sort((a, b) => b.streetCount - a.streetCount);

  return { generatedAt, regions };
}

function rollupCbsPopulation(
  cityCodes: number[],
  cityByCode: Record<string, SettlementTypeCityMeta>,
): { cbsPopulationSum: number; cbsPopulationCityCount: number } {
  let cbsPopulationSum = 0;
  let cbsPopulationCityCount = 0;
  for (const code of cityCodes) {
    const pop = cityByCode[String(code)]?.population;
    if (pop != null && pop > 0) {
      cbsPopulationSum += pop;
      cbsPopulationCityCount += 1;
    }
  }
  return { cbsPopulationSum, cbsPopulationCityCount };
}

export function applyCbsPopulationToRegionStats(
  regions: RegionStatsEntry[],
  cityByCode: Record<string, SettlementTypeCityMeta>,
): void {
  for (const region of regions) {
    const roll = rollupCbsPopulation(
      region.cities.map((c) => c.code),
      cityByCode,
    );
    region.cbsPopulationSum = roll.cbsPopulationSum;
    region.cbsPopulationCityCount = roll.cbsPopulationCityCount;
  }
}

export function applyCbsPopulationToCouncilStats(
  councils: RegionalCouncilEntry[],
  cityByCode: Record<string, SettlementTypeCityMeta>,
): void {
  for (const council of councils) {
    const roll = rollupCbsPopulation(
      council.cities.map((c) => c.code),
      cityByCode,
    );
    council.cbsPopulationSum = roll.cbsPopulationSum;
    council.cbsPopulationCityCount = roll.cbsPopulationCityCount;
  }
}

const STREET_INDEX_PATH = path.join(SITE_DIR, "street-name-index.json");
const REGION_STATS_PATH = path.join(SITE_DIR, "region-stats.json");
const REGIONAL_COUNCIL_STATS_PATH = path.join(SITE_DIR, "regional-council-stats.json");

export interface RegionalCouncilCityRow extends RegionCityRow {
  regionName: string;
}

export interface RegionalCouncilEntry {
  councilCode: number;
  councilName: string;
  regionName: string;
  cityCount: number;
  citiesWithStreets: number;
  streetCount: number;
  cbsPopulationSum: number;
  cbsPopulationCityCount: number;
  topStreetNames: TopStreetNameByLocality[];
  cities: RegionalCouncilCityRow[];
}

export interface RegionalCouncilStatsFile {
  generatedAt: string;
  summary: {
    /** settlements with Regional_Council_code = 0 in gov cities table */
    unaffiliatedCount: number;
    regionalCouncilCount: number;
    settlementsUnderCouncils: number;
  };
  councils: RegionalCouncilEntry[];
  cityByCode: Record<string, { councilCode: number; councilName: string | null }>;
}

async function loadGovCouncilCityByCode(
  cities: BuiltCity[],
): Promise<RegionalCouncilStatsFile["cityByCode"]> {
  const rawPath = path.join(RAW_DIR, "cities.json");
  try {
    const raw = await readJsonFile<RawCityRecord[]>(rawPath);
    const cityByCode: RegionalCouncilStatsFile["cityByCode"] = {};

    for (const record of raw) {
      const code = parseIntField(record.city_code);
      if (Number.isNaN(code)) continue;

      const councilCode = parseIntField(record.Regional_Council_code);
      const councilNameRaw = trimOrNull(record.Regional_Council_name);
      const councilName = councilNameRaw ? fixGovHebrewParens(councilNameRaw) : null;

      if (!Number.isNaN(councilCode) && councilCode > 0 && councilName) {
        cityByCode[String(code)] = { councilCode, councilName };
      } else {
        cityByCode[String(code)] = { councilCode: 0, councilName: null };
      }
    }
    return cityByCode;
  } catch {
    const existing = await readJsonFile<RegionalCouncilStatsFile>(REGIONAL_COUNCIL_STATS_PATH);
    if (!existing?.cityByCode || Object.keys(existing.cityByCode).length === 0) {
      throw new Error(
        "raw/cities.json missing and no packages/data/site/regional-council-stats.json — run fetch:gov + build first",
      );
    }
    console.log(
      "  regional council mapping: committed regional-council-stats.json (no raw/cities.json)",
    );
    return existing.cityByCode;
  }
}

function assembleRegionalCouncilStats(
  cityByCode: RegionalCouncilStatsFile["cityByCode"],
  cities: BuiltCity[],
  streetsByCity: Map<number, BuiltStreet[]>,
  streetCountByCity: Record<string, number>,
  generatedAt: string,
): RegionalCouncilStatsFile {
  const byCouncil = new Map<
    number,
    { name: string; rows: { code: number; nameHe: string; regionName: string }[] }
  >();
  let unaffiliatedCount = 0;

  for (const city of cities) {
    const meta = cityByCode[String(city.code)];
    if (!meta) continue;

    const row = { code: city.code, nameHe: city.nameHe, regionName: city.regionName };
    if (meta.councilCode > 0 && meta.councilName) {
      let group = byCouncil.get(meta.councilCode);
      if (!group) {
        group = { name: meta.councilName, rows: [] };
        byCouncil.set(meta.councilCode, group);
      }
      group.rows.push(row);
    } else {
      unaffiliatedCount += 1;
    }
  }

  const councils: RegionalCouncilEntry[] = [...byCouncil.entries()]
    .map(([councilCode, group]) => {
      let streetCount = 0;
      let citiesWithStreets = 0;
      const cityRows: RegionalCouncilCityRow[] = [];

      for (const row of group.rows) {
        const sc = streetCountByCity[String(row.code)] ?? 0;
        if (sc > 0) citiesWithStreets += 1;
        streetCount += sc;
        cityRows.push({
          code: row.code,
          nameHe: row.nameHe,
          streetCount: sc,
          regionName: row.regionName,
        });
      }

      cityRows.sort(
        (a, b) => b.streetCount - a.streetCount || a.nameHe.localeCompare(b.nameHe, "he"),
      );
      const regionTally = new Map<string, number>();
      for (const row of group.rows) {
        regionTally.set(row.regionName, (regionTally.get(row.regionName) ?? 0) + 1);
      }
      const regionName =
        [...regionTally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
      const codesWithStreets = cityRows.filter((c) => c.streetCount > 0).map((c) => c.code);

      return {
        councilCode,
        councilName: group.name,
        regionName,
        cityCount: group.rows.length,
        citiesWithStreets,
        streetCount,
        cbsPopulationSum: 0,
        cbsPopulationCityCount: 0,
        topStreetNames: computeTopStreetNamesForCityCodes(streetsByCity, codesWithStreets, 10),
        cities: cityRows,
      };
    })
    .sort((a, b) => b.cityCount - a.cityCount || a.councilName.localeCompare(b.councilName, "he"));

  let settlementsUnderCouncils = 0;
  for (const c of councils) settlementsUnderCouncils += c.cityCount;

  return {
    generatedAt,
    summary: {
      unaffiliatedCount,
      regionalCouncilCount: councils.length,
      settlementsUnderCouncils,
    },
    councils,
    cityByCode,
  };
}

export async function buildRegionalCouncilStats(
  cities: BuiltCity[],
  streetsByCity: Map<number, BuiltStreet[]>,
  streetCountByCity: Record<string, number>,
  generatedAt: string,
): Promise<RegionalCouncilStatsFile> {
  const cityByCode = await loadGovCouncilCityByCode(cities);
  return assembleRegionalCouncilStats(
    cityByCode,
    cities,
    streetsByCity,
    streetCountByCity,
    generatedAt,
  );
}

function withoutGeneratedAt<T extends { generatedAt: string }>(value: T): Omit<T, "generatedAt"> {
  const { generatedAt: _omit, ...rest } = value;
  return rest;
}

async function exploreSiteStatsPayloadUnchanged(
  regionStats: { generatedAt: string },
  councilStats: RegionalCouncilStatsFile,
  settlementStats: { generatedAt: string },
  streetIndex: StreetNameIndexFile,
): Promise<boolean> {
  const pairs: { path: string; next: object }[] = [
    { path: REGION_STATS_PATH, next: regionStats },
    { path: REGIONAL_COUNCIL_STATS_PATH, next: councilStats },
    { path: path.join(SITE_DIR, "settlement-type-stats.json"), next: settlementStats },
    { path: STREET_INDEX_PATH, next: streetIndex },
  ];

  for (const { path: filePath, next } of pairs) {
    try {
      const prev = await readJsonFile<{ generatedAt: string }>(filePath);
      if (
        JSON.stringify(withoutGeneratedAt(prev)) !==
        JSON.stringify(withoutGeneratedAt(next as { generatedAt: string }))
      ) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

export async function writeExploreStats(
  cities: BuiltCity[],
  streetsByCity: Map<number, BuiltStreet[]>,
  streetCountByCity: Record<string, number>,
  generatedAt: string,
): Promise<{ topStreetNames: TopStreetNameByLocality[] }> {
  const topStreetNames = computeTopStreetNamesByLocality(streetsByCity, 15);
  const regionStats = buildRegionStats(cities, streetsByCity, streetCountByCity, generatedAt);
  const councilStats = await buildRegionalCouncilStats(
    cities,
    streetsByCity,
    streetCountByCity,
    generatedAt,
  );
  const settlementStats = await buildSettlementTypeStats(
    cities,
    streetCountByCity,
    generatedAt,
    councilStats.cityByCode,
    streetsByCity,
  );
  applyCbsPopulationToRegionStats(regionStats.regions, settlementStats.cityByCode);
  applyCbsPopulationToCouncilStats(councilStats.councils, settlementStats.cityByCode);

  const streetIndex = buildStreetNameIndex(
    cities,
    streetsByCity,
    generatedAt,
    councilStats.cityByCode,
    settlementStats.cityByCode,
  );

  if (
    await exploreSiteStatsPayloadUnchanged(
      regionStats,
      councilStats,
      settlementStats,
      streetIndex,
    )
  ) {
    console.log("  site explore stats unchanged (ignoring generatedAt) — skip write");
    const manifest = await readJsonFile<DataManifest>(MANIFEST_PATH);
    return { topStreetNames: manifest.built.topStreetNamesByLocality ?? topStreetNames };
  }

  await ensureDir(SITE_DIR);
  await writeJsonFile(STREET_INDEX_PATH, streetIndex);
  await writeJsonFile(REGION_STATS_PATH, regionStats);
  await writeJsonFile(REGIONAL_COUNCIL_STATS_PATH, councilStats);
  await writeJsonFile(path.join(SITE_DIR, "settlement-type-stats.json"), settlementStats);

  const manifest = await readJsonFile<DataManifest>(MANIFEST_PATH);
  manifest.built.topStreetNamesByLocality = topStreetNames;
  await writeJsonFile(MANIFEST_PATH, manifest);

  return { topStreetNames };
}