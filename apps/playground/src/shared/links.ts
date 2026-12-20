export const GITHUB_URL =
  "https://github.com/NirTatcher/il-address-autocomplete";

export const GITHUB_DATA_GENERATED = `${GITHUB_URL}/tree/main/packages/data/generated`;
export const GITHUB_DATA_STREETS = `${GITHUB_DATA_GENERATED}/streets`;

/** jsDelivr serves the repo’s `packages/data` tree from `main` (same URLs as README badges). */
export const JSDELIVR_GH_DATA_ROOT =
  "https://cdn.jsdelivr.net/gh/NirTatcher/il-address-autocomplete@main/packages/data";

/** Keep in sync with `packages/data/package.json` version when publishing npm. */
export const PUBLISHED_DATA_PACKAGE_VERSION = "1.0.7";

export const NPM_PACKAGES = {
  core: "https://www.npmjs.com/package/@il-address/core",
  react: "https://www.npmjs.com/package/@il-address/react",
  data: "https://www.npmjs.com/package/@il-address/data",
} as const;

/** Paths inside the published `@il-address/data` tarball (not npm export aliases). */
export type NpmDataPublishedPath = "manifest.json" | "generated/cities.json";

export function jsdelivrNpmDataFile(
  version: string,
  path: NpmDataPublishedPath,
): string {
  return `https://cdn.jsdelivr.net/npm/@il-address/data@${version}/${path}`;
}

export const PUBLISHED_CITIES_JSON_URL = jsdelivrNpmDataFile(
  PUBLISHED_DATA_PACKAGE_VERSION,
  "generated/cities.json",
);

/** @deprecated Use `jsdelivrNpmDataFile` — cities live under `generated/cities.json`. */
export function jsdelivrDataFile(
  version: string,
  file: "cities.json" | "manifest.json",
): string {
  const path: NpmDataPublishedPath =
    file === "cities.json" ? "generated/cities.json" : "manifest.json";
  return jsdelivrNpmDataFile(version, path);
}

export function jsdelivrGhDataFile(path: string): string {
  return `${JSDELIVR_GH_DATA_ROOT}/${path}`;
}