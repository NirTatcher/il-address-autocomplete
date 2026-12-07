export interface City {
  code: number;
  nameHe: string;
  nameEn: string | null;
  regionCode: number;
  regionName: string;
}

export interface Street {
  code: number;
  nameHe: string;
  aliases: string[];
}

export interface SearchOptions {
  limit?: number;
  minQueryLength?: number;
}

export interface OrphanStreetCity {
  /** city_code in streets feed, not in official ישובים list */
  code: number;
  nameHe: string;
  streetCount: number;
}

export interface DataManifest {
  sources: {
    cities: {
      resourceId: string;
      lastModified: string;
      recordCount: number;
    };
    streets: {
      resourceId: string;
      lastModified: string;
      recordCount: number;
    };
  };
  built: {
    cityCount: number;
    uniqueStreetCount: number;
    rawStreetRecordCount: number;
    streetCountByCity: Record<string, number>;
    topStreetNamesByLocality?: {
      nameHe: string;
      localityCount: number;
    }[];
    /** Gov.il settlements row count before merging street-only codes into cities.json */
    officialCityCount?: number;
    /** Street-only codes merged into cities.json — for site copy / attribution */
    orphanStreetCityCodes?: OrphanStreetCity[];
    generatedAt: string;
    generatedAtDate: string;
  };
}

export interface AddressSelection {
  city: City;
  street: Street;
}
