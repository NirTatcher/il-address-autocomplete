import syncDelta from "@il-address/site-data/sync-delta-latest.json";

export type SyncStreetDelta = {
  code: number;
  nameHe: string;
};

export type SyncDeltaLatest = {
  syncDate: string;
  citiesAdded: number[];
  streetsAddedByCity: Record<string, SyncStreetDelta[]>;
};

const delta = syncDelta as SyncDeltaLatest;

const citiesAddedSet = new Set(delta.citiesAdded);

export function getSyncDelta(): SyncDeltaLatest {
  return delta;
}

export function syncDeltaDate(): string {
  return delta.syncDate;
}

export function isCityNewInLatestSync(cityCode: number): boolean {
  return citiesAddedSet.has(cityCode);
}

export function streetsAddedInCity(cityCode: number): SyncStreetDelta[] {
  return delta.streetsAddedByCity[String(cityCode)] ?? [];
}

export function newStreetCodesInCity(cityCode: number): Set<number> {
  return new Set(streetsAddedInCity(cityCode).map((s) => s.code));
}

export function cityHadStreetAddsInLatestSync(cityCode: number): boolean {
  return streetsAddedInCity(cityCode).length > 0;
}

export function renderNewBadge(title = "נוסף בסנכרון האחרון"): string {
  return `<span class="badge-new" title="${title}">חדש</span>`;
}

export function changelogStreetsOptionsForDate(entryDate: string):
  | { streetsAddedByCity: SyncDeltaLatest["streetsAddedByCity"] }
  | undefined {
  if (entryDate !== delta.syncDate) return undefined;
  return { streetsAddedByCity: delta.streetsAddedByCity };
}