import { GITHUB_URL, NPM_PACKAGES } from "./links";
import { CKAN_CATALOG } from "./sources";
import { DATA_OVERVIEW_PATH, DEVELOPERS_PATH, REACT_DEMO_PATH } from "./site-meta";

export type SiteFooterActive = "react" | "vanilla" | undefined;

export function siteFooterDemoClass(active: SiteFooterActive, kind: "react" | "vanilla"): string {
  const base = "site-footer__demo-btn";
  const ghost = kind === "vanilla" ? ` ${base}--ghost` : "";
  const on = active === kind ? ` ${base}--active` : "";
  return `${base}${ghost}${on}`;
}

export const SITE_FOOTER = {
  devKicker: "למפתחים",
  devTitle: "השלמה אוטומטית ליישוב ורחוב",
  devLead: "התקנה, API ודוגמאות חיות — React או JavaScript רגיל.",
  developersHref: DEVELOPERS_PATH,
  developersLabel: "עמוד למפתחים",
  reactHref: REACT_DEMO_PATH,
  reactLabel: "דמו React",
  vanillaHref: "/vanilla.html",
  vanillaLabel: "דמו Vanilla",
  dataKicker: "מקור הנתונים",
  dataLeadBefore: "יישובים ורחובות מ־",
  dataLeadAfter: " — מאגר פתוח לעיון, חיפוש וייצוא.",
  dataGovHref: CKAN_CATALOG,
  dataGovLabel: "data.gov.il",
  dataSiteHref: DATA_OVERVIEW_PATH,
  dataSiteLabel: "סקירת מאגר",
  exportHref: "/export.html",
  exportLabel: "ייצוא",
  changesHref: "/changes.html",
  changesLabel: "שינויים",
  githubHref: GITHUB_URL,
  githubLabel: "GitHub",
  npmHref: NPM_PACKAGES.core,
  npmLabel: "npm",
} as const;