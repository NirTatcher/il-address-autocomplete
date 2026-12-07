/**
 * CBS (LAMAS) enrichment only — updates settlement-type-stats.json.
 * Uses generated/ cities + committed regional-council-stats (no raw/cities.json).
 */
import path from "node:path";
import type { BuiltCity, DataManifest } from "../src/types.ts";
import {
  buildSettlementTypeStats,
  type SettlementTypeStatsFile,
} from "./settlement-type-stats.ts";
import type { RegionalCouncilStatsFile } from "./dataset-explore-stats.ts";
import { loadStreetsByCityFromGenerated } from "./street-name-stats.ts";
import {
  GENERATED_DIR,
  MANIFEST_PATH,
  readJsonFile,
  SITE_DIR,
  writeJsonFile,
} from "./utils.ts";

const SETTLEMENT_STATS_PATH = path.join(SITE_DIR, "settlement-type-stats.json");
const REGIONAL_COUNCIL_STATS_PATH = path.join(SITE_DIR, "regional-council-stats.json");

function settlementPayloadUnchanged(
  prev: SettlementTypeStatsFile,
  next: SettlementTypeStatsFile,
): boolean {
  return (
    JSON.stringify(withoutGeneratedAt(prev)) === JSON.stringify(withoutGeneratedAt(next))
  );
}

function withoutGeneratedAt<T extends { generatedAt: string }>(value: T): Omit<T, "generatedAt"> {
  const { generatedAt: _omit, ...rest } = value;
  return rest;
}

async function main(): Promise<void> {
  const manifest = await readJsonFile<DataManifest>(MANIFEST_PATH);
  const cities = await readJsonFile<BuiltCity[]>(path.join(GENERATED_DIR, "cities.json"));
  const councilStats = await readJsonFile<RegionalCouncilStatsFile>(REGIONAL_COUNCIL_STATS_PATH);
  const streetsByCity = await loadStreetsByCityFromGenerated();

  const next = await buildSettlementTypeStats(
    cities,
    manifest.built.streetCountByCity,
    manifest.built.generatedAt,
    councilStats.cityByCode,
    streetsByCity,
  );

  try {
    const prev = await readJsonFile<SettlementTypeStatsFile>(SETTLEMENT_STATS_PATH);
    if (settlementPayloadUnchanged(prev, next)) {
      console.log("  CBS settlement stats unchanged (ignoring generatedAt) — skip write");
      return;
    }
  } catch {
    /* first write */
  }

  await writeJsonFile(SETTLEMENT_STATS_PATH, next);
  console.log(`  wrote ${SETTLEMENT_STATS_PATH}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});