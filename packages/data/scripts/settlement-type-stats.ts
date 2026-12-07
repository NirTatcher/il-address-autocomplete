import { access, writeFile } from "node:fs/promises";
import path from "node:path";
import { cbsRawToWgs84 } from "../src/cbs-coordinates.ts";
import type { CbsLocalityRecord } from "../src/cbs-locality.ts";
import { cbsProvisionalPopulation } from "../src/cbs-population.ts";
import {
  cbsSettlementFormLabel,
  cbsSettlementFormShortLabel,
} from "../src/cbs-settlement-forms.ts";
import { CBS_LOCALITIES_RESOURCE } from "../src/config.ts";
import type { BuiltCity, BuiltStreet } from "../src/types.ts";
import { computeTopStreetNamesForCityCodes } from "./street-name-stats.ts";
import type { TopStreetNameByLocality } from "./street-name-stats.ts";
import { fetchAllRecords } from "./fetch-gov-il.ts";
import {
  GENERATED_DIR,
  parseIntField,
  RAW_DIR,
  readJsonFile,
  SITE_DIR,
  writeJsonFile,
} from "./utils.ts";

const CBS_RAW_PATH = path.join(RAW_DIR, "cbs-localities.json");
const CBS_META_PATH = path.join(RAW_DIR, "cbs-localities.meta.json");

export interface SettlementTypeCityMeta {
  settlementFormCode: number | null;
  settlementFormLabel: string;
  settlementFormShort: string;
  municipalStatusName: string;
  municipalStatusCode: number;
  municipalBucket: string;
  /** Provisional CBS population (ארעי) for reference year */
  population: number | null;
  populationYear: number | null;
  subDistrictCode: number | null;
  subDistrictName: string | null;
  /** CBS statistical district name (מחוז) — may differ from PIBA region on city record */
  districtNameCbs: string | null;
  meanElevationM: number | null;
  /** WGS84 centroid from CBS ITM «קואורדינטות» */
  lat: number | null;
  lon: number | null;
}

export interface SettlementFormRow {
  formCode: number;
  labelHe: string;
  shortLabelHe: string;
  countInPackage: number;
  streetCount: number;
  topStreetNames: TopStreetNameByLocality[];
}

export interface MunicipalBucketRow {
  bucket: string;
  count: number;
  streetCount: number;
  topStreetNames: TopStreetNameByLocality[];
}

export interface SubDistrictAggRow {
  subDistrictCode: number;
  subDistrictName: string;
  districtNameCbs: string | null;
  cityCount: number;
  streetCount: number;
  populationSum: number;
}

export interface SettlementTypeStatsFile {
  generatedAt: string;
  source: {
    resourceId: string;
    packageTitle: string;
    datasetPageUrl: string;
    cbsYear: number | null;
    lastModified: string | null;
    recordCount: number;
    note: string;
  };
  match: {
    packageCityCount: number;
    matchedCount: number;
    missingCbsCount: number;
  };
  municipalBuckets: MunicipalBucketRow[];
  subDistricts: SubDistrictAggRow[];
  settlementForms: SettlementFormRow[];
  highlights: {
    citiesMunicipal: number;
    localCouncilsMunicipal: number;
    kibbutzForm: number;
    moshavForm: number;
    moshavShitufiForm: number;
  };
  govCbsConsistency: {
    aligned: number;
    mismatchGovRcButCbsStandalone: number;
    mismatchGovNoneButCbsUnderRc: number;
    samples: { code: number; nameHe: string; issue: string }[];
  };
  cityByCode: Record<string, SettlementTypeCityMeta>;
}

type GovCouncilMeta = { councilCode: number; councilName: string | null };

function municipalBucket(statusName: string): string {
  const name = statusName.trim();
  if (name === "עירייה") return "עירייה";
  if (name === "מועצה מקומית") return "מועצה מקומית";
  if (name.startsWith("מועצה אזורית")) return "יישוב חבר במועצה אזורית";
  if (name === "חסר מעמד מוניציפלי") return "חסר מעמד מוניציפלי";
  return "אחר";
}

async function ensureCbsLocalitiesRaw(): Promise<CbsLocalityRecord[]> {
  try {
    await access(CBS_RAW_PATH);
    return readJsonFile<CbsLocalityRecord[]>(CBS_RAW_PATH);
  } catch {
    console.log("  cbs-localities.json missing — fetching CBS localities from data.gov.il…");
    const result = await fetchAllRecords<CbsLocalityRecord>(CBS_LOCALITIES_RESOURCE.id);
    await writeJsonFile(CBS_RAW_PATH, result.records);
    await writeFile(
      CBS_META_PATH,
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
    return result.records;
  }
}

async function readCbsMeta(): Promise<{
  lastModified: string | null;
  cbsYear: number | null;
}> {
  try {
    const meta = await readJsonFile<{ lastModified: string; cbsYear: number | null }>(
      CBS_META_PATH,
    );
    return { lastModified: meta.lastModified, cbsYear: meta.cbsYear };
  } catch {
    return { lastModified: null, cbsYear: null };
  }
}

export async function buildSettlementTypeStats(
  cities: BuiltCity[],
  streetCountByCity: Record<string, number>,
  generatedAt: string,
  govCouncilByCode: Record<string, GovCouncilMeta> = {},
  streetsByCity: Map<number, BuiltStreet[]> = new Map(),
): Promise<SettlementTypeStatsFile> {
  const cbsRows = await ensureCbsLocalitiesRaw();
  const cbsMeta = await readCbsMeta();
  const populationYear = cbsMeta.cbsYear ?? cbsRows[0]?.["שנה"] ?? null;

  const cbsByCode = new Map<number, CbsLocalityRecord>();
  for (const row of cbsRows) {
    const code = parseIntField(row["סמל יישוב"]);
    if (!Number.isNaN(code)) cbsByCode.set(code, row);
  }

  const cityByCode: SettlementTypeStatsFile["cityByCode"] = {};
  const formAgg = new Map<number, { count: number; streets: number; cityCodes: number[] }>();
  const bucketAgg = new Map<string, { count: number; streets: number; cityCodes: number[] }>();
  const nafaAgg = new Map<
    number,
    {
      name: string;
      districtNameCbs: string | null;
      count: number;
      streets: number;
      populationSum: number;
    }
  >();
  let matchedCount = 0;
  let aligned = 0;
  let mismatchGovRcButCbsStandalone = 0;
  let mismatchGovNoneButCbsUnderRc = 0;
  const samples: SettlementTypeStatsFile["govCbsConsistency"]["samples"] = [];

  for (const city of cities) {
    const cbs = cbsByCode.get(city.code);
    const sc = streetCountByCity[String(city.code)] ?? 0;
    if (!cbs) continue;
    matchedCount += 1;

    const formCodeRaw = cbs["צורת יישוב שוטפת - ארעי"];
    const formCode =
      typeof formCodeRaw === "number" && !Number.isNaN(formCodeRaw) ? formCodeRaw : null;
    const municipalStatusName = (cbs["שם מעמד מונציפאלי"] ?? "").trim();
    const municipalStatusCode = parseIntField(cbs["סמל מעמד מונציפאלי"]);
    const bucket = municipalBucket(municipalStatusName);

    const coordsRaw = cbs["קואורדינטות"];
    const wgs84 =
      typeof coordsRaw === "number" ? cbsRawToWgs84(coordsRaw) : null;
    const elevRaw = cbs["גובה ממוצע עודכון בתאריך 12/02/2025"];
    const subDistrict = (cbs["שם נפה"] ?? "").trim();
    const subDistrictCodeRaw = cbs["סמל נפה"];
    const subDistrictCode =
      typeof subDistrictCodeRaw === "number" && !Number.isNaN(subDistrictCodeRaw)
        ? subDistrictCodeRaw
        : null;
    const districtNameCbs = (cbs["שם מחוז"] ?? "").trim() || null;
    const population = cbsProvisionalPopulation(cbs, populationYear);

    cityByCode[String(city.code)] = {
      settlementFormCode: formCode,
      settlementFormLabel: cbsSettlementFormLabel(formCode),
      settlementFormShort: cbsSettlementFormShortLabel(formCode),
      municipalStatusName,
      municipalStatusCode: Number.isNaN(municipalStatusCode) ? 0 : municipalStatusCode,
      municipalBucket: bucket,
      population,
      populationYear: typeof populationYear === "number" ? populationYear : null,
      subDistrictCode,
      subDistrictName: subDistrict || null,
      districtNameCbs,
      meanElevationM:
        typeof elevRaw === "number" && !Number.isNaN(elevRaw) ? Math.round(elevRaw) : null,
      lat: wgs84?.lat ?? null,
      lon: wgs84?.lon ?? null,
    };

    if (formCode != null) {
      const f = formAgg.get(formCode) ?? { count: 0, streets: 0, cityCodes: [] };
      f.count += 1;
      f.streets += sc;
      if (sc > 0) f.cityCodes.push(city.code);
      formAgg.set(formCode, f);
    }

    const b = bucketAgg.get(bucket) ?? { count: 0, streets: 0, cityCodes: [] };
    b.count += 1;
    b.streets += sc;
    if (sc > 0) b.cityCodes.push(city.code);
    bucketAgg.set(bucket, b);

    if (subDistrictCode != null && subDistrict) {
      const n = nafaAgg.get(subDistrictCode) ?? {
        name: subDistrict,
        districtNameCbs,
        count: 0,
        streets: 0,
        populationSum: 0,
      };
      n.count += 1;
      n.streets += sc;
      if (population != null) n.populationSum += population;
      if (!n.districtNameCbs && districtNameCbs) n.districtNameCbs = districtNameCbs;
      nafaAgg.set(subDistrictCode, n);
    }

    const gov = govCouncilByCode[String(city.code)];
    const govRc = gov?.councilCode ?? 0;
    const cbsUnderRc = bucket === "יישוב חבר במועצה אזורית";
    const cbsStandalone = bucket === "עירייה" || bucket === "מועצה מקומית";

    if (govRc > 0 && cbsUnderRc) aligned += 1;
    else if (govRc === 0 && !cbsUnderRc) aligned += 1;
    else {
      if (govRc > 0 && cbsStandalone) {
        mismatchGovRcButCbsStandalone += 1;
        if (samples.length < 8) {
          samples.push({
            code: city.code,
            nameHe: city.nameHe,
            issue: `gov: מועצה ${gov?.councilName ?? govRc} · CBS: ${municipalStatusName}`,
          });
        }
      } else if (govRc === 0 && cbsUnderRc) {
        mismatchGovNoneButCbsUnderRc += 1;
        if (samples.length < 8) {
          samples.push({
            code: city.code,
            nameHe: city.nameHe,
            issue: `gov: ללא מועצה (0) · CBS: ${municipalStatusName}`,
          });
        }
      } else {
        aligned += 1;
      }
    }
  }

  const settlementForms: SettlementFormRow[] = [...formAgg.entries()]
    .map(([formCode, agg]) => ({
      formCode,
      labelHe: cbsSettlementFormLabel(formCode),
      shortLabelHe: cbsSettlementFormShortLabel(formCode),
      countInPackage: agg.count,
      streetCount: agg.streets,
      topStreetNames: computeTopStreetNamesForCityCodes(streetsByCity, agg.cityCodes, 10),
    }))
    .sort((a, b) => b.countInPackage - a.countInPackage || a.formCode - b.formCode);

  const municipalBuckets: MunicipalBucketRow[] = [...bucketAgg.entries()]
    .map(([bucket, agg]) => ({
      bucket,
      count: agg.count,
      streetCount: agg.streets,
      topStreetNames: computeTopStreetNamesForCityCodes(streetsByCity, agg.cityCodes, 10),
    }))
    .sort((a, b) => b.count - a.count);

  const subDistricts: SubDistrictAggRow[] = [...nafaAgg.entries()]
    .map(([subDistrictCode, agg]) => ({
      subDistrictCode,
      subDistrictName: agg.name,
      districtNameCbs: agg.districtNameCbs,
      cityCount: agg.count,
      streetCount: agg.streets,
      populationSum: agg.populationSum,
    }))
    .sort(
      (a, b) => b.cityCount - a.cityCount || a.subDistrictName.localeCompare(b.subDistrictName, "he"),
    );

  const countForm = (code: number) => formAgg.get(code)?.count ?? 0;

  return {
    generatedAt,
    source: {
      resourceId: CBS_LOCALITIES_RESOURCE.id,
      packageTitle: CBS_LOCALITIES_RESOURCE.packageTitle,
      datasetPageUrl: CBS_LOCALITIES_RESOURCE.datasetPageUrl,
      cbsYear: cbsMeta.cbsYear ?? cbsRows[0]?.["שנה"] ?? null,
      lastModified: cbsMeta.lastModified,
      recordCount: cbsRows.length,
      note:
        "מעמד מוניציפלי, צורת יישוב, אוכלוסייה ארעית ומיקום משוער מקובץ היישובים של הלמ״ס — לא כלול ברשימת הישובים של רשות האוכלוסין בחבילת npm. מונה רק יישובים שמופיעים גם ב־@il-address/data.",
    },
    match: {
      packageCityCount: cities.length,
      matchedCount,
      missingCbsCount: cities.length - matchedCount,
    },
    municipalBuckets,
    subDistricts,
    settlementForms,
    highlights: {
      citiesMunicipal: bucketAgg.get("עירייה")?.count ?? 0,
      localCouncilsMunicipal: bucketAgg.get("מועצה מקומית")?.count ?? 0,
      kibbutzForm: countForm(330),
      moshavForm: countForm(310),
      moshavShitufiForm: countForm(320),
    },
    govCbsConsistency: {
      aligned,
      mismatchGovRcButCbsStandalone,
      mismatchGovNoneButCbsUnderRc,
      samples,
    },
    cityByCode,
  };
}

export async function writeSettlementTypeStats(
  cities: BuiltCity[],
  streetCountByCity: Record<string, number>,
  generatedAt: string,
  govCouncilByCode: Record<string, GovCouncilMeta> = {},
): Promise<void> {
  const stats = await buildSettlementTypeStats(
    cities,
    streetCountByCity,
    generatedAt,
    govCouncilByCode,
  );
  const outPath = path.join(SITE_DIR, "settlement-type-stats.json");
  await writeJsonFile(outPath, stats);
}