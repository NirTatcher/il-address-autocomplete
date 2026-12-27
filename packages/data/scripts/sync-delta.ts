import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { BuiltStreet } from "../src/types.ts";
import type { PreviousBuiltState } from "./sync-summary.ts";
import { SITE_DIR, STREETS_DIR, readJsonFile, writeJsonFile, ensureDir } from "./utils.ts";

export type SyncStreetDelta = {
  code: number;
  nameHe: string;
};

export type SyncStreetRename = {
  code: number;
  nameHeBefore: string;
  nameHeAfter: string;
};

export type SyncDeltaLatest = {
  syncDate: string;
  citiesAdded: number[];
  /** Keys are city codes; streets added vs previous built snapshot. */
  streetsAddedByCity: Record<string, SyncStreetDelta[]>;
  /** Keys are city codes; streets removed vs previous built snapshot. */
  streetsRemovedByCity: Record<string, SyncStreetDelta[]>;
  /** Keys are city codes; official street name change on the same gov code. */
  streetsRenamedByCity?: Record<string, SyncStreetRename[]>;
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

function diffRenamedStreets(previous: BuiltStreet[], next: BuiltStreet[]): SyncStreetRename[] {
  const nextByCode = new Map(next.map((s) => [s.code, s]));
  const out: SyncStreetRename[] = [];
  for (const prev of previous) {
    const n = nextByCode.get(prev.code);
    if (!n) continue;
    if (prev.nameHe === n.nameHe) continue;
    out.push({
      code: prev.code,
      nameHeBefore: prev.nameHe,
      nameHeAfter: n.nameHe,
    });
  }
  out.sort((a, b) => a.code - b.code);
  return out;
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
  const streetsRenamedByCity: Record<string, SyncStreetRename[]> = {};

  const prevCityCodes = new Set(Object.keys(previous?.streetCountByCity ?? {}).map(Number));
  const nextCityCodes = new Set(Object.keys(nextStreetCountByCity).map(Number));
  const candidateCodes = new Set<number>([...prevCityCodes, ...nextCityCodes]);

  for (const cityCode of candidateCodes) {
    const before = previous?.streetCountByCity[String(cityCode)] ?? 0;
    const after = nextStreetCountByCity[String(cityCode)] ?? 0;
    if (after === 0 && before === 0) continue;

    const prevStreets = await loadCityStreets(cityCode);
    const nextStreets = await loadCityStreets(cityCode);
    const added = diffAddedStreets(prevStreets, nextStreets);
    const removed = diffRemovedStreets(prevStreets, nextStreets);
    const renamed = diffRenamedStreets(prevStreets, nextStreets);
    if (added.length === 0 && removed.length === 0 && renamed.length === 0) continue;
    if (added.length > 0) streetsAddedByCity[String(cityCode)] = added;
    if (removed.length > 0) streetsRemovedByCity[String(cityCode)] = removed;
    if (renamed.length > 0) streetsRenamedByCity[String(cityCode)] = renamed;
  }

  return {
    syncDate,
    citiesAdded: [...citiesAdded].sort((a, b) => a - b),
    streetsAddedByCity,
    streetsRemovedByCity,
    ...(Object.keys(streetsRenamedByCity).length > 0 ? { streetsRenamedByCity } : {}),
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
  const streetsRenamedByCity: Record<string, SyncStreetRename[]> = {};

  const cityCodes = new Set<number>([
    ...previousStreetsByCity.keys(),
    ...nextStreetsByCity.keys(),
  ]);

  for (const cityCode of cityCodes) {
    const nextStreets = nextStreetsByCity.get(cityCode) ?? [];
    const before = previous?.streetCountByCity[String(cityCode)];
    const after = nextStreets.length;
    const prevLoaded = previousStreetsByCity.has(cityCode);
    const prevStreets = previousStreetsByCity.get(cityCode) ?? [];

    if (!prevLoaded) continue;

    const added = diffAddedStreets(prevStreets, nextStreets);
    const removed = diffRemovedStreets(prevStreets, nextStreets);
    const renamed = diffRenamedStreets(prevStreets, nextStreets);
    if (added.length === 0 && removed.length === 0 && renamed.length === 0) continue;
    if (added.length > 0) streetsAddedByCity[String(cityCode)] = added;
    if (removed.length > 0) streetsRemovedByCity[String(cityCode)] = removed;
    if (renamed.length > 0) streetsRenamedByCity[String(cityCode)] = renamed;
  }

  return {
    syncDate,
    citiesAdded: [...citiesAdded].sort((a, b) => a - b),
    streetsAddedByCity,
    streetsRemovedByCity,
    ...(Object.keys(streetsRenamedByCity).length > 0 ? { streetsRenamedByCity } : {}),
  };
}

export const SYNC_DELTA_PATH = path.join(SITE_DIR, "sync-delta-latest.json");
export const SYNC_DELTAS_DIR = path.join(SITE_DIR, "sync-deltas");

export function syncDeltaArchivePath(syncDate: string): string {
  return path.join(SYNC_DELTAS_DIR, `${syncDate}.json`);
}

const SYNC_DELTAS_INDEX_PATH = path.join(SITE_DIR, "sync-deltas-index.ts");

/** Vite playground imports JSON via this generated index (glob cannot cross app root). */
export async function writeSyncDeltasIndex(): Promise<void> {
  let files: string[] = [];
  try {
    files = (await readdir(SYNC_DELTAS_DIR)).filter((name) => name.endsWith(".json")).sort();
  } catch {
    files = [];
  }

  const entries = files.map((file) => {
    const date = file.replace(/\.json$/, "");
    const varName = `delta_${date.replace(/-/g, "_")}`;
    return { date, file, varName };
  });

  const source = `/** Auto-generated by @il-address/data build — do not edit. */
${entries.map((e) => `import ${e.varName} from "./sync-deltas/${e.file}";`).join("\n")}

export type SiteSyncDelta = {
  syncDate: string;
  citiesAdded: number[];
  streetsAddedByCity: Record<string, { code: number; nameHe: string }[]>;
  streetsRemovedByCity?: Record<string, { code: number; nameHe: string }[]>;
  streetsRenamedByCity?: Record<
    string,
    { code: number; nameHeBefore: string; nameHeAfter: string }[]
  >;
};

export const syncDeltasByDate: Record<string, SiteSyncDelta> = {
${entries.map((e) => `  "${e.date}": ${e.varName},`).join("\n")}
};
`;

  await writeFile(SYNC_DELTAS_INDEX_PATH, source, "utf8");
}

/** Latest pointer + per-sync archive for changelog history. */
export async function writeSyncDeltaArtifacts(delta: SyncDeltaLatest): Promise<void> {
  await ensureDir(SITE_DIR);
  await ensureDir(SYNC_DELTAS_DIR);
  await writeJsonFile(SYNC_DELTA_PATH, delta);
  await writeJsonFile(syncDeltaArchivePath(delta.syncDate), delta);
  await writeSyncDeltasIndex();
}

export async function writeSyncDeltaLatest(delta: SyncDeltaLatest): Promise<void> {
  await writeSyncDeltaArtifacts(delta);
}

export function listCitiesWithStreetAdds(delta: SyncDeltaLatest): number[] {
  return Object.keys(delta.streetsAddedByCity)
    .map(Number)
    .filter((code) => (delta.streetsAddedByCity[String(code)]?.length ?? 0) > 0)
    .sort((a, b) => a - b);
}