import { writeFile } from "node:fs/promises";
import path from "node:path";
import type { CbsLocalityRecord } from "../src/cbs-locality.ts";
import { CBS_LOCALITIES_RESOURCE } from "../src/config.ts";
import { fetchAllRecords } from "./fetch-gov-il.ts";
import { ensureDir, RAW_DIR, writeJsonFile } from "./utils.ts";

async function main(): Promise<void> {
  await ensureDir(RAW_DIR);

  console.log("Fetching CBS localities from data.gov.il (site enrichment)...");
  const result = await fetchAllRecords<CbsLocalityRecord>(CBS_LOCALITIES_RESOURCE.id);
  const outPath = path.join(RAW_DIR, "cbs-localities.json");
  await writeJsonFile(outPath, result.records);
  await writeFile(
    path.join(RAW_DIR, "cbs-localities.meta.json"),
    `${JSON.stringify(
      {
        resourceId: CBS_LOCALITIES_RESOURCE.id,
        lastModified: result.meta.last_modified,
        recordCount: result.total,
        cbsYear: result.records[0]?.["שנה"] ?? null,
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
  console.log(`  wrote ${outPath} (${result.total} rows)`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});