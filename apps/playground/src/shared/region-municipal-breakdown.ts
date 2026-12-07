import { cityCouncilMeta } from "./council-urls";
import {
  catalogRegionScopedTypeUrl,
  type CatalogTypeFilterId,
} from "./catalog-type-filters";
import { formatNumber } from "./dataset-insights";
import { displayHebrew } from "./hebrew-display";
import { citySettlementTypeMeta } from "./settlement-type-urls";
import { UI_LAMAS } from "./data-source-copy";

const BUCKET_ORDER = [
  "עירייה",
  "מועצה מקומית",
  "יישוב חבר במועצה אזורית",
  "חסר מעמד מוניציפלי",
  "אחר",
] as const;

const BUCKET_TO_TYPE: Partial<Record<string, CatalogTypeFilterId>> = {
  עירייה: "iriya",
  "מועצה מקומית": "moam",
  "יישוב חבר במועצה אזורית": "rc-member",
  "חסר מעמד מוניציפלי": "municipal-missing",
};

export type RegionMunicipalBreakdown = {
  localityCount: number;
  matchedCount: number;
  buckets: { bucket: string; count: number }[];
  distinctRegionalCouncils: number;
};

export function summarizeRegionMunicipalBreakdown(cityCodes: number[]): RegionMunicipalBreakdown {
  const bucketCounts = new Map<string, number>();
  let matchedCount = 0;
  const councils = new Set<number>();

  for (const code of cityCodes) {
    const cbs = citySettlementTypeMeta(code);
    if (cbs) {
      matchedCount += 1;
      const bucket = cbs.municipalBucket.trim() || "אחר";
      bucketCounts.set(bucket, (bucketCounts.get(bucket) ?? 0) + 1);
    }
    const gov = cityCouncilMeta(code);
    if (gov?.councilCode && gov.councilCode > 0) {
      councils.add(gov.councilCode);
    }
  }

  const buckets = [...bucketCounts.entries()]
    .map(([bucket, count]) => ({ bucket, count }))
    .sort((a, b) => {
      const ai = BUCKET_ORDER.indexOf(a.bucket as (typeof BUCKET_ORDER)[number]);
      const bi = BUCKET_ORDER.indexOf(b.bucket as (typeof BUCKET_ORDER)[number]);
      if (ai >= 0 && bi >= 0) return ai - bi;
      if (ai >= 0) return -1;
      if (bi >= 0) return 1;
      return b.count - a.count || a.bucket.localeCompare(b.bucket, "he");
    });

  return {
    localityCount: cityCodes.length,
    matchedCount,
    buckets,
    distinctRegionalCouncils: councils.size,
  };
}

function bucketPhrase(bucket: string, count: number): string {
  if (bucket === "יישוב חבר במועצה אזורית") {
    return `${formatNumber(count)} יישובים תחת מועצה אזורית`;
  }
  return `${formatNumber(count)} ${bucket}`;
}

export function formatRegionMunicipalBreakdownSentence(
  regionNameHe: string,
  breakdown: RegionMunicipalBreakdown,
): string {
  if (breakdown.matchedCount === 0 || !breakdown.buckets.length) return "";

  const parts = breakdown.buckets.map((b) => bucketPhrase(b.bucket, b.count));
  let text = `לפי מעמד מוניציפלי (${UI_LAMAS}) במחוז ${regionNameHe}: ${parts.join(", ")}`;
  if (breakdown.distinctRegionalCouncils > 0) {
    text += ` · ${formatNumber(breakdown.distinctRegionalCouncils)} מועצות אזוריות שונות ברשימת הישובים עם יישובים במחוז`;
  }
  if (breakdown.matchedCount < breakdown.localityCount) {
    text += ` (${formatNumber(breakdown.matchedCount)}/${formatNumber(breakdown.localityCount)} עם התאמה לקובץ היישובים)`;
  }
  return `${text}.`;
}

export function pushRegionMunicipalInsightChips(
  items: string[],
  regionName: string,
  breakdown: RegionMunicipalBreakdown,
): void {
  if (breakdown.matchedCount === 0) return;
  const region = displayHebrew(regionName);

  for (const row of breakdown.buckets) {
    if (row.count <= 0) continue;
    const typeId = BUCKET_TO_TYPE[row.bucket];
    const label = row.bucket === "יישוב חבר במועצה אזורית" ? "תחת מועצה (הלמ״ס)" : row.bucket;
    if (typeId) {
      items.push(
        `<li><span class="insight-chips__label">${label}</span> <a href="${catalogRegionScopedTypeUrl(region, typeId)}" title="סינון קטלוג לפי מחוז ומעמד">${formatNumber(row.count)}</a> <span class="insight-chips__meta">יישובים</span></li>`,
      );
    } else {
      items.push(
        `<li><span class="insight-chips__label">${label}</span> <span class="insight-chips__meta">${formatNumber(row.count)} יישובים</span></li>`,
      );
    }
  }

  if (breakdown.distinctRegionalCouncils > 0) {
    items.push(
      `<li><span class="insight-chips__label">מועצות ברשימה</span> <span class="insight-chips__meta" title="שדה Regional_Council — מספר מועצות אזוריות שונות עם יישוב במחוז">${formatNumber(breakdown.distinctRegionalCouncils)}</span> <span class="hint insight-chips__source"><a href="/councils.html">רשימת מועצות</a></span></li>`,
    );
  }
}