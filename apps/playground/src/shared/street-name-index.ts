import { normalizeHebrew } from "@il-address/core";
import indexUrl from "@il-address/site-data/street-name-index.json?url";

export interface StreetNameCouncilSlice {
  councilCode: number;
  councilName: string;
  localityCount: number;
}

export interface StreetNameFormSlice {
  formCode: number;
  localityCount: number;
}

export interface StreetNameIndexEntry {
  nameHe: string;
  localityCount: number;
  regions: [string, number][];
  councils?: StreetNameCouncilSlice[];
  forms?: StreetNameFormSlice[];
  cityCodes: number[];
}

export interface StreetNameIndexFile {
  generatedAt: string;
  entryCount: number;
  entries: StreetNameIndexEntry[];
  lookup: Record<string, number>;
}

let indexPromise: Promise<StreetNameIndexFile> | null = null;

export function loadStreetNameIndex(): Promise<StreetNameIndexFile> {
  indexPromise ??= fetch(indexUrl).then((r) => {
    if (!r.ok) throw new Error("street-name-index.json failed to load");
    return r.json() as Promise<StreetNameIndexFile>;
  });
  return indexPromise;
}

export function findStreetNameExact(
  index: StreetNameIndexFile,
  nameHe: string,
): StreetNameIndexEntry | null {
  const trimmed = nameHe.trim();
  if (!trimmed) return null;
  const idx = index.lookup[trimmed];
  if (idx !== undefined) return index.entries[idx] ?? null;
  return index.entries.find((e) => e.nameHe === trimmed) ?? null;
}

export function searchStreetNames(
  index: StreetNameIndexFile,
  query: string,
  limit = 25,
): StreetNameIndexEntry[] {
  const q = query.trim();
  if (!q) return index.entries.slice(0, limit);
  const nq = normalizeHebrew(q);
  const matches: StreetNameIndexEntry[] = [];
  for (const entry of index.entries) {
    const raw = entry.nameHe.includes(q);
    const norm = nq && normalizeHebrew(entry.nameHe).includes(nq);
    if (raw || norm) {
      matches.push(entry);
      if (matches.length >= limit) break;
    }
  }
  return matches;
}