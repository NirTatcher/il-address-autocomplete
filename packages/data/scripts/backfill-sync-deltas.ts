/**
 * Maintenance: rebuild site/sync-deltas/{date}.json (+ sync-deltas-index.ts) for every
 * ## DD-MM-YYYY in CHANGELOG.md, by diffing packages/data/generated at the git commit
 * where manifest.built.generatedAtDate first matches that date. Not run in CI — normal
 * `pnpm build` writes the latest archive on each content-changing sync.
 */
import { execSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import type { BuiltCity, BuiltStreet, DataManifest } from "../src/types.ts";
import {
  computeSyncDeltaFromMaps,
  syncDeltaArchivePath,
  writeSyncDeltaArtifacts,
  writeSyncDeltasIndex,
} from "./sync-delta.ts";
import type { PreviousBuiltState } from "./sync-summary.ts";
import path from "node:path";
import { CHANGELOG_PATH, DATA_ROOT, writeJsonFile } from "./utils.ts";

const REPO_ROOT = path.resolve(DATA_ROOT, "../..");
const PKG = "packages/data";

function parseChangelogDates(markdown: string): string[] {
  const dates: string[] = [];
  for (const line of markdown.split("\n")) {
    const match = line.match(/^## (\d{2}-\d{2}-\d{4})$/);
    if (match) dates.push(match[1]!);
  }
  return dates;
}

function gitShow(ref: string, relFromPkg: string): string | null {
  const gitPath = `${PKG}/${relFromPkg}`;
  try {
    return execSync(`git show ${ref}:${gitPath}`, {
      encoding: "utf8",
      cwd: REPO_ROOT,
      stdio: ["pipe", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  return JSON.parse(raw) as T;
}

function listManifestCommits(): string[] {
  return execSync(`git log --format=%H -- ${PKG}/manifest.json`, {
    encoding: "utf8",
    cwd: REPO_ROOT,
  })
    .trim()
    .split("\n")
    .filter(Boolean);
}

/** Newest commit where manifest.generatedAtDate becomes `date`. */
function findContentSyncCommit(date: string): { commit: string; parent: string } | null {
  for (const commit of listManifestCommits()) {
    const manifest = parseJson<DataManifest>(gitShow(commit, "manifest.json"));
    if (manifest?.built?.generatedAtDate !== date) continue;

    const parent = execSync(`git rev-parse ${commit}^`, { encoding: "utf8", cwd: REPO_ROOT }).trim();
    const parentManifest = parseJson<DataManifest>(gitShow(parent, "manifest.json"));
    if (parentManifest?.built?.generatedAtDate === date) continue;

    return { commit, parent };
  }
  return null;
}

function loadPreviousBuilt(ref: string): PreviousBuiltState | null {
  const cities = parseJson<BuiltCity[]>(gitShow(ref, "generated/cities.json"));
  const manifest = parseJson<DataManifest>(gitShow(ref, "manifest.json"));
  if (!cities || !manifest) return null;
  return {
    cities,
    streetCountByCity: manifest.built.streetCountByCity,
    uniqueStreetCount: manifest.built.uniqueStreetCount,
  };
}

function loadCityStreets(ref: string, cityCode: number): BuiltStreet[] {
  return parseJson<BuiltStreet[]>(gitShow(ref, `generated/streets/${cityCode}.json`)) ?? [];
}

function computeDeltaForRefs(
  parentRef: string,
  childRef: string,
  syncDate: string,
): ReturnType<typeof computeSyncDeltaFromMaps> {
  const previous = loadPreviousBuilt(parentRef);
  const nextManifest = parseJson<DataManifest>(gitShow(childRef, "manifest.json"));
  const nextCities = parseJson<BuiltCity[]>(gitShow(childRef, "generated/cities.json")) ?? [];

  if (!nextManifest) {
    throw new Error(`Missing manifest at ${childRef}`);
  }

  const prevCityCodes = new Set((previous?.cities ?? []).map((c) => c.code));
  const citiesAdded = nextCities.filter((c) => !prevCityCodes.has(c.code)).map((c) => c.code);

  const prevCounts = previous?.streetCountByCity ?? {};
  const nextCounts = nextManifest.built.streetCountByCity;
  const changedCodes = new Set<number>(citiesAdded);
  for (const key of Object.keys(nextCounts)) {
    const cityCode = Number(key);
    const before = prevCounts[key] ?? 0;
    const after = nextCounts[key] ?? 0;
    if (after !== before) changedCodes.add(cityCode);
  }
  for (const key of Object.keys(prevCounts)) {
    if (nextCounts[key] === undefined) changedCodes.add(Number(key));
  }

  const previousStreetsByCity = new Map<number, BuiltStreet[]>();
  const nextStreetsByCity = new Map<number, BuiltStreet[]>();
  for (const cityCode of changedCodes) {
    previousStreetsByCity.set(cityCode, loadCityStreets(parentRef, cityCode));
    nextStreetsByCity.set(cityCode, loadCityStreets(childRef, cityCode));
  }

  return computeSyncDeltaFromMaps(
    previous,
    previousStreetsByCity,
    nextStreetsByCity,
    syncDate,
    citiesAdded,
  );
}

async function main(): Promise<void> {
  const markdown = await readFile(CHANGELOG_PATH, "utf8");
  const dates = parseChangelogDates(markdown);
  if (dates.length === 0) {
    console.log("No changelog dates found.");
    return;
  }

  const newestDate = dates[0]!;

  for (const date of dates) {
    const refs = findContentSyncCommit(date);
    if (!refs) {
      console.warn(`Skip ${date}: no git commit with new generatedAtDate`);
      continue;
    }

    const delta = computeDeltaForRefs(refs.parent, refs.commit, date);
    const addStreets = Object.values(delta.streetsAddedByCity).reduce((n, list) => n + list.length, 0);
    const removeStreets = Object.values(delta.streetsRemovedByCity).reduce(
      (n, list) => n + list.length,
      0,
    );

    if (date === newestDate) {
      await writeSyncDeltaArtifacts(delta);
      console.log(
        `Wrote sync-delta-latest.json + sync-deltas/${date}.json (+${addStreets} / −${removeStreets} streets)`,
      );
    } else {
      await writeJsonFile(syncDeltaArchivePath(date), delta);
      console.log(`Wrote sync-deltas/${date}.json (+${addStreets} / −${removeStreets} streets)`);
    }
  }

  await writeSyncDeltasIndex();
  console.log("Updated sync-deltas-index.ts");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});