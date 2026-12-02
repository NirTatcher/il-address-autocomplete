import { loadStreetsForCity } from "@il-address/data/loader";
import manifestData from "@il-address/data/manifest.json";
import { fixGovHebrewParens } from "./normalize.js";
import type { DataManifest, Street } from "./types.js";

function normalizeStreet(street: Street): Street {
  return {
    ...street,
    nameHe: fixGovHebrewParens(street.nameHe),
    aliases: street.aliases.map(fixGovHebrewParens),
  };
}

const manifest = manifestData as DataManifest;

const streetCache = new Map<number, Street[]>();

export function hasStreets(cityCode: number): boolean {
  return Boolean(manifest.built.streetCountByCity[String(cityCode)]);
}

export function getStreetCount(cityCode: number): number {
  return manifest.built.streetCountByCity[String(cityCode)] ?? 0;
}

export async function loadStreets(cityCode: number): Promise<Street[]> {
  const cached = streetCache.get(cityCode);
  if (cached) return cached;

  if (!hasStreets(cityCode)) return [];

  const streets = (await loadStreetsForCity(cityCode)).map(normalizeStreet);
  streetCache.set(cityCode, streets);
  return streets;
}

export function clearStreetCache(): void {
  streetCache.clear();
}
