/**
 * Debug helper: rebuild sync-delta-latest.json between two git refs (default: v1.0.3 → HEAD).
 * For full changelog history use `pnpm backfill:sync-deltas` instead.
 */
import { execSync } from "node:child_process";
import path from "node:path";
import type { BuiltCity, BuiltStreet, DataManifest } from "../src/types.ts";
import { computeSyncDeltaFromMaps, writeSyncDeltaLatest } from "./sync-delta.ts";
import { GENERATED_DIR, MANIFEST_PATH, readJsonFile } from "./utils.ts";

const BASE_REF = process.argv[2] ?? "v1.0.3";

function gitShow(file: string): string | null {
  try {
    return execSync(`git show ${BASE_REF}:${file}`, { encoding: "utf8" });
  } catch {
    return null;
  }
}

function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  return JSON.parse(raw) as T;
}

async function main(): Promise<void> {
  const manifest = await readJsonFile<DataManifest>(MANIFEST_PATH);
  const syncDate = manifest.built.generatedAtDate;

  const prevCities =
    parseJson<BuiltCity[]>(gitShow("packages/data/generated/cities.json")) ?? [];
  const prevManifest = parseJson<DataManifest>(gitShow("packages/data/manifest.json"));

  const previous = prevManifest
    ? {
        cities: prevCities,
        streetCountByCity: prevManifest.built.streetCountByCity,
        uniqueStreetCount: prevManifest.built.uniqueStreetCount,
      }
    : null;

  const nextCities = await readJsonFile<BuiltCity[]>(path.join(GENERATED_DIR, "cities.json"));
  const prevCityCodes = new Set(prevCities.map((c) => c.code));
  const citiesAdded = nextCities.filter((c) => !prevCityCodes.has(c.code)).map((c) => c.code);

  const previousStreetsByCity = new Map<number, BuiltStreet[]>();
  const nextStreetsByCity = new Map<number, BuiltStreet[]>();
  const prevCounts = prevManifest?.built.streetCountByCity ?? {};
  const changedCodes = new Set<number>(citiesAdded);
  for (const key of Object.keys(manifest.built.streetCountByCity)) {
    const cityCode = Number(key);
    const before = prevCounts[key] ?? 0;
    const after = manifest.built.streetCountByCity[key] ?? 0;
    if (after !== before) changedCodes.add(cityCode);
  }
  for (const key of Object.keys(prevCounts)) {
    if (manifest.built.streetCountByCity[key] === undefined) {
      changedCodes.add(Number(key));
    }
  }

  for (const cityCode of changedCodes) {
    const prev =
      parseJson<BuiltStreet[]>(gitShow(`packages/data/generated/streets/${cityCode}.json`)) ?? [];
    const next = await readJsonFile<BuiltStreet[]>(
      path.join(GENERATED_DIR, "streets", `${cityCode}.json`),
    );
    previousStreetsByCity.set(cityCode, prev);
    nextStreetsByCity.set(cityCode, next);
  }

  const delta = computeSyncDeltaFromMaps(
    previous,
    previousStreetsByCity,
    nextStreetsByCity,
    syncDate,
    citiesAdded,
  );

  await writeSyncDeltaLatest(delta);

  const addCities = Object.keys(delta.streetsAddedByCity).length;
  const addStreets = Object.values(delta.streetsAddedByCity).reduce((n, list) => n + list.length, 0);
  const removeCities = Object.keys(delta.streetsRemovedByCity).length;
  const removeStreets = Object.values(delta.streetsRemovedByCity).reduce((n, list) => n + list.length, 0);
  console.log(
    `Wrote sync-delta-latest.json (${syncDate}): ${delta.citiesAdded.length} new cities, +${addStreets} streets in ${addCities} cities, −${removeStreets} streets in ${removeCities} cities.`,
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});