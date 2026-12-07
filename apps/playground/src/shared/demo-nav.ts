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
];

const MORE_NAV: NavLink[] = [
  {
    id: "developers",
    href: DEVELOPERS_PATH,
    label: "למפתחים",
    title: "התקנה, דמו וספריית autocomplete — @il-address/core",
  },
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
const TAGLINE = "יישובים ורחובות בישראל — מסונכרן מ־data.gov.il";

function renderNavLink(link: NavLink, active: DemoTab): string {
  const linkActive = link.id === active;
  return `<a href="${link.href}" class="site-nav__link${linkActive ? " site-nav__link--active" : ""}" title="${link.title}"${linkActive ? ' aria-current="page"' : ""}>${link.label}</a>`;
}

export type DemoNavOptions = {
  /** Less chrome on city / region / street detail pages */
  compact?: boolean;
};

let siteNavMoreBound = false;

/** Close «עוד» on outside click, menu link, focus leave, or Escape (native details does not). */
export function initSiteNavMoreMenu(): void {
  if (siteNavMoreBound) return;
  siteNavMoreBound = true;

  // Use `click` (not pointerdown): closing on pointerdown hides the link before navigation fires.
  document.addEventListener("click", (event) => {
    const details = document.querySelector<HTMLDetailsElement>(".site-nav__more[open]");
    if (!details) return;

    const target = event.target;
    if (!(target instanceof Element)) return;

    if (target.closest(".site-nav__more-panel a[href]")) {
      details.open = false;
      return;
    }

    if (details.contains(target)) return;

    details.open = false;
  });

  document.addEventListener("focusin", (event) => {
    const details = document.querySelector<HTMLDetailsElement>(".site-nav__more[open]");
    if (!details) return;
    const target = event.target;
    if (target instanceof Node && details.contains(target)) return;
    details.open = false;
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const details = document.querySelector<HTMLDetailsElement>(".site-nav__more[open]");
    if (!details) return;
    details.open = false;
    details.querySelector<HTMLElement>("summary")?.focus();
  });
}

export function renderDemoNav(active: DemoTab, options?: DemoNavOptions): string {
  const primary = PRIMARY_NAV.map((link) => renderNavLink(link, active)).join("\n      ");
  const moreLinks = MORE_NAV.map((link) => renderNavLink(link, active)).join("\n          ");
  const moreActive = MORE_TAB_IDS.has(active);
  const compactClass = options?.compact ? " site-header--compact" : "";

  return `<header class="site-header${compactClass}">
  <div class="site-header__row">
    <a class="site-header__brand" href="${BRAND_HREF}">${BRAND_LABEL}</a>
    <nav class="site-nav" aria-label="ניווט ראשי">
      <div class="site-nav__bar">
        <div class="site-nav__links site-nav__links--primary">
          ${primary}
        </div>
        <details class="site-nav__more">
          <summary class="site-nav__more-summary${moreActive ? " site-nav__more-summary--active" : ""}" aria-label="עוד דפים">עוד</summary>
          <div class="site-nav__more-panel">
            ${moreLinks}
          </div>
        </details>
      </div>
    </nav>
  </div>
  <p class="site-header__tagline">${TAGLINE}</p>
</header>`;
}