import { syncDeltasByDate } from "@il-address/site-data/sync-deltas-index";
import { renderNewBadge } from "./sync-delta";

/**
 * Calendar year for catalog «חדש» / «+N» and per-street «חדש» on city pages.
 * Rollup uses all entries in `packages/data/site/sync-deltas/` for this year.
 */
export const CATALOG_CHANGE_BADGE_YEAR = 2026;

type StreetAddedInYear = {
  syncDate: string;
  nameHe: string;
};

export type CityYearActivity = {
  /** נוסף לרשימת הישובים במאגר */
  addedToListDate: string | null;
  streetsAdded: number;
  /** Last sync date (DD-MM-YYYY) with any change */
  lastChangeDate: string | null;
};

function syncDateYear(syncDate: string): number {
  const part = syncDate.trim().slice(-4);
  const y = Number(part);
  return Number.isFinite(y) ? y : 0;
}

type YearBadgeRollup = {
  activityByCity: Map<number, CityYearActivity>;
  streetsAddedByCity: Map<number, Map<number, StreetAddedInYear>>;
};

function buildYearBadgeRollup(year: number): YearBadgeRollup {
  const activityByCity = new Map<number, CityYearActivity>();
  const streetsAddedByCity = new Map<number, Map<number, StreetAddedInYear>>();

  const ensureActivity = (code: number): CityYearActivity => {
    let row = activityByCity.get(code);
    if (!row) {
      row = { addedToListDate: null, streetsAdded: 0, lastChangeDate: null };
      activityByCity.set(code, row);
    }
    return row;
  };

  const ensureCityStreets = (cityCode: number): Map<number, StreetAddedInYear> => {
    let row = streetsAddedByCity.get(cityCode);
    if (!row) {
      row = new Map();
      streetsAddedByCity.set(cityCode, row);
    }
    return row;
  };

  for (const [syncDate, delta] of Object.entries(syncDeltasByDate)) {
    if (syncDateYear(syncDate) !== year) continue;

    for (const code of delta.citiesAdded) {
      const row = ensureActivity(code);
      row.addedToListDate = syncDate;
      row.lastChangeDate = syncDate;
    }

    for (const [cityKey, streets] of Object.entries(delta.streetsAddedByCity)) {
      if (!streets.length) continue;
      const cityCode = Number(cityKey);
      const row = ensureActivity(cityCode);
      row.streetsAdded += streets.length;
      row.lastChangeDate = syncDate;

      const streetMap = ensureCityStreets(cityCode);
      for (const street of streets) {
        streetMap.set(street.code, { syncDate, nameHe: street.nameHe });
      }
    }
  }

  return { activityByCity, streetsAddedByCity };
}

const yearRollup = buildYearBadgeRollup(CATALOG_CHANGE_BADGE_YEAR);
const activityByCode = yearRollup.activityByCity;

export function cityYearActivity(cityCode: number): CityYearActivity | undefined {
  const row = activityByCode.get(cityCode);
  if (!row?.lastChangeDate) return undefined;
  return row;
}

export function cityChangedInBadgeYear(cityCode: number): boolean {
  return activityByCode.has(cityCode) && activityByCode.get(cityCode)!.lastChangeDate != null;
}

/** HTML badge(s) after city name in catalog table */
export function renderCatalogChangeBadges(
  cityCode: number,
  streetCountInDb: number,
): string {
  const activity = cityYearActivity(cityCode);
  if (!activity) return "";

  if (activity.addedToListDate) {
    return ` ${renderNewBadge(`נוסף לרשימה ב־${activity.addedToListDate}`)}`;
  }

  if (activity.streetsAdded <= 0) return "";

  const n =
    streetCountInDb > 0
      ? Math.min(activity.streetsAdded, Math.max(0, streetCountInDb - 1))
      : activity.streetsAdded;
  const count = n > 0 ? n : activity.streetsAdded;
  const date = activity.lastChangeDate ?? "";
  return ` <span class="badge-new badge-new--muted" title="רחובות שנוספו ב־${date}">+${count}</span>`;
}

export function newStreetCodesInBadgeYear(cityCode: number): Set<number> {
  return new Set(yearRollup.streetsAddedByCity.get(cityCode)?.keys() ?? []);
}

export function streetAddedInBadgeYear(
  cityCode: number,
  streetCode: number,
): StreetAddedInYear | undefined {
  return yearRollup.streetsAddedByCity.get(cityCode)?.get(streetCode);
}

export function renderStreetNewBadge(cityCode: number, streetCode: number): string {
  const hit = streetAddedInBadgeYear(cityCode, streetCode);
  if (!hit) return "";
  return ` ${renderNewBadge(`רחוב שנוסף ב־${hit.syncDate}`)}`;
}