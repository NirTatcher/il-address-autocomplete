import { DATA_OVERVIEW_PATH } from "./site-meta";

export type DemoTab =
  | "react"
  | "vanilla"
  | "data"
  | "changes"
  | "regions"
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
  { id: "data", href: DATA_OVERVIEW_PATH, label: "סקירה", title: "מצב המאגר וסטטיסטיקות" },
  { id: "catalog", href: "/catalog.html", label: "יישובים", title: "חיפוש ישוב ורשימת רחובות" },
  { id: "regions", href: "/regions.html", label: "מחוזות", title: "פירוט לפי מחוז" },
  { id: "streets", href: "/street.html", label: "שם רחוב", title: "כמה יישובים משתמשים באותו שם" },
  { id: "export", href: "/export.html", label: "ייצוא", title: "הורדת CSV או JSON" },
  { id: "changes", href: "/changes.html", label: "שינויים", title: "יומן עדכונים מהסנכרון" },
];

const BRAND_HREF = DATA_OVERVIEW_PATH;
const BRAND_LABEL = "מחוזות ערים ורחובות בישראל";
const TAGLINE = "נתוני יישובים ורחובות מסונכרנים מ-data.gov.il";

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
  const compactClass = options?.compact ? " site-header--compact" : "";

  return `<header class="site-header${compactClass}">
  <div class="site-header__lead">
    <a class="site-header__brand" href="${BRAND_HREF}">${BRAND_LABEL}</a>
    <p class="site-header__tagline">${TAGLINE}</p>
  </div>
  <nav class="site-nav" aria-label="ניווט ראשי">
    <div class="site-nav__links site-nav__links--primary">
      ${primary}
    </div>
  </nav>
</header>`;
}