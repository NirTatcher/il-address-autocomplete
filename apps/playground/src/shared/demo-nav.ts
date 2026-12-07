import { DATA_OVERVIEW_PATH, DEVELOPERS_PATH } from "./site-meta";

export type DemoTab =
  | "react"
  | "vanilla"
  | "developers"
  | "data"
  | "changes"
  | "regions"
  | "councils"
  | "settlement-types"
  | "catalog"
  | "streets"
  | "export";

type NavLink = {
  id: DemoTab;
  href: string;
  label: string;
  title: string;
};

const PRIMARY_NAV: NavLink[] = [
  { id: "data", href: DATA_OVERVIEW_PATH, label: "סקירה", title: "סקירת מאגר — מספרים, מחוזות, שאלות נפוצות" },
  { id: "catalog", href: "/catalog.html", label: "יישובים", title: "רשימת יישובים — חיפוש, סינון, סיכום" },
  { id: "regions", href: "/regions.html", label: "מחוזות", title: "מחוזות — סיכום ויישובים לפי מחוז" },
  {
    id: "developers",
    href: DEVELOPERS_PATH,
    label: "למפתחים",
    title: "התקנה, API ודמו — @il-address/core",
  },
];

const MORE_NAV: NavLink[] = [
  {
    id: "councils",
    href: "/councils.html",
    label: "מועצות",
    title: "מועצות אזוריות — שיוך מרשימת הישובים",
  },
  {
    id: "settlement-types",
    href: "/settlement-types.html",
    label: "סוגי יישוב",
    title: "סיווג הלמ״ס — עירייה, קיבוץ, מושב",
  },
  { id: "streets", href: "/street.html", label: "שם רחוב", title: "דירוג שמות רחוב לפי מספר יישובים" },
  { id: "export", href: "/export.html", label: "ייצוא", title: "הורדת CSV או JSON" },
  { id: "changes", href: "/changes.html", label: "שינויים", title: "יומן עדכונים מהסנכרון" },
];

const MORE_TAB_IDS = new Set<DemoTab>(MORE_NAV.map((l) => l.id));

const BRAND_HREF = DATA_OVERVIEW_PATH;
const BRAND_LABEL = "מחוזות ערים ורחובות בישראל";
const TAGLINE = "מאגר מסונכרן לציבור · autocomplete למפתחים (data.gov.il)";

function renderNavLink(link: NavLink, active: DemoTab): string {
  const linkActive = link.id === active;
  return `<a href="${link.href}" class="site-nav__link${linkActive ? " site-nav__link--active" : ""}" title="${link.title}"${linkActive ? ' aria-current="page"' : ""}>${link.label}</a>`;
}

export type DemoNavOptions = {
  /** Less chrome on city / region / street detail pages */
  compact?: boolean;
};

export function renderDemoNav(active: DemoTab, options?: DemoNavOptions): string {
  const primary = PRIMARY_NAV.map((link) => renderNavLink(link, active)).join("\n      ");
  const moreLinks = MORE_NAV.map((link) => renderNavLink(link, active)).join("\n          ");
  const moreOpen = MORE_TAB_IDS.has(active);
  const compactClass = options?.compact ? " site-header--compact" : "";

  return `<header class="site-header${compactClass}">
  <div class="site-header__lead">
    <a class="site-header__brand" href="${BRAND_HREF}">${BRAND_LABEL}</a>
    <p class="site-header__tagline">${TAGLINE}</p>
  </div>
  <nav class="site-nav" aria-label="ניווט ראשי">
    <div class="site-nav__bar">
      <div class="site-nav__links site-nav__links--primary">
        ${primary}
      </div>
      <details class="site-nav__more${moreOpen ? " site-nav__more--open" : ""}"${moreOpen ? " open" : ""}>
        <summary class="site-nav__more-summary${moreOpen ? " site-nav__more-summary--active" : ""}">עוד</summary>
        <div class="site-nav__more-panel" role="list">
          ${moreLinks}
        </div>
      </details>
    </div>
  </nav>
</header>`;
}