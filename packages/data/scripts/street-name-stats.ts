import path from "node:path";
import { fileURLToPath } from "node:url";
import type { BuiltCity, BuiltStreet } from "../src/types.ts";
import { GENERATED_DIR, MANIFEST_PATH, readJsonFile, STREETS_DIR } from "./utils.ts";
import type { DataManifest } from "../src/types.ts";
import { readdir, readFile } from "node:fs/promises";
import { writeExploreStats } from "./dataset-explore-stats.ts";

export interface TopStreetNameByLocality {
  nameHe: string;
  localityCount: number;
}

/** Count how many localities (cities) use each official Hebrew street name (nameHe), once per city. */
export function computeTopStreetNamesByLocality(
  streetsByCity: Map<number, Pick<BuiltStreet, "nameHe">[]>,
  limit = 15,
): TopStreetNameByLocality[] {
  const byName = new Map<string, number>();

  for (const streets of streetsByCity.values()) {
    const seenInCity = new Set<string>();
    for (const street of streets) {
      const name = street.nameHe.trim();
      if (!name || seenInCity.has(name)) continue;
      seenInCity.add(name);
      byName.set(name, (byName.get(name) ?? 0) + 1);
    }
  }

  return [...byName.entries()]
    .map(([nameHe, localityCount]) => ({ nameHe, localityCount }))
    .sort((a, b) => {
      const diff = b.localityCount - a.localityCount;
      if (diff !== 0) return diff;
      return a.nameHe.localeCompare(b.nameHe, "he");
    })
    .slice(0, limit);
}

/** Top street names within a subset of localities (each name counted once per city). */
export function computeTopStreetNamesForCityCodes(
  streetsByCity: Map<number, Pick<BuiltStreet, "nameHe">[]>,
  cityCodes: number[],
  limit = 10,
): TopStreetNameByLocality[] {
  const counts = new Map<string, number>();
  for (const code of cityCodes) {
    const streets = streetsByCity.get(code);
    if (!streets) continue;
    const seen = new Set<string>();
    for (const street of streets) {
      const name = street.nameHe.trim();
      if (!name || seen.has(name)) continue;
      seen.add(name);
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([nameHe, localityCount]) => ({ nameHe, localityCount }))
    .sort((a, b) => b.localityCount - a.localityCount || a.nameHe.localeCompare(b.nameHe, "he"))
    .slice(0, limit);
}

export async function loadStreetsByCityFromGenerated(): Promise<Map<number, BuiltStreet[]>> {
  const entries = await readdir(STREETS_DIR);
  const map = new Map<number, BuiltStreet[]>();

  for (const file of entries) {
    if (!file.endsWith(".json")) continue;
    const cityCode = Number(file.replace(/\.json$/, ""));
    if (Number.isNaN(cityCode)) continue;
    const streets = JSON.parse(
      await readFile(path.join(STREETS_DIR, file), "utf8"),
    ) as BuiltStreet[];
    map.set(cityCode, streets);
  }

  return map;
}

export async function refreshExploreStats(): Promise<TopStreetNameByLocality[]> {
  const manifest = await readJsonFile<DataManifest>(MANIFEST_PATH);
  const cities = await readJsonFile<BuiltCity[]>(path.join(GENERATED_DIR, "cities.json"));
  const streetsByCity = await loadStreetsByCityFromGenerated();
  const generatedAt = manifest.built.generatedAt;
  const { topStreetNames } = await writeExploreStats(
    cities,
    streetsByCity,
    manifest.built.streetCountByCity,
    generatedAt,
  );
  return topStreetNames;
}

async function main(): Promise<void> {
  const top = await refreshExploreStats();
  console.log(`  top street names by locality: ${top.length} entries`);
  for (const row of top.slice(0, 10)) {
    console.log(`    ${row.nameHe}: ${row.localityCount} יישובים`);
  }
  console.log(
    `  wrote site/street-name-index.json, site/region-stats.json, site/regional-council-stats.json, site/settlement-type-stats.json`,
  );
  console.log(`  updated manifest topStreetNamesByLocality when explore stats changed`);
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}