/**
 * Lightweight CKAN probe for CBS (LAMAS) localities — playground site stats only.
 * Exit 0 if committed site stats match live CKAN; exit 2 if fetch:cbs + stats:streets is warranted.
 */
import { CBS_LOCALITIES_RESOURCE, CKAN_BASE, CKAN_USER_AGENT } from "../src/config.ts";
import type { CkanDatastoreSearchResult, CkanResourceShowResult } from "../src/types.ts";
import { readJsonFile, SITE_DIR } from "./utils.ts";
import path from "node:path";

const EXIT_STALE = 2;
const SETTLEMENT_STATS_PATH = path.join(SITE_DIR, "settlement-type-stats.json");

interface CkanResponse<T> {
  success: boolean;
  result: T;
}

type LocalCbsSource = {
  resourceId: string;
  lastModified: string | null;
  recordCount?: number;
  cbsYear?: number | null;
};

type SettlementStatsFile = {
  source: LocalCbsSource;
};

async function ckanGet<T>(action: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${CKAN_BASE}/${action}`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url, {
    headers: { "User-Agent": CKAN_USER_AGENT },
  });
  if (!response.ok) {
    throw new Error(`CKAN request failed (${response.status})`);
  }

  const data = (await response.json()) as CkanResponse<T>;
  if (!data.success) {
    throw new Error(`CKAN action ${action} failed`);
  }

  return data.result;
}

type Reason = { detail: string };

async function main(): Promise<void> {
  const stats = await readJsonFile<SettlementStatsFile>(SETTLEMENT_STATS_PATH);
  const local = stats.source;
  const reasons: Reason[] = [];

  if (local.resourceId !== CBS_LOCALITIES_RESOURCE.id) {
    reasons.push({
      detail: `local resourceId ${local.resourceId} ≠ ${CBS_LOCALITIES_RESOURCE.id}`,
    });
  }

  const remote = await ckanGet<CkanResourceShowResult>("resource_show", {
    id: CBS_LOCALITIES_RESOURCE.id,
  });
  const search = await ckanGet<CkanDatastoreSearchResult<unknown>>("datastore_search", {
    resource_id: CBS_LOCALITIES_RESOURCE.id,
    limit: "0",
  });

  if (!local.lastModified) {
    reasons.push({ detail: "no committed source.lastModified in settlement-type-stats.json" });
  } else if (remote.last_modified > local.lastModified) {
    reasons.push({
      detail: `CKAN last_modified ${remote.last_modified} > local ${local.lastModified}`,
    });
  }

  if (typeof local.recordCount === "number" && search.total !== local.recordCount) {
    reasons.push({
      detail: `record count CKAN ${search.total} ≠ local ${local.recordCount}`,
    });
  }

  if (reasons.length === 0) {
    console.log("CBS (LAMAS) is in sync with committed site stats — refresh not needed.");
    console.log(
      `  lastModified: ${local.lastModified} · year: ${local.cbsYear ?? "—"} · rows: ${local.recordCount ?? "—"}`,
    );
    return;
  }

  console.log("CBS differs from committed site stats — run fetch:cbs && stats:streets.");
  for (const r of reasons) {
    console.log(`  - ${r.detail}`);
  }
  process.exit(EXIT_STALE);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});