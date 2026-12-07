import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { DataManifest } from "../src/types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_ROOT = path.resolve(__dirname, "..");
export const RAW_DIR = path.join(DATA_ROOT, "raw");
export const GENERATED_DIR = path.join(DATA_ROOT, "generated");
export const STREETS_DIR = path.join(GENERATED_DIR, "streets");
/** Netlify demo / playground only — not published to npm. */
export const SITE_DIR = path.join(DATA_ROOT, "site");
export const MANIFEST_PATH = path.join(DATA_ROOT, "manifest.json");
export const CHANGELOG_PATH = path.join(SITE_DIR, "CHANGELOG.md");
export const SYNC_SUMMARY_PATH = path.join(DATA_ROOT, "sync-summary.md");

/** Matches @il-address/core fixGovHebrewParens — gov data uses )text( for RTL. */
export function fixGovHebrewParens(value: string): string {
  const repaired = value.replace(/\(([^()]+)\( \)([^()]+)\)/g, "($1) ($2)");
  return repaired.replace(/\)([^()]*)\(/g, (match, inner: string) =>
    /\S/.test(inner) ? `(${inner})` : match,
  );
}

export function trimOrNull(value: string | null | undefined): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export function parseIntField(value: string | number | null | undefined): number {
  if (typeof value === "number") return value;
  if (value == null) return NaN;
  return parseInt(String(value).trim(), 10);
}

export async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
}

export async function readJsonFile<T>(filePath: string): Promise<T> {
  const content = await readFile(filePath, "utf8");
  return JSON.parse(content) as T;
}

export async function writeJsonFile(filePath: string, data: unknown): Promise<void> {
  await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Latest CKAN `lastModified` across cities + streets (when gov content we shipped changed). */
export function maxGovSourceLastModified(sources: DataManifest["sources"]): string {
  const cities = Date.parse(sources.cities.lastModified);
  const streets = Date.parse(sources.streets.lastModified);
  const maxMs = Math.max(
    Number.isFinite(cities) ? cities : 0,
    Number.isFinite(streets) ? streets : 0,
  );
  return new Date(maxMs).toISOString();
}

/** DD-MM-YYYY from an ISO timestamp (manifest `generatedAtDate` / sync archive keys). */
export function formatGovSyncDate(isoTimestamp: string): string {
  const [year, month, day] = isoTimestamp.slice(0, 10).split("-");
  return `${day}-${month}-${year}`;
}
