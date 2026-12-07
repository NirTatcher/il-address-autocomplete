import { initSiteNavMoreMenu } from "./demo-nav";

/**
 * GoatCounter — enabled when VITE_GOATCOUNTER_COUNT_URL is set at build time.
 * Skipped in Vite dev unless VITE_ANALYTICS_DEV=true.
 *
 * Page views: automatic on script load (pathname + search + hash).
 * Custom events: paths under `/event/...` with `event: true`.
 */

type GoatCountVars = {
  path?: string;
  title?: string;
  event?: boolean;
  referrer?: string;
};

declare global {
  interface Window {
    goatcounter?: {
      count: (vars: GoatCountVars) => void;
      no_onload?: boolean;
    };
  }
}

const COUNT_URL = import.meta.env.VITE_GOATCOUNTER_COUNT_URL as string | undefined;
const SCRIPT_SRC =
  (import.meta.env.VITE_GOATCOUNTER_SCRIPT as string | undefined) ?? "https://gc.zgo.at/count.js";
const ANALYTICS_IN_DEV = import.meta.env.VITE_ANALYTICS_DEV === "true";

let initialized = false;

function analyticsEnabled(): boolean {
  if (!COUNT_URL) return false;
  if (import.meta.env.DEV && !ANALYTICS_IN_DEV) return false;
  return true;
}

/** Safe single path segment for event URLs (Hebrew names, dates, etc.). */
function seg(value: string): string {
  return encodeURIComponent(value);
}

export function initAnalytics(): void {
  initSiteNavMoreMenu();

  if (!analyticsEnabled() || initialized) return;
  initialized = true;

  window.goatcounter = { no_onload: true } as Window["goatcounter"];
  const script = document.createElement("script");
  script.async = true;
  script.dataset.goatcounter = COUNT_URL;
  script.src = SCRIPT_SRC;
  script.onload = () => trackPageView();
  document.head.append(script);
}

export function trackPageView(path?: string): void {
  if (!analyticsEnabled()) return;
  const pathWithHash =
    path ?? `${location.pathname}${location.search}${location.hash || ""}`;
  window.goatcounter?.count({
    path: pathWithHash,
    title: document.title,
    event: false,
  });
}

/** Low-level GoatCounter event (not a page view). */
export function trackEvent(eventPath: string, title?: string): void {
  if (!analyticsEnabled()) return;
  const normalized = eventPath.startsWith("/") ? eventPath : `/${eventPath}`;
  window.goatcounter?.count({
    path: normalized,
    title: title ?? normalized,
    event: true,
  });
}

// --- Data site: export (export.html) ---

export function trackExportAction(
  action: "download" | "copy",
  scope: string,
  format: string,
): void {
  trackEvent(`event/export/${action}/${seg(scope)}/${seg(format)}`, `export ${action} ${scope} ${format}`);
}

// --- Data site: city streets CSV ---

export function trackCityStreetsFile(cityCode: number, action: "download" | "copy"): void {
  trackEvent(`event/city/${cityCode}/streets-${action}`, `city ${cityCode} streets ${action}`);
}

// --- Data site: street name explorer ---

export function trackStreetLocalitiesCsv(streetName: string): void {
  trackEvent(
    `event/street/${seg(streetName)}/localities-csv`,
    "street localities csv",
  );
}

export function trackStreetJumpSearch(): void {
  trackEvent("event/street/jump-search", "street jump search submit");
}

// --- Data site: changelog ---

export function trackChangelogCopy(syncDate: string): void {
  trackEvent(`event/changes/copy/${seg(syncDate.replaceAll("/", "-"))}`, "changelog copy");
}

// --- Catalog search (home hero → catalog, in-page filter) ---

export function trackCatalogSearch(surface: "home" | "catalog", query: string): void {
  const q = query.trim();
  if (!q) {
    trackEvent(`event/catalog/search/${surface}/empty`, `catalog search ${surface} empty`);
    return;
  }
  trackEvent(
    `event/catalog/search/${surface}/${seg(q.slice(0, 48))}`,
    `catalog search ${surface}`,
  );
}

// --- Library demos (React / Vanilla pages) ---

export function trackDemoAddressComplete(
  surface: "react" | "vanilla",
  cityCode: number,
  streetCode: number,
): void {
  trackEvent(
    `event/demo/${surface}/address/${cityCode}/${streetCode}`,
    `demo ${surface} city+street`,
  );
}