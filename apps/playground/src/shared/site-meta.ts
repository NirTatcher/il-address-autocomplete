/** Canonical production origin (override with VITE_SITE_ORIGIN at build time). */
export const SITE_ORIGIN =
  (import.meta.env.VITE_SITE_ORIGIN as string | undefined) ?? "https://il-address.netlify.app";

/** Hebrew site title (official list = יישובים, not ערים only). */
export const SITE_TITLE_HE = "מחוזות, יישובים ורחובות בישראל";

export const SITE_NAME = `${SITE_TITLE_HE} — IL Address`;

/** Data site home (overview / סקירה). */
export const DATA_OVERVIEW_PATH = "/";

/** React autocomplete demo. */
export const REACT_DEMO_PATH = "/react.html";

/** Developers landing (npm / API / demos). */
export const DEVELOPERS_PATH = "/developers.html";

export function absoluteUrl(path: string): string {
  if (path.startsWith("http")) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_ORIGIN}${normalized}`;
}