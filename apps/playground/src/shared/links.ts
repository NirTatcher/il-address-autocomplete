export const GITHUB_URL =
  "https://github.com/NirTatcher/il-address-autocomplete";

export const GITHUB_DATA_GENERATED = `${GITHUB_URL}/tree/main/packages/data/generated`;
export const GITHUB_DATA_STREETS = `${GITHUB_DATA_GENERATED}/streets`;

export const NPM_PACKAGES = {
  core: "https://www.npmjs.com/package/@il-address/core",
  react: "https://www.npmjs.com/package/@il-address/react",
  data: "https://www.npmjs.com/package/@il-address/data",
} as const;

export function jsdelivrDataFile(version: string, file: "cities.json" | "manifest.json"): string {
  return `https://cdn.jsdelivr.net/npm/@il-address/data@${version}/${file}`;
}

