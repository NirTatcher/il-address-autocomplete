import path from "node:path";
import { access, writeFile } from "node:fs/promises";
import type {
  BuiltCity,
  BuiltStreet,
  DataManifest,
  OrphanStreetCity,
  RawCityRecord,
  RawStreetRecord,
  SourceMeta,
} from "../src/types.ts";
import {
  writeSyncSummaryFiles,
  type PreviousBuiltState,
} from "./sync-summary.ts";
import { computeSyncDeltaFromMaps, writeSyncDeltaLatest } from "./sync-delta.ts";
import { computeTopStreetNamesByLocality } from "./street-name-stats.ts";
import { writeExploreStats } from "./dataset-explore-stats.ts";
import {
  CHANGELOG_PATH,
  ensureDir,
  GENERATED_DIR,
  MANIFEST_PATH,
  parseIntField,
  RAW_DIR,
  readJsonFile,
  formatGovSyncDate,
  maxGovSourceLastModified,
  sha256,
  SITE_DIR,
  STREETS_DIR,
  fixGovHebrewParens,
  trimOrNull,
  writeJsonFile,
} from "./utils.ts";

function transformCity(record: RawCityRecord): BuiltCity {
  const nameHe = trimOrNull(record.city_name_he) ?? "";
  const regionName = trimOrNull(record.region_name) ?? "";
  return {
    code: parseIntField(record.city_code),
    nameHe: fixGovHebrewParens(nameHe),
    nameEn: trimOrNull(record.city_name_en),
    regionCode: parseIntField(record.region_code),
    regionName: fixGovHebrewParens(regionName),
  };
}

function isOfficialStatus(status: string): boolean {
  return status.trim().toLowerCase().startsWith("official");
}

function buildStreetsByCity(records: RawStreetRecord[]): Map<number, BuiltStreet[]> {
  const grouped = new Map<
    number,
    Map<number, { officialName: string | null; aliases: Set<string> }>
  >();

  for (const record of records) {
    const cityCode = parseIntField(record.city_code);
    const officialCode = parseIntField(record.official_code);
    const streetName = trimOrNull(record.street_name);
    if (!streetName || Number.isNaN(cityCode) || Number.isNaN(officialCode)) continue;

    let cityStreets = grouped.get(cityCode);
    if (!cityStreets) {
      cityStreets = new Map();
      grouped.set(cityCode, cityStreets);
    }

    let street = cityStreets.get(officialCode);
    if (!street) {
      street = { officialName: null, aliases: new Set() };
      cityStreets.set(officialCode, street);
    }

    if (isOfficialStatus(record.street_name_status)) {
      street.officialName = streetName;
    } else {
      street.aliases.add(streetName);
    }
  }

  const result = new Map<number, BuiltStreet[]>();

  for (const [cityCode, cityStreets] of grouped) {
    const streets: BuiltStreet[] = [];

    for (const [officialCode, data] of cityStreets) {
      const nameHe = data.officialName ?? [...data.aliases][0];
      if (!nameHe) continue;

      const aliases = [...data.aliases]
        .filter((alias) => alias !== nameHe)
        .map(fixGovHebrewParens)
        .sort();
      streets.push({
        code: officialCode,
        nameHe: fixGovHebrewParens(nameHe),
        aliases,
      });
    }

    streets.sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"));
    result.set(cityCode, streets);
  }

  return result;
}

async function loadSourceMeta(
  dataset: "cities" | "streets",
  recordCount: number,
): Promise<SourceMeta> {
  const metaPath = path.join(RAW_DIR, `${dataset}.meta.json`);
  try {
    const meta = await readJsonFile<SourceMeta>(metaPath);
    return { ...meta, recordCount };
  } catch {
    return {
      resourceId: dataset === "cities"
        ? "8f714b6f-c35c-4b40-a0e7-547b675eee0e"
        : "bf185c7f-1a4e-4662-88c5-fa118a244bda",
      lastModified: new Date().toISOString(),
      recordCount,
    };
  }
}

type BuiltWithoutTimestamp = Omit<
  DataManifest["built"],
  "generatedAt" | "generatedAtDate"
>;

/**
 * Fingerprint of shipped address data only (cities + streets).
 * Excludes generatedAt / generatedAtDate and CKAN lastModified so metadata-only refreshes
 * do not rewrite files or open empty data-sync PRs.
 */
function contentFingerprint(
  cities: BuiltCity[],
  streetsByCity: Map<number, BuiltStreet[]>,
): string {
  const streets: Record<string, BuiltStreet[]> = {};
  for (const cityCode of [...streetsByCity.keys()].sort((a, b) => a - b)) {
    streets[String(cityCode)] = streetsByCity.get(cityCode) ?? [];
  }

  return sha256(JSON.stringify({ cities, streets }));
}

async function loadPreviousBuiltState(): Promise<PreviousBuiltState | null> {
  try {
    const manifest = await readJsonFile<DataManifest>(MANIFEST_PATH);
    const cities = await readJsonFile<BuiltCity[]>(
      path.join(GENERATED_DIR, "cities.json"),
    );
    return {
      cities,
      streetCountByCity: manifest.built.streetCountByCity,
      uniqueStreetCount: manifest.built.uniqueStreetCount,
    };
  } catch {
    return null;
  }
}

async function existingContentFingerprint(): Promise<string | null> {
  try {
    const manifest = await readJsonFile<DataManifest>(MANIFEST_PATH);
    const cities = await readJsonFile<BuiltCity[]>(
      path.join(GENERATED_DIR, "cities.json"),
    );
    const streetsByCity = new Map<number, BuiltStreet[]>();

    for (const key of Object.keys(manifest.built.streetCountByCity)) {
      const cityCode = Number(key);
      const streets = await readJsonFile<BuiltStreet[]>(
        path.join(STREETS_DIR, `${cityCode}.json`),
      );
      streetsByCity.set(cityCode, streets);
    }

    return contentFingerprint(cities, streetsByCity);
  } catch {
    return null;
  }
}

/** Gov. streets rows use city_name; for some farms it is short (יתיר) while a street row is the fuller place name (חוות יתיר). */
function pickOrphanNameHe(
  cityNamesFromRows: string[],
  streets: BuiltStreet[],
  code: number,
): string {
  const rowName =
    [...cityNamesFromRows].sort((a, b) => b.length - a.length)[0]?.trim() ?? "";
  const streetNames = streets.map((s) => s.nameHe).filter(Boolean);
  if (rowName) {
    const fullerFarm = streetNames
      .filter((n) => n.startsWith("חוות ") && n.length > rowName.length && n.includes(rowName))
      .sort((a, b) => b.length - a.length)[0];
    if (fullerFarm) return fullerFarm;
    return rowName;
  }
  return streetNames[0] ?? String(code);
}

function computeOrphanStreetCities(
  cities: BuiltCity[],
  streetsByCity: Map<number, BuiltStreet[]>,
  rawStreets: RawStreetRecord[],
): OrphanStreetCity[] {
  const cityCodes = new Set(cities.map((city) => city.code));
  const orphanCodes = [...streetsByCity.keys()]
    .filter((code) => !cityCodes.has(code))
    .sort((a, b) => a - b);
  if (orphanCodes.length === 0) return [];

  const namesByCode = new Map<number, string[]>();
  const orphanSet = new Set(orphanCodes);
  for (const record of rawStreets) {
    const code = parseIntField(record.city_code);
    if (!orphanSet.has(code)) continue;
    const name = trimOrNull(record.city_name);
    if (!name) continue;
    const list = namesByCode.get(code) ?? [];
    if (!list.includes(name)) list.push(name);
    namesByCode.set(code, list);
  }

  return orphanCodes.map((code) => {
    const streets = streetsByCity.get(code) ?? [];
    const nameHe = pickOrphanNameHe(namesByCode.get(code) ?? [], streets, code);
    return { code, nameHe, streetCount: streets.length };
  });
}

/**
 * Street city_codes that are not in the official cities list (and vice versa).
 */
function logCityStreetCoverage(
  cities: BuiltCity[],
  streetsByCity: Map<number, BuiltStreet[]>,
  rawStreets: RawStreetRecord[],
): void {
  const orphans = computeOrphanStreetCities(cities, streetsByCity, rawStreets);

  const citiesWithoutStreets = cities
    .filter((city) => !streetsByCity.has(city.code))
    .map((city) => city.code)
    .sort((a, b) => a - b);

  if (orphans.length > 0) {
    const details = orphans
      .map((o) => `${o.code} (${o.nameHe})`)
      .join(", ");

    console.log(
      `  orphan street city codes (in streets, not in cities.json): ${details}`,
    );
  }

  if (citiesWithoutStreets.length > 0) {
    console.log(
      `  cities without streets: ${citiesWithoutStreets.join(", ")}`,
    );
  }
}

function buildStreetLoader(cityCodes: number[]): { js: string; dts: string } {
  const loaderEntries = cityCodes.map(
    (cityCode) => `  ${cityCode}: () => import("./streets/${cityCode}.json"),`,
  );

  const js = [
    `const loaders = {`,
    ...loaderEntries,
    `};`,
    ``,
    `export async function loadStreetsForCity(cityCode) {`,
    `  const loader = loaders[cityCode];`,
    `  if (!loader) return [];`,
    `  const module = await loader();`,
    `  return module.default;`,
    `}`,
    ``,
    `export function getAvailableCityCodes() {`,
    `  return Object.keys(loaders).map(Number);`,
    `}`,
    ``,
  ].join("\n");

  const dts = [
    `export interface BuiltStreet {`,
    `  code: number;`,
    `  nameHe: string;`,
    `  aliases: string[];`,
    `}`,
    ``,
    `export declare function loadStreetsForCity(cityCode: number): Promise<BuiltStreet[]>;`,
    `export declare function getAvailableCityCodes(): number[];`,
    ``,
  ].join("\n");

  return { js, dts };
}

async function main(): Promise<void> {
  const citiesPath = path.join(RAW_DIR, "cities.json");
  const streetsPath = path.join(RAW_DIR, "streets.json");
  const generatedCitiesPath = path.join(GENERATED_DIR, "cities.json");

  // Raw files are gitignored — only exist after `pnpm data:fetch`.
  // In CI we use the committed generated/ output directly.
  try {
    await access(citiesPath);
    await access(streetsPath);
  } catch {
    try {
      await access(generatedCitiesPath);
      console.log("Skipping data build: raw/ not found, using committed generated/");
      return;
    } catch {
      throw new Error(
        "No raw data and no generated data found. Run `pnpm data:sync` first.",
      );
    }
  }

  console.log("Building generated data...");
  const rawCities = await readJsonFile<RawCityRecord[]>(citiesPath);
  const rawStreets = await readJsonFile<RawStreetRecord[]>(streetsPath);

  const cities = rawCities
    .map(transformCity)
    .filter((city) => city.nameHe)
    .sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"));

  const streetsByCity = buildStreetsByCity(rawStreets);

  const streetCountByCity: Record<string, number> = {};
  let uniqueStreetCount = 0;

  for (const [cityCode, streets] of streetsByCity) {
    streetCountByCity[String(cityCode)] = streets.length;
    uniqueStreetCount += streets.length;
  }

  const sources = {
    cities: await loadSourceMeta("cities", rawCities.length),
    streets: await loadSourceMeta("streets", rawStreets.length),
  };

  const orphanStreetCityCodes = computeOrphanStreetCities(
    cities,
    streetsByCity,
    rawStreets,
  );
  const built: BuiltWithoutTimestamp = {
    cityCount: cities.length,
    uniqueStreetCount,
    rawStreetRecordCount: rawStreets.length,
    streetCountByCity,
    topStreetNamesByLocality: computeTopStreetNamesByLocality(streetsByCity, 15),
    ...(orphanStreetCityCodes.length > 0 ? { orphanStreetCityCodes } : {}),
  };

  const nextFingerprint = contentFingerprint(cities, streetsByCity);
  const previousFingerprint = await existingContentFingerprint();
  const previousBuilt = await loadPreviousBuiltState();

  if (previousFingerprint === nextFingerprint) {
    console.log(
      "No city/street data changes; keeping existing generated/ (ignoring CKAN lastModified)",
    );
    console.log(
      `  cities: ${cities.length} in package (+ ${orphanStreetCityCodes.length} street-only codes for site manifest)`,
    );
    console.log(`  streets: ${uniqueStreetCount} unique across ${streetsByCity.size} cities`);
    logCityStreetCoverage(cities, streetsByCity, rawStreets);
    return;
  }

  const prevCityCodes = new Set((previousBuilt?.cities ?? []).map((c) => c.code));
  const citiesAdded = cities
    .filter((c) => !prevCityCodes.has(c.code))
    .map((c) => c.code);
  const previousStreetsByCity = new Map<number, BuiltStreet[]>();
  if (previousBuilt) {
    const changedCodes = new Set<number>(citiesAdded);
    for (const key of Object.keys(streetCountByCity)) {
      const cityCode = Number(key);
      const before = previousBuilt.streetCountByCity[key] ?? 0;
      const after = streetCountByCity[key] ?? 0;
      if (after !== before) changedCodes.add(cityCode);
    }
    for (const key of Object.keys(previousBuilt.streetCountByCity)) {
      if (streetCountByCity[key] === undefined) {
        changedCodes.add(Number(key));
      }
    }
    for (const cityCode of changedCodes) {
      try {
        const prev = await readJsonFile<BuiltStreet[]>(
          path.join(STREETS_DIR, `${cityCode}.json`),
        );
        previousStreetsByCity.set(cityCode, prev);
      } catch {
        previousStreetsByCity.set(cityCode, []);
      }
    }
    // Same street count — still diff for official renames on the same code.
    for (const key of new Set([
      ...Object.keys(previousBuilt.streetCountByCity),
      ...Object.keys(streetCountByCity),
    ])) {
      const cityCode = Number(key);
      if (previousStreetsByCity.has(cityCode)) continue;
      const before = previousBuilt.streetCountByCity[key] ?? 0;
      const after = streetCountByCity[key] ?? 0;
      if (before !== after || before === 0) continue;
      try {
        const prev = await readJsonFile<BuiltStreet[]>(
          path.join(STREETS_DIR, `${cityCode}.json`),
        );
        previousStreetsByCity.set(cityCode, prev);
      } catch {
        previousStreetsByCity.set(cityCode, []);
      }
    }
  }
  const generatedAt = maxGovSourceLastModified(sources);
  const generatedAtDate = formatGovSyncDate(generatedAt);
  const syncDelta = computeSyncDeltaFromMaps(
    previousBuilt,
    previousStreetsByCity,
    streetsByCity,
    generatedAtDate,
    citiesAdded,
  );

  await ensureDir(GENERATED_DIR);
  await ensureDir(STREETS_DIR);
  await ensureDir(SITE_DIR);

  await writeJsonFile(path.join(GENERATED_DIR, "cities.json"), cities);

  for (const [cityCode, streets] of streetsByCity) {
    await writeJsonFile(path.join(STREETS_DIR, `${cityCode}.json`), streets);
  }

  await writeExploreStats(cities, streetsByCity, streetCountByCity, generatedAt);
  const manifest: DataManifest = {
    sources,
    built: {
      ...built,
      generatedAt,
      generatedAtDate,
    },
  };

  await writeJsonFile(MANIFEST_PATH, manifest);

  const cityCodes = [...streetsByCity.keys()].sort((a, b) => a - b);
  const { js: loaderJs, dts: loaderDts } = buildStreetLoader(cityCodes);

  await writeFile(path.join(GENERATED_DIR, "street-loader.js"), loaderJs, "utf8");
  await writeFile(path.join(GENERATED_DIR, "street-loader.d.ts"), loaderDts, "utf8");

  await writeSyncSummaryFiles({
    previous: previousBuilt,
    nextCities: cities,
    nextStreetCountByCity: streetCountByCity,
    nextUniqueStreetCount: uniqueStreetCount,
    generatedAtDate,
    orphanStreetCityCodes: orphanStreetCityCodes.map((o) => o.code),
    streetsRenamedByCity: syncDelta.streetsRenamedByCity,
  });

  await writeSyncDeltaLatest(syncDelta);

  const citiesChecksum = sha256(JSON.stringify(cities));
  console.log(`  data changed — wrote new generated/ + manifest`);
  console.log(
    `  cities: ${cities.length} in package (+ ${orphanStreetCityCodes.length} street-only in manifest · ${citiesChecksum.slice(0, 8)}…)`,
  );
  console.log(`  streets: ${uniqueStreetCount} unique across ${streetsByCity.size} cities`);
  logCityStreetCoverage(cities, streetsByCity, rawStreets);
  console.log(`  manifest: ${MANIFEST_PATH}`);
  console.log(`  changelog: ${CHANGELOG_PATH}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
