/**
 * Lightweight CKAN probe: exit 0 if manifest matches live gov.il, exit 2 if a full sync is warranted.
 * Used by GitHub Actions before fetch:gov (saves ~150k-row downloads when already up to date).
 */
import { CKAN_BASE, CKAN_USER_AGENT, RESOURCES } from "../src/config.ts";
import type { CkanDatastoreSearchResult, CkanResourceShowResult, DataManifest } from "../src/types.ts";
import { MANIFEST_PATH, readJsonFile } from "./utils.ts";

const EXIT_STALE = 2;

interface CkanResponse<T> {
  success: boolean;
  result: T;
}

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

type Reason = { resource: string; detail: string };

async function main(): Promise<void> {
  const manifest = await readJsonFile<DataManifest>(MANIFEST_PATH);
  const reasons: Reason[] = [];

  for (const [key, resource] of Object.entries(RESOURCES)) {
    const sourceKey = key as keyof DataManifest["sources"];
    const local = manifest.sources[sourceKey];

    const remote = await ckanGet<CkanResourceShowResult>("resource_show", {
      id: resource.id,
    });
    const search = await ckanGet<CkanDatastoreSearchResult<unknown>>("datastore_search", {
      resource_id: resource.id,
      limit: "0",
    });

    if (remote.last_modified > local.lastModified) {
      reasons.push({
        resource: resource.name,
        detail: `CKAN last_modified ${remote.last_modified} > local ${local.lastModified}`,
      });
    }

    if (search.total !== local.recordCount) {
      reasons.push({
        resource: resource.name,
        detail: `record count CKAN ${search.total} ≠ local ${local.recordCount}`,
      });
    }
  }

  if (reasons.length === 0) {
    console.log("CKAN is in sync with committed manifest — full fetch not needed.");
    console.log(`  generated: ${manifest.built.generatedAt} (${manifest.built.generatedAtDate})`);
    return;
  }

  console.log("CKAN differs from committed manifest — run data:sync.");
  for (const r of reasons) {
    console.log(`  - ${r.resource}: ${r.detail}`);
  }
  process.exit(EXIT_STALE);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});