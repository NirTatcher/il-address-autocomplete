import path from "node:path";
import type { BuiltStreet } from "../src/types.ts";
import type { PreviousBuiltState } from "./sync-summary.ts";
import { SITE_DIR, STREETS_DIR, readJsonFile, writeJsonFile, ensureDir } from "./utils.ts";

export type SyncStreetDelta = {
  code: number;
  nameHe: string;
};

export type SyncDeltaLatest = {
  syncDate: string;
  citiesAdded: number[];
  /** Keys are city codes; streets added vs previous built snapshot. */
  streetsAddedByCity: Record<string, SyncStreetDelta[]>;
  /** Keys are city codes; streets removed vs previous built snapshot. */
  streetsRemovedByCity: Record<string, SyncStreetDelta[]>;
};

function streetKeys(streets: BuiltStreet[]): Set<number> {
  return new Set(streets.map((s) => s.code));
}

function diffAddedStreets(previous: BuiltStreet[], next: BuiltStreet[]): SyncStreetDelta[] {
  const prev = streetKeys(previous);
  return next
    .filter((s) => !prev.has(s.code))
    .map((s) => ({ code: s.code, nameHe: s.nameHe }))
    .sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"));
}

function diffRemovedStreets(previous: BuiltStreet[], next: BuiltStreet[]): SyncStreetDelta[] {
  const nextKeys = streetKeys(next);
  return previous
    .filter((s) => !nextKeys.has(s.code))
    .map((s) => ({ code: s.code, nameHe: s.nameHe }))
    .sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"));
}

async function loadCityStreets(cityCode: number): Promise<BuiltStreet[]> {
  try {
    return await readJsonFile<BuiltStreet[]>(path.join(STREETS_DIR, `${cityCode}.json`));
  } catch {
    return [];
  }
}

/** Street-level delta vs committed generated/ before this build run. */
export async function computeSyncDeltaLatest(
  previous: PreviousBuiltState | null,
  nextStreetCountByCity: Record<string, number>,
  syncDate: string,
  citiesAdded: number[],
): Promise<SyncDeltaLatest> {
  const streetsAddedByCity: Record<string, SyncStreetDelta[]> = {};
  const streetsRemovedByCity: Record<string, SyncStreetDelta[]> = {};

  const prevCityCodes = new Set(Object.keys(previous?.streetCountByCity ?? {}).map(Number));
  const nextCityCodes = new Set(Object.keys(nextStreetCountByCity).map(Number));
  const candidateCodes = new Set<number>([...prevCityCodes, ...nextCityCodes]);

  for (const cityCode of candidateCodes) {
    const before = previous?.streetCountByCity[String(cityCode)] ?? 0;
    const after = nextStreetCountByCity[String(cityCode)] ?? 0;
    if (after === before) continue;

    const prevStreets = await loadCityStreets(cityCode);
    const nextStreets = await loadCityStreets(cityCode);
    const added = diffAddedStreets(prevStreets, nextStreets);
    const removed = diffRemovedStreets(prevStreets, nextStreets);
    if (added.length > 0) streetsAddedByCity[String(cityCode)] = added;
    if (removed.length > 0) streetsRemovedByCity[String(cityCode)] = removed;
  }

  return {
    syncDate,
    citiesAdded: [...citiesAdded].sort((a, b) => a - b),
    streetsAddedByCity,
    streetsRemovedByCity,
  };
}

export function computeSyncDeltaFromMaps(
  previous: PreviousBuiltState | null,
  previousStreetsByCity: Map<number, BuiltStreet[]>,
  nextStreetsByCity: Map<number, BuiltStreet[]>,
  syncDate: string,
  citiesAdded: number[],
): SyncDeltaLatest {
  const streetsAddedByCity: Record<string, SyncStreetDelta[]> = {};
  const streetsRemovedByCity: Record<string, SyncStreetDelta[]> = {};

  const cityCodes = new Set<number>([
    ...previousStreetsByCity.keys(),
    ...nextStreetsByCity.keys(),
  ]);

  for (const cityCode of cityCodes) {
    const prevStreets = previousStreetsByCity.get(cityCode) ?? [];
    const nextStreets = nextStreetsByCity.get(cityCode) ?? [];
    const before = previous?.streetCountByCity[String(cityCode)] ?? prevStreets.length;
    const after = nextStreets.length;
    if (after === before && prevStreets.length === nextStreets.length) continue;

    const added = diffAddedStreets(prevStreets, nextStreets);
    const removed = diffRemovedStreets(prevStreets, nextStreets);
    if (added.length > 0) streetsAddedByCity[String(cityCode)] = added;
    if (removed.length > 0) streetsRemovedByCity[String(cityCode)] = removed;
  }

  return {
    syncDate,
    citiesAdded: [...citiesAdded].sort((a, b) => a - b),
    streetsAddedByCity,
    streetsRemovedByCity,
  };
}

export const SYNC_DELTA_PATH = path.join(SITE_DIR, "sync-delta-latest.json");

export async function writeSyncDeltaLatest(delta: SyncDeltaLatest): Promise<void> {
  await ensureDir(SITE_DIR);
  await writeJsonFile(SYNC_DELTA_PATH, delta);
}

export function listCitiesWithStreetAdds(delta: SyncDeltaLatest): number[] {
  return Object.keys(delta.streetsAddedByCity)
    .map(Number)
    .filter((code) => (delta.streetsAddedByCity[String(code)]?.length ?? 0) > 0)
    .sort((a, b) => a - b);
}