import type { ChangelogSyncMetrics } from "./changelog-sync-metrics";

export type DemoSyncPoint = {
  date: string;
  sortKey: number;
  anchorId: string;
  changesHref: string;
  metrics: ChangelogSyncMetrics;
};

const DATE_RE = /^(\d{2})-(\d{2})-(\d{4})$/;

function parseChangelogDate(date: string): Date | null {
  const m = date.match(DATE_RE);
  if (!m) return null;
  return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
}

function formatChangelogDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function demoUnit(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Spread `targetCount` synthetic sync points between first/last real metrics (stable per count). */
export function expandSyncPointsForDemo(
  seed: DemoSyncPoint[],
  targetCount: number,
): DemoSyncPoint[] {
  if (targetCount < 2 || seed.length === 0) return seed;

  const sorted = [...seed].sort((a, b) => a.sortKey - b.sortKey);
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const startDate = parseChangelogDate(first.date) ?? new Date();
  const endDate = parseChangelogDate(last.date) ?? startDate;
  const realSpanMs = Math.max(endDate.getTime() - startDate.getTime(), 0);
  const minSpanMs = Math.max((targetCount - 1) * 3 * 24 * 3600 * 1000, 7 * 24 * 3600 * 1000);
  const spanMs = Math.max(realSpanMs, minSpanMs);

  const points: DemoSyncPoint[] = [];
  let prevStreets = first.metrics.streetsCount;
  let prevCities = first.metrics.citiesCount;
  let prevFiles = first.metrics.streetFilesCount;

  for (let i = 0; i < targetCount; i++) {
    const t = targetCount === 1 ? 0 : i / (targetCount - 1);
    const date = new Date(startDate.getTime() + t * spanMs);
    const dateStr = formatChangelogDate(date);

    const streetsTarget =
      first.metrics.streetsCount +
      t * (last.metrics.streetsCount - first.metrics.streetsCount) +
      (demoUnit(i, 1) - 0.5) * 180;
    const citiesTarget =
      first.metrics.citiesCount +
      t * (last.metrics.citiesCount - first.metrics.citiesCount) +
      (demoUnit(i, 2) - 0.5) * 8;
    const filesTarget =
      first.metrics.streetFilesCount +
      t * (last.metrics.streetFilesCount - first.metrics.streetFilesCount) +
      (demoUnit(i, 3) - 0.5) * 6;

    const streetsCount = Math.max(
      prevStreets - 120,
      Math.round(streetsTarget),
      first.metrics.streetsCount - 200,
    );
    const citiesCount = Math.max(prevCities - 3, Math.round(citiesTarget), first.metrics.citiesCount - 5);
    const streetFilesCount = Math.max(prevFiles - 2, Math.round(filesTarget), first.metrics.streetFilesCount - 4);

    const streetsDelta = streetsCount - prevStreets;
    const citiesDelta = citiesCount - prevCities;
    const streetFilesDelta = streetFilesCount - prevFiles;

    prevStreets = streetsCount;
    prevCities = citiesCount;
    prevFiles = streetFilesCount;

    points.push({
      date: dateStr,
      sortKey: date.getTime(),
      anchorId: `sync-demo-${i}`,
      changesHref: "/changes.html",
      metrics: {
        streetsCount,
        streetsDelta,
        citiesCount,
        citiesDelta,
        streetFilesCount,
        streetFilesDelta,
      },
    });
  }

  return points;
}

export function parseSyncDemoParam(raw: string | null): number {
  if (!raw?.trim()) return 0;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 2) return 0;
  return Math.min(500, n);
}