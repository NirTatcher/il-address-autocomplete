import settlementStats from "@il-address/site-data/settlement-type-stats.json";

export type CitySettlementTypeMeta = {
  settlementFormCode: number | null;
  settlementFormLabel: string;
  settlementFormShort: string;
  municipalStatusName: string;
  /** Lam ס «סמל מעמד מוניציפלי» — often matches gov Regional_Council code for RC members */
  municipalStatusCode: number;
  municipalBucket: string;
  population: number | null;
  populationYear: number | null;
  subDistrictCode: number | null;
  subDistrictName: string | null;
  districtNameCbs: string | null;
  meanElevationM: number | null;
  lat: number | null;
  lon: number | null;
};

const cityByCode = settlementStats.cityByCode as Record<string, CitySettlementTypeMeta>;

export function citySettlementTypeMeta(cityCode: number): CitySettlementTypeMeta | undefined {
  return cityByCode[String(cityCode)];
}