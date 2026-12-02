/** Canonical production origin (override with VITE_SITE_ORIGIN at build time). */
export const SITE_ORIGIN =
  (import.meta.env.VITE_SITE_ORIGIN as string | undefined) ?? "https://il-address.netlify.app";

export const SITE_NAME = "כתובות בישראל — IL Address";

export function absoluteUrl(path: string): string {
  if (path.startsWith("http")) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_ORIGIN}${normalized}`;
}