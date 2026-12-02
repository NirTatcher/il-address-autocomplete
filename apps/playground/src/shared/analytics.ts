/**
 * GoatCounter — enabled when VITE_GOATCOUNTER_COUNT_URL is set at build time.
 * Skipped in Vite dev unless VITE_ANALYTICS_DEV=true.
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

export function initAnalytics(): void {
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

/** GoatCounter event (aggregated under path; not a separate page view). */
export function trackEvent(eventPath: string, title?: string): void {
  if (!analyticsEnabled()) return;
  const normalized = eventPath.startsWith("/") ? eventPath : `/${eventPath}`;
  window.goatcounter?.count({
    path: normalized,
    title: title ?? normalized,
    event: true,
  });
}

export function trackDataTab(tab: string): void {
  trackEvent(`event/data/tab/${tab}`, `data tab: ${tab}`);
}

export function trackExportAction(
  action: "download" | "copy",
  scope: string,
  format: string,
): void {
  trackEvent(`event/export/${action}/${scope}/${format}`, `export ${action} ${scope} ${format}`);
}

export function trackBrowseCity(cityCode: number): void {
  trackEvent(`event/browse/city/${cityCode}`, `browse city ${cityCode}`);
}

export function trackBrowseRegion(regionName: string): void {
  const slug = regionName || "all";
  trackEvent(`event/browse/region/${encodeURIComponent(slug)}`, `browse region ${slug}`);
}

export function trackExportBrowseJump(): void {
  trackEvent("event/browse/export-jump", "browse → export");
}