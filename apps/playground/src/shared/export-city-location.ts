import type { City } from "@il-address/core";
import { citySettlementTypeMeta } from "./settlement-type-urls";

/** Site export only — approximate CBS settlement point (WGS84), not street geocoding. */
export type ExportCityWithLocation = City & {
  lat: number | null;
  lon: number | null;
};

export function cbsSettlementPoint(
  cityCode: number,
): { lat: number | null; lon: number | null } {
  const cbs = citySettlementTypeMeta(cityCode);
  return {
    lat: cbs?.lat ?? null,
    lon: cbs?.lon ?? null,
  };
}

export function cityForExport(city: City): ExportCityWithLocation {
  const { lat, lon } = cbsSettlementPoint(city.code);
  return { ...city, lat, lon };
}

export function cityRecordForExport(
  city: City,
  includeLocation: boolean,
): City | ExportCityWithLocation {
  return includeLocation ? cityForExport(city) : city;
}

export function formatExportCoord(value: number | null): string {
  return value == null ? "" : String(value);
}