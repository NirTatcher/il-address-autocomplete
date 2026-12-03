import { readFile, writeFile } from "node:fs/promises";
import type { BuiltCity } from "../src/types.ts";
import { CHANGELOG_PATH, SYNC_SUMMARY_PATH } from "./utils.ts";

const MAX_LISTED = 40;

export type PreviousBuiltState = {
  cities: BuiltCity[];
  streetCountByCity: Record<string, number>;
  uniqueStreetCount: number;
};

export type SyncSummaryInput = {
  previous: PreviousBuiltState | null;
  nextCities: BuiltCity[];
  nextStreetCountByCity: Record<string, number>;
  nextUniqueStreetCount: number;
  generatedAtDate: string;
};

function formatCountChange(
  label: string,
  before: number | null,
  after: number,
): string {
  if (before == null) return `- ${label}: ${after} (מאגר ראשוני)`;
  if (before === after) return `- ${label}: ${after} (ללא שינוי)`;
  const delta = after - before;
  const signed = delta > 0 ? `+${delta}` : String(delta);
  return `- ${label}: ${before} ← ${after} (${signed})`;
}

function cityLabel(code: number, byCode: Map<number, BuiltCity>): string {
  const city = byCode.get(code);
  if (!city?.nameHe) return `קוד ${code}`;
  return `${city.nameHe} (קוד ${code})`;
}

function formatLimitedList(lines: string[]): string[] {
  if (lines.length <= MAX_LISTED) return lines;
  const hidden = lines.length - MAX_LISTED;
  return [...lines.slice(0, MAX_LISTED), `- ועוד ${hidden} יישובים`];
}

function buildCityNameMap(
  previous: PreviousBuiltState | null,
  nextCities: BuiltCity[],
): Map<number, BuiltCity> {
  const byCode = new Map<number, BuiltCity>();
  for (const city of previous?.cities ?? []) byCode.set(city.code, city);
  for (const city of nextCities) byCode.set(city.code, city);
  return byCode;
}

/** Markdown bullets describing what changed (no heading). */
export function buildSyncChangeBullets(input: SyncSummaryInput): string {
  const { previous, nextCities, nextStreetCountByCity, nextUniqueStreetCount } =
    input;
  const byCode = buildCityNameMap(previous, nextCities);

  const prevCityCodes = new Set((previous?.cities ?? []).map((c) => c.code));
  const nextCityCodes = new Set(nextCities.map((c) => c.code));
  const prevStreetCodes = new Set(
    Object.keys(previous?.streetCountByCity ?? {}).map(Number),
  );
  const nextStreetCodes = new Set(
    Object.keys(nextStreetCountByCity).map(Number),
  );

  const citiesAdded = [...nextCityCodes]
    .filter((code) => !prevCityCodes.has(code))
    .sort((a, b) => a - b);
  const citiesRemoved = [...prevCityCodes]
    .filter((code) => !nextCityCodes.has(code))
    .sort((a, b) => a - b);

  const gainedStreets = [...nextStreetCodes]
    .filter((code) => !prevStreetCodes.has(code))
    .sort((a, b) => a - b);
  const lostStreets = [...prevStreetCodes]
    .filter((code) => !nextStreetCodes.has(code))
    .sort((a, b) => a - b);

  const countChanges: { code: number; before: number; after: number }[] = [];
  for (const code of nextStreetCodes) {
    if (!prevStreetCodes.has(code)) continue;
    const before = previous!.streetCountByCity[String(code)] ?? 0;
    const after = nextStreetCountByCity[String(code)] ?? 0;
    if (before !== after) countChanges.push({ code, before, after });
  }
  countChanges.sort(
    (a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before),
  );

  const lines: string[] = [
    formatCountChange(
      "ערים רשומות",
      previous?.cities.length ?? null,
      nextCities.length,
    ),
    formatCountChange(
      "רחובות ייחודיים",
      previous?.uniqueStreetCount ?? null,
      nextUniqueStreetCount,
    ),
    formatCountChange(
      "יישובים עם קובץ רחובות",
      previous ? Object.keys(previous.streetCountByCity).length : null,
      Object.keys(nextStreetCountByCity).length,
    ),
  ];

  if (citiesAdded.length > 0) {
    lines.push("", `### ערים שנוספו למאגר (${citiesAdded.length})`);
    lines.push(
      ...formatLimitedList(
        citiesAdded.map((code) => `- ${cityLabel(code, byCode)}`),
      ),
    );
  }

  if (citiesRemoved.length > 0) {
    lines.push("", `### ערים שהוסרו מהמאגר (${citiesRemoved.length})`);
    lines.push(
      ...formatLimitedList(
        citiesRemoved.map((code) => `- ${cityLabel(code, byCode)}`),
      ),
    );
  }

  if (gainedStreets.length > 0) {
    lines.push(
      "",
      `### יישובים שקיבלו רחובות לראשונה (${gainedStreets.length})`,
    );
    lines.push(
      ...formatLimitedList(
        gainedStreets.map((code) => {
          const count = nextStreetCountByCity[String(code)] ?? 0;
          return `- ${cityLabel(code, byCode)} — ${count} רחובות חדשים`;
        }),
      ),
    );
  }

  if (lostStreets.length > 0) {
    lines.push("", `### יישובים שאבדו את כל הרחובות (${lostStreets.length})`);
    lines.push(
      ...formatLimitedList(
        lostStreets.map((code) => {
          const before = previous?.streetCountByCity[String(code)] ?? 0;
          return `- ${cityLabel(code, byCode)} — הוסרו ${before} רחובות`;
        }),
      ),
    );
  }

  if (countChanges.length > 0) {
    lines.push(
      "",
      `### שינוי במספר הרחובות ביישובים קיימים (${countChanges.length})`,
    );
    lines.push(
      ...formatLimitedList(
        countChanges.map(({ code, before, after }) => {
          const delta = after - before;
          const signed = delta > 0 ? `+${delta}` : String(delta);
          return `- ${cityLabel(code, byCode)}: ${before} ← ${after} (${signed} רחובות)`;
        }),
      ),
    );
  }

  if (
    previous != null &&
    citiesAdded.length === 0 &&
    citiesRemoved.length === 0 &&
    gainedStreets.length === 0 &&
    lostStreets.length === 0 &&
    countChanges.length === 0
  ) {
    lines.push(
      "",
      "_עודכנו שמות/כינויים בלי שינוי במניין הכולל._",
    );
  }

  lines.push(
    ...buildRegionSummaryMarkdown(
      countChanges,
      gainedStreets,
      citiesAdded,
      byCode,
      nextStreetCountByCity,
    ),
  );

  return lines.join("\n");
}

function buildRegionSummaryMarkdown(
  countChanges: { code: number; before: number; after: number }[],
  gainedStreets: number[],
  citiesAdded: number[],
  byCode: Map<number, BuiltCity>,
  streetCountByCity: Record<string, number>,
): string[] {
  const deltas: { code: number; delta: number }[] = [];

  for (const row of countChanges) {
    deltas.push({ code: row.code, delta: row.after - row.before });
  }
  for (const code of gainedStreets) {
    deltas.push({ code, delta: streetCountByCity[String(code)] ?? 0 });
  }

  if (deltas.length === 0 && citiesAdded.length === 0) return [];

  const regionMap = new Map<
    string,
    { streetDelta: number; cities: Set<number> }
  >();

  for (const { code, delta } of deltas) {
    if (delta <= 0) continue;
    const region = byCode.get(code)?.regionName ?? "לא ידוע";
    const bucket = regionMap.get(region) ?? {
      streetDelta: 0,
      cities: new Set<number>(),
    };
    bucket.streetDelta += delta;
    bucket.cities.add(code);
    regionMap.set(region, bucket);
  }

  const regions = [...regionMap.entries()]
    .map(([regionName, value]) => ({
      regionName,
      streetDelta: value.streetDelta,
      cityCount: value.cities.size,
    }))
    .sort((a, b) => b.streetDelta - a.streetDelta);

  const topCities = deltas
    .filter((row) => row.delta > 0)
    .map((row) => ({
      code: row.code,
      delta: row.delta,
      nameHe: byCode.get(row.code)?.nameHe ?? String(row.code),
      regionName: byCode.get(row.code)?.regionName ?? "לא ידוע",
    }))
    .sort((a, b) => b.delta - a.delta);

  const out: string[] = [];

  if (regions.length > 0) {
    out.push("", "### ריכוז לפי מחוז");
    for (const region of regions.slice(0, 12)) {
      out.push(
        `- מחוז ${region.regionName}: +${region.streetDelta} רחובות · ${region.cityCount} יישובים`,
      );
    }
  }

  if (topCities.length > 0) {
    out.push("", "### יישובים עם הכי הרבה רחובות חדשים");
    for (const city of topCities.slice(0, 12)) {
      out.push(
        `- ${city.nameHe} (מחוז ${city.regionName}): +${city.delta} רחובות`,
      );
    }
  }

  if (citiesAdded.length > 0) {
    out.push("", "### ערים חדשות לפי מחוז");
    const addedByRegion = new Map<string, string[]>();
    for (const code of citiesAdded) {
      const city = byCode.get(code);
      const region = city?.regionName ?? "לא ידוע";
      const name = city?.nameHe ?? String(code);
      const list = addedByRegion.get(region) ?? [];
      list.push(name);
      addedByRegion.set(region, list);
    }
    for (const [region, names] of [...addedByRegion.entries()].sort((a, b) =>
      a[0].localeCompare(b[0], "he"),
    )) {
      out.push(`- מחוז ${region}: ${names.join(", ")}`);
    }
  }

  return out;
}

export function buildPrBody(input: SyncSummaryInput, bullets: string): string {
  return [
    "Automated weekly sync from [data.gov.il](https://data.gov.il).",
    "",
    `## Data sync ${input.generatedAtDate}`,
    "",
    bullets,
    "",
    "### Review",
    "",
    "- [ ] Review city/street count changes in `packages/data/manifest.json`",
    "- [ ] Skim `packages/data/site/CHANGELOG.md` entry",
    "- [ ] CI passes",
    "",
  ].join("\n");
}

export async function writeSyncSummaryFiles(
  input: SyncSummaryInput,
): Promise<void> {
  const bullets = buildSyncChangeBullets(input);
  await writeFile(SYNC_SUMMARY_PATH, buildPrBody(input, bullets), "utf8");
  await prependChangelogEntry(input.generatedAtDate, bullets);
}

async function prependChangelogEntry(
  date: string,
  bullets: string,
): Promise<void> {
  const entry = `## ${date}\n\n${bullets}\n`;
  const header = [
    "# יומן שינויי נתונים",
    "",
    "רשומות אוטומטיות מסנכרון שבועי מ־[data.gov.il](https://data.gov.il). החדש ביותר למעלה.",
    "",
  ].join("\n");

  let existing = "";
  try {
    existing = await readFile(CHANGELOG_PATH, "utf8");
  } catch {
    await writeFile(CHANGELOG_PATH, `${header}${entry}`);
    return;
  }

  const marker = "\n## ";
  const idx = existing.indexOf(marker);
  const next =
    idx === -1
      ? `${existing.trimEnd()}\n\n${entry}`
      : `${existing.slice(0, idx + 1)}${entry}\n${existing.slice(idx + 1)}`;

  await writeFile(CHANGELOG_PATH, next, "utf8");
}
