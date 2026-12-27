import syncDelta from "@il-address/site-data/sync-delta-latest.json";
import { syncDeltasByDate } from "@il-address/site-data/sync-deltas-index";
import type { ChangelogRenderOptions } from "./changelog-render";

export type SyncStreetDelta = {
  code: number;
  nameHe: string;
};

export type SyncStreetRename = {
  code: number;
  nameHeBefore: string;
  nameHeAfter: string;
};

export type SyncDeltaLatest = {
  syncDate: string;
  citiesAdded: number[];
  streetsAddedByCity: Record<string, SyncStreetDelta[]>;
  streetsRemovedByCity?: Record<string, SyncStreetDelta[]>;
  streetsRenamedByCity?: Record<string, SyncStreetRename[]>;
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

export function streetsRemovedInCity(cityCode: number): SyncStreetDelta[] {
  return delta.streetsRemovedByCity?.[String(cityCode)] ?? [];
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

function changelogOptionsFromDelta(archived: SyncDeltaLatest): ChangelogRenderOptions {
  return {
    streetsAddedByCity: archived.streetsAddedByCity,
    streetsRemovedByCity: archived.streetsRemovedByCity ?? {},
    streetsRenamedByCity: archived.streetsRenamedByCity,
  };
}

export function syncDeltaForDate(entryDate: string): SyncDeltaLatest | undefined {
  return (
    (syncDeltasByDate[entryDate] as SyncDeltaLatest | undefined) ??
    (entryDate === delta.syncDate ? delta : undefined)
  );
}

export function streetNameChangeTotalsForDate(
  entryDate: string,
): { added: number; removed: number } | undefined {
  const archived = syncDeltaForDate(entryDate);
  if (!archived) return undefined;
  const added = Object.values(archived.streetsAddedByCity).reduce((n, list) => n + list.length, 0);
  const removed = Object.values(archived.streetsRemovedByCity ?? {}).reduce(
    (n, list) => n + list.length,
    0,
  );
  if (added === 0 && removed === 0) return undefined;
  return { added, removed };
}

export function changelogStreetsOptionsForDate(entryDate: string): ChangelogRenderOptions | undefined {
  const archived = syncDeltaForDate(entryDate);
  if (!archived) return undefined;
  return changelogOptionsFromDelta(archived);
}