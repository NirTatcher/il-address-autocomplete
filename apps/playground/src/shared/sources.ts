const CKAN_BASE = "https://data.gov.il/api/3/action/datastore_search";

export function ckanSearchUrl(resourceId: string): string {
  return `${CKAN_BASE}?resource_id=${resourceId}&limit=1`;
}

export const CKAN_CATALOG = "https://data.gov.il";

/** CBS «יישובים בישראל» on data.gov.il (lamas). Old `/he/dataset/localities-in-israel` is 404. */
export const CBS_LOCALITIES_DATASET_URL =
  "https://data.gov.il/he/datasets/lamas/localities-in-israel";