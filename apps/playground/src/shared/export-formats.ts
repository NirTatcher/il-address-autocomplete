import type { City, Street } from "@il-address/core";
import type { DataManifest } from "@il-address/core";
import {
  cityRecordForExport,
  cbsSettlementPoint,
  formatExportCoord,
  type ExportCityWithLocation,
} from "./export-city-location";

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

function withBom(text: string): string {
  return `\uFEFF${text}`;
}

export type ExportScope = "cities" | "cities-with-streets" | "city-streets";
export type ExportOutputFormat = "csv" | "json" | "text";

export type FlatStreetRow = {
  city: City;
  street: Street;
};

export function formatExportBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes.toLocaleString("he-IL")} בתים`;
  if (bytes < 1024 * 1024) return `כ־${(bytes / 1024).toFixed(1)} KB`;
  return `כ־${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function estimateUtf8Bytes(text: string): number {
  return new Blob([text]).size;
}

function slugPart(value: string): string {
  return value.replaceAll(/[^\p{L}\p{N}]+/gu, "-").replaceAll(/^-|-$/g, "") || "all";
}

function buildCitiesExport(
  format: ExportOutputFormat,
  cities: City[],
  fileStem: string,
  includeLocation: boolean,
): { text: string; filename: string; mime: string } {
  if (format === "json") {
    const rows = cities.map((c) => cityRecordForExport(c, includeLocation));
    return {
      text: `${JSON.stringify(rows, null, 2)}\n`,
      filename: `${fileStem}.json`,
      mime: "application/json",
    };
  }
  if (format === "text") {
    return {
      text: `${cities.map((c) => c.nameHe).join(", ")}\n`,
      filename: `${fileStem}.txt`,
      mime: "text/plain;charset=utf-8",
    };
  }
  const header = includeLocation
    ? "code,nameHe,nameEn,regionCode,regionName,lat,lon"
    : "code,nameHe,nameEn,regionCode,regionName";
  const csvRows = cities.map((c) => {
    const base = [
      csvEscape(String(c.code)),
      csvEscape(c.nameHe),
      csvEscape(c.nameEn ?? ""),
      csvEscape(String(c.regionCode)),
      csvEscape(c.regionName),
    ];
    if (!includeLocation) return base.join(",");
    const { lat, lon } = cbsSettlementPoint(c.code);
    return [...base, csvEscape(formatExportCoord(lat)), csvEscape(formatExportCoord(lon))].join(",");
  });
  return {
    text: withBom(`${header}\n${csvRows.join("\n")}\n`),
    filename: `${fileStem}.csv`,
    mime: "text/csv;charset=utf-8",
  };
}

type ExportCityBlock = (City | ExportCityWithLocation) & { streets: Street[] };

function buildStreetsByCityJson(
  rows: FlatStreetRow[],
  includeLocation: boolean,
): Record<string, ExportCityBlock> {
  const grouped = new Map<number, { city: City; streets: Street[] }>();
  for (const { city, street } of rows) {
    const bucket = grouped.get(city.code) ?? { city, streets: [] };
    bucket.streets.push(street);
    grouped.set(city.code, bucket);
  }

  const payload: Record<string, ExportCityBlock> = {};

  for (const [code, { city, streets }] of grouped) {
    streets.sort((a, b) => a.nameHe.localeCompare(b.nameHe, "he"));
    payload[String(code)] = {
      ...cityRecordForExport(city, includeLocation),
      streets,
    };
  }

  return payload;
}

function streetCsvRow(city: City, street: Street, includeLocation: boolean): string {
  const base = [
    csvEscape(String(city.code)),
    csvEscape(city.nameHe),
    csvEscape(city.nameEn ?? ""),
    csvEscape(String(city.regionCode)),
    csvEscape(city.regionName),
  ];
  if (includeLocation) {
    const { lat, lon } = cbsSettlementPoint(city.code);
    base.push(csvEscape(formatExportCoord(lat)), csvEscape(formatExportCoord(lon)));
  }
  return [
    ...base,
    csvEscape(String(street.code)),
    csvEscape(street.nameHe),
    csvEscape(street.aliases.join(" | ")),
  ].join(",");
}

function streetCsvHeader(includeLocation: boolean): string {
  return includeLocation
    ? "cityCode,cityNameHe,cityNameEn,regionCode,regionName,lat,lon,streetCode,streetNameHe,aliases"
    : "cityCode,cityNameHe,cityNameEn,regionCode,regionName,streetCode,streetNameHe,aliases";
}

function buildStreetsFlatExport(
  format: ExportOutputFormat,
  rows: FlatStreetRow[],
  fileStem: string,
  includeLocation: boolean,
): { text: string; filename: string; mime: string } {
  if (format === "json") {
    return {
      text: `${JSON.stringify(buildStreetsByCityJson(rows, includeLocation), null, 2)}\n`,
      filename: `${fileStem}.json`,
      mime: "application/json",
    };
  }
  if (format === "text") {
    const lines = rows.map(({ city, street }) => `${city.nameHe}, ${street.nameHe}`);
    return {
      text: `שם ישוב, שם רחוב\n${lines.join("\n")}\n`,
      filename: `${fileStem}.txt`,
      mime: "text/plain;charset=utf-8",
    };
  }
  const header = streetCsvHeader(includeLocation);
  const csvRows = rows.map(({ city, street }) => streetCsvRow(city, street, includeLocation));
  return {
    text: withBom(`${header}\n${csvRows.join("\n")}\n`),
    filename: `${fileStem}.csv`,
    mime: "text/csv;charset=utf-8",
  };
}

function buildSingleCityStreetsExport(
  format: ExportOutputFormat,
  city: City,
  streets: Street[],
  includeLocation: boolean,
): { text: string; filename: string; mime: string } {
  const stem = `streets-${city.code}-${slugPart(city.nameHe)}`;

  if (format === "json") {
    const payload = {
      [String(city.code)]: {
        ...cityRecordForExport(city, includeLocation),
        streets,
      },
    };
    return {
      text: `${JSON.stringify(payload, null, 2)}\n`,
      filename: `${stem}.json`,
      mime: "application/json",
    };
  }
  if (format === "text") {
    return {
      text: `${streets.map((s) => s.nameHe).join(", ")}\n`,
      filename: `${stem}.txt`,
      mime: "text/plain;charset=utf-8",
    };
  }
  const header = includeLocation ? streetCsvHeader(true) : "code,nameHe,aliases";
  const rows = streets.map((s) =>
    includeLocation
      ? streetCsvRow(city, s, true)
      : [csvEscape(String(s.code)), csvEscape(s.nameHe), csvEscape(s.aliases.join(" | "))].join(","),
  );
  return {
    text: withBom(`${header}\n${rows.join("\n")}\n`),
    filename: `${stem}.csv`,
    mime: "text/csv;charset=utf-8",
  };
}

export function buildDatasetExport(options: {
  scope: ExportScope;
  format: ExportOutputFormat;
  cities: City[];
  streetRows: FlatStreetRow[] | null;
  singleCity: City | null;
  singleStreets: Street[] | null;
  geoFilter: ExportGeoFilter;
  includeLocation: boolean;
}): { text: string; filename: string; mime: string } {
  const {
    scope,
    format,
    cities,
    streetRows,
    singleCity,
    singleStreets,
    geoFilter,
    includeLocation,
  } = options;
  const withLocation = includeLocation && format !== "text";
  const citiesStem = exportFileStem("cities", geoFilter);
  const streetsStem = exportFileStem("cities-streets", geoFilter);

  if (scope === "cities") {
    return buildCitiesExport(format, cities, citiesStem, withLocation);
  }
  if (scope === "city-streets" && singleCity && singleStreets) {
    return buildSingleCityStreetsExport(format, singleCity, singleStreets, withLocation);
  }
  if (!streetRows?.length) {
    return { text: "", filename: `${streetsStem}.csv`, mime: "text/plain" };
  }
  return buildStreetsFlatExport(format, streetRows, streetsStem, withLocation);
}

export async function loadAllStreetsFlat(
  cities: City[],
  manifest: DataManifest,
  loadCityStreets: (cityCode: number) => Promise<Street[]>,
  options?: {
    cityCodes?: Iterable<number>;
    onProgress?: (loaded: number, total: number) => void;
  },
): Promise<FlatStreetRow[]> {
  const byCode = new Map(cities.map((c) => [c.code, c]));
  const allowed =
    options?.cityCodes !== undefined ? new Set(options.cityCodes) : null;

  let codes = Object.keys(manifest.built.streetCountByCity).map(Number);
  if (allowed) codes = codes.filter((code) => allowed.has(code));
  codes.sort((a, b) => a - b);

  const flat: FlatStreetRow[] = [];
  const concurrency = 32;

  for (let i = 0; i < codes.length; i += concurrency) {
    const batch = codes.slice(i, i + concurrency);
    const streetLists = await Promise.all(batch.map((code) => loadCityStreets(code)));
    for (let j = 0; j < batch.length; j++) {
      const code = batch[j]!;
      const city = byCode.get(code);
      if (!city) continue;
      for (const street of streetLists[j]!) {
        flat.push({ city, street });
      }
    }
    options?.onProgress?.(Math.min(i + concurrency, codes.length), codes.length);
  }

  return flat;
}

export function listRegions(cities: City[]): string[] {
  return [...new Set(cities.map((c) => c.regionName))].sort((a, b) => a.localeCompare(b, "he"));
}

export function filterCitiesByRegion(cities: City[], region: string): City[] {
  if (!region) return cities;
  return cities.filter((c) => c.regionName === region);
}

export type ExportGeoFilter = {
  region: string;
  councilCode: number;
};

export function filterCitiesForExport(
  cities: City[],
  filter: ExportGeoFilter,
  councilCodeForCity: (cityCode: number) => number | undefined,
): City[] {
  let list = filterCitiesByRegion(cities, filter.region);
  if (filter.councilCode > 0) {
    list = list.filter((c) => councilCodeForCity(c.code) === filter.councilCode);
  }
  return list;
}

export function exportFileStem(
  base: "cities" | "cities-streets",
  filter: ExportGeoFilter,
): string {
  const parts: string[] = [base];
  if (filter.region) parts.push(slugPart(filter.region));
  if (filter.councilCode > 0) parts.push(`council-${filter.councilCode}`);
  return parts.length === 1 ? base : parts.join("-");
}

export function previewExportText(fullText: string, maxChars = 5000): string {
  if (fullText.length <= maxChars) return fullText;
  return `${fullText.slice(0, maxChars)}\n\n… (מוצגים ${maxChars.toLocaleString("he-IL")} תווים ראשונים מתוך ${fullText.length.toLocaleString("he-IL")})`;
}