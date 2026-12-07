import { localizeChangelogBody } from "./changelog-he";

export type ChangelogSyncMetrics = {
  citiesCount: number;
  citiesDelta: number;
  streetsCount: number;
  streetsDelta: number;
  streetFilesCount: number;
  streetFilesDelta: number;
};

function parseIntHe(s: string): number {
  return Number(s.replace(/,/g, ""));
}

function parseSummaryValue(text: string): { count: number; delta: number } | null {
  const unchanged = text.match(/^(.+?):\s*([\d,]+)\s*\(ללא שינוי\)$/);
  if (unchanged) {
    return { count: parseIntHe(unchanged[2]!), delta: 0 };
  }

  const delta = text.match(/^(.+?):\s*([\d,]+)\s*←\s*([\d,]+)\s*\(([+-]?\d+)\)$/);
  if (delta) {
    return { count: parseIntHe(delta[3]!), delta: Number(delta[4]) };
  }

  const initial = text.match(/^(.+?):\s*([\d,]+)\s*\(מאגר ראשוני\)$/);
  if (initial) {
    return { count: parseIntHe(initial[2]!), delta: 0 };
  }

  return null;
}

const LABELS = {
  cities: "ערים רשומות",
  streets: "רחובות ייחודיים",
  files: "יישובים עם קובץ רחובות",
} as const;

/** Top summary bullets from an automated sync changelog body. */
export function extractChangelogSyncMetrics(body: string): ChangelogSyncMetrics | null {
  const localized = localizeChangelogBody(body);
  const out: Partial<ChangelogSyncMetrics> = {};
  let matched = 0;

  for (const line of localized.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("- ")) continue;
    const parsed = parseSummaryValue(trimmed.slice(2));
    if (!parsed) continue;

    if (trimmed.includes(LABELS.cities)) {
      out.citiesCount = parsed.count;
      out.citiesDelta = parsed.delta;
      matched++;
    } else if (trimmed.includes(LABELS.streets)) {
      out.streetsCount = parsed.count;
      out.streetsDelta = parsed.delta;
      matched++;
    } else if (trimmed.includes(LABELS.files)) {
      out.streetFilesCount = parsed.count;
      out.streetFilesDelta = parsed.delta;
      matched++;
    }
  }

  if (matched === 0) return null;
  return {
    citiesCount: out.citiesCount ?? 0,
    citiesDelta: out.citiesDelta ?? 0,
    streetsCount: out.streetsCount ?? 0,
    streetsDelta: out.streetsDelta ?? 0,
    streetFilesCount: out.streetFilesCount ?? 0,
    streetFilesDelta: out.streetFilesDelta ?? 0,
  };
}

export function changelogDateToSortKey(date: string): number {
  const m = date.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return 0;
  const [, d, mo, y] = m;
  return Date.UTC(Number(y), Number(mo) - 1, Number(d));
}