import type { ChangelogEntry } from "./changelog";

export type CitySyncKind = "streets_delta" | "first_streets" | "city_added";

export interface CityChangelogHit {
  syncDate: string;
  anchorId: string;
  kind: CitySyncKind;
  streetDelta: number;
  before?: number;
  after?: number;
}

function parseCityInBody(body: string, cityCode: number): Omit<CityChangelogHit, "syncDate" | "anchorId"> | null {
  let section: "none" | "added" | "gained" | "count" = "none";

  for (const rawLine of body.split("\n")) {
    const line = rawLine.trim();
    if (line.startsWith("### ערים שנוספו") || line.startsWith("### Cities added")) {
      section = "added";
      continue;
    }
    if (line.startsWith("### יישובים שקיבלו") || line.startsWith("### Cities that gained")) {
      section = "gained";
      continue;
    }
    if (line.startsWith("### שינוי במספר") || line.startsWith("### Street count changes")) {
      section = "count";
      continue;
    }
    if (line.startsWith("### ")) {
      section = "none";
      continue;
    }
    if (!line.startsWith("- ")) continue;

    const heCount = line.match(
      /^- .+? \(קוד (\d+)\): (\d+) ← (\d+) \(([+-]?\d+) רחובות\)$/,
    );
    if (heCount && Number(heCount[1]) === cityCode) {
      return {
        kind: "streets_delta",
        streetDelta: Number(heCount[4]),
        before: Number(heCount[2]),
        after: Number(heCount[3]),
      };
    }

    const heGained = line.match(/^- .+? \(קוד (\d+)\) — (\d+) רחובות חדש(?:ות|ים)$/);
    if (heGained && Number(heGained[1]) === cityCode) {
      return {
        kind: "first_streets",
        streetDelta: Number(heGained[2]),
      };
    }

    const heAdded = line.match(/^- .+? \(קוד (\d+)\)$/);
    if (section === "added" && heAdded && Number(heAdded[1]) === cityCode) {
      return {
        kind: "city_added",
        streetDelta: 0,
      };
    }

    const legacy = line.match(/^- (\d+) .+?: (\d+) → (\d+) \(([+-]?\d+)\)$/);
    if (legacy && Number(legacy[1]) === cityCode) {
      return {
        kind: "streets_delta",
        streetDelta: Number(legacy[4]),
        before: Number(legacy[2]),
        after: Number(legacy[3]),
      };
    }
  }

  return null;
}

/** Most recent changelog entry that mentions this city (newest entries first). */
export function findLatestCityChangelogHit(
  cityCode: number,
  entries: ChangelogEntry[],
): CityChangelogHit | null {
  for (const entry of entries) {
    const parsed = parseCityInBody(entry.body, cityCode);
    if (!parsed) continue;
    return {
      ...parsed,
      syncDate: entry.date,
      anchorId: `sync-${entry.date.replaceAll("/", "-")}`,
    };
  }
  return null;
}