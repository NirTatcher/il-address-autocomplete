import settlementStats from "@il-address/site-data/settlement-type-stats.json";
import { UI_LAMAS_TAG } from "./data-source-copy";
import type { StreetNameByLocality } from "./top-street-names";
import { cityCouncilMeta } from "./council-urls";
import { citySettlementTypeMeta } from "./settlement-type-urls";

export type CatalogTypeFilterId =
  | ""
  | "iriya"
  | "moam"
  | "rc-member"
  | "municipal-missing"
  | "kibbutz"
  | "moshav"
  | "moshav-shitufi"
  | "gov-no-rc"
  | "no-cbs";

type FilterDef = {
  id: CatalogTypeFilterId;
  label: string;
  group: "cbs-municipal" | "cbs-form" | "gov" | "meta";
};

export const CATALOG_TYPE_FILTERS: FilterDef[] = [
  { id: "iriya", label: `עירייה ${UI_LAMAS_TAG}`, group: "cbs-municipal" },
  { id: "moam", label: `מועצה מקומית ${UI_LAMAS_TAG}`, group: "cbs-municipal" },
  { id: "rc-member", label: `חבר במועצה אזורית ${UI_LAMAS_TAG}`, group: "cbs-municipal" },
  { id: "municipal-missing", label: `חסר מעמד מוניציפלי ${UI_LAMAS_TAG}`, group: "cbs-municipal" },
  { id: "kibbutz", label: "קיבוץ (צורה 330)", group: "cbs-form" },
  { id: "moshav", label: "מושב (310)", group: "cbs-form" },
  { id: "moshav-shitufi", label: "מושב שיתופי (320)", group: "cbs-form" },
  {
    id: "gov-no-rc",
    label: "ללא מועצה אזורית — לא עירייה/מו״מ (gov קוד 0)",
    group: "gov",
  },
  { id: "no-cbs", label: "ללא התאמה לקובץ הלמ״ס", group: "meta" },
];

const BUCKET_BY_ID: Partial<Record<CatalogTypeFilterId, string>> = {
  iriya: "עירייה",
  moam: "מועצה מקומית",
  "rc-member": "יישוב חבר במועצה אזורית",
  "municipal-missing": "חסר מעמד מוניציפלי",
};

const FORM_BY_ID: Partial<Record<CatalogTypeFilterId, number>> = {
  kibbutz: 330,
  moshav: 310,
  "moshav-shitufi": 320,
};

const MUNICIPAL_BUCKET_TO_TYPE: Partial<Record<string, CatalogTypeFilterId>> = {
  עירייה: "iriya",
  "מועצה מקומית": "moam",
  "יישוב חבר במועצה אזורית": "rc-member",
  "חסר מעמד מוניציפלי": "municipal-missing",
};

/** עירייה / מועצה מקומית have gov Regional_Council 0 by design — exclude from «gov-only» drill-down. */
function isStandaloneMunicipality(cityCode: number): boolean {
  const cbs = citySettlementTypeMeta(cityCode);
  if (!cbs) return false;
  return cbs.municipalBucket === "עירייה" || cbs.municipalBucket === "מועצה מקומית";
}

export function catalogTypeFilterFormCode(filterId: CatalogTypeFilterId): number | null {
  const code = FORM_BY_ID[filterId];
  return code != null ? code : null;
}

export function catalogTypeFilterMunicipalBucket(filterId: CatalogTypeFilterId): string | null {
  const bucket = BUCKET_BY_ID[filterId];
  return bucket ?? null;
}

type MunicipalBucketWithLeaders = {
  bucket: string;
  topStreetNames?: StreetNameByLocality[];
};

export function municipalBucketTopStreetNames(bucket: string): StreetNameByLocality[] {
  const row = (settlementStats.municipalBuckets as MunicipalBucketWithLeaders[]).find(
    (b) => b.bucket === bucket,
  );
  return row?.topStreetNames ?? [];
}

type SettlementFormWithLeaders = SettlementFormRow & {
  topStreetNames?: StreetNameByLocality[];
};

export function settlementFormTopStreetNames(formCode: number): StreetNameByLocality[] {
  const row = (settlementStats.settlementForms as SettlementFormWithLeaders[]).find(
    (f) => f.formCode === formCode,
  );
  return row?.topStreetNames ?? [];
}

export function parseCatalogTypeFilter(raw: string | null | undefined): CatalogTypeFilterId {
  const value = raw?.trim() ?? "";
  if (!value) return "";
  return (CATALOG_TYPE_FILTERS.some((f) => f.id === value) ? value : "") as CatalogTypeFilterId;
}

export function parseCatalogFormFilter(raw: string | null | undefined): number {
  const n = Number(raw?.trim());
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.trunc(n);
}

export function cityMatchesCatalogFormFilter(cityCode: number, formCode: number): boolean {
  if (!formCode) return true;
  const cbs = citySettlementTypeMeta(cityCode);
  return cbs?.settlementFormCode === formCode;
}

export function cityMatchesCatalogTypeFilter(cityCode: number, filterId: CatalogTypeFilterId): boolean {
  if (!filterId) return true;

  if (filterId === "gov-no-rc") {
    const gov = cityCouncilMeta(cityCode);
    if ((gov?.councilCode ?? 0) !== 0) return false;
    return !isStandaloneMunicipality(cityCode);
  }

  if (filterId === "no-cbs") {
    return citySettlementTypeMeta(cityCode) == null;
  }

  const cbs = citySettlementTypeMeta(cityCode);
  if (!cbs) return false;

  const bucket = BUCKET_BY_ID[filterId];
  if (bucket) return cbs.municipalBucket === bucket;

  const form = FORM_BY_ID[filterId];
  if (form != null) return cbs.settlementFormCode === form;

  return true;
}

export function catalogTypeSortKey(cityCode: number): string {
  const cbs = citySettlementTypeMeta(cityCode);
  if (!cbs) return `\uFFFF${cityCode}`;
  return `${cbs.municipalBucket}\u0000${cbs.settlementFormShort}\u0000`;
}

export function countCitiesPerCatalogTypeFilter(cityCodes: number[]): Map<CatalogTypeFilterId, number> {
  const counts = new Map<CatalogTypeFilterId, number>();
  for (const def of CATALOG_TYPE_FILTERS) {
    counts.set(def.id, 0);
  }
  for (const code of cityCodes) {
    for (const def of CATALOG_TYPE_FILTERS) {
      if (cityMatchesCatalogTypeFilter(code, def.id)) {
        counts.set(def.id, (counts.get(def.id) ?? 0) + 1);
      }
    }
  }
  return counts;
}

export function catalogTypeFilterLabel(filterId: CatalogTypeFilterId): string {
  return CATALOG_TYPE_FILTERS.find((f) => f.id === filterId)?.label ?? "";
}

/** For optional display in table rows */
export function cityTypeShortLabel(cityCode: number): string {
  const cbs = citySettlementTypeMeta(cityCode);
  if (!cbs) return "—";
  if (cbs.municipalBucket === "עירייה" || cbs.municipalBucket === "מועצה מקומית") {
    return cbs.municipalBucket;
  }
  return cbs.settlementFormShort;
}

export function catalogTypeFilterUrl(
  filterId: CatalogTypeFilterId,
  options?: { sortByType?: boolean },
): string {
  if (!filterId) return "/catalog.html";
  const p = new URLSearchParams({ type: filterId });
  if (options?.sortByType !== false) p.set("sort", "type");
  return `/catalog.html?${p.toString()}`;
}

export function catalogRegionScopedTypeUrl(
  regionName: string,
  typeId: CatalogTypeFilterId,
): string {
  const p = new URLSearchParams({ region: regionName, type: typeId });
  return `/catalog.html?${p.toString()}`;
}

export function catalogCbsFormFilterUrl(formCode: number): string {
  return `/catalog.html?form=${formCode}&sort=type`;
}

export function catalogMunicipalBucketUrl(bucket: string): string | null {
  const typeId = MUNICIPAL_BUCKET_TO_TYPE[bucket];
  if (!typeId) return null;
  return catalogTypeFilterUrl(typeId);
}

type SettlementFormRow = { formCode: number; labelHe: string; shortLabelHe: string };

function settlementFormRow(formCode: number): SettlementFormRow | undefined {
  return (settlementStats.settlementForms as SettlementFormRow[]).find((f) => f.formCode === formCode);
}

/** Catalog select + scope: full label with explicit CBS form symbol (not another population number). */
export function formatSettlementFormOptionLabel(row: SettlementFormRow): string {
  return `${row.labelHe} · קוד ${row.formCode}`;
}

/** Full הלמ״ס / קובץ יישובים label for summaries, SEO, and form filters */
export function catalogFormScopeTitle(formCode: number): string {
  const row = settlementFormRow(formCode);
  if (row) return formatSettlementFormOptionLabel(row);
  return `צורת יישוב · קוד ${formCode}`;
}

export function catalogFormFilterLabel(formCode: number): string {
  return catalogFormScopeTitle(formCode);
}

type SettlementFormListRow = SettlementFormRow & { countInPackage: number };

/** Options for catalog «צורת יישוב» select (קוד form ב־URL). */
export function catalogSettlementFormSelectOptions(selectedFormCode: number): string {
  const rows = [...(settlementStats.settlementForms as SettlementFormListRow[])].sort(
    (a, b) => b.countInPackage - a.countInPackage || a.formCode - b.formCode,
  );
  return rows
    .map((r) => {
      const label = formatSettlementFormOptionLabel(r);
      const selected = selectedFormCode === r.formCode ? " selected" : "";
      return `<option value="${r.formCode}"${selected}>${label}</option>`;
    })
    .join("\n");
}

const TYPE_SCOPE_TITLE: Partial<Record<CatalogTypeFilterId, string>> = {
  iriya: "עירייה",
  moam: "מועצה מקומית",
  "rc-member": "יישוב חבר במועצה אזורית",
  "municipal-missing": "חסר מעמד מוניציפלי",
  "gov-no-rc": "יישובים ללא מועצה אזורית (לא עירייה או מועצה מקומית)",
  "no-cbs": "יישובים ללא סיווג בקובץ היישובים",
};

/** Human scope title for catalog summaries (no package/CBS jargon) */
export function catalogTypeScopeTitle(filterId: CatalogTypeFilterId): string {
  if (!filterId) return "";
  const fixed = TYPE_SCOPE_TITLE[filterId];
  if (fixed) return fixed;
  const form = FORM_BY_ID[filterId];
  if (form != null) return catalogFormScopeTitle(form);
  return catalogTypeFilterLabel(filterId);
}

export { settlementStats };