import { DATA_OVERVIEW_PATH, DEVELOPERS_PATH } from "./site-meta";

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

export type NpmPackage = keyof typeof NPM_PACKAGES;

export function renderDemoLinks(npmPackage: NpmPackage): string {
  return `<p class="demo-links">
  <a href="${DATA_OVERVIEW_PATH}">מאגר הנתונים</a>
  <span class="demo-links__sep" aria-hidden="true">·</span>
  <a href="${DEVELOPERS_PATH}">למפתחים</a>
  <span class="demo-links__sep" aria-hidden="true">·</span>
  <a href="${GITHUB_URL}" target="_blank" rel="noreferrer">GitHub</a>
  <span class="demo-links__sep" aria-hidden="true">·</span>
  <a href="${NPM_PACKAGES[npmPackage]}" target="_blank" rel="noreferrer">npm</a>
</p>`;
}
